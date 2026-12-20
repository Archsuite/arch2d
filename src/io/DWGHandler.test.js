import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { DWGHandler } from './DWGHandler.js';
import { DXFHandler } from './DXFHandler.js';

describe('DWGHandler - AutoCAD DWG Import Pipeline', () => {
  it('detects DWG file signatures and extensions', () => {
    expect(DWGHandler.isDWG(null, 'plan.dwg')).toBe(true);
    expect(DWGHandler.isDWG(null, 'plan.DWG')).toBe(true);
    expect(DWGHandler.isDWG(null, 'plan.dxf')).toBe(false);

    // AC1032 header (AutoCAD 2018)
    const header32 = new Uint8Array([0x41, 0x43, 0x31, 0x30, 0x33, 0x32]);
    expect(DWGHandler.isDWG(header32)).toBe(true);

    // AC1015 header (AutoCAD 2000)
    const header15 = new Uint8Array([0x41, 0x43, 0x31, 0x30, 0x31, 0x35]);
    expect(DWGHandler.isDWG(header15)).toBe(true);

    // Non-DWG header
    const nonDwg = new Uint8Array([0x50, 0x4B, 0x03, 0x04, 0x00, 0x00]);
    expect(DWGHandler.isDWG(nonDwg, 'project.acp')).toBe(false);
  });

  it('correctly maps DWG version codes to release names', () => {
    const v32 = DWGHandler.getDWGVersion(new Uint8Array([0x41, 0x43, 0x31, 0x30, 0x33, 0x32]));
    expect(v32.code).toBe('AC1032');
    expect(v32.description).toContain('AutoCAD 2018');
    expect(v32.supported).toBe(true);

    const v15 = DWGHandler.getDWGVersion(new Uint8Array([0x41, 0x43, 0x31, 0x30, 0x31, 0x35]));
    expect(v15.code).toBe('AC1015');
    expect(v15.description).toContain('AutoCAD 2000');

    const vUnknown = DWGHandler.getDWGVersion(new Uint8Array([0x00, 0x00, 0x00, 0x00, 0x00, 0x00]));
    expect(vUnknown.supported).toBe(false);
  });

  it('gracefully handles missing or empty DWG data', async () => {
    const res = await DWGHandler.convertDWGToDXF(null);
    expect(res.success).toBe(false);
    expect(res.error).toBeDefined();
  });

  it('converts real-world AutoCAD DWG to DXF and ingests into DXFHandler', async () => {
    const desktopDwg = 'C:\\Users\\dpbau\\OneDrive\\Desktop\\3 BEDROOM BUNGALOW - Floor Plan - GROUND FLOOR PLAN.dwg';
    if (!fs.existsSync(desktopDwg)) {
      console.log('Skipping desktop DWG test: file not found on desktop path');
      return;
    }

    const dwgBuffer = fs.readFileSync(desktopDwg);
    const convRes = await DWGHandler.convertDWGToDXF(dwgBuffer);

    expect(convRes.success).toBe(true);
    expect(convRes.versionCode).toBe('AC1032');
    expect(convRes.dxfText).toBeDefined();
    expect(convRes.dxfText.length).toBeGreaterThan(10000);
    expect(convRes.dxfText).toContain('SECTION');
    expect(convRes.dxfText).toContain('ENTITIES');

    // Verify seamless ingestion into DXFHandler
    const parsed = await DXFHandler.parseAsync(convRes.dxfText);
    expect(parsed.entities).toBeDefined();
    expect(parsed.entities.length).toBeGreaterThan(100);
    expect(parsed.layers.size).toBeGreaterThan(5);
  });
});
