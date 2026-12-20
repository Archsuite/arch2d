# ==============================================================================
# ZyneCAD 2D Section & Elevation Vector Exporter for SketchUp
# 
# True Exterior Silhouette & Clean CAD Layer Exporter:
# - Front-facing normal filtering & Raycast Occlusion testing (prevents interior
#   walls and objects from bleeding through).
# - 2D Collinear Segment Merging & Deduplication (Zero double lines).
# - Auto CAD Layer mapping (A-WALL-CUT, A-WALL-ELEV, A-OPEN-ELEV, A-ROOF-ELEV).
# ==============================================================================

require 'sketchup.rb'
require 'json'
require 'set'

module ZyneCAD
  module Bridge
    class SectionExporter
      def initialize(model = Sketchup.active_model)
        @model = model
      end

      # Exports 2D orthographic elevation to a file
      def export_to_file(filepath, options = {})
        data = generate_2d_drawing(options)
        return false unless data

        File.open(filepath, 'w:UTF-8') do |f|
          f.write(JSON.pretty_generate(data))
        end

        UI.messagebox("✓ Exported Clean 2D Exterior CAD Drawing to:\n#{filepath}\n\n- Exterior Vector Lines: #{data[:lines].length}\n- Datum Level Marks: #{data[:levels].length}", MB_OK)
        true
      end

      # Generates clean 2D exterior vector linework and layers from the active model
      def generate_2d_drawing(options = {})
        view_dir = options[:view] || :front # :front, :rear, :left, :right, :section
        
        bounds = @model.bounds
        min_z = bounds.min.z.to_mm
        max_z = bounds.max.z.to_mm

        drawing = {
          version: '1.0',
          title: options[:title] || "#{view_dir.to_s.capitalize} Elevation",
          units: 'mm',
          view: view_dir.to_s,
          lines: [],
          polylines: [],
          levels: []
        }

        # 1. Add Architectural Datum Levels
        drawing[:levels] << { name: 'GROUND FLOOR', elevation: 0.0, value: '±0.00m' }
        if max_z > 2500
          drawing[:levels] << { name: 'SECOND FLOOR', elevation: 2800.0, value: '+2.80m' }
        end
        if max_z > 5000
          drawing[:levels] << { name: 'ROOF APEX', elevation: max_z.round(1), value: "+#{(max_z / 1000.0).round(2)}m" }
        end

        # 2. Extract Visible Exterior Edges Projected onto 2D Plane
        raw_lines = extract_visible_exterior_edges(view_dir)

        # 3. Clean & Merge Collinear Overlapping Lines (Zero Double Lines)
        drawing[:lines] = clean_and_merge_lines(raw_lines)

        drawing
      end

      private

      # Extracts only true visible exterior edges using front-facing culling & raycast occlusion
      def extract_visible_exterior_edges(view_dir)
        raw_lines = []
        v_cam = get_view_vector(view_dir)
        bounds = @model.bounds

        traverse_entities(@model.active_entities, Geom::Transformation.new) do |edge, trans|
          next if edge.hidden? || !edge.layer.visible?

          # 1. Front-Facing Normal & Silhouette Filter
          # Check if at least one adjacent face is front-facing towards the camera
          has_front_face = false
          edge.faces.each do |f|
            next unless f.valid?
            f_norm = f.normal.transform(trans)
            # Dot product with view vector > 0.01 means face points towards camera
            if f_norm.dot(v_cam) > 0.01
              has_front_face = true
              break
            end
          end

          # If the edge has no front-facing face, it is back-facing or internal -> discard
          next unless has_front_face

          p1_world = edge.start.position.transform(trans)
          p2_world = edge.end.position.transform(trans)

          # 2. Raycast Occlusion Test (Discards interior walls/objects behind exterior facade)
          p_mid = Geom::Point3d.new(
            (p1_world.x + p2_world.x) / 2.0,
            (p1_world.y + p2_world.y) / 2.0,
            (p1_world.z + p2_world.z) / 2.0
          )

          # Test ray from camera projection plane along view vector towards midpoint
          is_occluded = test_occlusion(p_mid, v_cam, bounds)
          next if is_occluded

          # Convert to 2D projection based on view
          pt1_2d = project_point(p1_world, view_dir)
          pt2_2d = project_point(p2_world, view_dir)

          len = Math.hypot(pt2_2d[:x] - pt1_2d[:x], pt2_2d[:y] - pt1_2d[:y])
          next if len < 2.0 # Ignore micro segments (< 2mm)

          layer_name = classify_cad_layer(edge)

          raw_lines << {
            x1: pt1_2d[:x],
            y1: pt1_2d[:y],
            x2: pt2_2d[:x],
            y2: pt2_2d[:y],
            layer: layer_name
          }
        end

        raw_lines
      end

      # Tests if point is occluded by geometry in front of it
      def test_occlusion(pt_mid, v_cam, bounds)
        # Position ray origin well in front of model along view vector
        offset_dist = [bounds.width, bounds.height, bounds.depth].max * 2.0 + 10.m
        ray_origin = pt_mid.offset(v_cam, offset_dist)
        ray_dir = v_cam.reverse

        hit = @model.raytest([ray_origin, ray_dir])
        if hit
          hit_point = hit[0]
          # If ray hits a face before reaching pt_mid (with 1-inch tolerance), it is occluded
          if hit_point.distance(pt_mid) > 1.0.inch && ray_origin.distance(hit_point) < ray_origin.distance(pt_mid) - 1.0.inch
            return true
          end
        end
        false
      end

      # Camera direction vectors looking TOWARDS the model
      def get_view_vector(view_dir)
        case view_dir
        when :front # Looking along +Y -> Camera is at -Y looking +Y
          Geom::Vector3d.new(0, -1, 0)
        when :rear  # Looking along -Y -> Camera is at +Y looking -Y
          Geom::Vector3d.new(0, 1, 0)
        when :left  # Looking along +X -> Camera is at -X looking +X
          Geom::Vector3d.new(-1, 0, 0)
        when :right # Looking along -X -> Camera is at +X looking -X
          Geom::Vector3d.new(1, 0, 0)
        else
          Geom::Vector3d.new(0, -1, 0)
        end
      end

      # Projects a 3D Point3d to 2D {x, y} in millimeters
      def project_point(pt3d, view_dir)
        x_mm = pt3d.x.to_mm
        y_mm = pt3d.y.to_mm
        z_mm = pt3d.z.to_mm

        case view_dir
        when :front
          { x: x_mm, y: z_mm }
        when :rear
          { x: -x_mm, y: z_mm }
        when :left
          { x: y_mm, y: z_mm }
        when :right
          { x: -y_mm, y: z_mm }
        else
          { x: x_mm, y: z_mm }
        end
      end

      # Cleans, deduplicates, and merges collinear overlapping segments (Zero Double Lines)
      def clean_and_merge_lines(raw_lines)
        return [] if raw_lines.empty?

        # 1. Normalize line segment endpoints & group by layer and orientation
        buckets = {}

        raw_lines.each do |line|
          x1 = line[:x1].round(1)
          y1 = line[:y1].round(1)
          x2 = line[:x2].round(1)
          y2 = line[:y2].round(1)
          layer = line[:layer]

          # Canonical ordering: left-to-right or bottom-to-top
          if x1 > x2 || (x1 == x2 && y1 > y2)
            x1, x2 = x2, x1
            y1, y2 = y2, y1
          end

          dx = x2 - x1
          dy = y2 - y1
          len = Math.hypot(dx, dy)
          next if len < 1.0

          # Slope key (horizontal, vertical, or angle)
          angle_key = if dx.abs < 0.5
            'V'
          elsif dy.abs < 0.5
            'H'
          else
            (Math.atan2(dy, dx) * 180 / Math::PI).round(1).to_s
          end

          # Intercept key (for horizontal it's y, for vertical it's x)
          intercept = if angle_key == 'V'
            x1.round(0)
          elsif angle_key == 'H'
            y1.round(0)
          else
            (y1 - (dy.to_f / dx) * x1).round(0)
          end

          bucket_key = "#{layer}|#{angle_key}|#{intercept}"
          buckets[bucket_key] ||= []
          buckets[bucket_key] << { x1: x1, y1: y1, x2: x2, y2: y2, layer: layer, angle_key: angle_key }
        end

        # 2. Merge collinear segments in each bucket
        merged_lines = []

        buckets.each do |key, segs|
          if segs.first[:angle_key] == 'H'
            # Sort horizontally by x1
            segs.sort_by! { |s| s[:x1] }
            cur = segs.first.dup
            segs.drop(1).each do |s|
              if s[:x1] <= cur[:x2] + 2.0 # Overlapping or touching
                cur[:x2] = [cur[:x2], s[:x2]].max
              else
                merged_lines << cur
                cur = s.dup
              end
            end
            merged_lines << cur
          elsif segs.first[:angle_key] == 'V'
            # Sort vertically by y1
            segs.sort_by! { |s| s[:y1] }
            cur = segs.first.dup
            segs.drop(1).each do |s|
              if s[:y1] <= cur[:y2] + 2.0 # Overlapping or touching
                cur[:y2] = [cur[:y2], s[:y2]].max
              else
                merged_lines << cur
                cur = s.dup
              end
            end
            merged_lines << cur
          else
            # Slanted lines: simple deduplication
            seen = Set.new
            segs.each do |s|
              k = "#{s[:x1]},#{s[:y1]},#{s[:x2]},#{s[:y2]}"
              unless seen.include?(k)
                seen.add(k)
                merged_lines << s
              end
            end
          end
        end

        # Format output
        merged_lines.map do |l|
          {
            x1: l[:x1].round(2),
            y1: l[:y1].round(2),
            x2: l[:x2].round(2),
            y2: l[:y2].round(2),
            layer: l[:layer]
          }
        end
      end

      # Classifies standard CAD layer name based on SketchUp tag or geometry type
      def classify_cad_layer(edge)
        src_layer = edge.layer.name.upcase

        if src_layer.include?('DOOR')
          'A-OPEN-ELEV'
        elsif src_layer.include?('GLAZ') || src_layer.include?('WINDOW')
          'A-OPEN-ELEV'
        elsif src_layer.include?('ROOF')
          'A-ROOF-ELEV'
        elsif src_layer.include?('FLOR') || src_layer.include?('SLAB')
          'A-WALL-CUT'
        elsif src_layer.include?('WALL')
          'A-WALL-ELEV'
        else
          'A-WALL-ELEV'
        end
      end

      def traverse_entities(entities, parent_trans, &block)
        entities.each do |e|
          if e.is_a?(Sketchup::Edge)
            yield(e, parent_trans)
          elsif e.is_a?(Sketchup::Group)
            next if e.hidden? || !e.layer.visible?
            traverse_entities(e.entities, parent_trans * e.transformation, &block)
          elsif e.is_a?(Sketchup::ComponentInstance)
            next if e.hidden? || !e.layer.visible?
            traverse_entities(e.definition.entities, parent_trans * e.transformation, &block)
          end
        end
      end
    end
  end
end
