import * as THREE from 'three';
import { globalMaterialStudio } from './MaterialStudio.js';
import { createFurniture3DMesh } from './Furniture3DStudio.js';

/**
 * Procedural 3D Mesh Builder for ZyneCAD
 * Converts 2D parametric CAD entities (Walls, Openings, Rooms, Floors, Ceilings, Roofs, Stairs, Columns, Blocks)
 * into high-performance Three.js BufferGeometries with PBR materials and UV coordinates.
 */
export class MeshBuilder3D {
  constructor(options = {}) {
    this.defaultWallHeight = options.wallHeight || 2800; // mm
    this.defaultWallThickness = options.wallThickness || 200; // mm
    this.defaultSlabThickness = options.slabThickness || 150; // mm
    this.defaultCeilingHeight = options.ceilingHeight || 2600; // mm
    this.materialStudio = globalMaterialStudio;
    this.materials = this.initMaterials();
  }

  /**
   * Pre-configured architectural PBR materials
   */
  initMaterials() {
    return {
      wallWhite: new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.85,
        metalness: 0.05,
        side: THREE.DoubleSide
      }),
      wallExterior: new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.9,
        metalness: 0.05,
        side: THREE.DoubleSide
      }),
      wallBrick: new THREE.MeshStandardMaterial({
        color: 0xa85547,
        roughness: 0.95,
        metalness: 0.0,
        side: THREE.DoubleSide
      }),
      wallConcrete: new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.8,
        metalness: 0.1,
        side: THREE.DoubleSide
      }),
      floorWood: new THREE.MeshStandardMaterial({
        color: 0xc89d6c,
        roughness: 0.45,
        metalness: 0.05,
        side: THREE.DoubleSide
      }),
      floorTile: new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.25,
        metalness: 0.1,
        side: THREE.DoubleSide
      }),
      floorMarble: new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.15,
        metalness: 0.2,
        side: THREE.DoubleSide
      }),
      floorSlab: new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.9,
        metalness: 0.1,
        side: THREE.DoubleSide
      }),
      ceiling: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.95,
        metalness: 0.0,
        side: THREE.DoubleSide
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.35,
        roughness: 0.05,
        transmission: 0.9,
        ior: 1.52,
        reflectivity: 0.8,
        side: THREE.DoubleSide
      }),
      frameWood: new THREE.MeshStandardMaterial({
        color: 0x473322,
        roughness: 0.5,
        metalness: 0.05
      }),
      frameAlum: new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.3,
        metalness: 0.8
      }),
      doorWood: new THREE.MeshStandardMaterial({
        color: 0x85583f,
        roughness: 0.5,
        metalness: 0.05
      }),
      roofShingles: new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.8,
        metalness: 0.15,
        side: THREE.DoubleSide
      }),
      columnConcrete: new THREE.MeshStandardMaterial({
        color: 0xcfd8dc,
        roughness: 0.7,
        metalness: 0.1
      }),
      furnitureFabric: new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        roughness: 0.9,
        metalness: 0.05
      }),
      furnitureWood: new THREE.MeshStandardMaterial({
        color: 0xb48256,
        roughness: 0.4,
        metalness: 0.05
      }),
      furnitureLeather: new THREE.MeshStandardMaterial({
        color: 0x3e2723,
        roughness: 0.5,
        metalness: 0.1
      }),
      sanitaryPorcelain: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.1,
        metalness: 0.1
      }),
      clayWhite: new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.7,
        metalness: 0.0,
        side: THREE.DoubleSide
      })
    };
  }

  /**
   * Main build function: converts all entities in drawing into a 3D Three.js Group
   */
  buildSceneFromEntities(entities, options = {}) {
    const sceneGroup = new THREE.Group();
    sceneGroup.name = 'Narra2D_Building_Root';

    if (!Array.isArray(entities) || entities.length === 0) {
      return sceneGroup;
    }

    // Filter model space entities
    const modelEntities = entities.filter(e => (!e.space || e.space === 'model') && e.visible !== false);
    
    // Separate by entity types
    const walls = modelEntities.filter(e => e.type === 'WALL' || e.constructor.name === 'ParametricWallEntity');
    const openings = modelEntities.filter(e => e.type === 'OPENING' || e.type === 'DOOR' || e.type === 'WINDOW' || e.constructor.name === 'ParametricOpeningEntity');
    const rooms = modelEntities.filter(e => e.type === 'ROOM' || e.type === 'ROOM_TAG');
    const floors = modelEntities.filter(e => e.type === 'FLOOR');
    const ceilings = modelEntities.filter(e => e.type === 'CEILING');
    const roofs = modelEntities.filter(e => e.type === 'ROOF');
    const columns = modelEntities.filter(e => e.type === 'COLUMN');
    const beams = modelEntities.filter(e => e.type === 'BEAM');
    const stairs = modelEntities.filter(e => e.type === 'STAIR');
    const inserts = modelEntities.filter(e => e.type === 'INSERT');

    // Groups for scene organization
    const wallGroup = new THREE.Group(); wallGroup.name = 'Walls';
    const openingGroup = new THREE.Group(); openingGroup.name = 'Openings';
    const floorGroup = new THREE.Group(); floorGroup.name = 'Floors';
    const ceilingGroup = new THREE.Group(); ceilingGroup.name = 'Ceilings';
    const roofGroup = new THREE.Group(); roofGroup.name = 'Roofs';
    const structureGroup = new THREE.Group(); structureGroup.name = 'Structure';
    const furnitureGroup = new THREE.Group(); furnitureGroup.name = 'Furniture';

    // 1. Build Floors & Slabs from Rooms and Floor boundaries
    this.buildFloorsAndRooms(rooms, floors, floorGroup);

    // 2. Build 3D Parametric Walls with Opening subtractive cuts
    this.buildWallsWithOpenings(walls, openings, wallGroup, openingGroup);

    // 3. Build Ceilings
    this.buildCeilings(ceilings, rooms, ceilingGroup);

    // 4. Build Roofs
    this.buildRoofs(roofs, roofGroup);

    // 5. Build Columns, Beams, and Stairs
    this.buildStructure(columns, beams, stairs, structureGroup);

    // 6. Build 3D Furniture Blocks
    this.buildFurniture(inserts, furnitureGroup);

    sceneGroup.add(floorGroup);
    sceneGroup.add(wallGroup);
    sceneGroup.add(openingGroup);
    sceneGroup.add(ceilingGroup);
    sceneGroup.add(roofGroup);
    sceneGroup.add(structureGroup);
    sceneGroup.add(furnitureGroup);

    return sceneGroup;
  }

  /**
   * Builds 3D Floors and Room slabs
   */
  buildFloorsAndRooms(rooms, floors, parentGroup) {
    const allFloors = [...rooms, ...floors];
    
    allFloors.forEach((rm, idx) => {
      const rawBoundary = rm.boundary || rm.boundaryPoints || (rm.getPoints ? rm.getPoints() : null);
      if (!rawBoundary || rawBoundary.length < 3) return;

      const pts = rawBoundary.map(p => new THREE.Vector2(p.x, p.y));
      
      const shape = new THREE.Shape(pts);
      
      const extrudeSettings = {
        depth: this.defaultSlabThickness,
        bevelEnabled: false
      };
      
      const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      
      // Orient horizontally in Three.js (XY in CAD -> XZ in Three.js)
      geom.rotateX(-Math.PI / 2);
      geom.translate(0, -this.defaultSlabThickness, 0);
      geom.computeVertexNormals();

      // Normalize UV attributes to real-world architectural millimeters (1 texture tile per 1200mm)
      const uvAttr = geom.attributes.uv;
      if (uvAttr) {
        for (let i = 0; i < uvAttr.count; i++) {
          uvAttr.setXY(i, uvAttr.getX(i) / 1200, uvAttr.getY(i) / 1200);
        }
        uvAttr.needsUpdate = true;
      }

      let mat = this.materials.floorWood;
      if (rm.materialId) {
        mat = this.materialStudio.getMaterial(rm.materialId, rm.finishColor) || this.materials.floorWood;
      } else {
        const fn = (rm.floorFinish || rm.material || rm.name || '').toLowerCase();
        if (fn.includes('tile') || fn.includes('bath') || fn.includes('kitchen') || fn.includes('wc')) {
          mat = this.materialStudio.getMaterial('tile_hex', rm.finishColor) || this.materials.floorTile;
        } else if (fn.includes('marble') || fn.includes('foyer') || fn.includes('entry')) {
          mat = this.materialStudio.getMaterial('marble_carrara', rm.finishColor) || this.materials.floorMarble;
        } else if (fn.includes('concrete') || fn.includes('garage') || fn.includes('patio')) {
          mat = this.materialStudio.getMaterial('concrete_polished', rm.finishColor) || this.materials.floorConcrete;
        } else if (fn.includes('parquet') || fn.includes('herringbone')) {
          mat = this.materialStudio.getMaterial('wood_parquet', rm.finishColor) || this.materials.floorWood;
        } else if (fn.includes('walnut') || fn.includes('dark')) {
          mat = this.materialStudio.getMaterial('wood_walnut', rm.finishColor) || this.materials.floorWood;
        } else {
          mat = this.materialStudio.getMaterial('wood_oak', rm.finishColor) || this.materials.floorWood;
        }
      }

      const mesh = new THREE.Mesh(geom, mat);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.name = rm.name ? `Floor_${rm.name}` : `Floor_${idx}`;
      mesh.userData = { entityId: rm.id, type: rm.type, surfaceType: 'floor' };
      parentGroup.add(mesh);
    });
  }

  /**
   * Builds 3D Walls with Door/Window openings
   */
  buildWallsWithOpenings(walls, openings, wallGroup, openingGroup) {
    walls.forEach((wall) => {
      if (!wall.p1 || !wall.p2) return;

      const p1 = wall.p1;
      const p2 = wall.p2;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-4) return;

      const thickness = wall.thickness || this.defaultWallThickness;
      const height = wall.height || this.defaultWallHeight;
      const angle = Math.atan2(dy, dx);
      
      // Find openings attached to this wall
      const wallOpenings = openings.filter(op => op.wallId === wall.id || (op.position && Math.hypot(op.position.x - (p1.x+p2.x)/2, op.position.y - (p1.y+p2.y)/2) < len/2));
      
      // Sort openings along wall length
      wallOpenings.sort((a, b) => (a.offset || 0) - (b.offset || 0));

      if (wallOpenings.length === 0) {
        // Simple Solid Wall
        const wallMesh = this.createSolidWallMesh(len, thickness, height, wall);
        wallMesh.position.set(p1.x, 0, -p1.y); // CAD (x, y) -> Three.js (x, -y => z)
        wallMesh.rotation.y = angle;
        wallGroup.add(wallMesh);
      } else {
        // Wall with Opening cuts (subdivided into Solid sections, Sills, and Lintels)
        let curOffset = 0;
        
        wallOpenings.forEach(op => {
          const isDoor = (op.kind === 'door' || op.kind === 'pocket' || op.type === 'DOOR');
          const opOffset = Math.max(0, Math.min(len, op.offset || 0));
          const opWidth = Math.max(100, Math.min(len - opOffset, op.width || 900));
          const opHeight = op.height || op.tagHeight || (isDoor ? 2100 : 1200);
          const opSill = op.sillHeight !== undefined ? op.sillHeight : (op.tagSill !== undefined ? op.tagSill : (isDoor ? 0 : 900));

          // 1. Pre-opening solid wall segment
          if (opOffset > curOffset + 1) {
            const segLen = opOffset - curOffset;
            const segMesh = this.createSolidWallMesh(segLen, thickness, height, wall);
            const segP1X = p1.x + (curOffset / len) * dx;
            const segP1Y = p1.y + (curOffset / len) * dy;
            segMesh.position.set(segP1X, 0, -segP1Y);
            segMesh.rotation.y = angle;
            wallGroup.add(segMesh);
          }

          // 2. Sill solid segment (below window)
          if (opSill > 1) {
            const sillMesh = this.createSolidWallMesh(opWidth, thickness, opSill, wall);
            const sillP1X = p1.x + (opOffset / len) * dx;
            const sillP1Y = p1.y + (opOffset / len) * dy;
            sillMesh.position.set(sillP1X, 0, -sillP1Y);
            sillMesh.rotation.y = angle;
            wallGroup.add(sillMesh);
          }

          // 3. Lintel solid segment (above window/door)
          const lintelBottom = opSill + opHeight;
          if (height > lintelBottom + 1) {
            const lintelH = height - lintelBottom;
            const lintelMesh = this.createSolidWallMesh(opWidth, thickness, lintelH, wall);
            const lintelP1X = p1.x + (opOffset / len) * dx;
            const lintelP1Y = p1.y + (opOffset / len) * dy;
            lintelMesh.position.set(lintelP1X, lintelBottom, -lintelP1Y);
            lintelMesh.rotation.y = angle;
            wallGroup.add(lintelMesh);
          }

          // 4. Create 3D Door or Window frame and glass
          const opCenterDist = opOffset + opWidth / 2;
          const opCX = p1.x + (opCenterDist / len) * dx;
          const opCY = p1.y + (opCenterDist / len) * dy;

          const op3DMesh = this.createOpening3DMesh(op, opWidth, opHeight, opSill, thickness);
          op3DMesh.position.set(opCX, opSill, -opCY);
          op3DMesh.rotation.y = angle;
          openingGroup.add(op3DMesh);

          curOffset = opOffset + opWidth;
        });

        // 5. Post-opening trailing solid segment
        if (len > curOffset + 1) {
          const remLen = len - curOffset;
          const remMesh = this.createSolidWallMesh(remLen, thickness, height, wall);
          const remP1X = p1.x + (curOffset / len) * dx;
          const remP1Y = p1.y + (curOffset / len) * dy;
          remMesh.position.set(remP1X, 0, -remP1Y);
          remMesh.rotation.y = angle;
          wallGroup.add(remMesh);
        }
      }
    });
  }

  /**
   * Helper: Creates a simple solid extruded 3D wall mesh
   */
  createSolidWallMesh(length, thickness, height, wallEntity) {
    const geom = new THREE.BoxGeometry(length, height, thickness);
    // Center geometry so origin is at the bottom-start (x = 0, y = 0, z = 0)
    geom.translate(length / 2, height / 2, 0);

    // Normalize UV attributes so textures repeat proportionally to wall length & height (1 tile per 1000mm)
    const uvAttr = geom.attributes.uv;
    if (uvAttr) {
      const repX = Math.max(1, length / 1000);
      const repY = Math.max(1, height / 1000);
      for (let i = 0; i < uvAttr.count; i++) {
        uvAttr.setXY(i, uvAttr.getX(i) * repX, uvAttr.getY(i) * repY);
      }
      uvAttr.needsUpdate = true;
    }
    geom.computeVertexNormals();

    let mat = this.materials.wallWhite;
    if (wallEntity?.materialId) {
      mat = this.materialStudio.getMaterial(wallEntity.materialId, wallEntity.finishColor) || this.materials.wallWhite;
    } else {
      const wt = (wallEntity?.wallType || wallEntity?.material || '').toLowerCase();
      if (wt.includes('brick') || wt.includes('masonry')) {
        mat = this.materialStudio.getMaterial('brick_red', wallEntity?.finishColor) || this.materials.wallBrick;
      } else if (wt.includes('concrete') || wt.includes('cmu')) {
        mat = this.materialStudio.getMaterial('concrete_board', wallEntity?.finishColor) || this.materials.wallConcrete;
      } else if (wt.includes('slat') || wt.includes('wood')) {
        mat = this.materialStudio.getMaterial('wood_slats', wallEntity?.finishColor) || this.materials.wallWhite;
      } else if (wt.includes('exterior')) {
        mat = this.materialStudio.getMaterial('stucco_white', wallEntity?.finishColor) || this.materials.wallExterior;
      } else if (wallEntity?.finishColor) {
        mat = this.materialStudio.getMaterial('plaster_white', wallEntity.finishColor);
      }
    }

    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `Wall_${wallEntity?.id || 'seg'}`;
    mesh.userData = { entityId: wallEntity?.id, type: 'WALL', surfaceType: 'wall' };
    return mesh;
  }

  /**
   * Helper: Creates 3D Door or Window with frame, glass, and handle
   */
  createOpening3DMesh(op, width, height, sill, wallThickness) {
    const group = new THREE.Group();
    group.name = `Opening_${op.type}_${op.id || ''}`;
    group.userData = { entityId: op.id, type: op.type };

    const isDoor = (op.kind === 'door' || op.kind === 'pocket' || op.type === 'DOOR');
    const frameThick = 50; // mm
    const frameDepth = wallThickness + 20;

    // 1. Outer Frame (Top, Left, Right)
    const frameMat = isDoor ? this.materials.frameWood : this.materials.frameAlum;

    // Left Jamb
    const leftJambGeom = new THREE.BoxGeometry(frameThick, height, frameDepth);
    leftJambGeom.translate(-width / 2 + frameThick / 2, height / 2, 0);
    group.add(new THREE.Mesh(leftJambGeom, frameMat));

    // Right Jamb
    const rightJambGeom = new THREE.BoxGeometry(frameThick, height, frameDepth);
    rightJambGeom.translate(width / 2 - frameThick / 2, height / 2, 0);
    group.add(new THREE.Mesh(rightJambGeom, frameMat));

    // Header Frame
    const headerGeom = new THREE.BoxGeometry(width, frameThick, frameDepth);
    headerGeom.translate(0, height - frameThick / 2, 0);
    group.add(new THREE.Mesh(headerGeom, frameMat));

    if (isDoor) {
      // 2. Wood Door Leaf Panel
      const leafWidth = width - frameThick * 2;
      const leafHeight = height - frameThick;
      const leafThick = 40;
      const leafGeom = new THREE.BoxGeometry(leafWidth, leafHeight, leafThick);
      leafGeom.translate(leafWidth / 2, leafHeight / 2, 0);
      
      const doorLeaf = new THREE.Mesh(leafGeom, this.materials.doorWood);
      doorLeaf.position.set(-width / 2 + frameThick, 0, 0);
      doorLeaf.rotation.y = THREE.MathUtils.degToRad(op.swingDirection === 'left' ? -25 : 25);
      doorLeaf.castShadow = true;
      group.add(doorLeaf);

      // Handle (Metallic)
      const handleGeom = new THREE.CylinderGeometry(8, 8, 120, 16);
      handleGeom.rotateZ(Math.PI / 2);
      const handleMesh = new THREE.Mesh(handleGeom, this.materials.frameAlum);
      handleMesh.position.set(leafWidth - 60, leafHeight * 0.48, leafThick / 2 + 30);
      doorLeaf.add(handleMesh);
    } else {
      // 2. Window Glazing
      const glassWidth = width - frameThick * 2;
      const glassHeight = height - frameThick * 2;
      const glassGeom = new THREE.BoxGeometry(glassWidth, glassHeight, 12);
      glassGeom.translate(0, height / 2, 0);
      const glassMesh = new THREE.Mesh(glassGeom, this.materials.glass);
      group.add(glassMesh);

      // Central vertical mullion if wide
      if (width > 1200) {
        const mullionGeom = new THREE.BoxGeometry(40, glassHeight, frameDepth * 0.7);
        mullionGeom.translate(0, height / 2, 0);
        group.add(new THREE.Mesh(mullionGeom, frameMat));
      }
    }

    return group;
  }

  /**
   * Builds Ceilings
   */
  buildCeilings(ceilings, rooms, parentGroup) {
    const targets = ceilings.length > 0 ? ceilings : rooms;
    
    targets.forEach((c, idx) => {
      const rawBoundary = c.boundary || c.boundaryPoints || (c.getPoints ? c.getPoints() : null);
      if (!rawBoundary || rawBoundary.length < 3) return;

      const pts = rawBoundary.map(p => new THREE.Vector2(p.x, p.y));
      const shape = new THREE.Shape(pts);
      const geom = new THREE.ShapeGeometry(shape);
      geom.rotateX(-Math.PI / 2);
      
      const cH = c.height || this.defaultCeilingHeight;
      geom.translate(0, cH, 0);
      geom.computeVertexNormals();

      const mesh = new THREE.Mesh(geom, this.materials.ceiling);
      mesh.name = `Ceiling_${idx}`;
      mesh.userData = { entityId: c.id, type: 'CEILING' };
      parentGroup.add(mesh);
    });
  }

  /**
   * Builds 3D Roofs (Gable & Hip slopes)
   */
  buildRoofs(roofs, parentGroup) {
    roofs.forEach((rf, idx) => {
      const rawBoundary = rf.boundary || rf.boundaryPoints || (rf.getPoints ? rf.getPoints() : null);
      if (!rawBoundary || rawBoundary.length < 3) return;

      const baseH = rf.eavesHeight || this.defaultWallHeight;
      const pts = rawBoundary.map(p => new THREE.Vector2(p.x, p.y));
      const shape = new THREE.Shape(pts);
      const extrudeSettings = {
        depth: 100,
        bevelEnabled: false
      };
      
      const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      geom.rotateX(-Math.PI / 2);
      geom.translate(0, baseH + 100, 0);
      geom.computeVertexNormals();

      const mesh = new THREE.Mesh(geom, this.materials.roofShingles);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = `Roof_${idx}`;
      mesh.userData = { entityId: rf.id, type: 'ROOF' };
      parentGroup.add(mesh);
    });
  }

  /**
   * Builds Columns, Structural Beams, and Stairs
   */
  buildStructure(columns, beams, stairs, parentGroup) {
    // Columns
    columns.forEach((col, idx) => {
      const pos = col.position || col.center || { x: 0, y: 0 };
      const width = col.width || 300;
      const depth = col.depth || 300;
      const height = col.height || this.defaultWallHeight;
      const isRound = col.isRound || col.shape === 'round';

      let geom;
      if (isRound) {
        geom = new THREE.CylinderGeometry(width / 2, width / 2, height, 32);
        geom.translate(0, height / 2, 0);
      } else {
        geom = new THREE.BoxGeometry(width, height, depth);
        geom.translate(0, height / 2, 0);
      }
      geom.computeVertexNormals();

      const mesh = new THREE.Mesh(geom, this.materials.columnConcrete);
      mesh.position.set(pos.x, 0, -pos.y);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = `Column_${idx}`;
      parentGroup.add(mesh);
    });

    // Beams
    beams.forEach((bm) => {
      if (!bm.p1 || !bm.p2) return;
      const dx = bm.p2.x - bm.p1.x;
      const dy = bm.p2.y - bm.p1.y;
      const len = Math.hypot(dx, dy);
      const width = bm.width || 200;
      const depth = bm.depth || 400;
      const angle = Math.atan2(dy, dx);
      const elev = bm.elevation || (this.defaultWallHeight - depth);

      const geom = new THREE.BoxGeometry(len, depth, width);
      geom.translate(len / 2, depth / 2, 0);
      geom.computeVertexNormals();

      const mesh = new THREE.Mesh(geom, this.materials.columnConcrete);
      mesh.position.set(bm.p1.x, elev, -bm.p1.y);
      mesh.rotation.y = angle;
      mesh.castShadow = true;
      parentGroup.add(mesh);
    });

    // Stairs
    stairs.forEach((st) => {
      if (!st.p1 || !st.p2) return;
      const dx = st.p2.x - st.p1.x;
      const dy = st.p2.y - st.p1.y;
      const totalLen = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const width = st.width || 1000;
      const riserCount = st.riserCount || 16;
      const totalH = st.totalHeight || this.defaultWallHeight;
      const stepL = totalLen / riserCount;
      const stepH = totalH / riserCount;

      const stairGroup = new THREE.Group();
      stairGroup.position.set(st.p1.x, 0, -st.p1.y);
      stairGroup.rotation.y = angle;

      for (let i = 0; i < riserCount; i++) {
        const stepGeom = new THREE.BoxGeometry(stepL, stepH * (i + 1), width);
        stepGeom.translate(stepL * i + stepL / 2, (stepH * (i + 1)) / 2, 0);
        const stepMesh = new THREE.Mesh(stepGeom, this.materials.floorWood);
        stepMesh.castShadow = true;
        stepMesh.receiveShadow = true;
        stairGroup.add(stepMesh);
      }

      parentGroup.add(stairGroup);
    });
  }

  /**
   * Builds Parametric 3D Furniture & Block proxies
   */
  buildFurniture(inserts, parentGroup) {
    inserts.forEach((ins) => {
      const pos = ins.position || { x: 0, y: 0 };
      const name = (ins.name || ins.blockName || ins.furnitureType || '').toLowerCase();
      const rot = ins.rotation || 0;
      const scale = ins.scale || 1.0;

      let itemType = 'sofa_3seater';
      if (ins.furnitureType) {
        itemType = ins.furnitureType;
      } else if (name.includes('sectional') || name.includes('l-shape') || name.includes('l-sec')) {
        itemType = 'sofa_sectional';
      } else if (name.includes('sofa') || name.includes('couch')) {
        itemType = 'sofa_3seater';
      } else if (name.includes('armchair') || name.includes('lounge')) {
        itemType = 'armchair';
      } else if (name.includes('coffee')) {
        itemType = 'coffee_table';
      } else if (name.includes('tv') || name.includes('media') || name.includes('console')) {
        itemType = 'tv_console';
      } else if (name.includes('king') || name.includes('master bed')) {
        itemType = 'bed_king';
      } else if (name.includes('bed') || name.includes('queen')) {
        itemType = 'bed_queen';
      } else if (name.includes('nightstand') || name.includes('bedside')) {
        itemType = 'nightstand';
      } else if (name.includes('wardrobe') || name.includes('closet')) {
        itemType = 'wardrobe';
      } else if (name.includes('dining')) {
        itemType = 'dining_set';
      } else if (name.includes('island') || name.includes('barstool')) {
        itemType = 'kitchen_island';
      } else if (name.includes('fridge') || name.includes('refrigerator')) {
        itemType = 'refrigerator';
      } else if (name.includes('cook') || name.includes('range') || name.includes('stove')) {
        itemType = 'cooktop_counter';
      } else if (name.includes('vanity') || name.includes('basin') || name.includes('sink')) {
        itemType = 'vanity_basin';
      } else if (name.includes('toilet') || name.includes('wc') || name.includes('water closet')) {
        itemType = 'toilet';
      } else if (name.includes('tub') || name.includes('bathtub')) {
        itemType = 'bathtub';
      } else if (name.includes('shower')) {
        itemType = 'shower_enclosure';
      } else if (name.includes('desk') || name.includes('workstation')) {
        itemType = 'office_desk';
      } else if (name.includes('chair') || name.includes('office chair')) {
        itemType = 'office_chair';
      } else if (name.includes('book') || name.includes('shelf')) {
        itemType = 'bookshelf';
      } else if (name.includes('plant') || name.includes('tree') || name.includes('fig')) {
        itemType = 'plant_potted';
      } else if (name.includes('car') || name.includes('sedan') || name.includes('vehicle') || name.includes('auto')) {
        itemType = 'vehicle_sedan';
      }

      const model = createFurniture3DMesh(itemType, this.materialStudio);
      model.position.set(pos.x, 0, -pos.y);
      model.rotation.y = (typeof rot === 'number') ? -rot : 0;
      model.scale.set(scale, scale, scale);
      model.userData = { entityId: ins.id, type: 'INSERT', furnitureType: itemType };

      // Make all meshes in this model selectable
      model.traverse(child => {
        if (child.isMesh) {
          child.userData = { entityId: ins.id, type: 'INSERT', furnitureType: itemType, rootGroup: model };
        }
      });

      parentGroup.add(model);
    });
  }
}
