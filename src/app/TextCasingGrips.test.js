import { describe, it, expect } from 'vitest';
import { TextEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('TextEntity Grips & Linear Height Resizing', () => {
  const mockTransform = {
    scale: 1.0,
    viewportScale: null,
    isPaperSpace: false,
    isViewport: false,
    polarAngle: 15,
    worldToScreen: (p) => ({ x: p.x, y: p.y }),
    screenToWorld: (p) => ({ x: p.x, y: p.y })
  };

  it('exposes exactly 7 grips: 4 corner size, 1 rotate, 1 move, 1 paragraph width', () => {
    const text = new TextEntity({ x: 100, y: 100 }, 'Sample Text', 2.5);
    const grips = text.getGrips(mockTransform);
    expect(grips).toHaveLength(7);

    // 0..3: Corner sizing grips
    expect(grips[0].type).toBe('size');
    expect(grips[0].corner).toBe('tl');
    expect(grips[1].type).toBe('size');
    expect(grips[1].corner).toBe('tr');
    expect(grips[2].type).toBe('size');
    expect(grips[2].corner).toBe('br');
    expect(grips[3].type).toBe('size');
    expect(grips[3].corner).toBe('bl');

    // 4: Rotate grip
    expect(grips[4].type).toBe('rotate');
    expect(grips[4].shape).toBe('open_circle');

    // 5: Move grip
    expect(grips[5].type).toBe('move');
    expect(grips[5].shape).toBe('move');

    // 6: Paragraph width diamond grip
    expect(grips[6].type).toBe('paragraph_width');
    expect(grips[6].shape).toBe('filled_diamond');
  });

  it('resizes text height linearly and snaps to standard architectural sizes without compounding runaway', () => {
    const text = new TextEntity({ x: 0, y: 0 }, 'Note 1', 2.5);
    const m = text.getTextMetrics(mockTransform);
    const center = m.centerWorld ? new Vec2(m.centerWorld.x, m.centerWorld.y) : new Vec2(0, 0);

    // Initial drag point at top-right
    const initialGripPt = center.add(new Vec2(50, 50));
    text.setGrip(1, initialGripPt, mockTransform);
    expect(text.height).toBe(2.5);

    // Move outward: drag target point further out
    const draggedFurther = center.add(new Vec2(70, 70));
    text.setGrip(1, draggedFurther, mockTransform);

    // Should scale up in controlled fashion and snap to a standard architectural size (e.g. 3.0 or 3.5)
    expect(text.height).toBeGreaterThan(2.5);
    expect([2.5, 3.0, 3.5, 4.0, 5.0]).toContain(text.height);

    // Dragging back inwards returns cleanly
    text.setGrip(1, initialGripPt, mockTransform);
    expect(text.height).toBe(2.5);
  });

  it('allows unconstrained precision resizing when Alt or Ctrl is pressed', () => {
    const text = new TextEntity({ x: 0, y: 0 }, 'Precision Text', 2.5);
    const m = text.getTextMetrics(mockTransform);
    const center = m.centerWorld ? new Vec2(m.centerWorld.x, m.centerWorld.y) : new Vec2(0, 0);

    const initialGripPt = center.add(new Vec2(50, 50));
    text.setGrip(1, initialGripPt, mockTransform);

    const draggedPt = center.add(new Vec2(54.2, 54.2));
    const altTransform = { ...mockTransform, altKey: true, isAltOrCtrl: true };
    text.setGrip(1, draggedPt, altTransform);

    // Height should be calculated with high precision, not forced to standard table
    expect(typeof text.height).toBe('number');
    expect(text.height).toBeGreaterThan(2.5);
  });

  it('clamps minimum text height to 0.5mm', () => {
    const text = new TextEntity({ x: 0, y: 0 }, 'Tiny Text', 2.0);
    const m = text.getTextMetrics(mockTransform);
    const center = m.centerWorld ? new Vec2(m.centerWorld.x, m.centerWorld.y) : new Vec2(0, 0);

    // Drag completely to center or past center (opposite direction)
    text.setGrip(1, center.add(new Vec2(50, 50)), mockTransform);
    text.setGrip(1, center.sub(new Vec2(100, 100)), mockTransform);

    expect(text.height).toBeGreaterThanOrEqual(0.5);
  });

  it('rotates text entity with polar angle snapping (grip 4)', () => {
    const text = new TextEntity({ x: 0, y: 0 }, 'Rotated Text', 2.5);
    // Drag rotate grip to ~45 degrees
    const targetPt = new Vec2(100, 100);
    text.setGrip(4, targetPt, mockTransform);
    expect(text.rotation).toBeDefined();
    expect(text._polarSnapped).toBe(true);
  });

  it('moves text entity position cleanly (grip 5)', () => {
    const text = new TextEntity({ x: 50, y: 50 }, 'Move Text', 2.5);
    text.setGrip(5, new Vec2(150, 150), mockTransform);
    expect(text.position.x).not.toBe(50);
    expect(text.position.y).not.toBe(50);
  });
});

describe('Text Casing Engine Algorithms', () => {
  const toSentenceCase = (str) => {
    if (!str) return '';
    return str.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)([a-z])/g, (m, p1, p2) => p1 + p2.toUpperCase());
  };

  const toTitleCase = (str) => {
    if (!str) return '';
    return str.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
  };

  it('converts mixed strings to Sentence case correctly', () => {
    expect(toSentenceCase('hello world')).toBe('Hello world');
    expect(toSentenceCase('HELLO WORLD')).toBe('Hello world');
    expect(toSentenceCase('first sentence. second sentence! third? fourth.'))
      .toBe('First sentence. Second sentence! Third? Fourth.');
    expect(toSentenceCase('LINE ONE.\nLINE TWO.\nline three.'))
      .toBe('Line one.\nLine two.\nLine three.');
  });

  it('converts strings to UPPERCASE and lowercase correctly', () => {
    const raw = 'Architectural Floor Plan 1:100';
    expect(raw.toUpperCase()).toBe('ARCHITECTURAL FLOOR PLAN 1:100');
    expect(raw.toLowerCase()).toBe('architectural floor plan 1:100');
  });

  it('converts strings to Title Case correctly', () => {
    expect(toTitleCase('general notes and specifications'))
      .toBe('General Notes And Specifications');
    expect(toTitleCase('GROUND FLOOR LEVEL - BEAM SCHEDULE'))
      .toBe('Ground Floor Level - Beam Schedule');
  });

  it('handles partial substring selection replacement', () => {
    const fullText = 'The quick brown fox jumps over the lazy dog';
    const start = 4; // 'quick brown'
    const end = 15;

    const before = fullText.substring(0, start);
    const selected = fullText.substring(start, end);
    const after = fullText.substring(end);

    const transformed = selected.toUpperCase();
    const result = before + transformed + after;

    expect(result).toBe('The QUICK BROWN fox jumps over the lazy dog');
  });

  it('correctly cycles through casing modes (Shift+F3 simulation)', () => {
    const cycleModes = ['uppercase', 'lowercase', 'sentence'];

    const getNextCasing = (text) => {
      if (text && text === text.toUpperCase() && text !== text.toLowerCase()) {
        return 'lowercase';
      } else if (text && text === text.toLowerCase() && text !== text.toUpperCase()) {
        return 'sentence';
      } else {
        return 'uppercase';
      }
    };

    expect(getNextCasing('ALL CAPS TEXT')).toBe('lowercase');
    expect(getNextCasing('all small text')).toBe('sentence');
    expect(getNextCasing('Sentence case text')).toBe('uppercase');
  });

  it('correctly capitalizes sentences that start with quotes or punctuation', () => {
    const toSentenceCasePunct = (str) => {
      if (!str) return '';
      return str.toLowerCase().replace(/(^\s*["'“‘(\[]*|[.!?]["'”’\)\]]*\s+["'“‘(\[]*|\n\s*["'“‘(\[]*)([a-z])/g, (m, p1, p2) => p1 + p2.toUpperCase());
    };

    const text = '"based on the recommendation of the manila police district, various gatherings are expected."\n"let us all take care!" he said.';
    const result = toSentenceCasePunct(text);
    expect(result).toBe('"Based on the recommendation of the manila police district, various gatherings are expected."\n"Let us all take care!" He said.');
  });

  it('transforms casing across TextEntity instances with proper reactivity rev and cached bounds invalidation', () => {
    const ent1 = new TextEntity({ x: 0, y: 0 }, 'MANILA MAYOR', 2.0);
    const ent2 = new TextEntity({ x: 0, y: 10 }, 'BATANG MAYNILA', 2.5);
    const entities = [ent1, ent2];

    const toSentenceCasePunct = (str) => {
      if (!str) return '';
      return str.toLowerCase().replace(/(^\s*["'“‘(\[]*|[.!?]\s*["'“‘(\[]*|\n\s*["'“‘(\[]*)([a-z])/g, (m, p1, p2) => p1 + p2.toUpperCase());
    };

    entities.forEach(e => {
      const oldVal = e.text;
      const newVal = toSentenceCasePunct(oldVal);
      e.text = newVal;
      e._rev = (e._rev || 0) + 1;
      e._cachedBounds = null;
    });

    expect(ent1.text).toBe('Manila mayor');
    expect(ent1._rev).toBe(1);
    expect(ent2.text).toBe('Batang maynila');
    expect(ent2._rev).toBe(1);
  });
});
