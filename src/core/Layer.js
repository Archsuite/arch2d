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

// ---- Layer ----
export class Layer {
  constructor(name, color='#ffffff') {
    this.name = name;
    this.color = color;
    this.vpColor = color;
    this.visible = true;
    this.locked = false;
    this.frozen = false;
    this.plot = true;
    this.linetype = 'continuous';
    this.lineweight = 'Default';
    this.discipline = 'Architectural';
    this.isXref = name ? (name.includes('|') || name.toLowerCase().startsWith('xref')) : false;
    this.description = '';
  }
}