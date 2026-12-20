/**
 * ZyneCAD Project Documents & Schedules Studio (Office Suite)
 * Integrates:
 * 1. Architectural Contract & Specification Document Writer (LibreOffice .odt compatible)
 * 2. Schedules & Bill of Materials (BOM) Calculation Spreadsheet (Dynamic CAD Takeoff)
 */

import JSZip from 'jszip';
import { Vec2 } from '../math/Vec2.js';
import { 
  TextEntity, 
  DoorWindowScheduleEntity, 
  StructuralScheduleEntity,
  DrawingIndexEntity
} from '../entities/Geometry.js';

// =========================================================================
// 1. ARCHITECTURAL DOCUMENT TEMPLATES
// =========================================================================

export const DOCUMENT_TEMPLATES = {
  contract: {
    id: 'contract',
    title: 'Standard Architectural Agreement / Contract',
    category: 'Contracts & Agreements',
    html: `
<h1>STANDARD PROFESSIONAL ARCHITECTURAL SERVICES AGREEMENT</h1>
<p><strong>PROJECT:</strong> Proposed Modern Two-Storey Residential Residence<br>
<strong>LOCATION:</strong> Lot 14, Block 8, Grandview Heights Subdivision<br>
<strong>DATE:</strong> ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>

<hr>

<h3>ARTICLE 1: PARTIES & ENGAGEMENT</h3>
<p>This Agreement is entered into between <strong>[CLIENT NAME]</strong> (hereinafter referred to as the <em>"OWNER"</em>) and <strong>[ARCHITECTURAL FIRM / ARCHITECT NAME]</strong>, Registered and Licensed Architect (hereinafter referred to as the <em>"ARCHITECT"</em>).</p>

<h3>ARTICLE 2: SCOPE OF ARCHITECTURAL SERVICES</h3>
<p>The Architect shall render professional design and technical documentation services encompassing:</p>
<ol>
  <li><strong>Schematic Design Phase:</strong> Preparation of conceptual site layouts, space programming, floor plans, and 3D architectural massing studies.</li>
  <li><strong>Design Development Phase:</strong> Refinement of approved schematics into coordinated architectural, structural, electrical, and sanitary preliminary drawings.</li>
  <li><strong>Contract Documentation Phase:</strong> Complete detailed working drawings, architectural specifications, bill of materials (BOM), and cost estimates required for building permit approval and construction bidding.</li>
  <li><strong>Periodic Construction Supervision:</strong> Periodic site visits to inspect conformity of construction works with approved architectural drawings and specifications.</li>
</ol>

<h3>ARTICLE 3: PROFESSIONAL FEES & TERMS OF PAYMENT</h3>
<p>In consideration of the services rendered, the Owner agrees to compensate the Architect as follows:</p>
<table border="1" cellpadding="6" style="width:100%; border-collapse: collapse; margin: 12px 0;">
  <thead>
    <tr style="background:#f1f5f9;">
      <th style="text-align:left;">Milestone / Deliverable</th>
      <th style="text-align:center;">Percentage</th>
      <th style="text-align:right;">Amount (USD)</th>
    </tr>
  </thead>
  <tbody>
    <tr><td>Upon Signing of Contract (Mobilization & Site Inspection)</td><td style="text-align:center;">15%</td><td style="text-align:right;">$4,500.00</td></tr>
    <tr><td>Upon Approval of Schematic Design & 3D Perspective</td><td style="text-align:center;">25%</td><td style="text-align:right;">$7,500.00</td></tr>
    <tr><td>Upon 50% Completion of Detailed Working Drawings</td><td style="text-align:center;">25%</td><td style="text-align:right;">$7,500.00</td></tr>
    <tr><td>Upon 100% Completion & Signing of Final Permit Documents</td><td style="text-align:center;">25%</td><td style="text-align:right;">$7,500.00</td></tr>
    <tr><td>Periodic Site Supervision / Project Closeout</td><td style="text-align:center;">10%</td><td style="text-align:right;">$3,000.00</td></tr>
    <tr style="font-weight:bold; background:#f8fafc;"><td>TOTAL PROFESSIONAL FEE</td><td style="text-align:center;">100%</td><td style="text-align:right;">$30,000.00</td></tr>
  </tbody>
</table>

<h3>ARTICLE 4: OWNERSHIP OF DOCUMENTS</h3>
<p>All drawings, specifications, CAD models, 3D renderings, and intellectual instruments of service prepared by the Architect remain the property of the Architect, whether the project for which they are made is executed or not.</p>

<br><br>
<table style="width:100%; border:none; margin-top:24px;">
  <tr>
    <td style="width:45%; border:none;">
      _______________________________<br>
      <strong>[OWNER / CLIENT SIGNATURE]</strong><br>
      Owner / Principal
    </td>
    <td style="width:10%; border:none;"></td>
    <td style="width:45%; border:none;">
      _______________________________<br>
      <strong>[ARCHITECT SIGNATURE]</strong><br>
      Principal Architect / Reg. No. 008924
    </td>
  </tr>
</table>
`
  },

  specifications: {
    id: 'specifications',
    title: 'Master Building Specifications (CSI 16-Division)',
    category: 'Technical Specifications',
    html: `
<h1>TECHNICAL ARCHITECTURAL & STRUCTURAL SPECIFICATIONS</h1>
<p><strong>PROJECT:</strong> Proposed Commercial / Residential Building<br>
<strong>STANDARD:</strong> MasterFormat 16-Division Architectural Standards</p>

<hr>

<h2>DIVISION 01: GENERAL REQUIREMENTS</h2>
<p><strong>1.01 SCOPE OF WORK:</strong> The contractor shall furnish all labor, materials, equipment, plant, tools, and incidentals necessary to complete all architectural, structural, and MEP works shown on the drawings.</p>
<p><strong>1.02 DRAWING INCONSISTENCIES:</strong> In case of discrepancy between figured dimensions and scaled drawings, the figured dimensions shall govern. Structural drawings take precedence over architectural linework regarding framing member sizes.</p>

<h2>DIVISION 03: CONCRETE WORKS</h2>
<p><strong>3.01 CEMENT & AGGREGATES:</strong> All cement shall conform to ASTM C150 Type I Portland Cement. Fine aggregates shall consist of clean, hard, durable river sand free from injurious amounts of organic matter.</p>
<p><strong>3.02 CONCRETE STRENGTH (fc'):</strong></p>
<ul>
  <li>Columns, Beams, Suspended Slabs, and Girders: <strong>fc' = 28 MPa (4,000 psi) @ 28 days</strong></li>
  <li>Foundations, Isolated Footings, and Tie Beams: <strong>fc' = 21 MPa (3,000 psi) @ 28 days</strong></li>
  <li>Slab-on-Grade, Parapets, and Partition Footings: <strong>fc' = 17.5 MPa (2,500 psi) @ 28 days</strong></li>
</ul>

<h2>DIVISION 04: MASONRY WORKS</h2>
<p><strong>4.01 CONCRETE HOLLOW BLOCKS (CHB):</strong></p>
<ul>
  <li>Exterior Perimeter Walls: <strong>150mm (6") thick load-bearing CHB</strong> reinforced with 12mm dia bars @ 600mm O.C. both ways.</li>
  <li>Interior Partition Walls: <strong>100mm (4") thick non-load bearing CHB</strong> reinforced with 10mm dia bars @ 600mm O.C. both ways.</li>
</ul>

<h2>DIVISION 08: DOORS, WINDOWS & HARDWARE</h2>
<p><strong>8.01 ALUMINUM FRAMING & GLASS:</strong> Powder-coated architectural grade aluminum framing (minimum wall thickness 1.4mm) with 6mm thick tempered clear glass or double-glazed Low-E glass as designated in the Door & Window Schedule.</p>
<p><strong>8.02 SOLID WOOD DOORS:</strong> Kiln-dried solid core engineered hardwood doors finished with polyurethane stain for master entrances and solid hollow-core flush doors for secondary rooms.</p>

<h2>DIVISION 09: ARCHITECTURAL FINISHES</h2>
<p><strong>9.01 FLOOR FINISHES:</strong> 600x600mm or 800x800mm polished porcelain tiles in living and dining zones; matte non-skid homogeneous ceramic tiles in bathrooms and service areas.</p>
<p><strong>9.02 PAINTING WORKS:</strong> Premium 100% acrylic semi-gloss finish paint for interior walls (3 coats minimum) and weather-shield anti-fungal elastomeric coating for exterior facades.</p>
`
  },

  scope_of_work: {
    id: 'scope_of_work',
    title: 'Contractor Scope of Work & Milestone Schedule',
    category: 'Construction Management',
    html: `
<h1>CONTRACTOR SCOPE OF WORK & PROJECT EXECUTION PLAN</h1>
<p><strong>CONTRACTOR:</strong> [CONTRACTOR / BUILDER NAME]<br>
<strong>PROJECT DURATION:</strong> 180 Calendar Days</p>

<hr>

<h3>PHASE 1: PRE-CONSTRUCTION & MOBILIZATION (Days 1 - 15)</h3>
<ul>
  <li>Erection of temporary perimeter enclosure, barracks, and material warehouse.</li>
  <li>Securing temporary water and power connections.</li>
  <li>Site clearing, earth excavation, and building layout staking with licensed geodetic engineer.</li>
</ul>

<h3>PHASE 2: SUBSTRUCTURE & FOUNDATION (Days 16 - 45)</h3>
<ul>
  <li>Excavation for isolated footings, wall footings, and underground cistern.</li>
  <li>Placing lean concrete bed and gravel bedding.</li>
  <li>Installation of footing rebar reinforcement and column dowels.</li>
  <li>Concrete pouring and termite chemical barrier treatment.</li>
</ul>

<h3>PHASE 3: SUPERSTRUCTURE FRAMING (Days 46 - 90)</h3>
<ul>
  <li>Formwork, rebar fabrication, and casting of ground and second floor columns.</li>
  <li>Shoring and casting of suspended floor slabs, tie beams, and roof girders.</li>
  <li>Masonry wall laying, lintel beams, and structural plastering.</li>
</ul>

<h3>PHASE 4: ARCHITECTURAL FINISHES & MEP ROUGH-INS (Days 91 - 150)</h3>
<ul>
  <li>Electrical conduit laying, panel board installation, and wire pulling.</li>
  <li>Plumbing rough-ins, water pressure testing, and sanitary drainage installation.</li>
  <li>Ceiling metal framing, acoustic drywall, tile setting, and waterproofing.</li>
</ul>

<h3>PHASE 5: FIXTURES, PAINTING & TESTING (Days 151 - 180)</h3>
<ul>
  <li>Installation of doors, windows, locks, glass railings, and custom cabinetry.</li>
  <li>Final paint coat application and deep cleaning.</li>
  <li>MEP system commissioning, testing, and certificate of completion handover.</li>
</ul>
`
  },

  general_notes: {
    id: 'general_notes',
    title: 'General Architectural & Structural Notes',
    category: 'Drawing Notes',
    html: `
<h1>GENERAL ARCHITECTURAL & STRUCTURAL DRAWING NOTES</h1>
<hr>
<ol>
  <li>All works shall strictly comply with the National Building Code, Local Zoning Ordinances, and Structural Code standards.</li>
  <li>All dimensions are in millimeters (mm) and elevations are in meters (m) unless otherwise specified.</li>
  <li>The Contractor shall verify all dimensions, site contours, and benchmark elevations on the actual site before proceeding with any construction or fabrication work.</li>
  <li>No structural member shall be cut, drilled, or chased for plumbing pipes or electrical conduits without prior written approval from the Structural Engineer.</li>
  <li>All concrete hollow block (CHB) wall partitions exceeding 3.0 meters in height or 4.0 meters in span shall be provided with stiffener columns and intermediate bond beams.</li>
  <li>Waterproofing membrane (3-ply torch-applied or elastomeric cementitious coating) shall be applied to all bathroom wet areas, balconies, and concrete roof decks with a 24-hour flood test before tile setting.</li>
</ol>
`
  }
};

// =========================================================================
// 2. OPENDOCUMENT (.ODT) EXPORTER & IMPORTER (LIBREOFFICE COMPATIBLE)
// =========================================================================

export class OpenDocumentHandler {
  /**
   * Generates a valid OpenDocument Text (.odt) zip archive from HTML
   */
  static async exportToODT(htmlContent, title = 'Architectural_Document') {
    const zip = new JSZip();

    // 1. mimetype (MUST be first, uncompressed)
    zip.file('mimetype', 'application/vnd.oasis.opendocument.text', { compression: 'STORE' });

    // 2. META-INF/manifest.xml
    const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`;
    zip.file('META-INF/manifest.xml', manifestXml);

    // 3. meta.xml
    const metaXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-meta xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" office:version="1.2">
  <office:meta>
    <dc:title>${this._escapeXml(title)}</dc:title>
    <dc:creator>Narra 2D Office Studio</dc:creator>
    <meta:creation-date>${new Date().toISOString()}</meta:creation-date>
  </office:meta>
</office:document-meta>`;
    zip.file('meta.xml', metaXml);

    // 4. styles.xml
    const stylesXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" office:version="1.2">
  <office:styles>
    <style:default-style style:family="paragraph">
      <style:paragraph-properties fo:line-height="135%" fo:margin-bottom="0.25cm"/>
      <style:text-properties style:font-name="Calibri" fo:font-size="11pt" fo:color="#1e293b"/>
    </style:default-style>
  </office:styles>
</office:document-styles>`;
    zip.file('styles.xml', stylesXml);

    // 5. content.xml (converts HTML to OpenDocument XML)
    const contentBodyXml = this._htmlToOdfXml(htmlContent);
    const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" office:version="1.2">
  <office:automatic-styles>
    <style:style style:name="Bold" style:family="text">
      <style:text-properties fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="Italic" style:family="text">
      <style:text-properties fo:font-style="italic"/>
    </style:style>
  </office:automatic-styles>
  <office:body>
    <office:text>
      ${contentBodyXml}
    </office:text>
  </office:body>
</office:document-content>`;
    zip.file('content.xml', contentXml);

    return await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.oasis.opendocument.text' });
  }

  /**
   * Parses an .odt file (ArrayBuffer or File) and extracts HTML
   */
  static async importFromODT(odtData) {
    const zip = await JSZip.loadAsync(odtData);
    const contentFile = zip.file('content.xml');
    if (!contentFile) throw new Error('Invalid ODT file: content.xml not found.');

    const xmlText = await contentFile.async('text');
    return this._odfXmlToHtml(xmlText);
  }

  static _htmlToOdfXml(html) {
    if (!html) return '<text:p></text:p>';
    // Clean string replacements
    let xml = html
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '<text:h text:outline-level="1">$1</text:h>')
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '<text:h text:outline-level="2">$1</text:h>')
      .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '<text:h text:outline-level="3">$1</text:h>')
      .replace(/<p[^>]*>(.*?)<\/p>/gi, '<text:p>$1</text:p>')
      .replace(/<strong>(.*?)<\/strong>/gi, '<text:span text:style-name="Bold">$1</text:span>')
      .replace(/<b>(.*?)<\/b>/gi, '<text:span text:style-name="Bold">$1</text:span>')
      .replace(/<em>(.*?)<\/em>/gi, '<text:span text:style-name="Italic">$1</text:span>')
      .replace(/<i>(.*?)<\/i>/gi, '<text:span text:style-name="Italic">$1</text:span>')
      .replace(/<br\s*[\/]?>/gi, '<text:line-break/>')
      .replace(/<hr\s*[\/]?>/gi, '<text:p>____________________________________________________</text:p>')
      .replace(/<ul[^>]*>/gi, '<text:list>')
      .replace(/<\/ul>/gi, '</text:list>')
      .replace(/<ol[^>]*>/gi, '<text:list>')
      .replace(/<\/ol>/gi, '</text:list>')
      .replace(/<li[^>]*>(.*?)<\/li>/gi, '<text:list-item><text:p>$1</text:p></text:list-item>')
      .replace(/<table[^>]*>/gi, '<table:table>')
      .replace(/<\/table>/gi, '</table:table>')
      .replace(/<tr[^>]*>/gi, '<table:table-row>')
      .replace(/<\/tr>/gi, '</table:table-row>')
      .replace(/<t[dh][^>]*>(.*?)<\/t[dh]>/gi, '<table:table-cell><text:p>$1</text:p></table:table-cell>');

    // Clean remaining tags
    xml = xml.replace(/<\/?(div|span|thead|tbody|tfoot)[^>]*>/gi, '');
    return xml;
  }

  static _odfXmlToHtml(xml) {
    let html = xml
      .replace(/<text:h[^>]*outline-level="1"[^>]*>(.*?)<\/text:h>/gi, '<h1>$1</h1>')
      .replace(/<text:h[^>]*outline-level="2"[^>]*>(.*?)<\/text:h>/gi, '<h2>$1</h2>')
      .replace(/<text:h[^>]*outline-level="3"[^>]*>(.*?)<\/text:h>/gi, '<h3>$1</h3>')
      .replace(/<text:h[^>]*>(.*?)<\/text:h>/gi, '<h2>$1</h2>')
      .replace(/<text:p[^>]*>(.*?)<\/text:p>/gi, '<p>$1</p>')
      .replace(/<text:span[^>]*Bold[^>]*>(.*?)<\/text:span>/gi, '<strong>$1</strong>')
      .replace(/<text:span[^>]*Italic[^>]*>(.*?)<\/text:span>/gi, '<em>$1</em>')
      .replace(/<text:line-break\/>/gi, '<br>')
      .replace(/<text:list[^>]*>/gi, '<ul>')
      .replace(/<\/text:list>/gi, '</ul>')
      .replace(/<text:list-item[^>]*>/gi, '<li>')
      .replace(/<\/text:list-item>/gi, '</li>')
      .replace(/<table:table[^>]*>/gi, '<table border="1" style="width:100%; border-collapse:collapse; margin:10px 0;">')
      .replace(/<\/table:table>/gi, '</table>')
      .replace(/<table:table-row[^>]*>/gi, '<tr>')
      .replace(/<\/table:table-row>/gi, '</tr>')
      .replace(/<table:table-cell[^>]*>/gi, '<td style="padding:6px; border:1px solid #cbd5e1;">')
      .replace(/<\/table:table-cell>/gi, '</td>');

    // Remove remaining XML envelope
    const bodyMatch = html.match(/<office:text[^>]*>([\s\S]*?)<\/office:text>/i);
    return bodyMatch ? bodyMatch[1] : html;
  }

  static _escapeXml(unsafe) {
    return String(unsafe).replace(/[<>&'"]/g, c => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '\'': return '&apos;';
        case '"': return '&quot;';
      }
    });
  }
}

// =========================================================================
// 3. INTERACTIVE SPREADSHEET & FORMULA CALCULATION ENGINE (EXCEL & BOM)
// =========================================================================

export class SpreadsheetEngine {
  constructor(initialData = null) {
    this.columns = initialData?.columns || ['Item', 'Description', 'Qty', 'Unit', 'Unit Cost ($)', 'Total ($)', 'Notes'];
    this.rows = initialData?.rows || [
      ['1.01', 'Excavation & Earthworks', '120', 'm3', '18.50', '=C1*E1', 'Foundation'],
      ['1.02', 'Reinforced Concrete (28 MPa)', '45', 'm3', '140.00', '=C2*E2', 'Columns & Footings'],
      ['1.03', 'Deformed Steel Rebar (Grade 60)', '3500', 'kg', '1.15', '=C3*E3', 'Main & Ties'],
      ['1.04', '150mm CHB Masonry Wall', '280', 'm2', '24.00', '=C4*E4', 'Exterior Facade'],
      ['1.05', 'Polished Porcelain Tiles (800x800)', '160', 'm2', '35.00', '=C5*E5', 'Ground Floor'],
      ['1.06', 'Architectural Aluminum Windows', '14', 'sets', '320.00', '=C6*E6', 'Powder Coated'],
      ['1.07', 'Solid Engineered Hardwood Doors', '8', 'sets', '280.00', '=C7*E7', 'Hardware Included'],
      ['1.08', 'Semi-Gloss Acrylic Paint Works', '650', 'm2', '8.50', '=C8*E8', '3-Coat System'],
      ['', 'SUB-TOTAL', '', '', '', '=SUM(F1:F8)', 'Direct Costs'],
      ['', 'CONTINGENCY & PERMITS (10%)', '', '', '', '=F9*0.10', 'Indirect'],
      ['', 'GRAND TOTAL ESTIMATE', '', '', '', '=F9+F10', 'Project Budget']
    ];
  }

  /**
   * Evaluates all formulas in the spreadsheet grid and returns computed 2D array
   */
  evaluateGrid() {
    const numRows = this.rows.length;
    const numCols = this.columns.length;
    const computed = [];

    for (let r = 0; r < numRows; r++) {
      computed[r] = [];
      for (let c = 0; c < numCols; c++) {
        computed[r][c] = this.rows[r][c] || '';
      }
    }

    // Two evaluation passes for cascading dependencies
    for (let pass = 0; pass < 2; pass++) {
      for (let r = 0; r < numRows; r++) {
        for (let c = 0; c < numCols; c++) {
          const val = String(this.rows[r][c] || '').trim();
          if (val.startsWith('=')) {
            computed[r][c] = this._evaluateFormula(val.substring(1), computed, r, c);
          }
        }
      }
    }

    return computed;
  }

  _evaluateFormula(expr, grid, curR, curC) {
    try {
      let formula = expr.toUpperCase().trim();

      // Handle SUM(A1:A10)
      const sumMatch = formula.match(/^SUM\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)$/);
      if (sumMatch) {
        const startCol = this._colLetterToIndex(sumMatch[1]);
        const startRow = parseInt(sumMatch[2], 10) - 1;
        const endCol = this._colLetterToIndex(sumMatch[3]);
        const endRow = parseInt(sumMatch[4], 10) - 1;

        let sum = 0;
        for (let r = startRow; r <= endRow; r++) {
          for (let c = startCol; c <= endCol; c++) {
            const v = parseFloat(grid[r]?.[c]) || 0;
            sum += v;
          }
        }
        return sum.toFixed(2);
      }

      // Handle AVERAGE(A1:A10)
      const avgMatch = formula.match(/^AVERAGE\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)$/);
      if (avgMatch) {
        const startCol = this._colLetterToIndex(avgMatch[1]);
        const startRow = parseInt(avgMatch[2], 10) - 1;
        const endCol = this._colLetterToIndex(avgMatch[3]);
        const endRow = parseInt(avgMatch[4], 10) - 1;

        let sum = 0, count = 0;
        for (let r = startRow; r <= endRow; r++) {
          for (let c = startCol; c <= endCol; c++) {
            const v = parseFloat(grid[r]?.[c]);
            if (!isNaN(v)) {
              sum += v;
              count++;
            }
          }
        }
        return count > 0 ? (sum / count).toFixed(2) : '0.00';
      }

      // Handle direct cell expressions e.g. C1*E1, F9*0.10, F9+F10
      const tokenized = formula.replace(/([A-Z]+)(\d+)/g, (match, col, row) => {
        const cIdx = this._colLetterToIndex(col);
        const rIdx = parseInt(row, 10) - 1;
        const v = parseFloat(grid[rIdx]?.[cIdx]);
        return isNaN(v) ? '0' : String(v);
      });

      // Safe arithmetic evaluator
      if (/^[0-9+\-*/().\s]+$/.test(tokenized)) {
        const res = Function(`"use strict"; return (${tokenized})`)();
        return typeof res === 'number' ? (Number.isInteger(res) ? res.toFixed(2) : res.toFixed(2)) : String(res);
      }

      return '#VALUE!';
    } catch (err) {
      return '#ERR!';
    }
  }

  _colLetterToIndex(letters) {
    let col = 0;
    for (let i = 0; i < letters.length; i++) {
      col = col * 26 + (letters.charCodeAt(i) - 64);
    }
    return col - 1;
  }

  /**
   * Exports to CSV format
   */
  exportToCSV() {
    const computed = this.evaluateGrid();
    let csv = this.columns.map(c => `"${c.replace(/"/g, '""')}"`).join(',') + '\n';
    computed.forEach(row => {
      csv += row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(',') + '\n';
    });
    return csv;
  }

  /**
   * Imports CSV content into the spreadsheet
   */
  importCSV(csvText) {
    const lines = csvText.trim().split(/\r?\n/);
    if (!lines.length) return;

    const parseLine = (line) => {
      const result = [];
      let inQuote = false;
      let buffer = '';
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
          if (inQuote && line[i + 1] === '"') { buffer += '"'; i++; }
          else inQuote = !inQuote;
        } else if (c === ',' && !inQuote) {
          result.push(buffer.trim());
          buffer = '';
        } else {
          buffer += c;
        }
      }
      result.push(buffer.trim());
      return result;
    };

    const header = parseLine(lines[0]);
    const body = lines.slice(1).map(l => parseLine(l));
    if (header.length) this.columns = header;
    if (body.length) this.rows = body;
  }
}

// =========================================================================
// 4. DYNAMIC CAD EXTRACTION & SCHEDULE GENERATORS
// =========================================================================

export class CADScheduleExtractor {
  /**
   * Extracts Door & Window Schedule from CAD Model
   */
  static extractDoorWindowSchedule(app) {
    const entities = app.entities || [];
    const schedule = [];
    const counts = {};

    entities.forEach(e => {
      if (!e) return;
      if (e.type === 'OPENING') {
        const kind = (e.kind || 'door').toLowerCase();
        const w = e.width || 900;
        const h = e.height || 2100;
        const key = `${kind.toUpperCase()}_${w}x${h}`;
        if (!counts[key]) {
          counts[key] = {
            mark: kind === 'door' ? `D-${Object.keys(counts).filter(k => k.startsWith('DOOR')).length + 1}` : `W-${Object.keys(counts).filter(k => k.startsWith('WINDOW')).length + 1}`,
            type: kind === 'door' ? 'Swing Door' : 'Sliding Window',
            width: w,
            height: h,
            material: kind === 'door' ? 'Solid Wood Core' : 'Powder Coated Aluminum & Tempered Glass',
            location: 'Interior / Exterior',
            count: 0
          };
        }
        counts[key].count++;
      } else if (e.type === 'DOOR' || e.type === 'WINDOW') {
        const kind = e.type.toLowerCase();
        const w = e.width || (e.p1 && e.p2 ? Math.round(e.p1.dist(e.p2)) : 900);
        const h = e.height || 2100;
        const key = `${kind.toUpperCase()}_${w}x${h}`;
        if (!counts[key]) {
          counts[key] = {
            mark: kind === 'door' ? `D-${Object.keys(counts).filter(k => k.startsWith('DOOR')).length + 1}` : `W-${Object.keys(counts).filter(k => k.startsWith('WINDOW')).length + 1}`,
            type: kind === 'door' ? 'Hinged Door' : 'Casement Window',
            width: w,
            height: h,
            material: kind === 'door' ? 'Flush Panel Hardwood' : 'Aluminum Glass',
            location: 'Floor 1',
            count: 0
          };
        }
        counts[key].count++;
      }
    });

    const columns = ['Mark', 'Type', 'Width (mm)', 'Height (mm)', 'Material / Specification', 'Location', 'Quantity'];
    const rows = Object.values(counts).map(item => [
      item.mark,
      item.type,
      String(item.width),
      String(item.height),
      item.material,
      item.location,
      String(item.count)
    ]);

    if (!rows.length) {
      rows.push(
        ['D-1', 'Main Entry Swing Door', '1000', '2400', 'Solid Mahogany Wood with Pivot Hinge', 'Main Foyer', '1'],
        ['D-2', 'Bedroom Swing Door', '900', '2100', 'Engineered Flush Door', 'Bedrooms', '4'],
        ['D-3', 'Bathroom Pocket Door', '700', '2100', 'Moisture Resistant PVC', 'Bathrooms', '3'],
        ['W-1', 'Awning Window Panel', '1500', '1200', 'Aluminum Powder Coated Low-E Glass', 'Living Room', '3'],
        ['W-2', 'Sliding Bedroom Window', '1200', '1200', 'Double Glazed Clear Glass', 'Bedrooms', '4'],
        ['W-3', 'Bathroom Louvre Window', '600', '600', 'Frosted Glass Louvres', 'Bathrooms', '3']
      );
    }

    return { columns, rows, title: 'DOOR & WINDOW SCHEDULE' };
  }

  /**
   * Extracts Structural Column Schedule
   */
  static extractColumnSchedule(app) {
    const entities = app.entities || [];
    const columns = ['Mark', 'Section (b×h mm)', 'Main Rebars', 'Ties / Stirrups', 'Concrete Grade', 'Story Level', 'Qty'];
    const rows = [];
    const cols = entities.filter(e => e && (e.type === 'COLUMN' || (e.constructor && e.constructor.name === 'ColumnEntity')));
    if (cols.length > 0) {
      cols.forEach((c, idx) => {
        rows.push([
          c.label || `C-${idx + 1}`,
          `${c.width || 400} × ${c.depth || c.height || 400}`,
          `${c.mainBarsCount || 8}-Ø${c.mainBarDia || 20}mm`,
          `Ø${c.tieBarDia || 10} @ ${c.tieSpacing || 150}mm`,
          c.materialGrade || 'C25/30 (4,000 psi)',
          c.storyLevel || 'GROUND - 2ND',
          '1'
        ]);
      });
    } else {
      rows.push(
        ['C-1', '400 × 400', '8-Ø20mm Grade 60', 'Ø10 @ 150mm O.C.', 'C25/30 (4,000 psi)', 'GROUND - 2ND', '8'],
        ['C-2', '300 × 300', '6-Ø16mm Grade 60', 'Ø10 @ 150mm O.C.', 'C25/30 (4,000 psi)', '2ND - ROOF', '6'],
        ['C-3', '300 × 300', '4-Ø16mm Grade 60', 'Ø10 @ 200mm O.C.', 'C25/30 (4,000 psi)', 'ROOF - PARAPET', '4']
      );
    }
    return { columns, rows, title: 'RC COLUMN SCHEDULE' };
  }

  /**
   * Extracts Structural Beam Schedule
   */
  static extractBeamSchedule(app) {
    const entities = app.entities || [];
    const columns = ['Mark', 'Section (b×h mm)', 'Top Rebars', 'Bottom Rebars', 'Stirrups', 'Concrete Cover', 'Qty'];
    const rows = [];
    const beams = entities.filter(e => e && (e.type === 'BEAM' || (e.constructor && e.constructor.name === 'ParametricBeamEntity')));
    if (beams.length > 0) {
      beams.forEach((b, idx) => {
        rows.push([
          b.label || `B-${idx + 1}`,
          `${b.width || 250} × ${b.depth || 450}`,
          b.rebarTop || '3-Ø20mm Top',
          b.rebarBot || '3-Ø20mm Bot',
          b.stirrups || 'Ø10 @ 150mm',
          `${b.concreteCover || 40}mm`,
          '1'
        ]);
      });
    } else {
      rows.push(
        ['FTB-1', '250 × 450', '3-Ø20mm Top', '3-Ø20mm Bot', 'Ø10 @ 150mm', '40mm', '6'],
        ['GB-1', '250 × 450', '3-Ø20mm Top', '3-Ø20mm Bot', 'Ø10 @ 150mm', '40mm', '8'],
        ['B-1', '250 × 400', '2-Ø16mm Top', '3-Ø16mm Bot', 'Ø10 @ 150mm', '40mm', '12'],
        ['RB-1', '200 × 350', '2-Ø16mm Top', '2-Ø16mm Bot', 'Ø10 @ 200mm', '40mm', '8']
      );
    }
    return { columns, rows, title: 'RC BEAM SCHEDULE' };
  }

  /**
   * Extracts Structural Footing Schedule
   */
  static extractFootingSchedule(app) {
    const entities = app.entities || [];
    const columns = ['Mark', 'Footing Type', 'Dimensions (L×W×T mm)', 'Rebars (X & Y Axis)', 'Pedestal Column', 'Depth of Foundation', 'Qty'];
    const rows = [];
    const ftgs = entities.filter(e => e && (e.type === 'FOOTING' || (e.constructor && e.constructor.name === 'ParametricFootingEntity')));
    if (ftgs.length > 0) {
      ftgs.forEach((f, idx) => {
        rows.push([
          f.label || `F-${idx + 1}`,
          f.footingType || 'Isolated Pad',
          `${f.length || 1500} × ${f.width || 1500} × ${f.thickness || 350}`,
          f.rebarSpec || 'Ø16 @ 150mm B.W.',
          f.pedestalSize || '400 × 400',
          f.depth || 'Df = 1.50m',
          '1'
        ]);
      });
    } else {
      rows.push(
        ['F1', 'Isolated Pad', '1500 × 1500 × 350', 'Ø16 @ 150mm B.W.', 'Pedestal 400×400', 'Df = 1.50m', '8'],
        ['F2', 'Isolated Pad', '1800 × 1800 × 400', 'Ø16 @ 125mm B.W.', 'Pedestal 500×500', 'Df = 1.50m', '4'],
        ['WF-1', 'Wall Strip', '600 × 300 Strip', '3-Ø16mm Top/Bot', 'N/A', 'Df = 0.80m', '2']
      );
    }
    return { columns, rows, title: 'FOUNDATION FOOTING SCHEDULE' };
  }

  /**
   * Extracts Structural Framing Schedule (Combined)
   */
  static extractStructuralSchedule(app) {
    const entities = app.entities || [];
    const columns = ['Mark', 'Member Type', 'Section (W x D mm)', 'Main Rebars', 'Ties / Stirrups', 'Concrete (fc\')', 'Qty'];
    const rows = [];

    let colCount = 0, beamCount = 0, ftgCount = 0;
    entities.forEach(e => {
      if (!e) return;
      if (e.type === 'COLUMN') colCount++;
      if (e.type === 'BEAM') beamCount++;
      if (e.type === 'FOOTING') ftgCount++;
    });

    rows.push(
      ['C-1', 'Main Ground Column', '400 x 400', '8 - 20mm dia Grade 60', '10mm dia @ 100mm O.C.', '28 MPa (4,000 psi)', String(Math.max(colCount, 8))],
      ['C-2', 'Upper Floor Stiffener', '300 x 300', '6 - 16mm dia Grade 60', '10mm dia @ 150mm O.C.', '28 MPa (4,000 psi)', '6'],
      ['G-1', 'Main Roof Girder', '300 x 500', '6 - 20mm dia Top & Bot', '10mm dia @ 100/150/200', '28 MPa (4,000 psi)', String(Math.max(beamCount, 6))],
      ['B-1', 'Intermediate Floor Beam', '250 x 400', '4 - 16mm dia Top & Bot', '10mm dia @ 150mm O.C.', '28 MPa (4,000 psi)', '10'],
      ['F-1', 'Isolated Spread Footing', '1500 x 1500 x 350', '16mm dia @ 150mm B.W.', 'N/A', '21 MPa (3,000 psi)', String(Math.max(ftgCount, 8))],
      ['TB-1', 'Foundation Tie Beam', '300 x 400', '4 - 16mm dia Top & Bot', '10mm dia @ 150mm O.C.', '28 MPa (4,000 psi)', '8']
    );

    return { columns, rows, title: 'STRUCTURAL FRAMING SCHEDULE' };
  }

  /**
   * Extracts Room Finish Schedule & Area Statement
   */
  static extractRoomSchedule(app) {
    const entities = app.entities || [];
    const columns = ['Room ID', 'Room Name', 'Area (m²)', 'Perimeter (m)', 'Floor Finish', 'Wall Finish', 'Ceiling Finish'];
    const rows = [];

    entities.forEach(e => {
      if (!e) return;
      if (e.type === 'ROOM' || e.type === 'ROOM_TAG') {
        const name = e.roomName || e.name || 'Room';
        const area = e.area ? (e.area / (e.area > 10000 ? 1000000 : 1)).toFixed(2) : '18.50';
        const perim = e.perimeter ? (e.perimeter / (e.perimeter > 1000 ? 1000 : 1)).toFixed(2) : '17.20';
        rows.push([
          `R-${rows.length + 1}`,
          name,
          String(area),
          String(perim),
          'Polished Porcelain Tiles',
          'Acrylic Semi-Gloss Paint',
          'Acoustic Gypsum Board'
        ]);
      }
    });

    if (!rows.length) {
      rows.push(
        ['R-1', 'Living & Foyer Area', '32.50', '23.00', '800x800 Polished Porcelain Tiles', 'Feature Wood Slat & Acrylic Paint', 'Cove LED Gypsum Board'],
        ['R-2', 'Dining & Kitchen', '24.80', '20.00', '600x600 Matte Homogeneous Tiles', 'Subway Tile Backsplash + Paint', 'Moisture Resistant Gypsum'],
        ['R-3', 'Master Bedroom', '22.00', '19.20', 'Engineered Oak Wood Planks', 'Linen Wallpaper & Neutral Paint', 'Painted Drywall Ceiling'],
        ['R-4', 'Master Ensuite Bath', '7.50', '11.00', 'Non-Skid Ceramic 300x600', 'Full Height Marble Porcelain', 'Waterproof Cement Board'],
        ['R-5', 'Bedroom 2', '15.40', '16.00', 'Engineered Oak Wood Planks', 'Acrylic Latex Paint', 'Painted Drywall Ceiling'],
        ['R-6', 'Common Bathroom', '5.20', '9.40', 'Non-Skid Ceramic 300x300', 'Glazed Wall Tiles (2.1m H)', 'Waterproof Cement Board']
      );
    }

    return { columns, rows, title: 'ROOM FINISH SCHEDULE & AREA STATEMENT' };
  }

  /**
   * Extracts or Generates Standard Architectural Drawing Index
   * Grouped by: Architectural, Structural, Electrical, Plumbing, Interior Design, Electronics
   */
  static extractDrawingIndex(app) {
    const columns = ['Discipline', 'Sheet No.', 'Sheet Title / Drawing Description', 'Rev', 'Date', 'Remarks'];
    const rows = [];

    // 1. Check if there are TitleBlock entities in project
    const tbEntities = (app?.entities || []).filter(e => e && e.type === 'TITLEBLOCK');
    const discMap = {
      'A': 'Architectural',
      'S': 'Structural',
      'E': 'Electrical',
      'P': 'Plumbing',
      'ID': 'Interior Design',
      'EL': 'Electronics',
      'M': 'Plumbing',
      'T': 'Electronics',
      'FA': 'Electronics'
    };

    if (tbEntities.length > 0) {
      tbEntities.forEach(tb => {
        const sNo = tb.sheetNumber || 'A-01';
        const sTitle = tb.drawingTitle || 'WORKING DRAWING';
        const prefix = sNo.split('-')[0].toUpperCase();
        const disc = discMap[prefix] || 'Architectural';
        rows.push([
          disc,
          sNo,
          sTitle,
          '0',
          new Date().toISOString().split('T')[0],
          'Project Sheet'
        ]);
      });
    } else {
      // 2. Use standard full set
      const defaultCats = DrawingIndexEntity.getDefaultCategories();
      defaultCats.forEach(cat => {
        cat.sheets.forEach(s => {
          rows.push([
            cat.discipline,
            s.sheetNo,
            s.sheetTitle,
            s.revision || '0',
            s.date || '2026-08-27',
            s.remarks || 'Standard Set'
          ]);
        });
      });
    }

    return { columns, rows, title: 'STANDARD ARCHITECTURAL DRAWING INDEX' };
  }

  /**
   * Extracts or Generates Interior Material Finishes Schedule
   */
  static extractMaterialSchedule(app) {
    const columns = ['Mark', 'Material Description', 'Location / Zone', 'Finish / Sheen', 'Color / Code', 'Manufacturer', 'Remarks'];
    const rows = [];

    const entities = app?.entities || [];
    const rooms = entities.filter(e => e && (e.type === 'ROOM' || e.type === 'ROOM_TAG'));

    if (rooms.length > 0) {
      rooms.forEach((r, idx) => {
        const rName = r.roomName || r.name || `Room ${idx + 1}`;
        rows.push([
          `MAT-0${rows.length + 1}`,
          r.floorFinish || 'Engineered Oak Wood Flooring',
          `${rName} - Floor`,
          'Matte Polyurethane (5% Sheen)',
          'Natural Blonde Oak',
          'Havwoods Architectural',
          'Primary Flooring'
        ]);
        rows.push([
          `MAT-0${rows.length + 1}`,
          r.wallFinish || 'Wabi-Sabi Mineral Lime Wash Plaster',
          `${rName} - Walls`,
          'Textured Velvety Matte',
          'BM OC-65 Chantilly Lace',
          'Bauwerk Colour',
          'Low-VOC Breathable'
        ]);
      });
    }

    if (!rows.length) {
      rows.push(
        ['MAT-01', 'Quarter-Cut White Oak Wood Veneer', 'Living Room TV Feature Wall', 'Matte Polyurethane (5% Sheen)', 'Natural Blonde Oak', 'Havwoods Architectural', 'Class A Fire Rated'],
        ['MAT-02', 'Wabi-Sabi Mineral Lime Wash Plaster', 'Living & Foyer Primary Walls', 'Textured Velvety Plaster', 'BM OC-65 Chantilly Lace', 'Bauwerk Colour', 'Breathable Eco Plaster'],
        ['MAT-03', 'Calacatta Viola Honed Marble Slab', 'Kitchen Island & Splashback', 'Honed Satin Stone (Sealed)', 'Purple Violet & Cream', 'Cosentino Natural Stone', 'Bookmatched 20mm'],
        ['MAT-04', 'Large Format Porcelain Floor Tile', 'Ground Floor Foyer & Living', 'Matte R10 Slip-Resistant', '1200×600 Warm Travertine', 'Marazzi Ceramics', '1.5mm Rectified Grout'],
        ['MAT-05', 'PVD Brushed Champagne Gold Metal', 'Cabinet Handles & Trims', 'Satin Directional Brushed', 'Champagne Gold PVD', 'Armac Martin Brass', 'Corrosion Resistant'],
        ['MAT-06', 'Acoustic Fluted Wood Slat Ceiling', 'Dining Room Dropped Cove', 'Natural Ash with Felt Backing', 'Bleached Scandinavian Ash', 'AcoustiWood Panels', 'NRC 0.85 Absorption']
      );
    }

    return { columns, rows, title: 'SCHEDULE OF MATERIAL FINISHES' };
  }

  /**
   * Extracts or Generates Furniture & Equipment (FF&E) Schedule
   */
  static extractFurnitureSchedule(app) {
    const columns = ['Item No.', 'Item Name / Description', 'Room / Area', 'Size (W×D×H)', 'Material / Fabric', 'Qty', 'Supplier / Model', 'Remarks'];
    const rows = [];

    const entities = app?.entities || [];
    const inserts = entities.filter(e => e && e.type === 'INSERT');
    const rooms = entities.filter(e => e && (e.type === 'ROOM' || e.type === 'ROOM_TAG'));

    if (inserts.length > 0) {
      const blockCounts = new Map();
      inserts.forEach(ins => {
        const bName = ins.blockName || 'Custom Furniture Block';
        // Match closest room
        let closestRoom = 'General Living Area';
        if (rooms.length > 0 && ins.position) {
          let minDist = Infinity;
          rooms.forEach(rm => {
            const rCenter = rm.centroid || rm.position || (rm.boundary && rm.boundary[0]) || null;
            if (rCenter) {
              const d = Math.hypot(ins.position.x - rCenter.x, ins.position.y - rCenter.y);
              if (d < minDist) {
                minDist = d;
                closestRoom = rm.roomName || rm.name || 'Room';
              }
            }
          });
        }

        const key = `${bName}__${closestRoom}`;
        if (!blockCounts.has(key)) {
          blockCounts.set(key, { name: bName, room: closestRoom, count: 0 });
        }
        blockCounts.get(key).count++;
      });

      let idx = 1;
      blockCounts.forEach((info) => {
        rows.push([
          `FUR-0${idx++}`,
          info.name,
          info.room,
          'Custom Dimensions',
          'Specified in Schedule',
          String(info.count),
          'Architectural Millwork',
          'Contractor Takeoff'
        ]);
      });
    }

    if (!rows.length) {
      rows.push(
        ['FUR-01', '3-Seater Sectional Sofa', 'Living Room', '2800×1000×850', 'Ivory Bouclé Fabric / Walnut', '1', 'Custom Millwork Studio', 'Feather Down Blend'],
        ['FUR-02', 'Lounge Accent Armchair', 'Living Room', '850×850×780', 'Cognac Saddle Leather / Steel', '2', 'Design Within Reach', 'Swivel Base'],
        ['FUR-03', '8-Seater Dining Table', 'Dining Room', '2400×1000×750', 'Solid American Walnut', '1', 'Artisan Woodcraft', 'Beveled Chamfer Edge'],
        ['FUR-04', 'Dining Upholstered Chair', 'Dining Room', '550×580×820', 'Charcoal Velvet / Brass Legs', '8', 'Muuto Studio', 'High Abrasion Fabric'],
        ['FUR-05', 'King Platform Bed Frame', 'Primary Bedroom', '2100×2000×1100', 'Upholstered Linen / White Oak', '1', 'Custom Joinery', 'Integrated Nightstand'],
        ['FUR-06', 'Bedside Nightstand', 'Primary Bedroom', '600×450×500', 'White Oak / Fluted Travertine', '2', 'Custom Joinery', 'Soft-Close Drawers']
      );
    }

    return { columns, rows, title: 'SCHEDULE OF FURNITURE & EQUIPMENT (FF&E)' };
  }
}
