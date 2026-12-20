# ==============================================================================
# ZyneCAD 3D Parametric Bridge for Trimble SketchUp
# 
# Description: Bidirectional CAD-to-3D Bridge between ZyneCAD and SketchUp.
#              - Generates extruded 3D walls with clean opening cuts for doors/windows.
#              - Exports 2D Orthographic Elevations & Section Cuts to ZyneCAD with CAD layers.
# Author:      David Paul Sales / ZyneCAD Team
# Version:     1.0.0
# Copyright:   Copyright (c) 2026 ZyneCAD. All rights reserved.
# ==============================================================================

require 'sketchup.rb'
require 'extensions.rb'

module ZyneCAD
  module Bridge
    EXTENSION_NAME    = 'ZyneCAD 3D Parametric Bridge'.freeze
    EXTENSION_VERSION = '1.0.0'.freeze

    # Register extension with SketchUp Extension Manager
    unless file_loaded?(__FILE__)
      extension = SketchupExtension.new(EXTENSION_NAME, File.join(File.dirname(__FILE__), 'zynecad_bridge', 'main'))
      extension.description = 'Bidirectional Parametric 3D Wall Generation with Clean Cuts & 2D Vector CAD Drawing Exporter for ZyneCAD.'
      extension.version     = EXTENSION_VERSION
      extension.creator     = 'ZyneCAD Team'
      extension.copyright   = '2026, ZyneCAD'

      Sketchup.register_extension(extension, true)
      file_loaded?(__FILE__)
    end
  end
end
