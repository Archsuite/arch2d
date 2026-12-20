const fs = require('fs');

let js = fs.readFileSync('src/app/CADApplication.js', 'utf8');

// 1. Fix renderEntityToJSPDF
const oldPdfStart = `    const renderEntityToJSPDF = (e, transformWorldToPdf, vpScale, vpClipPoly, globalScale = 1) => {
      let annotativeScale = 1;
      if (e.annotative && vpScale !== undefined) {
        annotativeScale = 1 / vpScale;`;

const newPdfStart = `    const renderEntityToJSPDF = (e, transformWorldToPdf, vpScale, vpClipPoly, globalScale = 1) => {
      let annotativeScale = 1;
      if (e.annotative && vpScale !== undefined) {
        annotativeScale = 1 / vpScale;
        if (e.annotativeScales && e.annotativeScales.length > 0) {
           if (!e.annotativeScales.some(s => Math.abs(s - annotativeScale) < 0.01)) return;
        }
      `;

if (js.includes(oldPdfStart)) {
  js = js.replace(oldPdfStart, newPdfStart);
}

// 2. Fix renderModelEntitySVG
const oldSvgStart = `      const renderModelEntitySVG = (me, scale) => {
        const props = resolveProps(me);`;

const newSvgStart = `      const renderModelEntitySVG = (me, scale) => {
        if (me.annotative && me.annotativeScales && me.annotativeScales.length > 0 && scale !== undefined) {
           let vs = 1 / scale;
           if (!me.annotativeScales.some(s => Math.abs(s - vs) < 0.01)) return '';
        }
        const props = resolveProps(me);`;

if (js.includes(oldSvgStart)) {
  js = js.replace(oldSvgStart, newSvgStart);
}

fs.writeFileSync('src/app/CADApplication.js', js);
console.log("Fixed annotative visibility in Exporters!");
