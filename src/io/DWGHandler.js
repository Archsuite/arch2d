/**
 * DWGHandler.js
 * Native AutoCAD DWG (.dwg) Import Pipeline for ArchitectCAD
 * 
 * Powered by acadrust compiled to WebAssembly (MIT License).
 * Parses binary DWG streams client-side (offline) and produces clean
 * AutoCAD DXF ASCII content for seamless ingestion into DXFHandler.
 */

import { init, convertDwgToDxf, LOCAL_WASM_BASE, CDN_WASM_BASE } from 'dwgdxf';

export class DWGHandler {
  static _initialized = false;
  static _initPromise = null;

  /**
   * AutoCAD DWG Version Signature Map
   */
  static DWG_VERSIONS = {
    'AC1032': 'AutoCAD 2018–2026 (AC1032)',
    'AC1027': 'AutoCAD 2013–2017 (AC1027)',
    'AC1024': 'AutoCAD 2010–2012 (AC1024)',
    'AC1021': 'AutoCAD 2007–2009 (AC1021)',
    'AC1018': 'AutoCAD 2004–2006 (AC1018)',
    'AC1015': 'AutoCAD 2000–2002 (AC1015)',
    'AC1014': 'AutoCAD R14 (AC1014)',
    'AC1012': 'AutoCAD R13 (AC1012)',
    'AC1009': 'AutoCAD R11/R12 (AC1009)',
    'AC1006': 'AutoCAD R10 (AC1006)'
  };

  /**
   * Detects if the given buffer, typed array, or file name represents an AutoCAD DWG file.
   * @param {Uint8Array|ArrayBuffer|Buffer|string} data 
   * @param {string} [fileName] 
   * @returns {boolean}
   */
  static isDWG(data, fileName = '') {
    if (fileName && typeof fileName === 'string' && fileName.toLowerCase().endsWith('.dwg')) {
      return true;
    }
    if (!data) return false;

    let headerStr = '';
    if (typeof data === 'string') {
      headerStr = data.substring(0, 6);
    } else if (data instanceof Uint8Array || (typeof Buffer !== 'undefined' && Buffer.isBuffer?.(data))) {
      if (data.length >= 6) {
        headerStr = String.fromCharCode(data[0], data[1], data[2], data[3], data[4], data[5]);
      }
    } else if (data instanceof ArrayBuffer) {
      if (data.byteLength >= 6) {
        const view = new Uint8Array(data, 0, 6);
        headerStr = String.fromCharCode(view[0], view[1], view[2], view[3], view[4], view[5]);
      }
    } else if (data && typeof data === 'object' && Array.isArray(data.data)) {
      if (data.data.length >= 6) {
        headerStr = String.fromCharCode(data.data[0], data.data[1], data.data[2], data.data[3], data.data[4], data.data[5]);
      }
    } else if (Array.isArray(data)) {
      if (data.length >= 6) {
        headerStr = String.fromCharCode(data[0], data[1], data[2], data[3], data[4], data[5]);
      }
    }

    return headerStr.startsWith('AC10') || headerStr.startsWith('MC0.0');
  }

  /**
   * Retrieves the DWG version code and human-readable release name from binary data.
   * @param {Uint8Array|ArrayBuffer|Buffer} data 
   * @returns {{code: string, description: string, supported: boolean}}
   */
  static getDWGVersion(data) {
    if (!data) return { code: 'UNKNOWN', description: 'Unknown Format', supported: false };

    let code = 'UNKNOWN';
    if (data instanceof Uint8Array || (typeof Buffer !== 'undefined' && Buffer.isBuffer?.(data))) {
      if (data.length >= 6) {
        code = String.fromCharCode(data[0], data[1], data[2], data[3], data[4], data[5]);
      }
    } else if (data && typeof data === 'object' && Array.isArray(data.data)) {
      if (data.data.length >= 6) {
        code = String.fromCharCode(data.data[0], data.data[1], data.data[2], data.data[3], data.data[4], data.data[5]);
      }
    } else if (Array.isArray(data)) {
      if (data.length >= 6) {
        code = String.fromCharCode(data[0], data[1], data[2], data[3], data[4], data[5]);
      }
    } else if (data instanceof ArrayBuffer) {
      if (data.byteLength >= 6) {
        const view = new Uint8Array(data, 0, 6);
        code = String.fromCharCode(view[0], view[1], view[2], view[3], view[4], view[5]);
      }
    } else if (typeof data === 'string' && data.length >= 6) {
      code = data.substring(0, 6);
    }

    const description = this.DWG_VERSIONS[code] || `AutoCAD Unknown (${code})`;
    const supported = !!this.DWG_VERSIONS[code];
    return { code, description, supported };
  }

  /**
   * Initializes the WebAssembly DWG converter engine.
   * Prefers local bundled offline assets; gracefully falls back to CDN if in browser without local wasm.
   */
  static async ensureInitialized() {
    if (this._initialized) return;
    if (this._initPromise) return this._initPromise;

    this._initPromise = (async () => {
      const isNodeOrElectron = typeof process !== 'undefined' && !!process.versions?.node;

      if (isNodeOrElectron) {
        // Node, Electron, or Vitest test runner: use local filesystem wasm directly
        try {
          // Resolve actual local wasm directory on disk
          let localWasmUrl = null;
          try {
            const req = typeof require === 'function' ? require : (typeof window !== 'undefined' && typeof window.require === 'function' ? window.require : null);
            if (req) {
              const pathMod = req('path');
              const fsMod = req('fs');
              const baseDir = typeof __dirname !== 'undefined' ? __dirname : (process.cwd ? process.cwd() : '');
              const candidates = [
                pathMod.resolve(baseDir, 'node_modules/dwgdxf/dist/wasm'),
                pathMod.resolve(baseDir, '../node_modules/dwgdxf/dist/wasm'),
                pathMod.resolve(baseDir, 'public/wasm/dwgdxf'),
                pathMod.resolve(baseDir, '../public/wasm/dwgdxf'),
                pathMod.resolve(baseDir, 'dist/wasm/dwgdxf')
              ];
              for (const cand of candidates) {
                if (fsMod.existsSync(cand) && fsMod.existsSync(pathMod.join(cand, 'dwgdxf_bg.wasm'))) {
                  const norm = cand.replace(/\\/g, '/');
                  localWasmUrl = 'file:///' + (norm.startsWith('/') ? norm.substring(1) : norm);
                  break;
                }
              }
            }
          } catch (e) {}

          await init({ wasmBase: localWasmUrl || LOCAL_WASM_BASE });
          this._initialized = true;
          return;
        } catch (nodeErr) {
          console.warn('[DWGHandler] Local filesystem WASM init failed in Node/Electron:', nodeErr);
        }
      }

      // Browser (HTTP/HTTPS client): Try local static assets first (/wasm/dwgdxf/)
      try {
        await init({ wasmBase: '/wasm/dwgdxf' });
        this._initialized = true;
        return;
      } catch (localErr) {
        console.warn('[DWGHandler] Local /wasm/dwgdxf asset not reachable, falling back to CDN:', localErr);
      }

      // Browser Fallback: CDN
      try {
        await init({ wasmBase: CDN_WASM_BASE });
        this._initialized = true;
      } catch (cdnErr) {
        console.error('[DWGHandler] Failed to initialize DWG WebAssembly engine:', cdnErr);
        throw cdnErr;
      }
    })();

    return this._initPromise;
  }

  /**
   * Converts AutoCAD DWG binary data into DXF ASCII text in-memory.
   * @param {Uint8Array|ArrayBuffer|Buffer} dwgData 
   * @param {Object} [options] 
   * @returns {Promise<{success: boolean, dxfText?: string, version?: string, entityCount?: number, error?: string}>}
   */
  static async convertDWGToDXF(dwgData, options = {}) {
    if (!dwgData) {
      return { success: false, error: 'No DWG data provided' };
    }

    try {
      // 0. Desktop Electron Native IPC Optimization:
      // If running inside Electron desktop app, delegate conversion directly to Node.js main process
      // which uses local native wasm offline without file:// or browser worker restrictions.
      const electronIpc = (typeof window !== 'undefined' && window.electronIpc) ||
                          (typeof window !== 'undefined' && typeof window.require === 'function' ? window.require('electron')?.ipcRenderer : null);
      if (electronIpc && typeof electronIpc.invoke === 'function') {
        try {
          const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
          const ipcRes = await electronIpc.invoke('dwg:convertToDXF', dwgData);
          if (ipcRes && ipcRes.success && ipcRes.dxfText) {
            const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime;
            const ver = this.getDWGVersion(dwgData);
            return {
              success: true,
              dxfText: ipcRes.dxfText,
              version: ver.description,
              versionCode: ver.code,
              durationMs: ipcRes.durationMs || Math.round(elapsed),
              dxfByteLength: ipcRes.dxfByteLength || ipcRes.dxfText.length
            };
          } else if (ipcRes && ipcRes.error) {
            console.warn('[DWGHandler] Electron IPC conversion returned error, falling back to local WASM:', ipcRes.error);
          }
        } catch (ipcErr) {
          console.warn('[DWGHandler] Electron IPC conversion invocation failed, falling back to local WASM:', ipcErr);
        }
      }

      // 1. Normalize input to Uint8Array
      let bytes;
      if (dwgData instanceof Uint8Array) {
        bytes = dwgData;
      } else if (dwgData instanceof ArrayBuffer) {
        bytes = new Uint8Array(dwgData);
      } else if (typeof Buffer !== 'undefined' && Buffer.isBuffer?.(dwgData)) {
        bytes = new Uint8Array(dwgData.buffer, dwgData.byteOffset, dwgData.byteLength);
      } else if (Array.isArray(dwgData)) {
        bytes = new Uint8Array(dwgData);
      } else if (dwgData && typeof dwgData === 'object' && Array.isArray(dwgData.data)) {
        // Serialized Node.js Buffer across IPC { type: 'Buffer', data: [...] }
        bytes = new Uint8Array(dwgData.data);
      } else if (typeof dwgData === 'string') {
        // Fallback for binary string
        bytes = new Uint8Array(dwgData.length);
        for (let i = 0; i < dwgData.length; i++) {
          bytes[i] = dwgData.charCodeAt(i) & 0xFF;
        }
      } else {
        throw new Error('Unsupported DWG data type: expected Buffer, ArrayBuffer, or Uint8Array');
      }

      // 2. Validate header
      const ver = this.getDWGVersion(bytes);
      if (!ver.supported && !bytes.subarray(0, 4).every((b, i) => b === 'AC10'.charCodeAt(i))) {
        console.warn(`[DWGHandler] Non-standard DWG header: ${ver.code}, attempting conversion anyway.`);
      }

      // 3. Initialize WebAssembly runtime
      await this.ensureInitialized();

      // 4. Run conversion via acadrust WASM
      const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const dxfBytes = await convertDwgToDxf(bytes);
      const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime;

      if (!dxfBytes || dxfBytes.length === 0) {
        throw new Error('DWG conversion returned empty DXF stream');
      }

      // 5. Decode DXF ASCII text
      const dxfText = new TextDecoder('utf-8').decode(dxfBytes);

      return {
        success: true,
        dxfText,
        version: ver.description,
        versionCode: ver.code,
        durationMs: Math.round(elapsed),
        byteLength: bytes.length,
        dxfByteLength: dxfBytes.length
      };
    } catch (err) {
      console.error('[DWGHandler] DWG conversion failed:', err);
      return {
        success: false,
        error: err.message || 'Unknown DWG decoding error'
      };
    }
  }
}
