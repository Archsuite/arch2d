# ==============================================================================
# ZyneCAD 3D Parametric Wall Builder for SketchUp
# 
# True Monolithic Single-Face Architectural Wall Engine:
# Generates 100% clean, seamless 3D walls with clean opening cuts.
# Eliminates ALL vertical and top split lines above/below doors and windows by:
# 1. Tracing the front and back wall surfaces as SINGLE continuous polygon profiles
#    (or face with cutout holes) with ZERO internal vertical division lines.
# 2. Creating a single unbroken continuous top face spanning the entire wall length.
# 3. Generating jambs, soffits, and sills strictly as internal pocket liners.
# ==============================================================================

require 'sketchup.rb'

module ZyneCAD
  module Bridge
    class WallBuilder
      def initialize(model = Sketchup.active_model)
        @model = model
        @entities = model.active_entities
        @materials = model.materials
        @layers = model.layers
      end

      # Builds the entire 3D building model from parsed ZyneCAD JSON data
      def build_from_data(data)
        return false unless data && data['walls']

        @model.start_operation('Import ZyneCAD Plan to 3D', true)

        begin
          # Setup Tags / Layers
          setup_layers

          # Determine unit conversion factor to SketchUp internal inches
          to_inch = (data['unitScale'] == 0.001 || data['units'] == 'meters' || data['units'] == 'm') ? 1.m : 1.mm

          # Root Group for imported CAD model
          root_group = @entities.add_group
          root_group.name = "ZyneCAD - #{data['projectName'] || 'Model'}"
          root_ents = root_group.entities

          # 1. Build Floor Slabs
          if data['slabs'] && data['slabs'].is_a?(Array)
            build_slabs(root_ents, data['slabs'], to_inch)
          end

          # 2. Build Structural Columns
          if data['columns'] && data['columns'].is_a?(Array)
            build_columns(root_ents, data['columns'], to_inch)
          end

          # 3. Build True Monolithic Parametric Walls (Zero split lines)
          if data['walls'] && data['walls'].is_a?(Array)
            build_monolithic_walls(root_ents, data['walls'], to_inch)
          end

          # 4. Clean up all coplanar corner and junction seams
          clean_wall_joint_seams(root_group)

          @model.commit_operation
          UI.messagebox("✓ Successfully generated 3D Model from ZyneCAD!\n- Walls: #{data['walls'].length}\n- Openings: #{count_openings(data['walls'])}\n- Slabs: #{(data['slabs'] || []).length}\n- Columns: #{(data['columns'] || []).length}", MB_OK)
          return true
        rescue => e
          @model.abort_operation
          UI.messagebox("Error generating 3D model: #{e.message}\n#{e.backtrace.first(5).join("\n")}", MB_OK)
          return false
        end
      end

      private

      def setup_layers
        layer_names = [
          'A-WALL',
          'A-WALL-LINTEL',
          'A-WALL-SILL',
          'A-DOOR',
          'A-GLAZ',
          'A-COLS',
          'A-FLOR'
        ]
        layer_names.each do |name|
          @layers.add(name) unless @layers[name]
        end
      end

      def count_openings(walls)
        count = 0
        walls.each { |w| count += (w['openings'] || []).length }
        count
      end

      # ---- Floor Slabs ----
      def build_slabs(parent_ents, slabs, to_inch)
        slab_layer = @layers['A-FLOR']
        slabs.each do |slab|
          pts = slab['points']
          next unless pts && pts.is_a?(Array) && pts.length >= 3

          sk_pts = pts.map { |p| Geom::Point3d.new((p['x'] || 0).to_f * to_inch, (p['y'] || 0).to_f * to_inch, 0) }

          cleaned_pts = []
          sk_pts.each do |pt|
            if cleaned_pts.empty? || cleaned_pts.last.distance(pt) > 0.01
              cleaned_pts << pt
            end
          end
          if cleaned_pts.length >= 3 && cleaned_pts.first.distance(cleaned_pts.last) < 0.01
            cleaned_pts.pop
          end
          next unless cleaned_pts.length >= 3

          thickness = (slab['thickness'] || 200).to_f * to_inch
          thickness = 200.mm if thickness <= 0.01

          slab_group = parent_ents.add_group
          slab_group.name = "Slab - #{slab['name'] || 'Floor'}"
          slab_group.layer = slab_layer if slab_layer
          s_ents = slab_group.entities

          begin
            face = s_ents.add_face(cleaned_pts)
            if face && face.valid?
              face.reverse! if face.normal.z > 0
              face.pushpull(thickness)
            end
          rescue => e
            puts "Warning: Could not create floor slab face: #{e.message}"
          end
        end
      end

      # ---- Structural Columns ----
      def build_columns(parent_ents, columns, to_inch)
        col_layer = @layers['A-COLS']
        columns.each do |col|
          pos = col['position'] || { 'x' => 0, 'y' => 0 }
          cx = (pos['x'] || 0).to_f * to_inch
          cy = (pos['y'] || 0).to_f * to_inch
          w = (col['width'] || 400).to_f * to_inch
          d = (col['depth'] || 400).to_f * to_inch
          h = (col['height'] || 2800).to_f * to_inch
          rot = (col['rotation'] || 0).to_f

          next if w <= 0.1 || d <= 0.1 || h <= 0.1

          col_group = parent_ents.add_group
          col_group.name = "Column - #{col['shape'] || 'Rectangular'}"
          col_group.layer = col_layer if col_layer

          begin
            if col['shape'] == 'round' || col['shape'] == 'circle'
              radius = [w, d].min / 2.0
              edge_arr = col_group.entities.add_circle(Geom::Point3d.new(cx, cy, 0), Geom::Vector3d.new(0, 0, 1), radius, 24)
              face = col_group.entities.add_face(edge_arr)
              if face && face.valid?
                face.reverse! if face.normal.z < 0
                face.pushpull(h)
              end
            else # Rectangular direct solid box
              hw = w / 2.0
              hd = d / 2.0
              p1 = Geom::Point3d.new(cx - hw, cy - hd, 0)
              p2 = Geom::Point3d.new(cx + hw, cy - hd, 0)
              p3 = Geom::Point3d.new(cx + hw, cy + hd, 0)
              p4 = Geom::Point3d.new(cx - hw, cy + hd, 0)
              
              create_solid_box(col_group.entities, p1, p2, p3, p4, h, col_layer, "Column_Body")
            end

            if rot.abs > 0.001
              t_rot = Geom::Transformation.rotation(Geom::Point3d.new(cx, cy, 0), Geom::Vector3d.new(0, 0, 1), rot)
              col_group.transform!(t_rot)
            end
          rescue => e
            puts "Warning: Could not create column: #{e.message}"
          end
        end
      end

      # ---- True Monolithic Parametric Walls (Zero Split Lines) ----
      def build_monolithic_walls(parent_ents, walls, to_inch)
        wall_layer = @layers['A-WALL']
        door_layer = @layers['A-DOOR']
        glaz_layer = @layers['A-GLAZ']

        # Pre-calculate wall connections for end cap management
        connections = Array.new(walls.length) { { start: false, end: false } }
        walls.each_with_index do |w1, i|
          p1_1 = w1['p1'] || { 'x' => 0, 'y' => 0 }
          p2_1 = w1['p2'] || { 'x' => 0, 'y' => 0 }
          thk1 = (w1['thickness'] || 150).to_f * to_inch

          walls.each_with_index do |w2, j|
            next if i == j
            p1_2 = w2['p1'] || { 'x' => 0, 'y' => 0 }
            p2_2 = w2['p2'] || { 'x' => 0, 'y' => 0 }

            d_s_s = Math.hypot((p1_1['x'] - p1_2['x']) * to_inch, (p1_1['y'] - p1_2['y']) * to_inch)
            d_s_e = Math.hypot((p1_1['x'] - p2_2['x']) * to_inch, (p1_1['y'] - p2_2['y']) * to_inch)
            d_e_s = Math.hypot((p2_1['x'] - p1_2['x']) * to_inch, (p2_1['y'] - p1_2['y']) * to_inch)
            d_e_e = Math.hypot((p2_1['x'] - p2_2['x']) * to_inch, (p2_1['y'] - p2_2['y']) * to_inch)

            connections[i][:start] = true if d_s_s < thk1 || d_s_e < thk1
            connections[i][:end] = true if d_e_s < thk1 || d_e_e < thk1
          end
        end

        walls.each_with_index do |w, w_idx|
          p1_raw = w['p1'] || { 'x' => 0, 'y' => 0 }
          p2_raw = w['p2'] || { 'x' => 0, 'y' => 0 }

          x1 = (p1_raw['x'] || 0).to_f * to_inch
          y1 = (p1_raw['y'] || 0).to_f * to_inch
          x2 = (p2_raw['x'] || 0).to_f * to_inch
          y2 = (p2_raw['y'] || 0).to_f * to_inch

          dx = x2 - x1
          dy = y2 - y1
          wall_len = Math.hypot(dx, dy)
          next if wall_len < 1.0 # Skip micro-segments

          uX = dx / wall_len
          uY = dy / wall_len
          nX = -uY
          nY = uX

          thickness = (w['thickness'] || 150).to_f * to_inch
          half_t = thickness / 2.0
          wall_h = (w['height'] || 2800).to_f * to_inch
          next if wall_h <= 0.1

          wall_group = parent_ents.add_group
          wall_group.name = "Wall_#{w_idx + 1}"
          wall_group.layer = wall_layer if wall_layer
          w_ents = wall_group.entities

          openings = w['openings'] || []

          # Classify openings into doors (sill <= 100mm) and windows (sill > 100mm)
          cuts = []
          openings.each do |op|
            is_door = (op['kind'] == 'door')
            default_h = is_door ? 2100 : 1200
            op_w = (op['width'] || 900).to_f * to_inch
            op_h = (op['height'] || default_h).to_f * to_inch
            sill_h = (op['sillHeight'] || 0).to_f * to_inch
            header_h = [wall_h, sill_h + op_h].min

            center_dist = (op['offset'] || (wall_len / 2.0)).to_f * to_inch
            start_dist = [0.0, center_dist - op_w / 2.0].max
            end_dist = [wall_len, center_dist + op_w / 2.0].min

            if end_dist > start_dist + 0.5
              cuts << {
                start: start_dist,
                end: end_dist,
                width: end_dist - start_dist,
                center_dist: center_dist,
                sill: sill_h,
                header: header_h,
                height: op_h,
                is_door: (is_door || sill_h <= 100.mm),
                opening: op
              }
            end
          end

          cuts.sort_by! { |c| c[:start] }

          # -------------------------------------------------------------
          # 1. SINGLE CONTINUOUS TOP FACE (Span 0 to L, ZERO TOP SEAMS!)
          # -------------------------------------------------------------
          t_p1 = Geom::Point3d.new(x1 - nX * half_t, y1 - nY * half_t, wall_h)
          t_p2 = Geom::Point3d.new(x1 + uX * wall_len - nX * half_t, y1 + uY * wall_len - nY * half_t, wall_h)
          t_p3 = Geom::Point3d.new(x1 + uX * wall_len + nX * half_t, y1 + uY * wall_len + nY * half_t, wall_h)
          t_p4 = Geom::Point3d.new(x1 + nX * half_t, y1 + nY * half_t, wall_h)
          safe_add_face(w_ents, [t_p1, t_p2, t_p3, t_p4]) # Top Face

          # -------------------------------------------------------------
          # 2. END CAPS (Only if not connected to another wall)
          # -------------------------------------------------------------
          unless connections[w_idx][:start]
            c_s1 = Geom::Point3d.new(x1 - nX * half_t, y1 - nY * half_t, 0)
            c_s2 = Geom::Point3d.new(x1 + nX * half_t, y1 + nY * half_t, 0)
            c_s3 = Geom::Point3d.new(x1 + nX * half_t, y1 + nY * half_t, wall_h)
            c_s4 = Geom::Point3d.new(x1 - nX * half_t, y1 - nY * half_t, wall_h)
            safe_add_face(w_ents, [c_s1, c_s2, c_s3, c_s4]) # Start Cap
          end

          unless connections[w_idx][:end]
            c_e1 = Geom::Point3d.new(x1 + uX * wall_len - nX * half_t, y1 + uY * wall_len - nY * half_t, 0)
            c_e2 = Geom::Point3d.new(x1 + uX * wall_len - nX * half_t, y1 + uY * wall_len - nY * half_t, wall_h)
            c_e3 = Geom::Point3d.new(x1 + uX * wall_len + nX * half_t, y1 + uY * wall_len + nY * half_t, wall_h)
            c_e4 = Geom::Point3d.new(x1 + uX * wall_len + nX * half_t, y1 + uY * wall_len + nY * half_t, 0)
            safe_add_face(w_ents, [c_e1, c_e2, c_e3, c_e4]) # End Cap
          end

          # -------------------------------------------------------------
          # 3. SINGLE CONTINUOUS FRONT & BACK FACES (ZERO VERTICAL SPLIT LINES!)
          # -------------------------------------------------------------
          # Doors form step notches in the outer boundary contour
          # Windows are cut cleanly as inner holes
          door_cuts = cuts.select { |c| c[:is_door] }
          win_cuts = cuts.reject { |c| c[:is_door] }

          # Build Front Perimeter Polyline (-N side)
          front_pts = []
          back_pts = []

          # Trace baseline from 0 to L stepping over doors
          cur_s = 0.0
          door_cuts.each do |dc|
            if dc[:start] > cur_s + 0.1
              front_pts << Geom::Point3d.new(x1 + uX * cur_s - nX * half_t, y1 + uY * cur_s - nY * half_t, 0)
              front_pts << Geom::Point3d.new(x1 + uX * dc[:start] - nX * half_t, y1 + uY * dc[:start] - nY * half_t, 0)
              
              back_pts << Geom::Point3d.new(x1 + uX * cur_s + nX * half_t, y1 + uY * cur_s + nY * half_t, 0)
              back_pts << Geom::Point3d.new(x1 + uX * dc[:start] + nX * half_t, y1 + uY * dc[:start] + nY * half_t, 0)
            end
            # Door step up to header
            front_pts << Geom::Point3d.new(x1 + uX * dc[:start] - nX * half_t, y1 + uY * dc[:start] - nY * half_t, dc[:header])
            front_pts << Geom::Point3d.new(x1 + uX * dc[:end] - nX * half_t, y1 + uY * dc[:end] - nY * half_t, dc[:header])

            back_pts << Geom::Point3d.new(x1 + uX * dc[:start] + nX * half_t, y1 + uY * dc[:start] + nY * half_t, dc[:header])
            back_pts << Geom::Point3d.new(x1 + uX * dc[:end] + nX * half_t, y1 + uY * dc[:end] + nY * half_t, dc[:header])

            cur_s = dc[:end]
          end

          # Finish baseline to L
          if wall_len > cur_s + 0.1
            front_pts << Geom::Point3d.new(x1 + uX * cur_s - nX * half_t, y1 + uY * cur_s - nY * half_t, 0)
            front_pts << Geom::Point3d.new(x1 + uX * wall_len - nX * half_t, y1 + uY * wall_len - nY * half_t, 0)

            back_pts << Geom::Point3d.new(x1 + uX * cur_s + nX * half_t, y1 + uY * cur_s + nY * half_t, 0)
            back_pts << Geom::Point3d.new(x1 + uX * wall_len + nX * half_t, y1 + uY * wall_len + nY * half_t, 0)
          end

          # Top corners to close outer contour
          front_pts << Geom::Point3d.new(x1 + uX * wall_len - nX * half_t, y1 + uY * wall_len - nY * half_t, wall_h)
          front_pts << Geom::Point3d.new(x1 - nX * half_t, y1 - nY * half_t, wall_h)

          back_pts << Geom::Point3d.new(x1 + uX * wall_len + nX * half_t, y1 + uY * wall_len + nY * half_t, wall_h)
          back_pts << Geom::Point3d.new(x1 + nX * half_t, y1 + nY * half_t, wall_h)

          # Clean duplicates
          clean_front = deduplicate_loop(front_pts)
          clean_back = deduplicate_loop(back_pts)

          # Create the single continuous front & back faces
          f_face = safe_add_face(w_ents, clean_front)
          b_face = safe_add_face(w_ents, clean_back.reverse)

          # Cut window opening holes inside the front and back faces
          win_cuts.each do |wc|
            ws_d = wc[:start]
            we_d = wc[:end]
            wsill = wc[:sill]
            whead = wc[:header]

            # Front window hole face
            wf1 = Geom::Point3d.new(x1 + uX * ws_d - nX * half_t, y1 + uY * ws_d - nY * half_t, wsill)
            wf2 = Geom::Point3d.new(x1 + uX * we_d - nX * half_t, y1 + uY * we_d - nY * half_t, wsill)
            wf3 = Geom::Point3d.new(x1 + uX * we_d - nX * half_t, y1 + uY * we_d - nY * half_t, whead)
            wf4 = Geom::Point3d.new(x1 + uX * ws_d - nX * half_t, y1 + uY * ws_d - nY * half_t, whead)
            
            hole_f = safe_add_face(w_ents, [wf1, wf2, wf3, wf4])
            hole_f.erase! if hole_f && hole_f.valid?

            # Back window hole face
            wb1 = Geom::Point3d.new(x1 + uX * ws_d + nX * half_t, y1 + uY * ws_d + nY * half_t, wsill)
            wb2 = Geom::Point3d.new(x1 + uX * we_d + nX * half_t, y1 + uY * we_d + nY * half_t, wsill)
            wb3 = Geom::Point3d.new(x1 + uX * we_d + nX * half_t, y1 + uY * we_d + nY * half_t, whead)
            wb4 = Geom::Point3d.new(x1 + uX * ws_d + nX * half_t, y1 + uY * ws_d + nY * half_t, whead)

            hole_b = safe_add_face(w_ents, [wb1, wb2, wb3, wb4])
            hole_b.erase! if hole_b && hole_b.valid?
          end

          # -------------------------------------------------------------
          # 4. BASE FACES AT Z = 0 (Under solid sections)
          # -------------------------------------------------------------
          cur_base_s = 0.0
          door_cuts.each do |dc|
            if dc[:start] > cur_base_s + 0.1
              bp1 = Geom::Point3d.new(x1 + uX * cur_base_s - nX * half_t, y1 + uY * cur_base_s - nY * half_t, 0)
              bp2 = Geom::Point3d.new(x1 + uX * cur_base_s + nX * half_t, y1 + uY * cur_base_s + nY * half_t, 0)
              bp3 = Geom::Point3d.new(x1 + uX * dc[:start] + nX * half_t, y1 + uY * dc[:start] + nY * half_t, 0)
              bp4 = Geom::Point3d.new(x1 + uX * dc[:start] - nX * half_t, y1 + uY * dc[:start] - nY * half_t, 0)
              safe_add_face(w_ents, [bp1, bp2, bp3, bp4])
            end
            cur_base_s = dc[:end]
          end
          if wall_len > cur_base_s + 0.1
            bp1 = Geom::Point3d.new(x1 + uX * cur_base_s - nX * half_t, y1 + uY * cur_base_s - nY * half_t, 0)
            bp2 = Geom::Point3d.new(x1 + uX * cur_base_s + nX * half_t, y1 + uY * cur_base_s + nY * half_t, 0)
            bp3 = Geom::Point3d.new(x1 + uX * wall_len + nX * half_t, y1 + uY * wall_len + nY * half_t, 0)
            bp4 = Geom::Point3d.new(x1 + uX * wall_len - nX * half_t, y1 + uY * wall_len - nY * half_t, 0)
            safe_add_face(w_ents, [bp1, bp2, bp3, bp4])
          end

          # -------------------------------------------------------------
          # 5. OPENING POCKET FACES (Jambs, Soffits, Sills) & 3D ASSEMBLIES
          # -------------------------------------------------------------
          cuts.each do |cut|
            s_d = cut[:start]
            e_d = cut[:end]
            sill_z = cut[:sill]
            head_z = cut[:header]

            # Left Jamb Face
            jl1 = Geom::Point3d.new(x1 + uX * s_d - nX * half_t, y1 + uY * s_d - nY * half_t, sill_z)
            jl2 = Geom::Point3d.new(x1 + uX * s_d - nX * half_t, y1 + uY * s_d - nY * half_t, head_z)
            jl3 = Geom::Point3d.new(x1 + uX * s_d + nX * half_t, y1 + uY * s_d + nY * half_t, head_z)
            jl4 = Geom::Point3d.new(x1 + uX * s_d + nX * half_t, y1 + uY * s_d + nY * half_t, sill_z)
            safe_add_face(w_ents, [jl1, jl2, jl3, jl4])

            # Right Jamb Face
            jr1 = Geom::Point3d.new(x1 + uX * e_d - nX * half_t, y1 + uY * e_d - nY * half_t, sill_z)
            jr2 = Geom::Point3d.new(x1 + uX * e_d + nX * half_t, y1 + uY * e_d + nY * half_t, sill_z)
            jr3 = Geom::Point3d.new(x1 + uX * e_d + nX * half_t, y1 + uY * e_d + nY * half_t, head_z)
            jr4 = Geom::Point3d.new(x1 + uX * e_d - nX * half_t, y1 + uY * e_d - nY * half_t, head_z)
            safe_add_face(w_ents, [jr1, jr2, jr3, jr4])

            # Top Soffit Face
            sof1 = Geom::Point3d.new(x1 + uX * s_d - nX * half_t, y1 + uY * s_d - nY * half_t, head_z)
            sof2 = Geom::Point3d.new(x1 + uX * e_d - nX * half_t, y1 + uY * e_d - nY * half_t, head_z)
            sof3 = Geom::Point3d.new(x1 + uX * e_d + nX * half_t, y1 + uY * e_d + nY * half_t, head_z)
            sof4 = Geom::Point3d.new(x1 + uX * s_d + nX * half_t, y1 + uY * s_d + nY * half_t, head_z)
            safe_add_face(w_ents, [sof1, sof2, sof3, sof4])

            # Window Sill Cap Face (if window)
            if sill_z > 1.0
              sc1 = Geom::Point3d.new(x1 + uX * s_d - nX * half_t, y1 + uY * s_d - nY * half_t, sill_z)
              sc2 = Geom::Point3d.new(x1 + uX * s_d + nX * half_t, y1 + uY * s_d + nY * half_t, sill_z)
              sc3 = Geom::Point3d.new(x1 + uX * e_d + nX * half_t, y1 + uY * e_d + nY * half_t, sill_z)
              sc4 = Geom::Point3d.new(x1 + uX * e_d - nX * half_t, y1 + uY * e_d - nY * half_t, sill_z)
              safe_add_face(w_ents, [sc1, sc2, sc3, sc4])
            end

            # Build 3D Frame & Leaf / Glass Assembly
            op_data = cut[:opening]
            is_door = cut[:is_door]
            op_cx = x1 + uX * cut[:center_dist]
            op_cy = y1 + uY * cut[:center_dist]
            
            build_opening_component(w_ents, op_cx, op_cy, uX, uY, nX, nY, cut[:width], thickness, cut[:sill], cut[:height], is_door, is_door ? door_layer : glaz_layer)
          end
        end
      end

      def deduplicate_loop(pts)
        res = []
        pts.each do |p|
          if res.empty? || res.last.distance(p) > 0.05
            res << p
          end
        end
        if res.length >= 3 && res.first.distance(res.last) < 0.05
          res.pop
        end
        res
      end

      # Safely creates a face from point array
      def safe_add_face(entities, points)
        return nil if points.length < 3
        points.each_with_index do |pt, i|
          next_pt = points[(i + 1) % points.length]
          return nil if pt.distance(next_pt) < 0.01
        end
        begin
          entities.add_face(points)
        rescue => e
          nil
        end
      end

      # Automatically soft-merges coplanar seam edges so wall surfaces are 100% smooth & seamless
      def clean_wall_joint_seams(root_group)
        traverse_edges(root_group.entities) do |edge|
          next unless edge.valid? && edge.faces.length == 2
          f1 = edge.faces[0]
          f2 = edge.faces[1]
          if f1.normal.samedirection?(f2.normal)
            edge.soft = true
            edge.smooth = true
            edge.hidden = true
          end
        end
      end

      def traverse_edges(entities, &block)
        entities.each do |e|
          if e.is_a?(Sketchup::Edge)
            yield(e)
          elsif e.is_a?(Sketchup::Group)
            traverse_edges(e.entities, &block)
          elsif e.is_a?(Sketchup::ComponentInstance)
            traverse_edges(e.definition.entities, &block)
          end
        end
      end

      # Builds a clean 3D frame and leaf/glass component inside the opening pocket
      def build_opening_component(entities, cx, cy, uX, uY, nX, nY, width, depth, base_z, height, is_door, layer)
        w_val = width.to_f
        d_val = depth.to_f
        h_val = height.to_f
        b_z = base_z.to_f

        return if w_val <= 0.5 || h_val <= 0.5 || d_val <= 0.5

        group = entities.add_group
        group.name = is_door ? 'Door Assembly' : 'Window Assembly'
        group.layer = layer if layer
        g_ents = group.entities

        frame_thk = [50.mm, w_val * 0.1].min
        hw = w_val / 2.0

        begin
          if is_door
            # Left Jamb
            create_box(g_ents, cx - uX * hw, cy - uY * hw, uX, uY, nX, nY, frame_thk, d_val, b_z, h_val, layer, 'Jamb_Left')
            # Right Jamb
            create_box(g_ents, cx + uX * (hw - frame_thk), cy + uY * (hw - frame_thk), uX, uY, nX, nY, frame_thk, d_val, b_z, h_val, layer, 'Jamb_Right')
            # Top Header
            create_box(g_ents, cx - uX * hw, cy - uY * hw, uX, uY, nX, nY, w_val, d_val, b_z + h_val - frame_thk, frame_thk, layer, 'Header')
            # Door Leaf
            leaf_thk = 40.mm
            if w_val > 2 * frame_thk + 1.0 && h_val > frame_thk + 1.0
              create_box(g_ents, cx - uX * (hw - frame_thk), cy - uY * (hw - frame_thk), uX, uY, nX, nY, w_val - 2 * frame_thk, leaf_thk, b_z, h_val - frame_thk, layer, 'Door_Leaf')
            end
          else
            # Window Frame Outer Box
            create_box(g_ents, cx - uX * hw, cy - uY * hw, uX, uY, nX, nY, frame_thk, d_val, b_z, h_val, layer, 'Jamb_Left')
            create_box(g_ents, cx + uX * (hw - frame_thk), cy + uY * (hw - frame_thk), uX, uY, nX, nY, frame_thk, d_val, b_z, h_val, layer, 'Jamb_Right')
            create_box(g_ents, cx - uX * hw, cy - uY * hw, uX, uY, nX, nY, w_val, d_val, b_z, frame_thk, layer, 'Sill_Frame')
            create_box(g_ents, cx - uX * hw, cy - uY * hw, uX, uY, nX, nY, w_val, d_val, b_z + h_val - frame_thk, frame_thk, layer, 'Header_Frame')
            
            # Glass Pane
            glass_thk = 12.mm
            glass_w = w_val - 2 * frame_thk
            glass_h = h_val - 2 * frame_thk
            if glass_w > 1.0 && glass_h > 1.0
              glaz_layer = @layers['A-GLAZ'] || layer
              create_box(g_ents, cx - uX * (hw - frame_thk), cy - uY * (hw - frame_thk), uX, uY, nX, nY, glass_w, glass_thk, b_z + frame_thk, glass_h, glaz_layer, 'Glass_Pane')
            end
          end
        rescue => e
          puts "Warning: Could not build opening component: #{e.message}"
        end
      end

      # Creates a 3D box starting at (start_x, start_y) at base_z with length along u, width along n, and height along z
      def create_box(entities, start_x, start_y, uX, uY, nX, nY, length, width, base_z, height, layer = nil, name = nil)
        len = length.to_f
        wid = width.to_f
        h_val = height.to_f
        return if len <= 0.05 || wid <= 0.05 || h_val <= 0.05

        half_w = wid / 2.0
        b_z = base_z.to_f

        p1 = Geom::Point3d.new(start_x - nX * half_w, start_y - nY * half_w, b_z)
        p2 = Geom::Point3d.new(start_x + uX * len - nX * half_w, start_y + uY * len - nY * half_w, b_z)
        p3 = Geom::Point3d.new(start_x + uX * len + nX * half_w, start_y + uY * len + nY * half_w, b_z)
        p4 = Geom::Point3d.new(start_x + nX * half_w, start_y + nY * half_w, b_z)

        create_solid_box(entities, p1, p2, p3, p4, h_val, layer, name)
      end

      # Robust 6-Face Solid Box Generator (zero boolean / zero pushpull BugSplat guarantee)
      def create_solid_box(entities, p1, p2, p3, p4, height, layer = nil, name = nil)
        h_val = height.to_f
        return if h_val <= 0.01
        return if p1.distance(p2) < 0.01 || p2.distance(p3) < 0.01

        grp = entities.add_group
        grp.name = name if name
        grp.layer = layer if layer
        g_ents = grp.entities

        hz = Geom::Vector3d.new(0, 0, h_val)
        t1 = p1.offset(hz)
        t2 = p2.offset(hz)
        t3 = p3.offset(hz)
        t4 = p4.offset(hz)

        begin
          g_ents.add_face([p1, p4, p3, p2]) # Bottom face (-Z)
          g_ents.add_face([t1, t2, t3, t4]) # Top face (+Z)
          g_ents.add_face([p1, p2, t2, t1]) # Front face
          g_ents.add_face([p2, p3, t3, t2]) # Right face
          g_ents.add_face([p3, p4, t4, t3]) # Back face
          g_ents.add_face([p4, p1, t1, t4]) # Left face
        rescue => e
          begin
            face = g_ents.add_face([p1, p2, p3, p4])
            if face && face.valid?
              face.reverse! if face.normal.z < 0
              face.pushpull(h_val)
            end
          rescue => e2
            puts "Warning: Could not create box: #{e2.message}"
          end
        end
        grp
      end
    end
  end
end
