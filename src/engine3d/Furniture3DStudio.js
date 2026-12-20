import * as THREE from 'three';
import { globalMaterialStudio } from './MaterialStudio.js';

/**
 * Furniture3DStudio: Architectural 3D Furniture & Fixtures Generator and Placement System
 * Creates high-detail procedural 3D furniture models matching 2D CAD blocks with
 * floor raycasting, live ghost previews, rotation snapping, and bi-directional CAD sync.
 */

export const FURNITURE_CATALOG = {
  living: [
    { id: 'sofa_3seater', name: '3-Seater Modern Sofa', dim: '2200 × 900 × 750 mm', width: 2200, depth: 900, height: 750, blockName: 'Living Room Sofa (3-Seater)' },
    { id: 'sofa_sectional', name: 'L-Sectional Couch', dim: '2600 × 1800 × 750 mm', width: 2600, depth: 1800, height: 750, blockName: 'L-Sectional Sofa' },
    { id: 'armchair', name: 'Lounge Armchair', dim: '900 × 850 × 800 mm', width: 900, depth: 850, height: 800, blockName: 'Armchair' },
    { id: 'coffee_table', name: 'Coffee Table', dim: '1200 × 600 × 420 mm', width: 1200, depth: 600, height: 420, blockName: 'Coffee Table' },
    { id: 'tv_console', name: 'Media Console & TV', dim: '1800 × 450 × 1400 mm', width: 1800, depth: 450, height: 1400, blockName: 'TV Console' }
  ],
  bedroom: [
    { id: 'bed_king', name: 'King Bed & Pillows', dim: '2000 × 2100 × 1100 mm', width: 2000, depth: 2100, height: 1100, blockName: 'King Size Bed' },
    { id: 'bed_queen', name: 'Queen Bed & Pillows', dim: '1600 × 2000 × 1000 mm', width: 1600, depth: 2000, height: 1000, blockName: 'Queen Size Bed' },
    { id: 'nightstand', name: 'Nightstand Table', dim: '500 × 450 × 550 mm', width: 500, depth: 450, height: 550, blockName: 'Nightstand' },
    { id: 'wardrobe', name: '3-Door Wardrobe', dim: '1800 × 600 × 2200 mm', width: 1800, depth: 600, height: 2200, blockName: 'Wardrobe' }
  ],
  dining: [
    { id: 'dining_set', name: '6-Person Dining Set', dim: '1800 × 900 × 750 mm', width: 1800, depth: 900, height: 750, blockName: 'Dining Table (6-Seater)' },
    { id: 'kitchen_island', name: 'Kitchen Island & Stools', dim: '2400 × 1000 × 900 mm', width: 2400, depth: 1000, height: 900, blockName: 'Kitchen Island' },
    { id: 'refrigerator', name: 'French Door Fridge', dim: '900 × 750 × 1800 mm', width: 900, depth: 750, height: 1800, blockName: 'Refrigerator' },
    { id: 'cooktop_counter', name: 'Cooktop & Range Unit', dim: '1200 × 600 × 900 mm', width: 1200, depth: 600, height: 900, blockName: 'Cooktop Counter' }
  ],
  bathroom: [
    { id: 'vanity_basin', name: 'Vanity & Mirror Basin', dim: '1000 × 550 × 1800 mm', width: 1000, depth: 550, height: 1800, blockName: 'Bathroom Vanity' },
    { id: 'toilet', name: 'Wall-Hung Toilet', dim: '400 × 650 × 780 mm', width: 400, depth: 650, height: 780, blockName: 'Water Closet' },
    { id: 'bathtub', name: 'Freestanding Bathtub', dim: '1700 × 800 × 600 mm', width: 1700, depth: 800, height: 600, blockName: 'Bathtub' },
    { id: 'shower_enclosure', name: 'Glass Shower Cabin', dim: '1000 × 1000 × 2100 mm', width: 1000, depth: 1000, height: 2100, blockName: 'Shower Enclosure' }
  ],
  office: [
    { id: 'office_desk', name: 'Executive Desk & Laptop', dim: '1600 × 800 × 750 mm', width: 1600, depth: 800, height: 750, blockName: 'Executive Desk' },
    { id: 'office_chair', name: 'Ergonomic Office Chair', dim: '650 × 650 × 1000 mm', width: 650, depth: 650, height: 1000, blockName: 'Office Chair' },
    { id: 'bookshelf', name: 'Library Bookshelf', dim: '1000 × 350 × 2000 mm', width: 1000, depth: 350, height: 2000, blockName: 'Bookshelf' }
  ],
  decor: [
    { id: 'plant_potted', name: 'Fiddle Leaf Fig Planter', dim: 'Ø 500 × 1400 mm', width: 500, depth: 500, height: 1400, blockName: 'Potted Plant' },
    { id: 'vehicle_sedan', name: 'Executive Sedan Car', dim: '4600 × 1800 × 1450 mm', width: 4600, depth: 1800, height: 1450, blockName: 'Sedan Car' }
  ]
};

/**
 * Creates Procedural 3D Mesh Assemblies for architectural furniture items
 */
export function createFurniture3DMesh(itemType, studio = globalMaterialStudio) {
  const group = new THREE.Group();
  group.name = `Furniture_${itemType}`;

  // Shared basic materials
  const matFabric = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.05 });
  const matCushion = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, metalness: 0.0 });
  const matWood = studio.getMaterial('wood_oak') || new THREE.MeshStandardMaterial({ color: 0xc9a77e, roughness: 0.6 });
  const matDarkWood = studio.getMaterial('wood_walnut') || new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.5 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.8 });
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.9 });
  const matWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.05 });
  const matScreen = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.5 });
  const matGlass = studio.getMaterial('glass_clear') || new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.35, roughness: 0.1, transmission: 0.9 });

  const addBox = (w, h, d, x, y, z, mat) => {
    const geom = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const addCylinder = (rt, rb, h, x, y, z, mat, seg = 24) => {
    const geom = new THREE.CylinderGeometry(rt, rb, h, seg);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  switch (itemType) {
    // ----------------------------------------------------
    // LIVING ROOM
    // ----------------------------------------------------
    case 'sofa_3seater': {
      // Base frame & legs
      addBox(2200, 160, 900, 0, 80, 0, matFabric);
      [-950, 950].forEach(lx => {
        [-380, 380].forEach(lz => addCylinder(25, 18, 80, lx, 0, lz, matDarkWood, 12));
      });
      // Backrest
      addBox(2200, 480, 220, 0, 240, -340, matFabric);
      // Armrests
      addBox(220, 360, 900, -990, 240, 0, matFabric);
      addBox(220, 360, 900, 990, 240, 0, matFabric);
      // 3 Seat Cushions
      const cw = (2200 - 440) / 3;
      [-cw, 0, cw].forEach(cx => {
        addBox(cw - 15, 120, 660, cx, 240, 100, matCushion);
      });
      break;
    }

    case 'sofa_sectional': {
      // Main 3-seat section
      addBox(1700, 160, 900, -450, 80, 0, matFabric);
      addBox(1700, 480, 220, -450, 240, -340, matFabric);
      addBox(220, 360, 900, -1190, 240, 0, matFabric);
      // Chaise Lounge section
      addBox(900, 160, 1800, 850, 80, 450, matFabric);
      addBox(900, 480, 220, 850, 240, -340, matFabric);
      addBox(220, 360, 1800, 1190, 240, 450, matFabric);
      // Cushions
      addBox(700, 120, 660, -750, 240, 100, matCushion);
      addBox(700, 120, 660, -50, 240, 100, matCushion);
      addBox(860, 120, 1560, 750, 240, 550, matCushion);
      break;
    }

    case 'armchair': {
      addBox(900, 140, 850, 0, 100, 0, matFabric);
      [-380, 380].forEach(lx => {
        [-350, 350].forEach(lz => addCylinder(22, 16, 100, lx, 0, lz, matDarkWood, 12));
      });
      addBox(900, 480, 180, 0, 240, -330, matFabric);
      addBox(160, 320, 850, -370, 240, 0, matFabric);
      addBox(160, 320, 850, 370, 240, 0, matFabric);
      addBox(560, 120, 640, 0, 240, 80, matCushion);
      break;
    }

    case 'coffee_table': {
      // Table top & shelf
      addBox(1200, 35, 600, 0, 385, 0, matWood);
      addBox(1160, 20, 560, 0, 120, 0, matMetal);
      // 4 Metal Legs
      [-560, 560].forEach(lx => {
        [-260, 260].forEach(lz => addBox(30, 385, 30, lx, 0, lz, matMetal));
      });
      break;
    }

    case 'tv_console': {
      // Lower cabinet
      addBox(1800, 420, 450, 0, 80, 0, matDarkWood);
      [-820, 820].forEach(lx => {
        [-180, 180].forEach(lz => addCylinder(20, 15, 80, lx, 0, lz, matMetal, 12));
      });
      // TV Stand & Flat Screen
      addBox(400, 15, 250, 0, 500, 0, matMetal);
      addBox(60, 180, 40, 0, 515, -40, matMetal);
      addBox(1400, 750, 35, 0, 650, 0, matScreen);
      break;
    }

    // ----------------------------------------------------
    // BEDROOM
    // ----------------------------------------------------
    case 'bed_king':
    case 'bed_queen': {
      const isKing = itemType === 'bed_king';
      const bw = isKing ? 2000 : 1600;
      const bl = isKing ? 2100 : 2000;
      // Frame & Plinth
      addBox(bw + 60, 250, bl + 60, 0, 60, 0, matDarkWood);
      // Headboard
      addBox(bw + 80, 950, 120, 0, 60, -bl / 2 - 30, matFabric);
      // Mattress & Comforter
      addBox(bw - 20, 260, bl - 40, 0, 310, 20, matCushion);
      // Duvet / Fold
      addBox(bw - 10, 80, (bl - 40) * 0.7, 0, 570, bl * 0.15, matFabric);
      // 2 Pillows
      const pw = (bw - 200) / 2;
      [-bw / 4, bw / 4].forEach(px => {
        addBox(pw, 110, 420, px, 580, -bl / 2 + 300, matWhite);
      });
      break;
    }

    case 'nightstand': {
      addBox(500, 420, 450, 0, 130, 0, matWood);
      [-210, 210].forEach(lx => {
        [-190, 190].forEach(lz => addCylinder(18, 12, 130, lx, 0, lz, matMetal, 12));
      });
      // Drawer handles
      addBox(120, 15, 20, 0, 420, 235, matChrome);
      addBox(120, 15, 20, 0, 260, 235, matChrome);
      break;
    }

    case 'wardrobe': {
      addBox(1800, 2100, 600, 0, 80, 0, matWood);
      addBox(1800, 80, 600, 0, 0, 0, matDarkWood);
      // 3 Door splits
      [-300, 300].forEach(sx => addBox(4, 2060, 5, sx, 80, 302, matDarkWood));
      // Handles
      [-400, -200, 200, 400].forEach(hx => addBox(15, 180, 25, hx, 1100, 310, matChrome));
      break;
    }

    // ----------------------------------------------------
    // DINING & KITCHEN
    // ----------------------------------------------------
    case 'dining_set': {
      // Table
      addBox(1800, 40, 900, 0, 710, 0, matWood);
      [-820, 820].forEach(lx => {
        [-380, 380].forEach(lz => addBox(50, 710, 50, lx, 0, lz, matDarkWood));
      });
      // 6 Chairs (3 on each side)
      [-600, 0, 600].forEach(cx => {
        // North side chair
        addBox(420, 35, 420, cx, 430, -620, matDarkWood);
        addBox(420, 400, 30, cx, 465, -815, matDarkWood);
        [-180, 180].forEach(lx => {
          [-790, -450].forEach(lz => addBox(25, 430, 25, cx + lx, 0, lz, matMetal));
        });
        // South side chair
        addBox(420, 35, 420, cx, 430, 620, matDarkWood);
        addBox(420, 400, 30, cx, 465, 815, matDarkWood);
        [-180, 180].forEach(lx => {
          [450, 790].forEach(lz => addBox(25, 430, 25, cx + lx, 0, lz, matMetal));
        });
      });
      break;
    }

    case 'kitchen_island': {
      // Base cabinets
      addBox(2360, 850, 960, 0, 0, 0, matDarkWood);
      // Overhanging Marble Countertop
      const matMarble = studio.getMaterial('marble_carrara') || matWhite;
      addBox(2400, 50, 1000, 0, 850, 0, matMarble);
      // 3 Barstools
      [-700, 0, 700].forEach(bx => {
        addCylinder(180, 180, 30, bx, 640, 680, matDarkWood, 20);
        addCylinder(18, 18, 640, bx, 0, 680, matChrome, 12);
        addCylinder(220, 220, 10, bx, 0, 680, matChrome, 20);
      });
      break;
    }

    case 'refrigerator': {
      addBox(900, 1780, 750, 0, 20, 0, matMetal);
      // Split French doors
      addBox(2, 1700, 5, 0, 80, 376, matDarkWood);
      // Vertical Handles
      [-40, 40].forEach(hx => addBox(20, 600, 30, hx, 750, 390, matChrome));
      break;
    }

    case 'cooktop_counter': {
      addBox(1200, 850, 600, 0, 0, 0, matDarkWood);
      addBox(1200, 40, 600, 0, 850, 0, matWhite);
      // Induction cooktop glass
      addBox(750, 6, 500, 0, 890, 0, matScreen);
      // 4 Burner rings
      [-180, 180].forEach(bx => {
        [-120, 120].forEach(bz => addCylinder(80, 80, 2, bx, 896, bz, matMetal, 16));
      });
      break;
    }

    // ----------------------------------------------------
    // BATHROOM
    // ----------------------------------------------------
    case 'vanity_basin': {
      addBox(1000, 750, 550, 0, 100, 0, matWood);
      addBox(1000, 35, 550, 0, 850, 0, matWhite);
      // Ceramic Basin
      addBox(520, 120, 380, 0, 885, 0, matWhite);
      // Chrome Faucet
      addBox(30, 160, 30, 0, 885, -160, matChrome);
      addBox(25, 25, 120, 0, 1020, -100, matChrome);
      // Mirror
      addBox(900, 750, 20, 0, 1050, -250, matChrome);
      break;
    }

    case 'toilet': {
      // Tank
      addBox(380, 450, 220, 0, 380, -200, matWhite);
      // Bowl & Seat
      addBox(380, 380, 550, 0, 0, 50, matWhite);
      addCylinder(190, 170, 380, 0, 0, 120, matWhite, 24);
      addCylinder(195, 195, 25, 0, 380, 120, matWhite, 24);
      // Flush button
      addCylinder(20, 20, 5, 0, 830, -200, matChrome, 16);
      break;
    }

    case 'bathtub': {
      // Freestanding Oval Soaking Tub
      addCylinder(400, 350, 580, 0, 0, 0, matWhite, 32);
      addBox(1200, 580, 750, 0, 0, 0, matWhite);
      [-400, 400].forEach(ex => addCylinder(375, 340, 580, ex, 0, 0, matWhite, 24));
      // Chrome freestanding filler faucet
      addCylinder(25, 25, 950, -680, 0, 0, matChrome, 12);
      addBox(180, 25, 25, -590, 935, 0, matChrome);
      break;
    }

    case 'shower_enclosure': {
      // Glass walls
      addBox(10, 2100, 1000, -495, 0, 0, matGlass);
      addBox(1000, 2100, 10, 0, 0, -495, matGlass);
      // Corner Chrome profiles
      addBox(30, 2100, 30, -495, 0, -495, matChrome);
      addBox(30, 2100, 30, 495, 0, -495, matChrome);
      addBox(30, 2100, 30, -495, 0, 495, matChrome);
      // Shower head & mixer
      addBox(40, 900, 40, 0, 1000, -475, matChrome);
      addCylinder(120, 120, 15, 0, 1950, -350, matChrome, 20);
      break;
    }

    // ----------------------------------------------------
    // OFFICE
    // ----------------------------------------------------
    case 'office_desk': {
      // Desktop
      addBox(1600, 35, 800, 0, 715, 0, matWood);
      // Metal loop frame legs
      addBox(40, 715, 760, -750, 0, 0, matMetal);
      addBox(40, 715, 760, 750, 0, 0, matMetal);
      // Laptop
      addBox(320, 10, 220, 0, 750, 50, matMetal);
      addBox(320, 200, 8, 0, 755, -55, matScreen);
      break;
    }

    case 'office_chair': {
      // 5-Star Caster base
      addCylinder(280, 280, 15, 0, 80, 0, matChrome, 5);
      addCylinder(25, 25, 360, 0, 95, 0, matChrome, 12);
      // Seat cushion
      addBox(520, 70, 500, 0, 455, 0, matFabric);
      // Mesh backrest
      addBox(480, 550, 40, 0, 525, -230, matMetal);
      // Armrests
      addBox(40, 220, 240, -260, 500, 0, matMetal);
      addBox(40, 220, 240, 260, 500, 0, matMetal);
      break;
    }

    case 'bookshelf': {
      // Shelving frame
      addBox(1000, 2000, 350, 0, 0, 0, matDarkWood);
      // 5 Shelves
      [400, 800, 1200, 1600].forEach(sy => {
        addBox(960, 25, 330, 0, sy, 0, matWood);
      });
      break;
    }

    // ----------------------------------------------------
    // PLANTS & VEHICLES
    // ----------------------------------------------------
    case 'plant_potted': {
      // Ceramic pot
      addCylinder(220, 160, 450, 0, 0, 0, matWhite, 24);
      // Soil
      addCylinder(210, 210, 10, 0, 430, 0, matDarkWood, 20);
      // Stem & Foliage leaves
      addCylinder(15, 15, 600, 0, 440, 0, matDarkWood, 8);
      const matLeaf = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4, side: THREE.DoubleSide });
      [600, 750, 900, 1050, 1200].forEach((ly, idx) => {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(180, 8, 8), matLeaf);
        leaf.scale.set(1.2, 0.2, 0.8);
        leaf.position.set(Math.sin(idx * 1.5) * 80, ly, Math.cos(idx * 1.5) * 80);
        leaf.rotation.y = idx * 1.2;
        leaf.castShadow = true;
        group.add(leaf);
      });
      break;
    }

    case 'vehicle_sedan': {
      const matCarBody = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.8, roughness: 0.2 });
      const matTire = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
      // Lower chassis & Body
      addBox(1800, 500, 4600, 0, 250, 0, matCarBody);
      // Greenhouse / Cabin
      addBox(1500, 450, 2400, 0, 750, -200, matCarBody);
      // Windshield & Windows
      addBox(1520, 400, 2300, 0, 750, -200, matGlass);
      // 4 Wheels
      [-920, 920].forEach(wx => {
        [-1400, 1400].forEach(wz => {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(320, 320, 220, 20), matTire);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(wx, 320, wz);
          wheel.castShadow = true;
          group.add(wheel);
        });
      });
      break;
    }

    default: {
      addBox(800, 800, 800, 0, 0, 0, matWood);
      break;
    }
  }

  return group;
}

/**
 * 3D Furniture Placement & Raycasting Controller
 */
export class FurniturePlacementManager {
  constructor(viewer3d, app) {
    this.viewer3d = viewer3d;
    this.app = app;
    this.activeItemType = null;
    this.ghostMesh = null;
    this.currentRotation = 0; // Radians (rotates in 45/90 deg increments)
    this.isPlacing = false;
    this.raycaster = new THREE.Raycaster();
    this.planeGround = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.bindEvents();
  }

  startPlacement(itemType) {
    this.cancelPlacement();
    this.activeItemType = itemType;
    this.isPlacing = true;
    this.currentRotation = 0;

    // Create semi-transparent ghost mesh preview
    this.ghostMesh = createFurniture3DMesh(itemType);
    this.ghostMesh.traverse(child => {
      if (child.isMesh && child.material) {
        if (Array.isArray(child.material)) {
          child.material = child.material.map(m => {
            const clone = m.clone();
            clone.transparent = true;
            clone.opacity = 0.65;
            return clone;
          });
        } else {
          child.material = child.material.clone();
          child.material.transparent = true;
          child.material.opacity = 0.65;
        }
      }
    });

    this.viewer3d.scene.add(this.ghostMesh);
    if (this.app) {
      this.app.showToast(`Placing 3D Furniture: Click floor to place. Press 'R' to rotate, 'Esc' to cancel.`, 'info');
    }
  }

  cancelPlacement() {
    this.isPlacing = false;
    this.activeItemType = null;
    if (this.ghostMesh && this.viewer3d?.scene) {
      this.viewer3d.scene.remove(this.ghostMesh);
      this.viewer3d.disposeObject(this.ghostMesh);
      this.ghostMesh = null;
    }
  }

  rotateGhost() {
    if (!this.ghostMesh) return;
    this.currentRotation += Math.PI / 4; // 45 degree steps
    this.ghostMesh.rotation.y = this.currentRotation;
  }

  bindEvents() {
    const canvas = this.viewer3d?.canvas;
    if (!canvas) return;

    window.addEventListener('mousemove', e => {
      if (!this.isPlacing || !this.ghostMesh || !this.viewer3d?.isRendering) return;

      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(new THREE.Vector2(x, y), this.viewer3d.activeCamera);
      
      const hitPoint = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.planeGround, hitPoint)) {
        this.ghostMesh.position.set(hitPoint.x, 0, hitPoint.z);
        this.ghostMesh.rotation.y = this.currentRotation;
      }
    });

    canvas.addEventListener('click', e => {
      if (!this.isPlacing || !this.ghostMesh) return;

      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(new THREE.Vector2(x, y), this.viewer3d.activeCamera);
      const hitPoint = new THREE.Vector3();

      if (this.raycaster.ray.intersectPlane(this.planeGround, hitPoint)) {
        // Convert Three.js 3D Coordinate (x, z) to CAD 2D World Coordinate (x, y)
        // Note: in ZyneCAD 3D, CAD Y maps to -Z
        const cadX = hitPoint.x;
        const cadY = -hitPoint.z;
        // Invert rotation so 3D clockwise rotation matches CAD counter-clockwise rotation
        const cadRotRad = -this.currentRotation;
        const cadRotDeg = (cadRotRad * 180) / Math.PI;

        if (this.app) {
          this.app.commit3DFurniturePlacement(this.activeItemType, cadX, cadY, cadRotDeg);
        }

        this.cancelPlacement();
      }
    });

    window.addEventListener('keydown', e => {
      if (!this.isPlacing) return;
      if (e.key === 'r' || e.key === 'R') {
        this.rotateGhost();
        e.preventDefault();
      } else if (e.key === 'Escape') {
        this.cancelPlacement();
        e.preventDefault();
      }
    });
  }
}
