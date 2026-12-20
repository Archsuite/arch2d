// ---- TitleBlock.js ----
// Canvas-rendered title blocks with multiple templates and editable fields.
import { getTypographyFont, getTypographyWeight } from './Geometry.js';

export class TitleBlock {
  constructor(template = 'standard') {
    this.template = template; // 'standard' | 'full-border' | 'minimal'
    this.fields = {
      projectName:  'Project Name',
      drawingTitle: 'Drawing Title',
      drawingNo:    'DWG-001',
      scale:        '1:1',
      sheetNo:      '1',
      totalSheets:  '1',
      date:         new Date().toLocaleDateString(),
      author:       'Author',
      checker:      '',
      company:      'Company Name',
      revision:     'A',
      description:  '',
    };
  }

  // Draw the title block on a canvas context.
  // `paperX`, `paperY` = top-left corner of paper in SCREEN coords
  // `paperW`, `paperH` = paper width/height in SCREEN pixels
  draw(ctx, paperX, paperY, paperW, paperH) {
    ctx.save();
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#000';
    ctx.font = "bold 10px 'Segoe UI', Arial, sans-serif";

    if(this.template === 'minimal') {
      this._drawMinimal(ctx, paperX, paperY, paperW, paperH);
    } else if(this.template === 'full-border') {
      this._drawFullBorder(ctx, paperX, paperY, paperW, paperH);
    } else {
      this._drawStandard(ctx, paperX, paperY, paperW, paperH);
    }

    ctx.restore();
  }

  _drawStandard(ctx, px, py, pw, ph) {
    // Outer margin border
    const margin = pw * 0.015;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + margin, py + margin, pw - margin*2, ph - margin*2);

    // Title block box in bottom-right corner
    const tbW = pw * 0.50;
    const tbH = ph * 0.15;
    const tbX = px + pw - margin - tbW;
    const tbY = py + ph - margin - tbH;

    // White fill
    ctx.fillStyle = '#fff';
    ctx.fillRect(tbX, tbY, tbW, tbH);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tbX, tbY, tbW, tbH);

    const row = tbH / 4;
    const col1 = tbW * 0.40;
    const col2 = tbW * 0.20;
    const col3 = tbW * 0.20;
    const col4 = tbW * 0.20;

    ctx.lineWidth = 0.5;
    // Horizontal lines
    for(let i=1; i<4; i++) {
      ctx.beginPath(); ctx.moveTo(tbX, tbY + row*i); ctx.lineTo(tbX+tbW, tbY+row*i); ctx.stroke();
    }
    // Vertical separators (row 1-3)
    ctx.beginPath(); ctx.moveTo(tbX+col1, tbY+row); ctx.lineTo(tbX+col1, tbY+tbH); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tbX+col1+col2, tbY+row); ctx.lineTo(tbX+col1+col2, tbY+tbH); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tbX+col1+col2+col3, tbY+row); ctx.lineTo(tbX+col1+col2+col3, tbY+tbH); ctx.stroke();

    ctx.fillStyle = '#000';
    const fs = Math.max(6, Math.min(10, ph * 0.011));

    // Company name (row 0, full width)
    ctx.font = `bold ${fs*1.2}px 'Segoe UI', Arial, sans-serif`;
    ctx.fillText(this.fields.company, tbX + 4, tbY + row * 0.65);

    ctx.font = `bold ${fs*1.1}px 'Segoe UI', Arial, sans-serif`;
    ctx.fillText(this.fields.projectName, tbX + 4, tbY + row * 1.45);
    ctx.font = `${fs}px 'Segoe UI', Arial, sans-serif`;
    this._label(ctx, tbX + 4, tbY + row * 1.1, 'Project');
    this._label(ctx, tbX + 4, tbY + row * 2.1, 'Title');

    const dtFont = getTypographyFont('drawing_titles', "'Segoe UI', Arial, sans-serif");
    const dtWeight = getTypographyWeight('drawing_titles', 'bold');
    ctx.font = `${dtWeight} ${fs*1.1}px ${dtFont}`;
    ctx.fillText(this.fields.drawingTitle, tbX + 4, tbY + row * 2.45);

    // Row 3 - Scale / Date / Sheet
    ctx.font = `${fs*0.9}px 'Segoe UI', Arial, sans-serif`;
    this._labelVal(ctx, tbX+4, tbY+row*3+row/2, 'Scale', this.fields.scale, fs);
    this._labelVal(ctx, tbX+col1+4, tbY+row*3+row/2, 'Date', this.fields.date, fs);
    this._labelVal(ctx, tbX+col1+col2+4, tbY+row*3+row/2, 'Rev', this.fields.revision, fs);
    this._labelVal(ctx, tbX+col1+col2+col3+4, tbY+row*3+row/2, 'Sheet', `${this.fields.sheetNo}/${this.fields.totalSheets}`, fs);

    // Drawing number top right
    ctx.font = `bold ${fs*0.9}px 'Segoe UI', Arial, sans-serif`;
    const dnX = tbX + tbW - 4;
    ctx.textAlign = 'right';
    ctx.fillText(this.fields.drawingNo, dnX, tbY + row * 0.65);
    ctx.textAlign = 'left';
  }

  _drawFullBorder(ctx, px, py, pw, ph) {
    // Outer frame
    const m = pw * 0.018;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    ctx.strokeRect(px + m, py + m, pw - m*2, ph - m*2);

    // Inner frame
    ctx.lineWidth = 1;
    ctx.strokeRect(px + m + 5, py + m + 5, pw - m*2 - 10, ph - m*2 - 10);

    // Title strip on bottom
    const stripH = ph * 0.13;
    const stripY = py + ph - m - stripH;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px + m, stripY, pw - m*2, stripH);

    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(px + m, stripY, pw - m*2, stripH);
    ctx.fillStyle = '#000';

    const fs = Math.max(7, Math.min(11, ph * 0.012));
    const col = (pw - m*2) / 5;

    // Vertical dividers
    for(let i=1; i<5; i++) {
      ctx.beginPath();
      ctx.moveTo(px+m+col*i, stripY); ctx.lineTo(px+m+col*i, stripY+stripH);
      ctx.stroke();
    }

    const midY = stripY + stripH/2;
    ctx.font = `bold ${fs*1.3}px 'Segoe UI', Arial, sans-serif`;
    ctx.fillText(this.fields.company, px + m + 4, midY - 2);
    ctx.font = `${fs}px 'Segoe UI', Arial, sans-serif`;
    ctx.fillText(this.fields.projectName, px + m + 4, midY + fs + 2);

    const dtFontFull = getTypographyFont('drawing_titles', "'Segoe UI', Arial, sans-serif");
    const dtWeightFull = getTypographyWeight('drawing_titles', 'bold');
    ctx.font = `${dtWeightFull} ${fs*1.1}px ${dtFontFull}`;
    ctx.fillText(this.fields.drawingTitle, px + m + col + 4, midY + 2);

    this._labelVal(ctx, px+m+col*2+4, midY, 'Scale', this.fields.scale, fs);
    this._labelVal(ctx, px+m+col*3+4, midY, 'Date', this.fields.date, fs);
    this._labelVal(ctx, px+m+col*4+4, midY, `Sheet ${this.fields.sheetNo}/${this.fields.totalSheets}`, this.fields.drawingNo, fs);
  }

  _drawMinimal(ctx, px, py, pw, ph) {
    const m = pw * 0.01;
    const stripH = ph * 0.06;
    const stripY = py + ph - m - stripH;

    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(px + m, stripY, pw - m*2, stripH);

    const fs = Math.max(6, Math.min(9, ph * 0.009));
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${fs*1.2}px 'Segoe UI', Arial, sans-serif`;
    ctx.fillText(this.fields.company + ' — ' + this.fields.projectName, px + m + 8, stripY + stripH*0.45);

    const dtFontMin = getTypographyFont('drawing_titles', "'Segoe UI', Arial, sans-serif");
    ctx.font = `${fs}px ${dtFontMin}`;
    ctx.fillStyle = '#aaa';
    ctx.fillText(this.fields.drawingTitle, px + m + 8, stripY + stripH*0.8);

    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';
    ctx.font = `bold ${fs}px 'Segoe UI', Arial, sans-serif`;
    ctx.fillText(`${this.fields.drawingNo}  |  Rev ${this.fields.revision}  |  Sheet ${this.fields.sheetNo}/${this.fields.totalSheets}  |  ${this.fields.date}`, px + pw - m - 8, stripY + stripH*0.6);
    ctx.textAlign = 'left';

    // Thin border
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + m, py + m, pw - m*2, ph - m*2);
  }

  _label(ctx, x, y, text) {
    const prevFont = ctx.font;
    ctx.font = `8px 'Segoe UI', Arial, sans-serif`;
    ctx.fillStyle = '#555';
    ctx.fillText(text, x, y);
    ctx.font = prevFont;
    ctx.fillStyle = '#000';
  }

  _labelVal(ctx, x, y, label, value, fs) {
    ctx.font = `${fs*0.8}px 'Segoe UI', Arial, sans-serif`;
    ctx.fillStyle = '#666';
    ctx.fillText(label, x, y - fs*0.6);
    ctx.font = `bold ${fs}px 'Segoe UI', Arial, sans-serif`;
    ctx.fillStyle = '#000';
    ctx.fillText(value, x, y + fs*0.2);
  }
}
