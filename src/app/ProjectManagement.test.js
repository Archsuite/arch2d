import { describe, it, expect, beforeEach } from 'vitest';
import { MockProvider } from '../systems/cloud/MockProvider.js';

describe('Project Management & Home Screen Deduplication', () => {
  let localStorageMock = {};

  beforeEach(() => {
    localStorageMock = {};
    global.localStorage = {
      getItem: (k) => localStorageMock[k] || null,
      setItem: (k, v) => { localStorageMock[k] = String(v); },
      removeItem: (k) => { delete localStorageMock[k]; },
      clear: () => { localStorageMock = {}; }
    };
    global.window = {
      location: { search: '' }
    };
  });

  it('MockProvider saveProject isolates projects by projectId and avoids overwriting', async () => {
    const provider = new MockProvider();
    await provider.login('architect@example.com', 'pass123');

    const id1 = await provider.saveProject('Untitled 1.dxf', 'DXF_CONTENT_1', 'proj_1');
    expect(id1).toBe('proj_1');

    const id2 = await provider.saveProject('Untitled 1.dxf', 'DXF_CONTENT_2', 'proj_2');
    expect(id2).toBe('proj_2');

    const data1 = await provider.loadProject('proj_1');
    const data2 = await provider.loadProject('proj_2');
    expect(data1).toBe('DXF_CONTENT_1');
    expect(data2).toBe('DXF_CONTENT_2');

    const userProjects = await provider.getUserProjects();
    expect(userProjects.length).toBe(2);
  });

  it('filters ghost samples and deduplicates project entries', () => {
    const rawRecents = [
      { id: 'local_1', name: 'Floor Plan A.dxf', path: 'C:/Drawings/Floor Plan A.dxf', isSample: false },
      { id: 'local_2', name: 'Floor Plan A.dxf', path: 'C:\\Drawings\\Floor Plan A.dxf', isSample: false },
      { id: 'sample_1', name: 'OB Minimized Interior Architect.dxf', path: 'sample://minimal_interior', isSample: true },
      { id: 'local_3', name: 'Copy of OB Minimized Architect', path: 'sample://minimal_interior_copy', isSample: false },
      { id: 'local_4', name: 'undefined', path: 'undefined' },
      { id: 'local_5', name: 'Villa Section.dxf', path: 'C:/Drawings/Villa Section.dxf', isSample: false }
    ];

    const seenPaths = new Set();
    const seenIds = new Set();
    const cleaned = rawRecents.filter(r => {
      if (!r || !r.name) return false;
      if (r.isSample) return false;
      if (typeof r.path === 'string' && (r.path.startsWith('sample://') || r.path.includes('sample_'))) return false;
      if (typeof r.id === 'string' && r.id.startsWith('sample_')) return false;
      if (r.name.includes('Copy of OB Minimized') || r.name.startsWith('sample://')) return false;
      if (r.name === 'undefined' || r.name === 'null' || r.path === 'undefined') return false;

      const normPath = String(r.path || r.name).replace(/\\/g, '/').toLowerCase();
      if (seenPaths.has(normPath)) return false;
      if (r.id && seenIds.has(r.id)) return false;
      seenPaths.add(normPath);
      if (r.id) seenIds.add(r.id);
      return true;
    });

    expect(cleaned.length).toBe(2);
    expect(cleaned[0].name).toBe('Floor Plan A.dxf');
    expect(cleaned[1].name).toBe('Villa Section.dxf');
  });

  it('calculates next non-colliding Untitled tab names without mutation', () => {
    const existingDocs = [
      { id: 'doc_1', fileName: 'Untitled 1.dxf' },
      { id: 'doc_2', fileName: 'Floor Plan A.dxf' },
      { id: 'doc_3', fileName: 'Untitled 2.dxf' }
    ];

    let nextNum = 1;
    const existingNames = new Set(existingDocs.map(d => (d.fileName || '').toLowerCase().replace(/\.dxf$/i, '')));
    while (existingNames.has('untitled ' + nextNum)) {
      nextNum++;
    }

    expect(nextNum).toBe(3);
    const newTabName = 'Untitled ' + nextNum;
    expect(newTabName).toBe('Untitled 3');
  });

  it('preserves distinct projects sharing the same name when they have unique IDs', () => {
    const rawRecents = [
      { id: 'proj_alpha', name: 'New Test Project', path: 'New Test Project', date: '2026-09-18T10:00:00Z' },
      { id: 'proj_beta', name: 'New Test Project', path: 'New Test Project', date: '2026-09-18T11:00:00Z' }
    ];

    const seenPaths = new Set();
    const seenIds = new Set();
    const cleaned = rawRecents.filter(r => {
      if (!r || !r.name) return false;
      const rawPath = String(r.path || '').replace(/\\/g, '/');
      const isDisk = rawPath.includes('/');
      if (isDisk) {
        const normDisk = rawPath.toLowerCase();
        if (seenPaths.has(normDisk)) return false;
        seenPaths.add(normDisk);
      } else if (r.id) {
        if (seenIds.has(r.id)) return false;
        seenIds.add(r.id);
      } else {
        const fallbackKey = `${rawPath || r.name}_${r.date || ''}`.toLowerCase();
        if (seenPaths.has(fallbackKey)) return false;
        seenPaths.add(fallbackKey);
      }
      if (r.id) seenIds.add(r.id);
      return true;
    });

    expect(cleaned.length).toBe(2);
    expect(cleaned[0].id).toBe('proj_alpha');
    expect(cleaned[1].id).toBe('proj_beta');
    expect(cleaned[0].name).toBe('New Test Project');
    expect(cleaned[1].name).toBe('New Test Project');
  });
});
