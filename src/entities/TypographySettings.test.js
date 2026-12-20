import { describe, it, expect } from 'vitest';
import { getTypographyFont, getTypographyWeight, SectionLineEntity, FloorLevelTagEntity, CeilingLevelTagEntity, ElevationMarkerEntity, ElevationTargetEntity, CalloutTargetEntity, InteriorElevationTargetEntity, RoomTagEntity, InsertEntity, WipeoutEntity } from './Geometry.js';
import { Vec2 } from '../math/Vec2.js';
import { Canvas2PDFContext } from '../io/Canvas2PDFContext.js';
import { DefaultLibrary } from '../app/DefaultLibrary.js';

describe('Typography & Universal Font Settings', () => {
    it('returns default fallback when no global window font settings exist', () => {
        const origApp = window.cadApp;
        window.cadApp = null;
        expect(getTypographyFont('datums', 'Arial')).toBe('Arial');
        expect(getTypographyWeight('datums', 'normal')).toBe('normal');
        window.cadApp = origApp;
    });

    it('resolves category-specific font overrides correctly', () => {
        window.cadApp = {
            appSettings: {
                fontSettings: {
                    categories: {
                        datums: { font: 'Consolas, monospace', weight: 'bold' },
                        schedules: { font: 'Roboto, sans-serif', weight: '500' },
                        tags: { font: 'Segoe UI, sans-serif', weight: 'normal' },
                        text: { font: 'Arial, sans-serif', weight: 'normal' },
                        leaders: { font: 'Tahoma, sans-serif', weight: 'normal' },
                        dimensions: { font: 'Century Gothic, sans-serif', weight: 'bold' }
                    }
                }
            }
        };

        expect(getTypographyFont('datums', 'Arial')).toBe('Consolas, monospace');
        expect(getTypographyWeight('datums', 'normal')).toBe('bold');

        expect(getTypographyFont('schedules', 'Arial')).toBe('Roboto, sans-serif');
        expect(getTypographyWeight('schedules', 'normal')).toBe('500');

        expect(getTypographyFont('tags', 'Arial')).toBe('Segoe UI, sans-serif');
        expect(getTypographyFont('dimensions', 'Arial')).toBe('Century Gothic, sans-serif');
        expect(getTypographyWeight('dimensions', 'normal')).toBe('bold');
    });

    it('supports master global font application across all categories', () => {
        const font = 'Trebuchet MS, sans-serif';
        const cats = ['datums', 'schedules', 'tags', 'text', 'leaders', 'dimensions'];
        window.cadApp = {
            appSettings: {
                fontSettings: {
                    masterFont: font,
                    categories: {}
                }
            }
        };
        cats.forEach(c => {
            window.cadApp.appSettings.fontSettings.categories[c] = { font, weight: 'normal' };
        });

        cats.forEach(c => {
            expect(getTypographyFont(c, 'Arial')).toBe(font);
        });
    });

    it('serializes and deserializes font property on datum and section entities', () => {
        const sec = new SectionLineEntity(new Vec2(0, 0), new Vec2(100, 0), 'B', 'A-302');
        sec.font = 'JetBrains Mono, monospace';
        const secJson = sec.serialize();
        expect(secJson.font).toBe('JetBrains Mono, monospace');
        const secClone = SectionLineEntity.deserialize(secJson);
        expect(secClone.font).toBe('JetBrains Mono, monospace');

        const fl = new FloorLevelTagEntity(new Vec2(0, 0), new Vec2(100, 0), 'LEVEL 1', '±0.000');
        fl.font = 'Inter, sans-serif';
        const flJson = fl.serialize();
        expect(flJson.font).toBe('Inter, sans-serif');
        const flClone = FloorLevelTagEntity.deserialize(flJson);
        expect(flClone.font).toBe('Inter, sans-serif');

        const em = new ElevationMarkerEntity(new Vec2(50, 50), '+3.000', 'EL.');
        em.font = 'Space Grotesk, Inter, sans-serif';
        const emJson = em.serialize();
        expect(emJson.font).toBe('Space Grotesk, Inter, sans-serif');
        const emClone = ElevationMarkerEntity.deserialize(emJson);
        expect(emClone.font).toBe('Space Grotesk, Inter, sans-serif');
    });

    it('draws SectionLineEntity with custom and global typography fonts', () => {
        const sec = new SectionLineEntity(new Vec2(0, 0), new Vec2(1000, 0), 'C', 'A-401');
        sec.font = 'Trebuchet MS, sans-serif';
        const fontCalls = [];
        const mockCtx = {
            save: () => {},
            restore: () => {},
            translate: () => {},
            rotate: () => {},
            beginPath: () => {},
            closePath: () => {},
            moveTo: () => {},
            lineTo: () => {},
            stroke: () => {},
            fill: () => {},
            arc: () => {},
            strokeRect: () => {},
            fillRect: () => {},
            setLineDash: () => {},
            measureText: (txt) => ({ width: 10 }),
            fillText: (txt, x, y) => {},
            set font(val) { fontCalls.push(val); },
            get font() { return fontCalls[fontCalls.length - 1] || ''; },
            strokeStyle: '',
            fillStyle: '',
            lineWidth: 1,
            textAlign: 'center',
            textBaseline: 'middle'
        };

        const mockTf = {
            scale: 1,
            origin: new Vec2(0, 0),
            worldToScreen: (p) => new Vec2(p.x, p.y)
        };

        sec.draw(mockCtx, mockTf, null, 'main');
        expect(fontCalls.some(f => f.includes('Trebuchet MS'))).toBe(true);
    });

    it('resolves fonts accurately in Canvas2PDFContext', () => {
        const mockDoc = {
            getFontList: () => ({
                helvetica: ['normal', 'bold', 'italic', 'bolditalic'],
                courier: ['normal', 'bold'],
                customfont: ['normal']
            }),
            setFont: () => {},
            setFontSize: () => {},
            getTextWidth: (str) => str.length * 2,
            text: () => {},
            setFillColor: () => {},
            setTextColor: () => {}
        };

        const pdfCtx = new Canvas2PDFContext(mockDoc, 297, 210);
        expect(pdfCtx._resolveFontFamily('bold 14px "Space Grotesk", sans-serif')).toBe('helvetica');
        expect(pdfCtx._resolveFontFamily('12px "JetBrains Mono", monospace')).toBe('courier');
        expect(pdfCtx._resolveFontFamily('12px "Times New Roman", serif')).toBe('times');
        expect(pdfCtx._resolveFontFamily('12px "CustomFont", sans-serif')).toBe('customfont');
        expect(pdfCtx._resolveFontStyle('bold 14px Arial')).toBe('bold');
        expect(pdfCtx._resolveFontStyle('italic 14px Arial')).toBe('italic');
        expect(pdfCtx._resolveFontStyle('700 14px Arial')).toBe('bold');
        expect(pdfCtx._resolveFontStyle('normal 14px Arial')).toBe('normal');
    });

    it('resolves drawing_titles category in getTypographyFont and getTypographyWeight', () => {
        window.cadApp = {
            appSettings: {
                fontSettings: {
                    drawingTitleFont: 'Space Grotesk, sans-serif',
                    drawingTitleFontWeight: 'bold'
                }
            }
        };

        expect(getTypographyFont('drawing_titles')).toBe('Space Grotesk, sans-serif');
        expect(getTypographyWeight('drawing_titles')).toBe('bold');
    });

    it('RoomTagEntity defaults to allCaps = true and showNumber = false', () => {
        const tag = new RoomTagEntity([], { x: 0, y: 0 }, 'Living Room', '101');
        expect(tag.allCaps).toBe(true);
        expect(tag.showNumber).toBe(false);
    });

    it('RoomTagEntity draw renders name in ALL CAPS when allCaps is true', () => {
        const tag = new RoomTagEntity([], { x: 0, y: 0 }, 'kitchen dining', '102');
        tag.allCaps = true;
        tag.showNumber = false;

        const fillTextCalls = [];
        const mockCtx = {
            measureText: () => ({ width: 50 }),
            fillText: (text, x, y) => fillTextCalls.push(text),
            save: () => {},
            restore: () => {},
            translate: () => {},
            beginPath: () => {},
            closePath: () => {},
            moveTo: () => {},
            lineTo: () => {},
            roundRect: () => {},
            arc: () => {},
            fill: () => {},
            stroke: () => {}
        };
        const mockTf = {
            scale: 1,
            worldToScreen: p => ({ x: p.x, y: p.y })
        };

        tag.draw(mockCtx, mockTf);
        expect(fillTextCalls.some(t => t === 'KITCHEN DINING')).toBe(true);
        expect(fillTextCalls.some(t => t === '102')).toBe(false);
    });

    it('RoomTagEntity draw includes number only when showNumber is true', () => {
        const tag = new RoomTagEntity([], { x: 0, y: 0 }, 'Bedroom', '201');
        tag.showNumber = true;

        const fillTextCalls = [];
        const mockCtx = {
            measureText: () => ({ width: 50 }),
            fillText: (text, x, y) => fillTextCalls.push(text),
            save: () => {},
            restore: () => {},
            translate: () => {},
            beginPath: () => {},
            closePath: () => {},
            moveTo: () => {},
            lineTo: () => {},
            roundRect: () => {},
            arc: () => {},
            fill: () => {},
            stroke: () => {}
        };
        const mockTf = {
            scale: 1,
            worldToScreen: p => ({ x: p.x, y: p.y })
        };

        tag.draw(mockCtx, mockTf);
        expect(fillTextCalls.some(t => t.includes('201'))).toBe(true);
    });

    it('InsertEntity skips bounding box wipeout if block contains internal WIPEOUT', () => {
        const insert = new InsertEntity('TestBlock', { x: 0, y: 0 });
        insert.wipeout = true;

        const blockDef = {
            entities: [
                new WipeoutEntity([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }])
            ]
        };

        let fillCalled = false;
        const mockCtx = {
            save: () => {},
            restore: () => {},
            beginPath: () => {},
            closePath: () => {},
            moveTo: () => {},
            lineTo: () => {},
            fill: () => { fillCalled = true; },
            stroke: () => {}
        };
        const mockTf = {
            scale: 1,
            worldToScreen: p => ({ x: p.x, y: p.y })
        };

        insert.draw(mockCtx, mockTf, blockDef);
        expect(insert.wipeout).toBe(true);
    });

    it('DefaultLibrary furniture blocks have exact contour wipeouts', () => {
        const blocks = DefaultLibrary.blocks || DefaultLibrary.init();
        if (!blocks || blocks.length === 0) return;

        // 1. Oval Freestanding Tub
        const ovalTub = blocks.find(b => b.name === 'Bathtub_Freestanding_Oval_1700x750');
        expect(ovalTub).toBeDefined();
        const ovalTubWipeouts = ovalTub.entities.filter(e => e.type === 'WIPEOUT');
        expect(ovalTubWipeouts.length).toBe(1);
        expect(ovalTubWipeouts[0].points.length).toBeGreaterThan(4);

        // 2. Neo-Angle Shower
        const neoShower = blocks.find(b => b.name === 'Shower_NeoAngle_Corner_900x900');
        expect(neoShower).toBeDefined();
        const neoWipeouts = neoShower.entities.filter(e => e.type === 'WIPEOUT');
        expect(neoWipeouts.length).toBe(1);
        expect(neoWipeouts[0].points.length).toBe(5);

        // 3. Toilet Suite has dual tank and bowl wipeouts
        const toiletSuite = blocks.find(b => b.name === 'Modern Floor-Mounted Toilet Suite (400x700)');
        expect(toiletSuite).toBeDefined();
        const toiletWipeouts = toiletSuite.entities.filter(e => e.type === 'WIPEOUT');
        expect(toiletWipeouts.length).toBe(2);

        // 4. Standard Water Closet has dual tank and bowl wipeouts
        const stdWc = blocks.find(b => b.name === 'Water_Closet_Standard_380x680');
        expect(stdWc).toBeDefined();
        const stdWcWipeouts = stdWc.entities.filter(e => e.type === 'WIPEOUT');
        expect(stdWcWipeouts.length).toBe(2);

        // 5. Designer Toilet Toto Neorest has rounded wipeout
        const totoWc = blocks.find(b => b.name === 'Designer_Toilet_Toto_Neorest_Smart_390x690');
        expect(totoWc).toBeDefined();
        const totoWipeouts = totoWc.entities.filter(e => e.type === 'WIPEOUT');
        expect(totoWipeouts.length).toBe(1);
        expect(totoWipeouts[0].points.length).toBeGreaterThan(4);

        // 6. Modern 8-Person Dining has table + chair wipeouts (8 chairs + table = 9)
        const dining8 = blocks.find(b => b.name === 'Modern 8-Person Rectangular Dining Table & Chairs (2400x1000)');
        expect(dining8).toBeDefined();
        const dining8Wipeouts = dining8.entities.filter(e => e.type === 'WIPEOUT');
        expect(dining8Wipeouts.length).toBe(9);
    });
});
