import { describe, it, expect } from 'vitest';
import { DXFHandler } from '../io/DXFHandler.js';
import { TextEntity, TagEntity, LeaderEntity, GridLineEntity } from '../entities/Geometry.js';
import { Vec2 } from '../math/Vec2.js';

describe('Universal Typography & Font Persistence', () => {
  it('preserves fontSettings and tagSettings in DXF metadata round-trip', () => {
    const originalMetadata = {
      fontSettings: {
        masterFont: 'Inter, sans-serif',
        datumFont: 'Space Grotesk, Inter, sans-serif',
        datumFontWeight: 'bold',
        scheduleHeaderFont: 'Space Grotesk, Inter, sans-serif',
        scheduleCellFont: 'JetBrains Mono, monospace',
        tagFont: 'Inter, Arial, sans-serif',
        tagFontWeight: '600',
        textFont: 'Arial, sans-serif',
        textFontWeight: 'normal',
        leaderFont: 'Trebuchet MS, sans-serif',
        leaderFontWeight: 'normal',
        dimFont: 'Trebuchet MS, sans-serif',
        dimFontWeight: 'normal',
        drawingTitleFont: 'Space Grotesk, Inter, sans-serif',
        drawingTitleFontWeight: 'bold',
        syncAllPresets: true,
        activeStylePreset: 'custom'
      },
      tagSettings: {
        fontOverride: 'Inter, sans-serif',
        roomNamePaperHeight: 2.5,
        doorTagPaperRadius: 2.0
      }
    };

    const textEnt = new TextEntity(new Vec2(10, 20), 'Custom Label', 3.0);
    textEnt.font = 'Inter, sans-serif';
    textEnt.fontFamily = 'Inter, sans-serif';

    const leaderEnt = new LeaderEntity([new Vec2(0, 0), new Vec2(50, 50)], 'Note');
    leaderEnt.font = 'Trebuchet MS, sans-serif';
    leaderEnt.fontFamily = 'Trebuchet MS, sans-serif';

    const gridEnt = new GridLineEntity(new Vec2(0, 0), new Vec2(0, 500), '1');
    gridEnt.font = 'Space Grotesk, Inter, sans-serif';
    gridEnt.fontFamily = 'Space Grotesk, Inter, sans-serif';

    const entities = [textEnt, leaderEnt, gridEnt];
    const layers = new Map([['0', { name: '0', color: '#ffffff' }]]);

    // Write to DXF
    const dxfString = DXFHandler.write(entities, layers, originalMetadata);
    expect(dxfString).toContain('plinth_metadata');

    // Parse DXF back
    const parsed = DXFHandler.parse(dxfString);
    expect(parsed.metadata).toBeDefined();
    expect(parsed.metadata.fontSettings).toBeDefined();
    expect(parsed.metadata.fontSettings.masterFont).toBe('Inter, sans-serif');
    expect(parsed.metadata.fontSettings.leaderFont).toBe('Trebuchet MS, sans-serif');
    expect(parsed.metadata.fontSettings.dimFont).toBe('Trebuchet MS, sans-serif');

    expect(parsed.metadata.tagSettings).toBeDefined();
    expect(parsed.metadata.tagSettings.fontOverride).toBe('Inter, sans-serif');

    // Check entity font preservation in deserialization / metadata
    const restoredText = parsed.entities.find(e => e.type === 'TEXT');
    expect(restoredText).toBeDefined();
    expect(restoredText.font || restoredText.fontFamily).toContain('Inter');

    const restoredLeader = parsed.entities.find(e => e.type === 'LEADER');
    expect(restoredLeader).toBeDefined();
    expect(restoredLeader.font || restoredLeader.fontFamily).toContain('Trebuchet MS');

    const restoredGrid = parsed.entities.find(e => e.type === 'GRIDLINE');
    expect(restoredGrid).toBeDefined();
    expect(restoredGrid.font || restoredGrid.fontFamily).toContain('Space Grotesk');
  });

  it('preserves font and fontFamily on GridLineEntity serialization and deserialization', () => {
    const grid = new GridLineEntity(new Vec2(100, 100), new Vec2(100, 1000), 'A');
    grid.font = 'Inter, sans-serif';
    grid.fontFamily = 'Inter, sans-serif';

    const serialized = grid.serialize();
    expect(serialized.font).toBe('Inter, sans-serif');
    expect(serialized.fontFamily).toBe('Inter, sans-serif');

    const deserialized = GridLineEntity.deserialize(serialized);
    expect(deserialized.font).toBe('Inter, sans-serif');
    expect(deserialized.fontFamily).toBe('Inter, sans-serif');
  });

  it('preserves font and fontFamily in DXFHandler.deserializeEntity', () => {
    const textData = {
      type: 'TEXT',
      position: { x: 50, y: 50 },
      text: 'Sample',
      height: 2.5,
      font: 'JetBrains Mono, monospace',
      fontFamily: 'JetBrains Mono, monospace'
    };
    const entity = DXFHandler.deserializeEntity(textData);
    expect(entity).toBeDefined();
    expect(entity.font).toBe('JetBrains Mono, monospace');
    expect(entity.fontFamily).toBe('JetBrains Mono, monospace');
  });
});
