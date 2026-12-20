const fs = require('fs');
const path = require('path');

const pluginDir = path.join(__dirname, '..', 'public', 'plugins');
if (!fs.existsSync(pluginDir)) {
  fs.mkdirSync(pluginDir, { recursive: true });
}

const plugins = [
  {
    filename: 'architecture-studio.npi',
    data: {
      id: 'architecture-studio',
      name: 'Architecture Studio',
      version: '1.0.0',
      author: 'Narra CAD Core Team',
      category: 'architecture',
      description: 'Parametric walls, doors, windows, stairs, roofs, ceilings, room tags & automated area schedules.',
      primaryCmd: 'WALL',
      ribbonTab: 'Architecture',
      railCat: 'arch',
      iconSvg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h2v3H9zm4 0h2v3h-2zm-4 5h2v3H9zm4 0h2v3h-2z"/></svg>',
      commands: [
        { name: 'WALL', description: 'Draw parametric multi-layer wall' },
        { name: 'AUTOWALL', description: 'Auto-trace walls from CAD centerlines' },
        { name: 'DOOR', description: 'Insert parametric swing door' },
        { name: 'WINDOW', description: 'Insert parametric architectural window' },
        { name: 'STAIR', description: 'Generate parametric architectural staircase' },
        { name: 'ROOF', description: 'Generate gable or hip roof geometry' },
        { name: 'ROOMTAG', description: 'Insert annotative room name & area badge' },
        { name: 'ARCHSCHEDULE', description: 'Calculate automated room area takeoff schedule' }
      ],
      tools: [
        { name: 'Wall', cmdName: 'WALL', tooltip: 'Parametric Wall (WALL)' },
        { name: 'Door', cmdName: 'DOOR', tooltip: 'Insert Door (DOOR)' },
        { name: 'Window', cmdName: 'WINDOW', tooltip: 'Insert Window (WINDOW)' },
        { name: 'Stair', cmdName: 'STAIR', tooltip: 'Parametric Stair (STAIR)' }
      ],
      code: "Plinth.log('Architecture Studio initialized. Parametric tools and schedules active.');"
    }
  },
  {
    filename: 'structural-studio.npi',
    data: {
      id: 'structural-studio',
      name: 'Structural Studio',
      version: '1.0.0',
      author: 'Narra CAD Core Team',
      category: 'structural',
      description: 'Parametric beams, structural columns, foundation footings, trusses, rebar detailing & grid matrices.',
      primaryCmd: 'BEAM',
      ribbonTab: 'Structural',
      railCat: 'struct',
      iconSvg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>',
      commands: [
        { name: 'BEAM', description: 'Draw parametric structural beam' },
        { name: 'COLUMN', description: 'Place reinforced concrete / steel column' },
        { name: 'FOOTING', description: 'Place structural isolated/strip footing' },
        { name: 'TRUSS', description: 'Generate parametric roof/bridge truss' },
        { name: 'REBAR', description: 'Draw structural reinforcement bar detailing' }
      ],
      tools: [
        { name: 'Beam', cmdName: 'BEAM', tooltip: 'Parametric Beam (BEAM)' },
        { name: 'Column', cmdName: 'COLUMN', tooltip: 'Structural Column (COLUMN)' },
        { name: 'Footing', cmdName: 'FOOTING', tooltip: 'Isolated Footing (FOOTING)' },
        { name: 'Truss', cmdName: 'TRUSS', tooltip: 'Parametric Truss (TRUSS)' }
      ],
      code: "Plinth.log('Structural Studio initialized. Framing and foundation tools active.');"
    }
  },
  {
    filename: 'mep-engineering.npi',
    data: {
      id: 'mep-engineering',
      name: 'MEP Engineering Studio',
      version: '1.0.0',
      author: 'Narra CAD Core Team',
      category: 'mep',
      description: 'HVAC ducting & sizing runs, fire sprinkler matrix, plumbing piping networks & electrical distribution panels.',
      primaryCmd: 'DUCT',
      ribbonTab: 'MEP',
      railCat: 'mep',
      iconSvg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 12h16M12 4v16M8 8l8 8M16 8l-8 8"/></svg>',
      commands: [
        { name: 'DUCT', description: 'Draw HVAC rectangular/round supply & return ducting' },
        { name: 'PIPE', description: 'Draw plumbing cold/hot water & sanitary piping' },
        { name: 'SPRINKLER', description: 'Generate NFPA-compliant fire sprinkler distribution grid' },
        { name: 'ELECTRICALPANEL', description: 'Place main electrical switchboard and circuit panels' }
      ],
      tools: [
        { name: 'Duct', cmdName: 'DUCT', tooltip: 'HVAC Duct (DUCT)' },
        { name: 'Pipe', cmdName: 'PIPE', tooltip: 'Plumbing Pipe (PIPE)' },
        { name: 'Sprinkler', cmdName: 'SPRINKLER', tooltip: 'Fire Sprinkler (SPRINKLER)' }
      ],
      code: "Plinth.log('MEP Engineering Studio initialized. Mechanical, electrical & plumbing active.');"
    }
  },
  {
    filename: 'site-landscape.npi',
    data: {
      id: 'site-landscape',
      name: 'Site & Landscape Studio',
      version: '1.0.0',
      author: 'Narra CAD Core Team',
      category: 'site',
      description: 'Plan-view architectural trees, planting beds, hardscape, lot boundary survey studio, metes & bounds & true north arrows.',
      primaryCmd: 'TREE',
      ribbonTab: 'Site',
      railCat: 'site',
      iconSvg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="10" r="7"/><path d="M12 17v5M9 22h6"/></svg>',
      commands: [
        { name: 'TREE', description: 'Place architectural vector landscape tree with custom canopy radius' },
        { name: 'LOTSURVEY', description: 'Open Lot Boundary Survey studio (Metes & Bounds input)' },
        { name: 'NORTHARROW', description: 'Place standard true architectural north direction arrow' }
      ],
      tools: [
        { name: 'Tree', cmdName: 'TREE', tooltip: 'Landscape Tree (TREE)' },
        { name: 'Lot Survey', cmdName: 'LOTSURVEY', tooltip: 'Lot Boundary Survey (LOTSURVEY)' },
        { name: 'North Arrow', cmdName: 'NORTHARROW', tooltip: 'North Arrow (NORTHARROW)' }
      ],
      code: "Plinth.log('Site & Landscape Studio initialized. Surveying & landscape tools active.');"
    }
  },
  {
    filename: 'presenter-studio.npi',
    data: {
      id: 'presenter-studio',
      name: 'Presenter & Portfolio Studio',
      version: '1.0.0',
      author: 'Narra CAD Core Team',
      category: 'presenter',
      description: 'Presentation cards, pill badges, hexagons, vector drop shadows, media asset tray & portfolio board alignment.',
      primaryCmd: 'PRESENTER',
      ribbonTab: 'Presenter',
      railCat: 'presenter',
      iconSvg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
      commands: [
        { name: 'PRESENTER', description: 'Switch to Presenter & Portfolio Ribbon Studio' },
        { name: 'MEDIATRAY', description: 'Open Left Rail Media & High-Res Image Asset Tray' },
        { name: 'UPLOADMEDIA', description: 'Insert image or vector presentation card onto sheet' }
      ],
      tools: [
        { name: 'Presenter Suite', cmdName: 'PRESENTER', tooltip: 'Presenter Ribbon Suite' },
        { name: 'Media Tray', cmdName: 'MEDIATRAY', tooltip: 'Open Media Tray' }
      ],
      code: "Plinth.log('Presenter & Portfolio Studio initialized. Board layout tools active.');"
    }
  },
  {
    filename: 'ai-architecture-studio.npi',
    data: {
      id: 'ai-architecture-studio',
      name: 'AI Architecture Studio',
      version: '2.4.0',
      author: 'Narra CAD Core Team',
      category: 'ai',
      description: 'Generative floor plan synthesizer, automated dimensioning, floor textures & Model Context Protocol (MCP) schema engine.',
      primaryCmd: 'AISTUDIO',
      ribbonTab: 'AIStudio',
      railCat: 'ai',
      iconSvg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8L12 2z"/><path d="M19 3l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3z"/></svg>',
      commands: [
        { name: 'AISTUDIO', description: 'Open AI Generative Architecture Studio' },
        { name: 'AIPLAN_BUNGALOW', description: 'Generate 120m² 3-Bedroom Single-Story Bungalow' },
        { name: 'AIPLAN_VILLA', description: 'Generate 240m² Luxury Two-Story Modern Villa' },
        { name: 'AIPLAN_URBAN', description: 'Generate Compact 80m² Urban Narrow-Lot Home' },
        { name: 'AUTODIM', description: 'Auto-generate exterior and interior architectural dimension strings' },
        { name: 'AUTOFLOOR', description: 'Auto-fill room polygons with architectural hatch & wood textures' },
        { name: 'MCPSCHEMA', description: 'Open Model Context Protocol JSON schema generator' }
      ],
      tools: [
        { name: 'AI Studio', cmdName: 'AISTUDIO', tooltip: 'AI Generative Architecture Studio' },
        { name: 'Auto-Dim', cmdName: 'AUTODIM', tooltip: 'Auto Dimension Floor Plan' },
        { name: 'Auto-Floor', cmdName: 'AUTOFLOOR', tooltip: 'Auto Generate Floor Textures' }
      ],
      code: "Plinth.log('AI Architecture Studio initialized. Generative floor plan synthesizer active.');"
    }
  },
  {
    filename: 'sample-starter-plugin.npi',
    data: {
      id: 'community-grid-helper',
      name: 'Community Grid & Marker Helper',
      version: '1.0.0',
      author: 'Community Developer',
      category: 'drafting',
      description: 'Starter community plugin demonstrating Plinth API extension: custom command and dynamic tool button.',
      primaryCmd: 'GRIDMARK',
      iconSvg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
      commands: [
        { name: 'GRIDMARK', description: 'Draws a crosshair verification marker at the canvas center' }
      ],
      tools: [
        { name: 'Grid Mark', cmdName: 'GRIDMARK', tooltip: 'Insert Grid Marker (GRIDMARK)' }
      ],
      code: "Plinth.registerCommand('GRIDMARK', function() {\n  Plinth.log('GRIDMARK command triggered! Marking origin point.');\n  var marker1 = { type: 'LINE', p1: { x: -500, y: 0 }, p2: { x: 500, y: 0 }, color: '#38bdf8', lineWidth: 2 };\n  var marker2 = { type: 'LINE', p1: { x: 0, y: -500 }, p2: { x: 0, y: 500 }, color: '#38bdf8', lineWidth: 2 };\n  Plinth.addEntity(marker1);\n  Plinth.addEntity(marker2);\n  Plinth.log('Crosshair reference marker added at origin.');\n});\nPlinth.addToolButton(\n  '<svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 3v18M3 12h18\"/></svg>',\n  'Insert Grid Marker (GRIDMARK)',\n  'GRIDMARK'\n);\nPlinth.log('Sample Community Plugin active. Type GRIDMARK or click tool button.');"
    }
  }
];

plugins.forEach(p => {
  const filePath = path.join(pluginDir, p.filename);
  fs.writeFileSync(filePath, JSON.stringify(p.data, null, 2), 'utf8');
  console.log('Created plugin package:', filePath);
});
console.log('Successfully generated all ' + plugins.length + ' official .npi plugin packages.');
