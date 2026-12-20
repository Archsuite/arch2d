/**
 * Plinth CAD
 * Copyright 2026 David Paul Sales
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { Vec2 } from '../math/Vec2.js';
// ---- Transform (pan/zoom) ----
export class Transform {
  constructor() { this.offsetX = 0; this.offsetY = 0; this.scale = 10; }
  worldToScreen(p) { return new Vec2(p.x * this.scale + this.offsetX, -p.y * this.scale + this.offsetY); }
  worldToScreenX(x) { return x * this.scale + this.offsetX; }
  worldToScreenY(y) { return -y * this.scale + this.offsetY; }
  screenToWorld(p) { return new Vec2((p.x - this.offsetX) / this.scale, -(p.y - this.offsetY) / this.scale); }
  screenToWorldX(sx) { return (sx - this.offsetX) / this.scale; }
  screenToWorldY(sy) { return -(sy - this.offsetY) / this.scale; }
  zoom(factor, center) {
    const wp = this.screenToWorld(center);
    this.scale *= factor;
    this.scale = Math.max(0.000001, Math.min(10000000, this.scale));
    this.offsetX = center.x - wp.x * this.scale;
    this.offsetY = center.y + wp.y * this.scale;
  }
  pan(dx, dy) { this.offsetX += dx; this.offsetY += dy; }
}