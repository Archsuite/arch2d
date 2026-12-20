# ==============================================================================
# ZyneCAD 3D Parametric Bridge — Main UI & Command Controller
# ==============================================================================

require 'sketchup.rb'
require 'json'
require_relative 'wall_builder'
require_relative 'section_exporter'
require_relative 'drawing_set_builder'

module ZyneCAD
  module Bridge
    class << self
      def import_plan_dialog
        chosen_file = UI.openpanel('Import ZyneCAD Floor Plan (.zyne3d / .json)', '', 'ZyneCAD Files (*.zyne3d;*.json)|*.zyne3d;*.json|All Files (*.*)|*.*||')
        return unless chosen_file && File.exist?(chosen_file)

        begin
          content = File.read(chosen_file, encoding: 'UTF-8')
          content = content.sub("\xEF\xBB\xBF", '') if content.start_with?("\xEF\xBB\xBF")
          data = JSON.parse(content)
          builder = WallBuilder.new(Sketchup.active_model)
          builder.build_from_data(data)
        rescue => e
          UI.messagebox("Failed to parse ZyneCAD file: #{e.message}\n#{e.backtrace.first(5).join("\n")}", MB_OK)
        end
      end

      def export_drawings_dialog
        prompts = ['Export View Direction:']
        defaults = ['Front Elevation']
        list = ['Front Elevation|Rear Elevation|Left Elevation|Right Elevation']

        input = UI.inputbox(prompts, defaults, list, 'Export 2D CAD Vector Drawing for ZyneCAD')
        return unless input

        view_choice = input[0].downcase
        view_sym = :front
        view_sym = :rear if view_choice.include?('rear')
        view_sym = :left if view_choice.include?('left')
        view_sym = :right if view_choice.include?('right')

        save_path = UI.savepanel('Save 2D Drawing for ZyneCAD (.zyne2d / .json)', '', "#{input[0].gsub(' ', '_')}.zyne2d")
        return unless save_path

        exporter = SectionExporter.new(Sketchup.active_model)
        exporter.export_to_file(save_path, { view: view_sym, title: input[0] })
      end

      def generate_drawing_set_dialog
        prompts = ['Sheet Paper Size:', 'Drawing Scale:']
        defaults = ['A3 (420 × 297 mm)', '1:100']
        list = ['A3 (420 × 297 mm)|A1 (841 × 594 mm)|A2 (594 × 420 mm)|Arch D (36 × 24 in)', '1:100|1:50|1:200']

        input = UI.inputbox(prompts, defaults, list, 'Generate 1-Click Construction Drawing Set')
        return unless input

        paper_choice = input[0].split(' ')[0] # 'A3', 'A1', etc.
        scale_choice = input[1] # '1:100', '1:50', etc.

        proj_title = Sketchup.active_model.title && !Sketchup.active_model.title.empty? ? Sketchup.active_model.title : 'Construction_Drawing_Set'
        default_name = "#{proj_title.gsub(/[^a-zA-Z0-9_-]/, '_')}.zynebook"

        save_path = UI.savepanel('Save Construction Drawing Set (.zynebook / .json)', '', default_name)
        return unless save_path

        builder = DrawingSetBuilder.new(Sketchup.active_model)
        builder.export_to_file(save_path, {
          paper_size: paper_choice,
          scale: scale_choice
        })
      end

      def show_help_dialog
        msg = %(ZyneCAD Construction Drawing Bridge v#{EXTENSION_VERSION}

1. Export 2D Floor Plan from ZyneCAD:
   - In ZyneCAD, click "SketchUp Bridge" -> "Export Floor Plan (.zyne3d)".
2. Build 3D Model in SketchUp:
   - In SketchUp, click "Import ZyneCAD Plan" to automatically generate seamless 3D walls with clean door & window cuts!
3. Generate 1-Click Construction Drawing Set:
   - Click "Generate Drawing Set" to automatically slice:
     • Ground Floor Plan (A-101)
     • 4 Facade Elevations (A-201)
     • Building Cross Sections (A-301)
     • Door & Window Schedules (A-601)
4. Open & Annotate in ZyneCAD:
   - Open the .zynebook file in ZyneCAD for fully formatted, scaled multi-sheet blueprints ready to dimension, annotate, and export to PDF!)
        UI.messagebox(msg, MB_OK)
      end
    end

    # Initialize Toolbar and Menus
    unless file_loaded?(__FILE__)
      # 1. Extensions Submenu
      menu = UI.menu('Plugins').add_submenu('ZyneCAD 3D Bridge')
      menu.add_item('Import ZyneCAD Plan (.zyne3d)...') { ZyneCAD::Bridge.import_plan_dialog }
      menu.add_item('Export 2D Single Elevation / Section...') { ZyneCAD::Bridge.export_drawings_dialog }
      menu.add_item('Generate Construction Drawing Set (.zynebook)...') { ZyneCAD::Bridge.generate_drawing_set_dialog }
      menu.add_separator
      menu.add_item('Bridge Workflow Guide...') { ZyneCAD::Bridge.show_help_dialog }

      # 2. Floating Toolbar
      tb = UI::Toolbar.new('ZyneCAD 3D Sync')
      icons_dir = File.join(__dir__, 'icons')

      # Command 1: Import Plan
      cmd_import = UI::Command.new('Import ZyneCAD Plan') { ZyneCAD::Bridge.import_plan_dialog }
      cmd_import.small_icon = File.join(icons_dir, 'import_16.png')
      cmd_import.large_icon = File.join(icons_dir, 'import_24.png')
      cmd_import.tooltip = 'Import ZyneCAD 2D Floor Plan & Extrude 3D Walls with Clean Cuts'
      cmd_import.status_bar_text = 'Select a .zyne3d or .json floor plan file from ZyneCAD'
      tb.add_item(cmd_import)

      # Command 2: 1-Click Drawing Set (Primary Action)
      cmd_set = UI::Command.new('Generate Drawing Set') { ZyneCAD::Bridge.generate_drawing_set_dialog }
      cmd_set.small_icon = File.join(icons_dir, 'set_16.png')
      cmd_set.large_icon = File.join(icons_dir, 'set_24.png')
      cmd_set.tooltip = '1-Click Generate Complete Construction Drawing Set (Plans, Elevations, Sections, Schedules)'
      cmd_set.status_bar_text = 'Export complete multi-sheet blueprint booklet (.zynebook) for ZyneCAD'
      tb.add_item(cmd_set)

      # Command 3: Export 2D Single View
      cmd_export = UI::Command.new('Export 2D CAD Drawings') { ZyneCAD::Bridge.export_drawings_dialog }
      cmd_export.small_icon = File.join(icons_dir, 'export_16.png')
      cmd_export.large_icon = File.join(icons_dir, 'export_24.png')
      cmd_export.tooltip = 'Export 2D Elevation / Section with Layers to ZyneCAD'
      cmd_export.status_bar_text = 'Generate 2D vector CAD drawing with layers for ZyneCAD Layouts'
      tb.add_item(cmd_export)

      # Command 4: Help
      cmd_help = UI::Command.new('Bridge Help') { ZyneCAD::Bridge.show_help_dialog }
      cmd_help.small_icon = File.join(icons_dir, 'help_16.png')
      cmd_help.large_icon = File.join(icons_dir, 'help_24.png')
      cmd_help.tooltip = 'ZyneCAD Bridge Workflow & Documentation'
      tb.add_item(cmd_help)

      tb.show if tb.get_last_state == TB_VISIBLE || tb.get_last_state == TB_NEVER_SHOWN

      file_loaded?(__FILE__)
    end
  end
end
