/**
 * GPUBatcher2D.js
 * High-Performance WebGL2 Instanced 2D Geometry Batcher for ZyneCAD
 * 
 * Provides Rayon / AutoCAD-grade GPU hardware acceleration:
 * - Batches lines, polylines, walls, rectangles, and polygons into GPU Vertex Buffers (VBOs).
 * - Executes instanced draw calls on NVIDIA / dedicated GPU in parallel.
 * - Screen-space anti-aliasing and lineweight scaling directly in vertex & fragment shaders.
 */

export class GPUBatcher2D {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.gl = this.canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
      desynchronized: true
    });

    this.isSupported = !!(this.gl && typeof this.gl.createShader === 'function' && typeof this.gl.createBuffer === 'function');
    this.isContextLost = false;
    if (!this.isSupported) {
      console.warn('[GPUBatcher2D] WebGL2 not supported in current environment. Using 2D fallback.');
      return;
    }

    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.warn('[GPUBatcher2D] WebGL context lost. Automatic fallback active.');
      this.isContextLost = true;
    }, false);

    this.canvas.addEventListener('webglcontextrestored', () => {
      console.info('[GPUBatcher2D] WebGL context restored. Rebuilding GPU pipelines.');
      this.isContextLost = false;
      this.initShaders();
      this.initBuffers();
    }, false);

    this.initShaders();
    this.initBuffers();
    this.lineCount = 0;
    this.triVertexCount = 0;
    this.maxLines = 65536;
    this.maxTris = 65536;
  }

  initShaders() {
    const gl = this.gl;

    // --- 1. Instanced Anti-Aliased Line Shader ---
    const lineVS = `#version 300 es
      precision highp float;
      layout(location = 0) in vec2 aQuadVertex; // Quad [-0.5, -0.5] to [0.5, 0.5]
      layout(location = 1) in vec2 aP1;
      layout(location = 2) in vec2 aP2;
      layout(location = 3) in vec4 aColor;
      layout(location = 4) in float aThickness;

      uniform mat3 uMatrix;
      uniform vec2 uResolution;

      out vec4 vColor;
      out vec2 vLocalPos;
      out float vThickness;

      void main() {
        vColor = aColor;
        vThickness = aThickness;
        vLocalPos = aQuadVertex;

        vec3 s1 = uMatrix * vec3(aP1, 1.0);
        vec3 s2 = uMatrix * vec3(aP2, 1.0);

        vec2 p1 = s1.xy;
        vec2 p2 = s2.xy;

        vec2 dir = p2 - p1;
        float len = length(dir);
        vec2 normDir = len > 1e-5 ? dir / len : vec2(1.0, 0.0);
        vec2 normal = vec2(-normDir.y, normDir.x);

        float halfWidth = max(0.5, aThickness * 0.5);
        vec2 worldPos = p1 + dir * (aQuadVertex.x + 0.5) + normal * (aQuadVertex.y * (halfWidth * 2.0));

        // Convert screen pixel position to NDC [-1, 1]
        vec2 ndc = (worldPos / uResolution) * 2.0 - 1.0;
        ndc.y = -ndc.y; // Flip Y for top-left origin
        gl_Position = vec4(ndc, 0.0, 1.0);
      }
    `;

    const lineFS = `#version 300 es
      precision highp float;
      in vec4 vColor;
      in vec2 vLocalPos;
      in float vThickness;
      out vec4 fragColor;

      void main() {
        // Screen-space smooth edge antialiasing
        float dist = abs(vLocalPos.y) * 2.0;
        float aa = clamp((1.0 - dist) * 1.5, 0.0, 1.0);
        fragColor = vec4(vColor.rgb, vColor.a * aa);
      }
    `;

    this.lineProgram = this.createProgram(lineVS, lineFS);
    this.lineUniforms = {
      uMatrix: gl.getUniformLocation(this.lineProgram, 'uMatrix'),
      uResolution: gl.getUniformLocation(this.lineProgram, 'uResolution')
    };

    // --- 2. Triangulated Polygon & Fill Shader ---
    const triVS = `#version 300 es
      precision highp float;
      layout(location = 0) in vec2 aPosition;
      layout(location = 1) in vec4 aColor;

      uniform mat3 uMatrix;
      uniform vec2 uResolution;

      out vec4 vColor;

      void main() {
        vColor = aColor;
        vec3 screenPos = uMatrix * vec3(aPosition, 1.0);
        vec2 ndc = (screenPos.xy / uResolution) * 2.0 - 1.0;
        ndc.y = -ndc.y;
        gl_Position = vec4(ndc, 0.0, 1.0);
      }
    `;

    const triFS = `#version 300 es
      precision highp float;
      in vec4 vColor;
      out vec4 fragColor;

      void main() {
        fragColor = vColor;
      }
    `;

    this.triProgram = this.createProgram(triVS, triFS);
    this.triUniforms = {
      uMatrix: gl.getUniformLocation(this.triProgram, 'uMatrix'),
      uResolution: gl.getUniformLocation(this.triProgram, 'uResolution')
    };
  }

  createShader(type, src) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('[GPUBatcher2D] Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  createProgram(vsSrc, fsSrc) {
    const gl = this.gl;
    const vs = this.createShader(gl.VERTEX_SHADER, vsSrc);
    const fs = this.createShader(gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('[GPUBatcher2D] Program link error:', gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  initBuffers() {
    const gl = this.gl;

    // Line Quad Mesh [-0.5, -0.5] to [0.5, 0.5]
    const quadVertices = new Float32Array([
      -0.5, -0.5,
       0.5, -0.5,
      -0.5,  0.5,
       0.5, -0.5,
       0.5,  0.5,
      -0.5,  0.5
    ]);

    this.lineQuadVAO = gl.createVertexArray();
    gl.bindVertexArray(this.lineQuadVAO);

    this.quadVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVBO);
    gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Instanced Line Buffer (P1, P2, Color, Thickness)
    // 2 (p1) + 2 (p2) + 4 (rgba) + 1 (thickness) = 9 floats per line instance
    this.lineInstanceData = new Float32Array(this.maxLines * 9);
    this.lineInstanceVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineInstanceVBO);
    gl.bufferData(gl.ARRAY_BUFFER, this.lineInstanceData.byteLength, gl.DYNAMIC_DRAW);

    const stride = 9 * 4;
    // aP1 (loc 1)
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(1, 1);

    // aP2 (loc 2)
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 2 * 4);
    gl.vertexAttribDivisor(2, 1);

    // aColor (loc 3)
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 4 * 4);
    gl.vertexAttribDivisor(3, 1);

    // aThickness (loc 4)
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 8 * 4);
    gl.vertexAttribDivisor(4, 1);

    gl.bindVertexArray(null);

    // Triangulated Polygon Buffer
    // 2 (pos) + 4 (color) = 6 floats per vertex
    this.triVAO = gl.createVertexArray();
    gl.bindVertexArray(this.triVAO);

    this.triData = new Float32Array(this.maxTris * 6 * 3);
    this.triVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.triVBO);
    gl.bufferData(gl.ARRAY_BUFFER, this.triData.byteLength, gl.DYNAMIC_DRAW);

    const triStride = 6 * 4;
    // aPosition (loc 0)
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, triStride, 0);

    // aColor (loc 1)
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, triStride, 2 * 4);

    gl.bindVertexArray(null);
  }

  resize(width, height) {
    if (!this.isSupported) return;
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
    }
  }

  begin() {
    this.lineCount = 0;
    this.triVertexCount = 0;
  }

  beginBatch() {
    this.begin();
  }

  parseColor(colorStr, alpha = 1.0) {
    if (!colorStr || colorStr === 'ByLayer' || colorStr === 'none') {
      return [0.0, 0.0, 0.0, alpha];
    }
    if (colorStr.startsWith('#')) {
      let hex = colorStr.slice(1);
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      if (hex.length === 6) {
        const r = parseInt(hex.slice(0, 2), 16) / 255;
        const g = parseInt(hex.slice(2, 4), 16) / 255;
        const b = parseInt(hex.slice(4, 6), 16) / 255;
        return [r, g, b, alpha];
      }
    }
    if (colorStr.startsWith('rgba') || colorStr.startsWith('rgb')) {
      const parts = colorStr.match(/[\d.]+/g);
      if (parts && parts.length >= 3) {
        const r = parseFloat(parts[0]) / 255;
        const g = parseFloat(parts[1]) / 255;
        const b = parseFloat(parts[2]) / 255;
        const a = parts.length >= 4 ? parseFloat(parts[3]) : alpha;
        return [r, g, b, a];
      }
    }
    return [0.2, 0.7, 1.0, alpha];
  }

  pushLine(x1, y1, x2, y2, colorStr, thickness = 1.0, alpha = 1.0) {
    if (this.lineCount >= this.maxLines) return;
    const [r, g, b, a] = this.parseColor(colorStr, alpha);
    const offset = this.lineCount * 9;
    this.lineInstanceData[offset + 0] = x1;
    this.lineInstanceData[offset + 1] = y1;
    this.lineInstanceData[offset + 2] = x2;
    this.lineInstanceData[offset + 3] = y2;
    this.lineInstanceData[offset + 4] = r;
    this.lineInstanceData[offset + 5] = g;
    this.lineInstanceData[offset + 6] = b;
    this.lineInstanceData[offset + 7] = a;
    this.lineInstanceData[offset + 8] = thickness;
    this.lineCount++;
  }

  pushTriangle(p1, p2, p3, colorStr, alpha = 1.0) {
    if (this.triVertexCount + 3 >= this.maxTris * 3) return;
    const [r, g, b, a] = this.parseColor(colorStr, alpha);
    const pts = [p1, p2, p3];
    for (let i = 0; i < 3; i++) {
      const offset = (this.triVertexCount + i) * 6;
      this.triData[offset + 0] = pts[i].x;
      this.triData[offset + 1] = pts[i].y;
      this.triData[offset + 2] = r;
      this.triData[offset + 3] = g;
      this.triData[offset + 4] = b;
      this.triData[offset + 5] = a;
    }
    this.triVertexCount += 3;
  }

  pushQuad(p1, p2, p3, p4, colorStr, alpha = 1.0) {
    this.pushTriangle(p1, p2, p3, colorStr, alpha);
    this.pushTriangle(p1, p3, p4, colorStr, alpha);
  }

  pushCircle(cx, cy, r, colorStr, thickness = 1.0, alpha = 1.0, segments = 32) {
    const step = (Math.PI * 2) / segments;
    let prevX = cx + r;
    let prevY = cy;
    for (let i = 1; i <= segments; i++) {
      const ang = i * step;
      const curX = cx + Math.cos(ang) * r;
      const curY = cy + Math.sin(ang) * r;
      this.pushLine(prevX, prevY, curX, curY, colorStr, thickness, alpha);
      prevX = curX;
      prevY = curY;
    }
  }

  pushArc(cx, cy, r, startAngle, endAngle, colorStr, thickness = 1.0, alpha = 1.0, segments = 24) {
    let diff = endAngle - startAngle;
    if (diff < 0) diff += Math.PI * 2;
    const step = diff / segments;
    let prevX = cx + Math.cos(startAngle) * r;
    let prevY = cy + Math.sin(startAngle) * r;
    for (let i = 1; i <= segments; i++) {
      const ang = startAngle + i * step;
      const curX = cx + Math.cos(ang) * r;
      const curY = cy + Math.sin(ang) * r;
      this.pushLine(prevX, prevY, curX, curY, colorStr, thickness, alpha);
      prevX = curX;
      prevY = curY;
    }
  }

  pushPolygon(pts, colorStr, alpha = 1.0) {
    if (!pts || pts.length < 3) return;
    // Convex / ear-clipping fan approximation for CAD slabs and column cores
    const p0 = pts[0];
    for (let i = 1; i < pts.length - 1; i++) {
      this.pushTriangle(p0, pts[i], pts[i + 1], colorStr, alpha);
    }
  }

  batchEntities(entities, tf, layers, isDark = true) {
    if (!this.isSupported || !entities || entities.length === 0) return 0;
    this.beginBatch();

    const defColor = isDark ? '#ffffff' : '#09090b';

    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (!e || e.visible === false) continue;
      
      const layer = layers && e.layer ? layers.get(e.layer) : null;
      if (layer && (!layer.visible || layer.frozen)) continue;
      const alpha = (layer && layer.locked) ? 0.4 : (e.opacity !== undefined ? e.opacity : 1.0);

      const ec = e.color || 'ByLayer';
      const isByLayer = typeof ec === 'string' && (ec.toLowerCase() === 'bylayer' || ec.toLowerCase() === 'byblock');
      let color = isByLayer && layer ? layer.color : ec;
      if (!color || (typeof color === 'string' && (color.toLowerCase() === 'bylayer' || color.toLowerCase() === 'byblock'))) {
        color = layer ? layer.color : defColor;
      }
      let rawLw = e.lineweight;
      if (rawLw === undefined || rawLw === null || rawLw === 'ByLayer' || rawLw === 'bylayer') {
        rawLw = layer ? layer.lineweight : 0.25;
      }
      if (rawLw === 'Default' || rawLw === 'default' || rawLw === 'ByLayer' || rawLw === 'bylayer' || rawLw === undefined || rawLw === null) {
        rawLw = 0.25;
      }
      let numLw = typeof rawLw === 'number' ? rawLw : parseFloat(rawLw);
      if (isNaN(numLw)) numLw = 0.25;
      if (numLw > 3) numLw = numLw / 100;
      const lw = (numLw === 0) ? 0.8 : Math.max(0.5, numLw * 3.78);

      if (e.type === 'LINE' && e.p1 && e.p2) {
        this.pushLine(e.p1.x, e.p1.y, e.p2.x, e.p2.y, color, lw, alpha);
      } else if (e.type === 'RECTANGLE' && e.p1 && e.p2) {
        const x1 = Math.min(e.p1.x, e.p2.x);
        const y1 = Math.min(e.p1.y, e.p2.y);
        const x2 = Math.max(e.p1.x, e.p2.x);
        const y2 = Math.max(e.p1.y, e.p2.y);
        if (e.fill && e.fillColor) {
          this.pushQuad({x: x1, y: y1}, {x: x2, y: y1}, {x: x2, y: y2}, {x: x1, y: y2}, e.fillColor, alpha * (e.fillOpacity || 0.5));
        }
        this.pushLine(x1, y1, x2, y1, color, lw, alpha);
        this.pushLine(x2, y1, x2, y2, color, lw, alpha);
        this.pushLine(x2, y2, x1, y2, color, lw, alpha);
        this.pushLine(x1, y2, x1, y1, color, lw, alpha);
      } else if (e.type === 'POLYLINE' && e.points && e.points.length > 1) {
        for (let j = 0; j < e.points.length - 1; j++) {
          this.pushLine(e.points[j].x, e.points[j].y, e.points[j + 1].x, e.points[j + 1].y, color, lw, alpha);
        }
        if (e.closed && e.points.length > 2) {
          this.pushLine(e.points[e.points.length - 1].x, e.points[e.points.length - 1].y, e.points[0].x, e.points[0].y, color, lw, alpha);
        }
      } else if (e.type === 'WALL' && e.p1 && e.p2) {
        const p1 = e.p1, p2 = e.p2;
        const thick = (typeof e.thickness === 'number' ? e.thickness : parseFloat(e.thickness)) || 200;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy);
        if (len > 1e-4) {
          const nx = (-dy / len) * (thick / 2);
          const ny = (dx / len) * (thick / 2);
          const ext1 = { x: p1.x + nx, y: p1.y + ny };
          const ext2 = { x: p2.x + nx, y: p2.y + ny };
          const int1 = { x: p1.x - nx, y: p1.y - ny };
          const int2 = { x: p2.x - nx, y: p2.y - ny };

          // Wall Core Solid Fill
          const wallFillColor = isDark ? '#27272a' : '#e2e8f0';
          this.pushQuad(ext1, ext2, int2, int1, wallFillColor, alpha);

          // Wall Face Stroke Lines
          this.pushLine(ext1.x, ext1.y, ext2.x, ext2.y, color, lw * 1.5, alpha);
          this.pushLine(int1.x, int1.y, int2.x, int2.y, color, lw * 1.5, alpha);
        }
      } else if (e.type === 'COLUMN') {
        const pos = e.position || e.p || { x: 0, y: 0 };
        const w = (e.width || 300) / 2;
        const h = (e.height || 300) / 2;
        const q1 = { x: pos.x - w, y: pos.y - h };
        const q2 = { x: pos.x + w, y: pos.y - h };
        const q3 = { x: pos.x + w, y: pos.y + h };
        const q4 = { x: pos.x - w, y: pos.y + h };
        const colFill = isDark ? '#3f3f46' : '#cbd5e1';
        this.pushQuad(q1, q2, q3, q4, colFill, alpha);
        this.pushLine(q1.x, q1.y, q2.x, q2.y, color, lw * 1.5, alpha);
        this.pushLine(q2.x, q2.y, q3.x, q3.y, color, lw * 1.5, alpha);
        this.pushLine(q3.x, q3.y, q4.x, q4.y, color, lw * 1.5, alpha);
        this.pushLine(q4.x, q4.y, q1.x, q1.y, color, lw * 1.5, alpha);
      } else if (e.type === 'CIRCLE' && e.center && typeof e.radius === 'number') {
        this.pushCircle(e.center.x, e.center.y, e.radius, color, lw, alpha);
      } else if (e.type === 'ARC' && e.center && typeof e.radius === 'number') {
        this.pushArc(e.center.x, e.center.y, e.radius, e.startAngle || 0, e.endAngle || Math.PI * 2, color, lw, alpha);
      } else if (e.type === 'GRIDLINE' && e.p1 && e.p2) {
        this.pushLine(e.p1.x, e.p1.y, e.p2.x, e.p2.y, color, lw, alpha * 0.75);
      }
    }

    return this.lineCount + (this.triVertexCount / 3);
  }

  flush(tf) {
    if (!this.isSupported) return;
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;

    gl.viewport(0, 0, w, h);
    gl.clearColor(0.0, 0.0, 0.0, 0.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // Compute $3 \times 3$ affine transform matrix: World to Screen
    const scale = tf.scale || 1.0;
    const sOrigin = tf.worldToScreen ? tf.worldToScreen({ x: 0, y: 0 }) : { x: 0, y: 0 };
    const sUnit = tf.worldToScreen ? tf.worldToScreen({ x: 1, y: 1 }) : { x: scale, y: scale };
    const m00 = sUnit.x - sOrigin.x;
    const m11 = sUnit.y - sOrigin.y;
    const m20 = sOrigin.x;
    const m21 = sOrigin.y;

    const matrix = new Float32Array([
      m00, 0.0, 0.0,
      0.0, m11, 0.0,
      m20, m21, 1.0
    ]);

    // 1. Draw Triangulated Polygons (Wall fills, columns, slabs)
    if (this.triVertexCount > 0) {
      gl.useProgram(this.triProgram);
      gl.uniformMatrix3fv(this.triUniforms.uMatrix, false, matrix);
      gl.uniform2f(this.triUniforms.uResolution, w, h);

      gl.bindVertexArray(this.triVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.triVBO);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.triData.subarray(0, this.triVertexCount * 6));
      gl.drawArrays(gl.TRIANGLES, 0, this.triVertexCount);
      gl.bindVertexArray(null);
    }

    // 2. Draw Instanced Anti-Aliased Lines
    if (this.lineCount > 0) {
      gl.useProgram(this.lineProgram);
      gl.uniformMatrix3fv(this.lineUniforms.uMatrix, false, matrix);
      gl.uniform2f(this.lineUniforms.uResolution, w, h);

      gl.bindVertexArray(this.lineQuadVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineInstanceVBO);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.lineInstanceData.subarray(0, this.lineCount * 9));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.lineCount);
      gl.bindVertexArray(null);
    }
  }

  renderTo2DContext(target2dCtx) {
    if (!this.isSupported || (this.lineCount === 0 && this.triVertexCount === 0)) return;
    target2dCtx.drawImage(this.canvas, 0, 0);
  }
}
