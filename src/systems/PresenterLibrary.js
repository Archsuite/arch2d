import { Vec2 } from '../math/Vec2.js';
import { LineEntity, RectangleEntity, CircleEntity, ArcEntity, PolylineEntity, TextEntity, WipeoutEntity, PresentationShapeEntity, GroupEntity } from '../entities/Geometry.js';

/**
 * PresenterLibrary
 * Curated architectural and graphic design symbols for portfolios, moodboards, and presentation sheets.
 */
export class PresenterLibrary {
  static getCategories() {
    return [
      { id: 'stamps', name: 'Title Stamps & Badges' },
      { id: 'swatches', name: 'Material Swatches & Palettes' },
      { id: 'graphics', name: 'North Arrows & Scale Bars' },
      { id: 'silhouettes', name: 'Scale Figures & Foliage' },
      { id: 'callouts', name: 'Callout Cards & Accents' }
    ];
  }

  static getSymbols() {
    return [
      // 1. Title Stamps & Badges
      {
        id: 'title_stamp_editorial',
        name: 'Editorial Title Stamp',
        category: 'stamps',
        description: 'Modern architectural layout project title block stamp with metadata',
        width: 180,
        height: 60,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createTitleStamp(pos, scale, 'editorial');
        }
      },
      {
        id: 'title_stamp_minimal',
        name: 'Minimal Project Badge',
        category: 'stamps',
        description: 'Compact project identification card with sheet number',
        width: 140,
        height: 45,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createTitleStamp(pos, scale, 'minimal');
        }
      },
      {
        id: 'step_badge_01',
        name: 'Step Badge 01',
        category: 'stamps',
        description: 'Circular concept phase badge (01)',
        width: 40,
        height: 40,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createStepBadge(pos, scale, '01', 'CONCEPT');
        }
      },
      {
        id: 'step_badge_02',
        name: 'Step Badge 02',
        category: 'stamps',
        description: 'Circular concept phase badge (02)',
        width: 40,
        height: 40,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createStepBadge(pos, scale, '02', 'DEVELOP');
        }
      },
      {
        id: 'step_badge_03',
        name: 'Step Badge 03',
        category: 'stamps',
        description: 'Circular concept phase badge (03)',
        width: 40,
        height: 40,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createStepBadge(pos, scale, '03', 'DETAIL');
        }
      },
      {
        id: 'step_badge_04',
        name: 'Step Badge 04',
        category: 'stamps',
        description: 'Circular concept phase badge (04)',
        width: 40,
        height: 40,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createStepBadge(pos, scale, '04', 'FINAL');
        }
      },

      // 2. Material Swatches & Palettes
      {
        id: 'palette_5_dots',
        name: 'Color Palette 5-Dot Bar',
        category: 'swatches',
        description: 'Architectural moodboard color palette bar with hex tags',
        width: 160,
        height: 45,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createColorPaletteBar(pos, scale);
        }
      },
      {
        id: 'material_swatch_circle',
        name: 'Circular Material Tag',
        category: 'swatches',
        description: 'Circular material swatch frame with finish callout label',
        width: 50,
        height: 65,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createMaterialSwatchTag(pos, scale, 'circle');
        }
      },
      {
        id: 'material_swatch_hex',
        name: 'Hexagonal Finish Badge',
        category: 'swatches',
        description: 'Hexagonal material finish tag with specification text',
        width: 55,
        height: 70,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createMaterialSwatchTag(pos, scale, 'hexagon');
        }
      },

      // 3. North Arrows & Scale Bars
      {
        id: 'north_arrow_editorial',
        name: 'Editorial North Arrow',
        category: 'graphics',
        description: 'Clean architectural circle with minimal north pointer',
        width: 35,
        height: 35,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createNorthArrow(pos, scale, 'editorial');
        }
      },
      {
        id: 'north_arrow_minimal',
        name: 'Minimal Crosshair North',
        category: 'graphics',
        description: 'Ultra-clean crosshair north marker',
        width: 30,
        height: 30,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createNorthArrow(pos, scale, 'minimal');
        }
      },
      {
        id: 'graphic_scale_bar_100',
        name: 'Graphic Scale Bar (1:100)',
        category: 'graphics',
        description: 'Subdivided graphic scale bar (0 - 1m - 2m - 5m - 10m)',
        width: 140,
        height: 25,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createScaleBar(pos, scale, '1:100');
        }
      },
      {
        id: 'graphic_scale_bar_50',
        name: 'Graphic Scale Bar (1:50)',
        category: 'graphics',
        description: 'Subdivided graphic scale bar (0 - 0.5m - 1m - 2m - 5m)',
        width: 140,
        height: 25,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createScaleBar(pos, scale, '1:50');
        }
      },

      // 4. Scale Figures & Silhouettes
      {
        id: 'scale_figure_standing',
        name: 'Standing Person Silhouette',
        category: 'silhouettes',
        description: 'Architectural scale figure (Height ~1.75m)',
        width: 25,
        height: 60,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createPersonSilhouette(pos, scale, 'standing');
        }
      },
      {
        id: 'scale_figure_walking',
        name: 'Walking Person Silhouette',
        category: 'silhouettes',
        description: 'Architectural scale figure walking',
        width: 30,
        height: 60,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createPersonSilhouette(pos, scale, 'walking');
        }
      },
      {
        id: 'presentation_tree_minimal',
        name: 'Presentation Tree Silhouette',
        category: 'silhouettes',
        description: 'Minimal graphic canopy tree for elevations/sections',
        width: 60,
        height: 90,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createTreeSilhouette(pos, scale);
        }
      },

      // 5. Callout Cards & Accents
      {
        id: 'presentation_card_frame',
        name: 'Presentation Card Frame',
        category: 'callouts',
        description: 'Rounded presentation card with header bar and drop shadow',
        width: 160,
        height: 120,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createPresentationCard(pos, scale);
        }
      },
      {
        id: 'feature_callout_tag',
        name: 'Feature Callout Tag',
        category: 'callouts',
        description: 'Pointed keynote callout box with indicator line',
        width: 100,
        height: 40,
        createEntities: (pos = new Vec2(0, 0), scale = 1.0) => {
          return PresenterLibrary.createCalloutTag(pos, scale);
        }
      }
    ];
  }

  // --- Dynamic Symbol Constructors ---

  static createTitleStamp(pos, scale = 1.0, style = 'editorial') {
    const s = scale;
    const w = style === 'editorial' ? 180 * s : 140 * s;
    const h = style === 'editorial' ? 55 * s : 40 * s;

    const PresentationShapeEntity = window.PresentationShapeEntity;
    const TextEntity = window.TextEntity;
    const LineEntity = window.LineEntity;

    const entities = [];
    const p1 = new Vec2(pos.x, pos.y);
    const p2 = new Vec2(pos.x + w, pos.y - h);

    if (PresentationShapeEntity) {
      const frame = new PresentationShapeEntity({
        shapeType: 'round_rect',
        p1: p1,
        p2: p2,
        cornerRadius: 4 * s,
        fillColor: '#ffffff',
        fillOpacity: 0.95,
        showOutline: true,
        strokeColor: '#0f172a',
        strokeWidth: 1.5,
        dropShadow: true,
        layer: 'G-ANNO-TTLB'
      });
      entities.push(frame);
    }

    if (LineEntity) {
      const divY = pos.y - (style === 'editorial' ? 26 * s : 20 * s);
      const divLine = new LineEntity(
        new Vec2(pos.x + 8 * s, divY),
        new Vec2(pos.x + w - 8 * s, divY)
      );
      divLine.color = '#94a3b8';
      divLine.lineweight = 0.25;
      divLine.layer = 'G-ANNO-TTLB';
      entities.push(divLine);
    }

    if (TextEntity) {
      const title = new TextEntity(
        'RESIDENTIAL CONCEPT DESIGN',
        new Vec2(pos.x + 10 * s, pos.y - (style === 'editorial' ? 12 * s : 10 * s)),
        style === 'editorial' ? 4.2 * s : 3.5 * s
      );
      title.font = "'Space Grotesk', Inter, sans-serif";
      title.color = '#0f172a';
      title.layer = 'G-ANNO-TTLB';
      entities.push(title);

      const subtitle = new TextEntity(
        style === 'editorial' ? 'PRESENTATION PORTFOLIO • SHEET A-101 • 1:100' : 'CONCEPT MOODBOARD • 2026',
        new Vec2(pos.x + 10 * s, pos.y - (style === 'editorial' ? 38 * s : 28 * s)),
        style === 'editorial' ? 2.5 * s : 2.2 * s
      );
      subtitle.font = "Inter, sans-serif";
      subtitle.color = '#64748b';
      subtitle.layer = 'G-ANNO-TTLB';
      entities.push(subtitle);
    }

    return entities;
  }

  static createStepBadge(pos, scale = 1.0, stepNum = '01', labelText = 'PHASE') {
    const s = scale;
    const r = 16 * s;
    const PresentationShapeEntity = window.PresentationShapeEntity;
    const TextEntity = window.TextEntity;
    const entities = [];

    const center = new Vec2(pos.x + r, pos.y - r);
    if (PresentationShapeEntity) {
      const circle = new PresentationShapeEntity({
        shapeType: 'circle',
        center: center,
        radius: r,
        fillColor: '#0ea5e9',
        fillOpacity: 1.0,
        showOutline: true,
        strokeColor: '#ffffff',
        strokeWidth: 2.0,
        dropShadow: true,
        layer: 'A-ANNO-TAGS'
      });
      entities.push(circle);
    }

    if (TextEntity) {
      const numTxt = new TextEntity(stepNum, new Vec2(center.x - 5.5 * s, center.y + 3.5 * s), 7 * s);
      numTxt.font = "'Space Grotesk', sans-serif";
      numTxt.color = '#ffffff';
      numTxt.layer = 'A-ANNO-TAGS';
      entities.push(numTxt);

      const lbl = new TextEntity(labelText, new Vec2(center.x - 7 * s, center.y - 12 * s), 2.6 * s);
      lbl.font = "Inter, sans-serif";
      lbl.color = '#0f172a';
      lbl.layer = 'A-ANNO-TAGS';
      entities.push(lbl);
    }

    return entities;
  }

  static createColorPaletteBar(pos, scale = 1.0) {
    const s = scale;
    const colors = ['#f8fafc', '#cbd5e1', '#d8be9b', '#94a3b8', '#1e293b'];
    const hexNames = ['#F8FAFC', '#CBD5E1', '#D8BE9B', '#94A3B8', '#1E293B'];
    const r = 8 * s;
    const gap = 24 * s;

    const PresentationShapeEntity = window.PresentationShapeEntity;
    const TextEntity = window.TextEntity;
    const entities = [];

    // Background Card
    if (PresentationShapeEntity) {
      const card = new PresentationShapeEntity({
        shapeType: 'round_rect',
        p1: new Vec2(pos.x, pos.y),
        p2: new Vec2(pos.x + (colors.length * gap + 16 * s), pos.y - 42 * s),
        cornerRadius: 6 * s,
        fillColor: '#ffffff',
        fillOpacity: 0.95,
        showOutline: true,
        strokeColor: '#e2e8f0',
        strokeWidth: 1.0,
        dropShadow: true,
        layer: 'A-ANNO-NOTE'
      });
      entities.push(card);
    }

    // Palette Dots
    colors.forEach((col, idx) => {
      const cx = pos.x + 16 * s + idx * gap;
      const cy = pos.y - 16 * s;

      if (PresentationShapeEntity) {
        const dot = new PresentationShapeEntity({
          shapeType: 'circle',
          center: new Vec2(cx, cy),
          radius: r,
          fillColor: col,
          fillOpacity: 1.0,
          showOutline: true,
          strokeColor: '#64748b',
          strokeWidth: 1.0,
          layer: 'A-ANNO-NOTE'
        });
        entities.push(dot);
      }

      if (TextEntity) {
        const txt = new TextEntity(hexNames[idx], new Vec2(cx - 9 * s, cy - 14 * s), 2.0 * s);
        txt.font = "monospace";
        txt.color = '#64748b';
        txt.layer = 'A-ANNO-NOTE';
        entities.push(txt);
      }
    });

    return entities;
  }

  static createMaterialSwatchTag(pos, scale = 1.0, shapeType = 'circle') {
    const s = scale;
    const r = 18 * s;
    const PresentationShapeEntity = window.PresentationShapeEntity;
    const TextEntity = window.TextEntity;
    const entities = [];

    const center = new Vec2(pos.x + r, pos.y - r);
    if (PresentationShapeEntity) {
      const swatch = new PresentationShapeEntity({
        shapeType: shapeType === 'hexagon' ? 'hexagon' : 'circle',
        center: center,
        radius: r,
        fillColor: '#d8be9b',
        fillOpacity: 1.0,
        showOutline: true,
        strokeColor: '#0f172a',
        strokeWidth: 1.5,
        dropShadow: true,
        layer: 'A-ANNO-NOTE'
      });
      entities.push(swatch);
    }

    if (TextEntity) {
      const code = new TextEntity('MAT-01', new Vec2(center.x - 10 * s, center.y - 24 * s), 3.0 * s);
      code.font = "'Space Grotesk', sans-serif";
      code.color = '#0f172a';
      code.layer = 'A-ANNO-NOTE';
      entities.push(code);

      const title = new TextEntity('Natural Oak Finish', new Vec2(center.x - 14 * s, center.y - 29 * s), 2.4 * s);
      title.font = "Inter, sans-serif";
      title.color = '#64748b';
      title.layer = 'A-ANNO-NOTE';
      entities.push(title);
    }

    return entities;
  }

  static createNorthArrow(pos, scale = 1.0, style = 'editorial') {
    const s = scale;
    const r = 14 * s;
    const center = new Vec2(pos.x + r, pos.y - r);

    const CircleEntity = window.CircleEntity;
    const LineEntity = window.LineEntity;
    const TextEntity = window.TextEntity;
    const PolygonEntity = window.PolygonEntity;

    const entities = [];

    if (CircleEntity) {
      const rim = new CircleEntity(center, r, '#ffffff', 0.8, true);
      rim.color = '#0f172a';
      rim.lineweight = 0.35;
      rim.layer = 'A-ANNO-TAGS';
      entities.push(rim);
    }

    if (PolygonEntity) {
      // Half-filled North Pointer
      const halfArrow = new PolygonEntity(center, r * 0.7, 3, '#0f172a', 1.0, true);
      halfArrow.layer = 'A-ANNO-TAGS';
      entities.push(halfArrow);
    }

    if (TextEntity) {
      const nTxt = new TextEntity('N', new Vec2(center.x - 2.5 * s, center.y + r + 3 * s), 4.0 * s);
      nTxt.font = "'Space Grotesk', sans-serif";
      nTxt.color = '#0f172a';
      nTxt.layer = 'A-ANNO-TAGS';
      entities.push(nTxt);
    }

    return entities;
  }

  static createScaleBar(pos, scale = 1.0, scaleRatio = '1:100') {
    const s = scale;
    const segW = 20 * s;
    const h = 4 * s;
    const LineEntity = window.LineEntity;
    const RectangleEntity = window.RectangleEntity;
    const TextEntity = window.TextEntity;
    const entities = [];

    // Segments: 0 to 1m, 1m to 2m, 2m to 5m, 5m to 10m
    const fills = ['#0f172a', '#ffffff', '#0f172a', '#ffffff'];
    const labels = ['0', '1m', '2m', '5m', '10m'];

    fills.forEach((col, i) => {
      const x1 = pos.x + i * segW;
      const x2 = x1 + segW;
      const y1 = pos.y;
      const y2 = pos.y - h;

      if (RectangleEntity) {
        const seg = new RectangleEntity(new Vec2(x1, y1), new Vec2(x2, y2), col, 1.0, true);
        seg.color = '#0f172a';
        seg.lineweight = 0.25;
        seg.layer = 'A-ANNO-DIMS';
        entities.push(seg);
      }
    });

    if (TextEntity) {
      labels.forEach((lbl, i) => {
        const tx = pos.x + i * segW - (lbl.length * 1.5 * s);
        const ty = pos.y + 3 * s;
        const t = new TextEntity(lbl, new Vec2(tx, ty), 2.6 * s);
        t.font = "Inter, sans-serif";
        t.color = '#0f172a';
        t.layer = 'A-ANNO-DIMS';
        entities.push(t);
      });

      const ratioTxt = new TextEntity(`SCALE ${scaleRatio}`, new Vec2(pos.x + 25 * s, pos.y - 9 * s), 2.8 * s);
      ratioTxt.font = "'Space Grotesk', sans-serif";
      ratioTxt.color = '#64748b';
      ratioTxt.layer = 'A-ANNO-DIMS';
      entities.push(ratioTxt);
    }

    return entities;
  }

  static createPersonSilhouette(pos, scale = 1.0, pose = 'standing') {
    const s = scale;
    const h = 55 * s;
    const PresentationShapeEntity = window.PresentationShapeEntity;
    const CircleEntity = window.CircleEntity;
    const entities = [];

    // Minimal stylized architectural silhouette
    const headCenter = new Vec2(pos.x + 8 * s, pos.y - 6 * s);
    if (CircleEntity) {
      const head = new CircleEntity(headCenter, 4.5 * s, '#0f172a', 0.9, false);
      head.layer = 'A-FLOR-PATT';
      entities.push(head);
    }

    if (PresentationShapeEntity) {
      // Body pill
      const body = new PresentationShapeEntity({
        shapeType: 'pill',
        p1: new Vec2(pos.x + 2 * s, pos.y - 12 * s),
        p2: new Vec2(pos.x + 14 * s, pos.y - h),
        fillColor: '#0f172a',
        fillOpacity: 0.9,
        strokeColor: 'none',
        layer: 'A-FLOR-PATT'
      });
      entities.push(body);
    }

    return entities;
  }

  static createTreeSilhouette(pos, scale = 1.0) {
    const s = scale;
    const PresentationShapeEntity = window.PresentationShapeEntity;
    const LineEntity = window.LineEntity;
    const entities = [];

    // Canopy circle
    if (PresentationShapeEntity) {
      const canopy = new PresentationShapeEntity({
        shapeType: 'circle',
        center: new Vec2(pos.x + 25 * s, pos.y - 30 * s),
        radius: 22 * s,
        fillColor: '#10b981',
        fillOpacity: 0.35,
        showOutline: true,
        strokeColor: '#059669',
        strokeWidth: 1.5,
        strokeStyle: 'dashed',
        layer: 'L-PLNT-TREE'
      });
      entities.push(canopy);
    }

    // Trunk line
    if (LineEntity) {
      const trunk = new LineEntity(
        new Vec2(pos.x + 25 * s, pos.y - 30 * s),
        new Vec2(pos.x + 25 * s, pos.y - 75 * s)
      );
      trunk.color = '#334155';
      trunk.lineweight = 0.50;
      trunk.layer = 'L-PLNT-TREE';
      entities.push(trunk);
    }

    return entities;
  }

  static createPresentationCard(pos, scale = 1.0) {
    const s = scale;
    const w = 150 * s;
    const h = 100 * s;
    const PresentationShapeEntity = window.PresentationShapeEntity;
    const entities = [];

    if (PresentationShapeEntity) {
      const card = new PresentationShapeEntity({
        shapeType: 'card_frame',
        p1: new Vec2(pos.x, pos.y),
        p2: new Vec2(pos.x + w, pos.y - h),
        cornerRadius: 6 * s,
        fillColor: '#ffffff',
        fillOpacity: 0.98,
        showOutline: true,
        strokeColor: '#e2e8f0',
        strokeWidth: 1.2,
        dropShadow: true,
        captionText: 'Double-click or drag image here to populate frame',
        layer: 'G-ANNO-TTLB'
      });
      entities.push(card);
    }

    return entities;
  }

  static createCalloutTag(pos, scale = 1.0) {
    const s = scale;
    const w = 90 * s;
    const h = 32 * s;
    const PresentationShapeEntity = window.PresentationShapeEntity;
    const LineEntity = window.LineEntity;
    const TextEntity = window.TextEntity;
    const entities = [];

    if (PresentationShapeEntity) {
      const box = new PresentationShapeEntity({
        shapeType: 'round_rect',
        p1: new Vec2(pos.x, pos.y),
        p2: new Vec2(pos.x + w, pos.y - h),
        cornerRadius: 4 * s,
        fillColor: '#0f172a',
        fillOpacity: 0.95,
        showOutline: true,
        strokeColor: '#38bdf8',
        strokeWidth: 1.2,
        dropShadow: true,
        layer: 'A-ANNO-NOTE'
      });
      entities.push(box);
    }

    if (LineEntity) {
      const leader = new LineEntity(
        new Vec2(pos.x + w / 2, pos.y - h),
        new Vec2(pos.x + w / 2 - 15 * s, pos.y - h - 20 * s)
      );
      leader.color = '#38bdf8';
      leader.lineweight = 0.35;
      leader.layer = 'A-ANNO-NOTE';
      entities.push(leader);
    }

    if (TextEntity) {
      const title = new TextEntity('FEATURE DETAIL', new Vec2(pos.x + 8 * s, pos.y - 12 * s), 3.2 * s);
      title.font = "'Space Grotesk', sans-serif";
      title.color = '#38bdf8';
      title.layer = 'A-ANNO-NOTE';
      entities.push(title);

      const sub = new TextEntity('Custom Millwork Cladding', new Vec2(pos.x + 8 * s, pos.y - 22 * s), 2.2 * s);
      sub.font = "Inter, sans-serif";
      sub.color = '#94a3b8';
      sub.layer = 'A-ANNO-NOTE';
      entities.push(sub);
    }

    return entities;
  }
}

if (typeof window !== 'undefined') {
  window.PresenterLibrary = PresenterLibrary;
}
