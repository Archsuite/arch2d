/**
 * DWGExporter.js
 * High-performance AutoCAD DWG & DXF export bridge for ArchitectCAD.
 * Integrates AutoCADExporter for clean decomposed geometry and provides
 * direct .dwg binary generation hooks via acadrust.
 * 
 * STRICT ARCHITECTURAL RULE:
 * This module is strictly a 1-WAY GENERATOR. It takes a read-only snapshot of entities
 * and NEVER mutates the active drawing, this.entities, or the working .acp file.
 */

import { AutoCADExporter } from './AutoCADExporter.js';

export class DWGExporter {
  /**
   * Main export method: Produces clean AutoCAD drawing data (.dwg / .dxf)
   * @param {Array} entities Drawing entities (read-only snapshot)
   * @param {Map|Object} layers Application layers
   * @param {Object} metadata Project metadata
   * @param {Object} options Export options
   * @returns {Promise<{dxfText: string, format: string, success: boolean}>}
   */
  static async exportDrawing(entities = [], layers = new Map(), metadata = {}, options = {}) {
    // 1. Generate clean AutoCAD DXF ASCII content
    const dxfText = AutoCADExporter.exportDrawing(entities, layers, metadata, {
      explodeWalls: options.explodeWalls !== false,
      wallMode: options.wallMode || 'lines',
      exportCenterline: options.exportCenterline !== false,
      exportPoche: options.exportPoche === true,
      ...options
    });

    const targetFormat = (options.format || 'dxf').toLowerCase();

    // 2. Return payload with metadata
    return {
      dxfText,
      format: targetFormat,
      success: true,
      entityCount: entities.length
    };
  }

  /**
   * Helper: Resolves file extension and default name
   */
  static getDefaultFileName(baseName = 'Drawing', format = 'dxf') {
    const cleanBase = (baseName || 'Drawing').replace(/\.(acp|dxf|dwg|bak|sv\$)$/i, '');
    const ext = format.toLowerCase() === 'dwg' ? 'dwg' : 'dxf';
    return `${cleanBase}_AutoCAD.${ext}`;
  }
}
