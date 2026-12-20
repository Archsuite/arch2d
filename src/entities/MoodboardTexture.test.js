import { describe, it, expect } from 'vitest';
import { Vec2 } from '../math/Vec2.js';
import { MoodboardEntity } from './Geometry.js';

describe('Moodboard Texture Swatches & Image Persistence', () => {
  it('should serialize and deserialize cards with custom imageSrc', () => {
    const cards = [
      {
        type: 'image',
        code: 'WD-01',
        title: 'Custom Natural Oak',
        subtitle: 'Quarter-Sawn Veneer',
        finish: 'Matte Oil',
        color: '#e5d7c3',
        imageSrc: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
      },
      {
        type: 'swatch',
        code: 'MET-01',
        title: 'Champagne Brass',
        subtitle: 'Satin Finish',
        finish: 'Brushed PVD',
        color: '#d4af37',
        imageSrc: null
      }
    ];

    const mb = new MoodboardEntity(new Vec2(100, 100), {
      title: 'CUSTOM MATERIAL BOARD',
      columns: 2,
      cards: cards
    });

    const serialized = mb.serialize();
    expect(serialized.cards.length).toBe(2);
    expect(serialized.cards[0].imageSrc).toContain('data:image/png;base64');
    expect(serialized.cards[1].imageSrc).toBeNull();

    const deserialized = MoodboardEntity.deserialize(serialized);
    expect(deserialized.cards.length).toBe(2);
    expect(deserialized.cards[0].title).toBe('Custom Natural Oak');
    expect(deserialized.cards[0].imageSrc).toContain('data:image/png;base64');
    expect(deserialized.cards[1].color).toBe('#d4af37');
  });

  it('should clone cards with imageSrc intact', () => {
    const mb = new MoodboardEntity(new Vec2(0, 0), {
      cards: [
        {
          code: 'STN-01',
          title: 'Viola Marble',
          color: '#543d46',
          imageSrc: 'https://example.com/marble.jpg'
        }
      ]
    });

    const cloned = mb.clone();
    expect(cloned.cards[0].imageSrc).toBe('https://example.com/marble.jpg');
    expect(cloned.cards[0].title).toBe('Viola Marble');
  });
});
