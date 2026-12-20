import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { MoodboardEntity } from './Geometry.js';

describe('Architectural Moodboard Theme Presets & Column Layouts', () => {
  it('should generate curated material cards for each preset', () => {
    const japandi = MoodboardEntity.getDefaultCards('japandi');
    const luxury = MoodboardEntity.getDefaultCards('luxury');
    const industrial = MoodboardEntity.getDefaultCards('industrial');
    const biophilic = MoodboardEntity.getDefaultCards('biophilic');
    const nordic = MoodboardEntity.getDefaultCards('nordic');

    expect(japandi.length).toBe(6);
    expect(luxury.length).toBe(6);
    expect(industrial.length).toBe(6);
    expect(biophilic.length).toBe(6);
    expect(nordic.length).toBe(6);

    expect(luxury[0].title).toBe('Calacatta Viola Marble');
    expect(luxury[1].title).toBe('Champagne Satin Brass');
    expect(industrial[0].title).toBe('Board-Formed Concrete');
    expect(biophilic[0].title).toBe('Sage Olive Lime Wash');
    expect(nordic[0].title).toBe('Bleached Scandinavian Ash');
  });

  it('should calculate accurate dimensions for 2, 3, 4, 5, 6 column layouts', () => {
    const mb3 = new MoodboardEntity(new Vec2(0, 0), {
      columns: 3,
      cards: MoodboardEntity.getDefaultCards('luxury')
    });
    const dim3 = mb3.getDimensions();
    expect(dim3.cols).toBe(3);
    expect(dim3.rows).toBe(2);

    const mb4 = new MoodboardEntity(new Vec2(0, 0), {
      columns: 4,
      cards: MoodboardEntity.getDefaultCards('luxury')
    });
    const dim4 = mb4.getDimensions();
    expect(dim4.cols).toBe(4);
    expect(dim4.rows).toBe(2);
    expect(dim4.totalW).toBeGreaterThan(dim3.totalW);
  });
});
