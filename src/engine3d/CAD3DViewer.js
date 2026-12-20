import * as THREE from 'three';
import { MeshBuilder3D } from './MeshBuilder3D.js';
import { FurniturePlacementManager } from './Furniture3DStudio.js';

/**
 * CAD3DViewer: High-Performance Architectural 3D WebGL Viewport for ZyneCAD
 * Supports Orbit, First-Person Walkthrough (WASD), Dollhouse Section Cutaways,
 * Real-Time Sun Simulation, and PBR/Clay Shading Modes.
 */
export class CAD3DViewer {
  constructor(containerId = 'viewport3dContainer', app = null) {
    this.container = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
    this.app = app;
    this.meshBuilder = new MeshBuilder3D();
    
    this.cameraMode = 'orbit'; // 'orbit' | 'walk' | 'dollhouse' | 'iso'
    this.shadingMode = 'textured'; // 'textured' | 'clay' | 'wireframe' | 'xray'
    this.timeOfDay = 14.0; // 2:00 PM (14.0 hours)
    this.clipHeight = 4000; // mm (default above building)
    this.isDollhouse = false;
    this.isInitialized = false;
    this.isRendering = false;
    this._animFrameId = null;

    // Camera navigation states
    this.orbitTarget = new THREE.Vector3(0, 0, 0);
    this.orbitSpherical = { radius: 15000, phi: Math.PI / 3, theta: Math.PI / 4 }; // mm
    this.isOrbiting = false;
    this.isPanning = false;
    this.mousePrev = { x: 0, y: 0 };

    // Walkthrough (WASD) navigation states
    this.walkPos = new THREE.Vector3(0, 1600, 5000); // 1.6m eye level
    this.walkPitch = 0;
    this.walkYaw = 0;
    this.walkKeys = { w: false, a: false, s: false, d: false, q: false, e: false, shift: false };
    this.walkSpeed = 3000; // mm/s

    // Building Root Mesh Group
    this.buildingGroup = null;
    this.groundGrid = null;

    // Raycaster for 3D Surface Picking & Painting
    this.raycaster = new THREE.Raycaster();
    this.mouseCoords = new THREE.Vector2();
    this.selectedMesh = null;
    this.activePaintMaterialId = null;

    if (this.container) {
      this.init();
    }
  }

  /**
   * Initializes Three.js WebGL Scene, Renderer, Cameras, and Lights
   */
  init() {
    if (this.isInitialized || !this.container) return;

    // 1. Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f172a); // Slate-900

    // 2. Clipping plane for Dollhouse / Vertical Section cutaways
    this.clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), this.clipHeight);
    
    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'default',
      preserveDrawingBuffer: true
    });
    this.renderer.setSize(this.container.clientWidth || 800, this.container.clientHeight || 600);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.localClippingEnabled = true;

    // Attach canvas
    this.canvas = this.renderer.domElement;
    this.canvas.id = 'canvas3d';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    this.container.appendChild(this.canvas);

    // 4. Cameras
    const aspect = (this.container.clientWidth || 800) / (this.container.clientHeight || 600);
    this.cameraPerspective = new THREE.PerspectiveCamera(50, aspect, 50, 500000); // 50mm to 500m
    this.cameraPerspective.position.set(12000, 8000, 12000);

    const d = 10000;
    this.cameraOrtho = new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 50, 500000);
    this.cameraOrtho.position.set(15000, 15000, 15000);

    this.activeCamera = this.cameraPerspective;

    // 5. Lighting Setup
    this.initLighting();

    // 6. Ground Shadow Catcher Grid
    this.initGroundGrid();

    // 7. Event Listeners for Camera Navigation
    this.bindEvents();

    // 8. 3D Furniture Placement System
    this.furniturePlacementManager = new FurniturePlacementManager(this, this.app);

    this.isInitialized = true;
  }

  /**
   * Initializes Sun, Sky, and Ambient lighting
   */
  initLighting() {
    // Ambient Sky/Ground Light
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.7);
    this.scene.add(this.hemiLight);

    // Directional Sun Light
    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 1.6);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 100;
    this.sunLight.shadow.camera.far = 80000;
    
    const d = 25000;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0002;
    this.sunLight.shadow.radius = 2.5;

    this.scene.add(this.sunLight);
    this.updateSunPosition();
  }

  /**
   * Updates Sun position based on Solar Time of Day (6.0 AM to 18.0 PM)
   */
  updateSunPosition(solarHour = null) {
    if (solarHour !== null) this.timeOfDay = solarHour;

    // Angle: 6 AM = East (0 deg), 12 PM = Zenith (90 deg), 18 PM = West (180 deg)
    const normalizedHour = (this.timeOfDay - 6) / 12; // 0 to 1
    const sunAngle = normalizedHour * Math.PI;
    const altitude = Math.max(0.1, Math.sin(sunAngle));
    const azimuth = Math.cos(sunAngle);

    const dist = 35000;
    this.sunLight.position.set(azimuth * dist, altitude * dist, dist * 0.4);
    this.sunLight.target.position.copy(this.orbitTarget);
    this.sunLight.target.updateMatrixWorld();

    // Sky and light color adaptation
    if (this.timeOfDay < 7.5 || this.timeOfDay > 16.5) {
      // Golden hour (Warm Orange)
      this.sunLight.color.setHex(0xfeb272);
      this.sunLight.intensity = 1.3;
      this.hemiLight.color.setHex(0xfde68a);
      this.scene.background.setHex(0x1c1917);
    } else if (this.timeOfDay >= 11 && this.timeOfDay <= 13) {
      // High Noon (Crisp White/Cyan)
      this.sunLight.color.setHex(0xffffff);
      this.sunLight.intensity = 1.8;
      this.hemiLight.color.setHex(0xf0fdf4);
      this.scene.background.setHex(0x0f172a);
    } else {
      // Standard Daylight
      this.sunLight.color.setHex(0xfffbeb);
      this.sunLight.intensity = 1.5;
      this.hemiLight.color.setHex(0xe0f2fe);
      this.scene.background.setHex(0x0f172a);
    }
  }

  /**
   * Initializes Ground Shadow Plane and Infinite Architectural Grid
   */
  initGroundGrid() {
    const groundSize = 100000;
    
    // Shadow Receiver Ground Plane
    const groundMat = new THREE.ShadowMaterial({ opacity: 0.25 });
    const groundGeom = new THREE.PlaneGeometry(groundSize, groundSize);
    groundGeom.rotateX(-Math.PI / 2);
    groundGeom.translate(0, -this.meshBuilder.defaultSlabThickness - 2, 0);
    this.groundPlane = new THREE.Mesh(groundGeom, groundMat);
    this.groundPlane.receiveShadow = true;
    this.scene.add(this.groundPlane);

    // Architectural Line Grid
    this.groundGrid = new THREE.GridHelper(groundSize, 100, 0x334155, 0x1e293b);
    this.groundGrid.position.y = -this.meshBuilder.defaultSlabThickness - 1;
    this.scene.add(this.groundGrid);
  }

  /**
   * Rebuilds the entire 3D building geometry from CAD entities
   */
  rebuildFromEntities(entities) {
    if (!this.isInitialized) this.init();

    // Remove existing building geometry
    if (this.buildingGroup) {
      this.scene.remove(this.buildingGroup);
      this.disposeObject(this.buildingGroup);
      this.buildingGroup = null;
    }

    // Build new 3D mesh hierarchy
    this.buildingGroup = this.meshBuilder.buildSceneFromEntities(entities);
    this.applyShadingMode(this.shadingMode);
    this.applyClipping(this.clipHeight);
    this.scene.add(this.buildingGroup);

    // Auto-frame camera to building center if first load
    this.zoomExtents();
  }

  /**
   * Auto-fits the camera to center the entire building model
   */
  zoomExtents() {
    if (!this.buildingGroup) return;

    const bbox = new THREE.Box3().setFromObject(this.buildingGroup);
    if (bbox.isEmpty()) {
      this.orbitTarget.set(0, 0, 0);
      return;
    }

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    bbox.getCenter(center);
    bbox.getSize(size);

    this.orbitTarget.copy(center);
    const maxDim = Math.max(size.x, size.y, size.z, 2000);
    
    this.orbitSpherical.radius = maxDim * 1.8;
    this.orbitSpherical.phi = Math.PI / 3.2;
    this.orbitSpherical.theta = Math.PI / 4;

    this.updateOrbitCameraPosition();
    this.sunLight.target.position.copy(this.orbitTarget);
    this.sunLight.target.updateMatrixWorld();
  }

  /**
   * Applies Shading Style (Textured PBR, Clay White, Wireframe, X-Ray)
   */
  applyShadingMode(mode = 'textured') {
    this.shadingMode = mode;
    if (!this.buildingGroup) return;

    this.buildingGroup.traverse(child => {
      if (child.isMesh && child.userData?.entityId) {
        if (mode === 'clay') {
          child.material = this.meshBuilder.materials.clayWhite;
          child.material.wireframe = false;
        } else if (mode === 'wireframe') {
          child.material = this.meshBuilder.materials.clayWhite;
          child.material.wireframe = true;
        } else if (mode === 'xray') {
          child.material = this.meshBuilder.materials.glass;
          child.material.wireframe = false;
        } else {
          // Reset to default textured material
          child.material.wireframe = false;
        }
      }
    });

    // If returning to textured, trigger rebuild to restore authentic PBR materials
    if (mode === 'textured' && this.app && this.app.entities) {
      this.meshBuilder = new MeshBuilder3D();
    }
  }

  /**
   * Applies Vertical Section Cut / Dollhouse clipping
   */
  applyClipping(heightMm) {
    this.clipHeight = heightMm;
    this.clipPlane.constant = this.clipHeight;

    if (!this.buildingGroup) return;
    this.buildingGroup.traverse(child => {
      if (child.isMesh) {
        child.material.clippingPlanes = (this.isDollhouse || this.clipHeight < 3500) ? [this.clipPlane] : [];
        child.material.clipShadows = true;
        child.material.needsUpdate = true;
      }
    });
  }

  /**
   * Switches Camera Mode ('orbit', 'walk', 'dollhouse', 'iso')
   */
  setCameraMode(mode) {
    this.cameraMode = mode;
    
    if (mode === 'orbit') {
      this.isDollhouse = false;
      this.activeCamera = this.cameraPerspective;
      this.applyClipping(4000);
      this.updateOrbitCameraPosition();
    } else if (mode === 'dollhouse') {
      this.isDollhouse = true;
      this.activeCamera = this.cameraPerspective;
      this.applyClipping(this.meshBuilder.defaultWallHeight * 0.95);
      this.orbitSpherical.phi = Math.PI / 6; // Look from high overhead angle
      this.updateOrbitCameraPosition();
    } else if (mode === 'iso') {
      this.isDollhouse = false;
      this.activeCamera = this.cameraOrtho;
      this.applyClipping(4000);
      this.updateOrthoCameraPosition();
    } else if (mode === 'walk') {
      this.isDollhouse = false;
      this.activeCamera = this.cameraPerspective;
      this.applyClipping(4000);
      // Place first person camera inside building
      this.walkPos.set(this.orbitTarget.x, 1600, this.orbitTarget.z + 2000);
      this.walkPitch = 0;
      this.walkYaw = 0;
      this.updateWalkCameraPosition();
    }
  }

  updateOrbitCameraPosition() {
    const s = this.orbitSpherical;
    const x = this.orbitTarget.x + s.radius * Math.sin(s.phi) * Math.sin(s.theta);
    const y = this.orbitTarget.y + s.radius * Math.cos(s.phi);
    const z = this.orbitTarget.z + s.radius * Math.sin(s.phi) * Math.cos(s.theta);

    this.cameraPerspective.position.set(x, y, z);
    this.cameraPerspective.lookAt(this.orbitTarget);
  }

  updateOrthoCameraPosition() {
    const s = this.orbitSpherical;
    const x = this.orbitTarget.x + s.radius * Math.sin(s.phi) * Math.sin(s.theta);
    const y = this.orbitTarget.y + s.radius * Math.cos(s.phi);
    const z = this.orbitTarget.z + s.radius * Math.sin(s.phi) * Math.cos(s.theta);

    this.cameraOrtho.position.set(x, y, z);
    this.cameraOrtho.lookAt(this.orbitTarget);
  }

  updateWalkCameraPosition() {
    this.cameraPerspective.position.copy(this.walkPos);
    const lookTarget = new THREE.Vector3(
      this.walkPos.x - Math.sin(this.walkYaw) * Math.cos(this.walkPitch) * 1000,
      this.walkPos.y + Math.sin(this.walkPitch) * 1000,
      this.walkPos.z - Math.cos(this.walkYaw) * Math.cos(this.walkPitch) * 1000
    );
    this.cameraPerspective.lookAt(lookTarget);
  }

  /**
   * Event Listeners for 3D Navigation
   */
  bindEvents() {
    if (!this.canvas) return;

    let clickStartPos = { x: 0, y: 0 };

    this.canvas.addEventListener('mousedown', e => {
      this.mousePrev = { x: e.clientX, y: e.clientY };
      clickStartPos = { x: e.clientX, y: e.clientY };
      if (e.button === 0) this.isOrbiting = true;
      if (e.button === 1 || e.button === 2) this.isPanning = true;
      e.preventDefault();
    });

    window.addEventListener('mousemove', e => {
      if (!this.isRendering) return;
      const dx = e.clientX - this.mousePrev.x;
      const dy = e.clientY - this.mousePrev.y;
      this.mousePrev = { x: e.clientX, y: e.clientY };

      if (this.cameraMode === 'walk' && this.isOrbiting) {
        this.walkYaw += dx * 0.003;
        this.walkPitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.walkPitch - dy * 0.003));
        this.updateWalkCameraPosition();
        return;
      }

      if (this.isOrbiting) {
        this.orbitSpherical.theta -= dx * 0.006;
        this.orbitSpherical.phi = Math.max(0.05, Math.min(Math.PI / 2.05, this.orbitSpherical.phi - dy * 0.006));
        if (this.cameraMode === 'iso') this.updateOrthoCameraPosition();
        else this.updateOrbitCameraPosition();
      } else if (this.isPanning) {
        const panSpeed = (this.orbitSpherical.radius / 1000) * 1.5;
        const right = new THREE.Vector3();
        this.activeCamera.getWorldDirection(right);
        right.cross(this.activeCamera.up).normalize();

        const up = new THREE.Vector3().copy(this.activeCamera.up).normalize();

        this.orbitTarget.addScaledVector(right, -dx * panSpeed);
        this.orbitTarget.addScaledVector(up, dy * panSpeed);

        if (this.cameraMode === 'iso') this.updateOrthoCameraPosition();
        else this.updateOrbitCameraPosition();
      }
    });

    window.addEventListener('mouseup', e => {
      const dist = Math.hypot(e.clientX - clickStartPos.x, e.clientY - clickStartPos.y);
      this.isOrbiting = false;
      this.isPanning = false;

      // If mouse barely moved (< 5px), treat as a 3D Surface Pick / Click
      if (dist < 5 && e.button === 0 && this.isRendering) {
        this.handleSurfaceClick(e);
      }
    });

    this.canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const zoomFactor = e.deltaY > 0 ? 1.1 : 0.9;
      this.orbitSpherical.radius = Math.max(500, Math.min(100000, this.orbitSpherical.radius * zoomFactor));
      
      if (this.cameraMode === 'iso') {
        this.cameraOrtho.zoom = Math.max(0.05, Math.min(20, this.cameraOrtho.zoom / zoomFactor));
        this.cameraOrtho.updateProjectionMatrix();
        this.updateOrthoCameraPosition();
      } else {
        this.updateOrbitCameraPosition();
      }
    }, { passive: false });

    // WASD keyboard navigation for First-Person Walkthrough
    window.addEventListener('keydown', e => {
      if (this.cameraMode !== 'walk' || !this.isRendering) return;
      const k = e.key.toLowerCase();
      if (k === 'w') this.walkKeys.w = true;
      if (k === 'a') this.walkKeys.a = true;
      if (k === 's') this.walkKeys.s = true;
      if (k === 'd') this.walkKeys.d = true;
      if (k === 'q') this.walkKeys.q = true;
      if (k === 'e') this.walkKeys.e = true;
      if (e.shiftKey) this.walkKeys.shift = true;
    });

    window.addEventListener('keyup', e => {
      if (this.cameraMode !== 'walk') return;
      const k = e.key.toLowerCase();
      if (k === 'w') this.walkKeys.w = false;
      if (k === 'a') this.walkKeys.a = false;
      if (k === 's') this.walkKeys.s = false;
      if (k === 'd') this.walkKeys.d = false;
      if (k === 'q') this.walkKeys.q = false;
      if (k === 'e') this.walkKeys.e = false;
      if (!e.shiftKey) this.walkKeys.shift = false;
    });

    // Resize Observer
    const resizeObserver = new ResizeObserver(() => this.onResize());
    resizeObserver.observe(this.container);
  }

  handleSurfaceClick(e) {
    if (!this.canvas || !this.buildingGroup) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(new THREE.Vector2(x, y), this.activeCamera);
    const intersects = this.raycaster.intersectObjects(this.buildingGroup.children, true);
    
    if (intersects.length > 0) {
      const hit = intersects[0];
      const mesh = hit.object;
      const data = mesh.userData || {};

      if (this.app) {
        // If clicking a 3D Furniture block
        if (data.type === 'INSERT' && data.entityId) {
          const rootObj = data.rootGroup || mesh;
          this.highlightSelectedMesh(rootObj);
          if (this.app.onSelect3DFurniture) {
            this.app.onSelect3DFurniture(data.entityId, rootObj, data.furnitureType);
          }
          return;
        }

        // If an active paint material is selected in brush mode
        if (this.activePaintMaterialId) {
          this.applyMaterialToMesh(mesh, this.activePaintMaterialId);
          if (data.entityId && this.app.updateEntity3DMaterial) {
            this.app.updateEntity3DMaterial(data.entityId, this.activePaintMaterialId, data.surfaceType);
          }
        } else {
          // Select surface and notify app
          this.highlightSelectedMesh(mesh);
          if (this.app.onSelect3DSurface) {
            this.app.onSelect3DSurface({
              mesh,
              entityId: data.entityId,
              type: data.type,
              surfaceType: data.surfaceType || 'surface',
              hitPoint: hit.point
            });
          }
        }
      }
    } else {
      this.clearSelectedMeshHighlight();
      if (this.app && this.app.onClear3DSelection) {
        this.app.onClear3DSelection();
      }
    }
  }

  highlightSelectedMesh(mesh) {
    this.clearSelectedMeshHighlight();
    this.selectedMesh = mesh;
    if (!mesh) return;

    mesh.traverse(child => {
      if (child.isMesh && child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach(m => {
            if (m.emissive) m.emissive.set(0x0ea5e9);
          });
        } else if (child.material.emissive) {
          if (!child.userData._origEmissive) {
            child.userData._origEmissive = child.material.emissive.clone();
          }
          child.material.emissive.set(0x0ea5e9); // Cyan glow
        }
      }
    });
  }

  clearSelectedMeshHighlight() {
    if (this.selectedMesh) {
      this.selectedMesh.traverse(child => {
        if (child.isMesh && child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach(m => {
              if (m.emissive) m.emissive.set(0x000000);
            });
          } else if (child.material.emissive) {
            if (child.userData._origEmissive) {
              child.material.emissive.copy(child.userData._origEmissive);
            } else {
              child.material.emissive.set(0x000000);
            }
          }
        }
      });
    }
    this.selectedMesh = null;
  }

  applyMaterialToMesh(mesh, materialId, color = null) {
    if (!mesh) return;
    const newMat = this.meshBuilder.materialStudio.getMaterial(materialId, color);
    if (newMat) {
      mesh.material = newMat;
      mesh.material.needsUpdate = true;
    }
  }

  applyMaterialToEntity(entityId, materialId, color = null) {
    if (!this.buildingGroup || !entityId) return;
    this.buildingGroup.traverse(child => {
      if (child.isMesh && child.userData && child.userData.entityId === entityId) {
        this.applyMaterialToMesh(child, materialId, color);
      }
    });
  }

  onResize() {
    if (!this.renderer || !this.container) return;
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    const aspect = w / h;

    this.cameraPerspective.aspect = aspect;
    this.cameraPerspective.updateProjectionMatrix();

    const d = 10000;
    this.cameraOrtho.left = -d * aspect;
    this.cameraOrtho.right = d * aspect;
    this.cameraOrtho.top = d;
    this.cameraOrtho.bottom = -d;
    this.cameraOrtho.updateProjectionMatrix();

    this.renderer.setSize(w, h);
  }

  /**
   * Starts the 60FPS 3D Render Loop
   */
  start() {
    if (this.isRendering) return;
    this.isRendering = true;
    this.lastTime = performance.now();

    const animate = (now) => {
      if (!this.isRendering) return;
      const dt = Math.min((now - this.lastTime) / 1000, 0.1);
      this.lastTime = now;

      // Handle WASD Walkthrough motion
      if (this.cameraMode === 'walk') {
        const speed = (this.walkKeys.shift ? this.walkSpeed * 2.5 : this.walkSpeed) * dt;
        const forward = new THREE.Vector3(-Math.sin(this.walkYaw), 0, -Math.cos(this.walkYaw));
        const right = new THREE.Vector3(Math.cos(this.walkYaw), 0, -Math.sin(this.walkYaw));

        if (this.walkKeys.w) this.walkPos.addScaledVector(forward, speed);
        if (this.walkKeys.s) this.walkPos.addScaledVector(forward, -speed);
        if (this.walkKeys.a) this.walkPos.addScaledVector(right, -speed);
        if (this.walkKeys.d) this.walkPos.addScaledVector(right, speed);
        if (this.walkKeys.e) this.walkPos.y += speed * 0.7;
        if (this.walkKeys.q) this.walkPos.y = Math.max(300, this.walkPos.y - speed * 0.7);

        this.updateWalkCameraPosition();
      }

      this.renderer.render(this.scene, this.activeCamera);
      this._animFrameId = requestAnimationFrame(animate);
    };

    this._animFrameId = requestAnimationFrame(animate);
  }

  /**
   * Pauses the 3D Render Loop (0% CPU/GPU overhead when in 2D mode)
   */
  stop() {
    this.isRendering = false;
    if (this._animFrameId) {
      cancelAnimationFrame(this._animFrameId);
      this._animFrameId = null;
    }
  }

  /**
   * Captures high-res snapshot of current 3D viewport
   */
  takeSnapshot(mimeType = 'image/png') {
    if (!this.renderer || !this.scene || !this.activeCamera) return null;
    this.renderer.render(this.scene, this.activeCamera);
    return this.renderer.domElement.toDataURL(mimeType);
  }

  /**
   * Helper: Disposes Three.js meshes, geometries, and textures cleanly
   */
  disposeObject(obj) {
    if (!obj) return;
    obj.traverse(child => {
      if (child.geometry && typeof child.geometry.dispose === 'function') {
        child.geometry.dispose();
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(m => {
          if (m) {
            if (m.map && typeof m.map.dispose === 'function') m.map.dispose();
            if (m.roughnessMap && typeof m.roughnessMap.dispose === 'function') m.roughnessMap.dispose();
            if (m.metalnessMap && typeof m.metalnessMap.dispose === 'function') m.metalnessMap.dispose();
            if (m.normalMap && typeof m.normalMap.dispose === 'function') m.normalMap.dispose();
            if (m.bumpMap && typeof m.bumpMap.dispose === 'function') m.bumpMap.dispose();
            if (typeof m.dispose === 'function') m.dispose();
          }
        });
      }
    });
  }

  dispose() {
    this.stop();
    if (this.buildingGroup) {
      this.disposeObject(this.buildingGroup);
      this.buildingGroup = null;
    }
    if (this.scene) {
      this.disposeObject(this.scene);
    }
    if (this.meshBuilder && this.meshBuilder.materialStudio) {
      this.meshBuilder.materialStudio.dispose();
    }
    if (this.renderer) {
      if (typeof this.renderer.dispose === 'function') {
        this.renderer.dispose();
      }
      if (typeof this.renderer.forceContextLoss === 'function') {
        this.renderer.forceContextLoss();
      }
      if (this.canvas && this.canvas.parentNode) {
        this.canvas.parentNode.removeChild(this.canvas);
      }
      this.canvas = null;
      this.renderer = null;
    }
    this.isInitialized = false;
    this.scene = null;
  }
}
