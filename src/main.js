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

import './style.css';
import './theme-charcoal.css';
import { CADApplication } from './app/CADApplication.js';
import { AIFloorPlanEngine } from './systems/AIFloorPlanEngine.js';

async function bootstrap() {
  const urlParams = new URLSearchParams(window.location.search);
  const isEmbed = urlParams.get('embed') === '1' || window.self !== window.top;
  const themeParam = urlParams.get('theme');

  if (themeParam === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  } else if (themeParam === 'charcoal-dark' || themeParam === 'autocad-dark') {
    document.documentElement.setAttribute('data-theme', 'charcoal-dark');
  } else if (themeParam === 'dark') {
    document.documentElement.removeAttribute('data-theme');
  }

  if (isEmbed) {
    document.documentElement.setAttribute('data-embed', 'true');
    document.body.setAttribute('data-embed', 'true');
  }

  const statusEl = document.getElementById('splashStatus');
  const progEl = document.getElementById('splashProgress');
  
  const wait = ms => new Promise(r => setTimeout(r, ms));
  
  if (!isEmbed && statusEl && progEl) {
    await wait(200);
    statusEl.innerText = "Loading fonts...";
    progEl.style.width = "30%";
    await wait(300);
    
    statusEl.innerText = "Initializing Engine...";
    progEl.style.width = "65%";
    await wait(400);
    
    statusEl.innerText = "Loading Workspace...";
    progEl.style.width = "100%";
    await wait(300);
  }

  let app = null;
  try {
    app = new CADApplication();
    window.app = app;
    globalThis.app = app;
    
    // Ensure left dock starts open with Architecture discipline palette
    document.body.classList.remove('left-panel-collapsed');
    if (app.appSettings) app.appSettings.leftPanelCollapsed = false;
  } catch (err) {
    console.error('[Narra2D] Error during CADApplication bootstrap:', err);
  } finally {
    const splash = document.getElementById('splashScreen');
    if (splash) {
      if (isEmbed) {
        splash.remove();
      } else {
        splash.style.opacity = '0';
        setTimeout(() => splash.remove(), 400);
      }
    }
  }

  if (isEmbed) {
    if (app && typeof app.hideHomeScreen === 'function') {
      app.hideHomeScreen();
    }
    const hs = document.getElementById('homeScreen');
    if (hs) hs.style.display = 'none';

    window.addEventListener('message', (e) => {
      if (e.data && e.data.action === 'setTheme') {
        if (e.data.theme === 'light') {
          document.documentElement.setAttribute('data-theme', 'light');
        } else if (e.data.theme === 'charcoal-dark' || e.data.theme === 'autocad-dark') {
          document.documentElement.setAttribute('data-theme', 'charcoal-dark');
        } else {
          document.documentElement.removeAttribute('data-theme');
        }
        if (window.app && typeof window.app.render === 'function') {
          window.app.render();
        }
      }
    });

    // Populate demo floor plan if empty
    setTimeout(() => {
      document.body.classList.remove('left-panel-collapsed');
      if (app.appSettings) app.appSettings.leftPanelCollapsed = false;

      if (typeof app.showLeftRailPanel === 'function') {
        app.showLeftRailPanel('arch');
      }

      if (typeof app.showDockTab === 'function') {
        app.showDockTab('right', 'layout');
      }

      if (app && app.entities && app.entities.length === 0) {
        try {
          const payload = AIFloorPlanEngine.synthesizeFloorPlan({
            typology: 'compact_urban',
            wallThickness: 200,
            includeDims: true,
            includeFloors: true,
            includeColumns: true
          });
          if (payload && payload.entities && payload.entities.length > 0) {
            app.entities = payload.entities;
            if (app.undoManager) app.undoManager.clear();
          }
        } catch(e) {
          console.warn('[Narra2D Embed] Error creating initial sample:', e);
        }
      }
      if (app) {
        app.dockVisibility = {
          draw: true,
          modify: true,
          annotations: true,
          aistudio: false,
          arch: false,
          struct: false,
          mep: false
        };
        if (typeof app.applyDockVisibility === 'function') {
          app.applyDockVisibility();
        }
        const currentLts = (app.appSettings && typeof app.appSettings.linetypeScale === 'number') ? app.appSettings.linetypeScale : 1.0;
        const ltsInput = document.getElementById('minimalLtScale');
        if (ltsInput) ltsInput.value = String(currentLts);
        if (app.appSettings) app.appSettings.linetypeScale = currentLts;
        if (typeof app.setLinetypeScale === 'function') app.setLinetypeScale(currentLts);
      }
      if (app && typeof app.resizeCanvas === 'function') {
        app.resizeCanvas();
      }
      if (app && typeof app.zoomExtents === 'function') {
        app.zoomExtents();
      }
      if (app && typeof app.render === 'function') {
        app.render();
      }
    }, 150);
  }
}

bootstrap();
