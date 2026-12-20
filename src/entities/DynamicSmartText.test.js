import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { resolveDynamicFields, TextEntity, TitleBlockEntity } from './Geometry.js';

describe('Dynamic Smart Text & Title Block Field Resolution', () => {
  it('should resolve standard dynamic field tokens %(Token)%', () => {
    const raw = 'PROJECT: %(ProjectName)%\nSHEET: %(SheetNumber)%\nDATE: %(Date)%';
    const resolved = resolveDynamicFields(raw);
    expect(resolved).toContain('PROJECT: MODERN RESIDENTIAL RESIDENCE');
    expect(resolved).not.toContain('%(ProjectName)%');
    expect(resolved).not.toContain('%(SheetNumber)%');
    expect(resolved).not.toContain('%(Date)%');
  });

  it('should resolve AutoCAD style dynamic field tokens $(TOKEN)', () => {
    const raw = 'DRAWING: $(PROJECT) - SCALE: $(SCALE)';
    const resolved = resolveDynamicFields(raw);
    expect(resolved).toContain('DRAWING: MODERN RESIDENTIAL RESIDENCE');
    expect(resolved).toContain('SCALE: 1:100');
  });

  it('should dynamically update scale token with active viewport transform scale', () => {
    const raw = 'Scale: %(Scale)%';
    const tf = { viewportScale: 0.02 }; // 1:50 scale
    const resolved = resolveDynamicFields(raw, null, tf);
    expect(resolved).toBe('Scale: 1:50');
  });

  it('should evaluate smart fields inside TextEntity getBounds and getTextMetrics', () => {
    const textEnt = new TextEntity(new Vec2(100, 100), '%(ProjectName)%', 4.0);
    const bounds = textEnt.getBounds({ scale: 1 });
    expect(bounds.max.x).toBeGreaterThan(bounds.min.x);
    expect(bounds.max.y).toBeGreaterThan(bounds.min.y);
  });

  it('should position the move handle cleanly below the text bounding box and move text accurately', () => {
    const textEnt = new TextEntity(new Vec2(100, 200), 'JAPANDI STYLES', 5.0);
    const tf = { scale: 1.0, globalDimScale: 1.0 };
    const grips = textEnt.getGrips(tf);

    // Grip 5 is the Move Handle
    const moveGrip = grips.find(g => g.i === 5 && g.type === 'move');
    expect(moveGrip).toBeDefined();
    expect(moveGrip.anchor).toBeDefined();

    const metrics = textEnt.getTextMetrics(tf);

    // Verify move handle is positioned BELOW the text baseline in world coords (Y < baseline)
    expect(moveGrip.p.y).toBeLessThan(textEnt.position.y);
    expect(moveGrip.anchor.y).toBeLessThanOrEqual(textEnt.position.y);

    // Test dragging the move handle by (+50, +30)
    const initialPos = textEnt.position.clone();
    const newGripPos = moveGrip.p.add(new Vec2(50, 30));
    textEnt.setGrip(5, newGripPos, tf);

    expect(textEnt.position.x).toBeCloseTo(initialPos.x + 50);
    expect(textEnt.position.y).toBeCloseTo(initialPos.y + 30);
  });

  it('should align 4 corner grips with text metrics and place rotate/move handles with exact anchors', () => {
    const textEnt = new TextEntity(new Vec2(50, 100), 'hello world', 3.0);
    const tf = { scale: 2.0, globalDimScale: 1.0 };
    const m = textEnt.getTextMetrics(tf);
    const grips = textEnt.getGrips(tf);

    const tlGrip = grips.find(g => g.i === 0);
    const trGrip = grips.find(g => g.i === 1);
    const brGrip = grips.find(g => g.i === 2);
    const blGrip = grips.find(g => g.i === 3);
    const rotGrip = grips.find(g => g.i === 4);
    const moveGrip = grips.find(g => g.i === 5);

    expect(tlGrip).toBeDefined();
    expect(trGrip).toBeDefined();
    expect(brGrip).toBeDefined();
    expect(blGrip).toBeDefined();
    expect(rotGrip).toBeDefined();
    expect(moveGrip).toBeDefined();

    // Verify corner grips match metrics exactly
    expect(tlGrip.p.x).toBeCloseTo(textEnt.position.x + m.x0_pad);
    expect(tlGrip.p.y).toBeCloseTo(textEnt.position.y + m.y1_pad);

    expect(trGrip.p.x).toBeCloseTo(textEnt.position.x + m.x1_pad);
    expect(trGrip.p.y).toBeCloseTo(textEnt.position.y + m.y1_pad);

    expect(brGrip.p.x).toBeCloseTo(textEnt.position.x + m.x1_pad);
    expect(brGrip.p.y).toBeCloseTo(textEnt.position.y + m.y0_pad);

    expect(blGrip.p.x).toBeCloseTo(textEnt.position.x + m.x0_pad);
    expect(blGrip.p.y).toBeCloseTo(textEnt.position.y + m.y0_pad);

    // Verify move handle is centered horizontally between x0_pad and x1_pad
    const expectedCenterX = textEnt.position.x + (m.x0_pad + m.x1_pad) / 2;
    expect(moveGrip.p.x).toBeCloseTo(expectedCenterX);
    expect(moveGrip.anchor.x).toBeCloseTo(expectedCenterX);
    expect(moveGrip.anchor.y).toBeCloseTo(textEnt.position.y + m.y0_pad);

    // Verify rotate handle anchor connects to top-center
    expect(rotGrip.anchor.x).toBeCloseTo(expectedCenterX);
    expect(rotGrip.anchor.y).toBeCloseTo(textEnt.position.y + m.y1_pad);
  });

  it('should stably rotate text around centerWorld without eccentric circling or oscillation', () => {
    const textEnt = new TextEntity(new Vec2(100, 100), 'TEST ROTATION', 4.0);
    const tf = { scale: 1.0 };
    const initialMetrics = textEnt.getTextMetrics(tf);
    const fixedCenter = initialMetrics.centerWorld.clone();

    // Rotate text by dragging handle to the left (90 degrees / vertical)
    const targetMouse = fixedCenter.add(new Vec2(-100, 0)); // Handle dragged to left
    
    // Simulate 5 consecutive mousemove frames at the same position
    for (let step = 0; step < 5; step++) {
      textEnt.setGrip(4, targetMouse, tf);
      const curMetrics = textEnt.getTextMetrics(tf);
      // Center must remain stationary in world coordinates
      expect(curMetrics.centerWorld.x).toBeCloseTo(fixedCenter.x, 1);
      expect(curMetrics.centerWorld.y).toBeCloseTo(fixedCenter.y, 1);
      // Rotation must be exactly 90 degrees (Math.PI / 2)
      expect(textEnt.rotation).toBeCloseTo(Math.PI / 2, 2);
    }
  });

  it('should snap text rotation to cardinal angles magnetically and support ortho and free modes', () => {
    const textEnt = new TextEntity(new Vec2(0, 0), 'SNAP TEST', 3.0);
    const tf = { scale: 1.0 };
    const m = textEnt.getTextMetrics(tf);
    const center = m.centerWorld.clone();

    // 1. Dragging nearly horizontal (3 deg offset from 90 deg up) -> snaps to 0 deg horizontal
    delete textEnt._dragStartCenterWorld;
    const almostUp = center.add(new Vec2(100 * Math.sin(0.05), 100 * Math.cos(0.05)));
    textEnt.setGrip(4, almostUp, tf);
    expect(textEnt.rotation).toBe(0);
    expect(textEnt._polarSnapped).toBe(true);
    expect(textEnt._polarSnapDesc).toBe('Horizontal');

    // 2. Dragging nearly vertical (3 deg offset from left) -> snaps to 90 deg vertical
    delete textEnt._dragStartCenterWorld;
    const almostLeft = center.add(new Vec2(-100 * Math.cos(0.05), 100 * Math.sin(0.05)));
    textEnt.setGrip(4, almostLeft, tf);
    expect(textEnt.rotation).toBe(Math.PI / 2);
    expect(textEnt._polarSnapped).toBe(true);
    expect(textEnt._polarSnapDesc).toBe('Vertical');

    // 3. Ortho mode (Shift key held) locks strictly to 90-degree increments
    delete textEnt._dragStartCenterWorld;
    const diagPoint = center.add(new Vec2(100 * Math.cos(Math.PI / 4), 100 * Math.sin(Math.PI / 4)));
    textEnt.setGrip(4, diagPoint, { scale: 1.0, shiftKey: true });
    expect([0, Math.PI / 2, Math.PI, Math.PI * 1.5]).toContain(textEnt.rotation);
    expect(textEnt._polarSnapped).toBe(true);

    // 4. Free mode (Alt/Ctrl key held) allows smooth continuous unconstrained angle
    delete textEnt._dragStartCenterWorld;
    const arbPoint = center.add(new Vec2(100 * Math.cos(1.23), 100 * Math.sin(1.23)));
    textEnt.setGrip(4, arbPoint, { scale: 1.0, altKey: true });
    expect(textEnt._polarSnapped).toBe(false);
    expect(textEnt.rotation).toBeCloseTo(((1.23 - Math.PI / 2 + Math.PI * 2) % (Math.PI * 2)), 2);
  });
});

