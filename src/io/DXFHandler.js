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
import { Layer } from '../core/Layer.js';
import { lineweightToDxf, dxfToLineweight } from '../utils/lineweights.js';
import {
  Entity,
  LineEntity,
  PolylineEntity,
  RectangleEntity,
  CircleEntity,
  ArcEntity,
  EllipseEntity,
  PolygonEntity,
  TextEntity,
  ViewportEntity,
  BlockEntity,
  InsertEntity,
  ImageEntity,
  WipeoutEntity,
  HatchEntity,
  FloorEntity,
  DimensionEntity,
  TagEntity,
  AttdefEntity,
  AttribEntity,
  LeaderEntity,
  ParametricWallEntity,
  ParametricOpeningEntity,
  ParametricStairEntity,
  ParametricCeilingEntity,
  ParametricRoofEntity,
  RoomTagEntity,
  ColumnEntity,
  GridLineEntity,
  ElevationMarkerEntity,
  ElevationTargetEntity,
  CalloutTargetEntity,
  InteriorElevationTargetEntity,
  FloorLevelTagEntity,
  CeilingLevelTagEntity,
  SectionLineEntity,
  RevisionCloudEntity,
  BreakSymbolEntity,
  TitleBlockEntity,
  ParametricBeamEntity,
  ParametricFootingEntity,
  RoofTrussEntity,
  RebarSectionEntity,
  StructuralScheduleEntity,
  DoorWindowScheduleEntity,
  DrawingIndexEntity,
  MoodboardEntity,
  InteriorScheduleEntity,
  DuctEntity,
  SprinklerLayoutEntity,
  PipeEntity,
  PipeFittingEntity,
  PanelBoardEntity,
  WiringCircuitEntity,
  ElectricalDeviceEntity,
  LandscapeEntity,
  LotSurveyEntity,
  NorthSymbolEntity,
  BearingScheduleEntity,
  XLineEntity,
  PresentationShapeEntity,
  GroupEntity,
  MaterialSwatchEntity,
  updateEntityIdCounter
} from '../entities/Geometry.js';

export class FastDXFLines {
  constructor(text) {
    this.text = text || '';
    const len = this.text.length;
    let cap = Math.max(1024, Math.floor(len / 10));
    let offsets = new Int32Array(cap * 2);
    let count = 0;
    let pos = 0;

    while (pos < len) {
      const lineStart = pos;
      while (pos < len) {
        const ch = this.text.charCodeAt(pos);
        if (ch === 10 || ch === 13) break;
        pos++;
      }
      const lineEnd = pos;

      if (count >= cap) {
        cap *= 2;
        const nextOffsets = new Int32Array(cap * 2);
        nextOffsets.set(offsets);
        offsets = nextOffsets;
      }

      offsets[count * 2] = lineStart;
      offsets[count * 2 + 1] = lineEnd;
      count++;

      if (pos < len && this.text.charCodeAt(pos) === 13) pos++;
      if (pos < len && this.text.charCodeAt(pos) === 10) pos++;
    }

    this.offsets = offsets;
    this.length = count;

    return new Proxy(this, {
      get: (target, prop) => {
        if (typeof prop === 'string') {
          const idx = Number(prop);
          if (!isNaN(idx) && Number.isInteger(idx)) {
            return target.get(idx);
          }
        }
        return target[prop];
      }
    });
  }

  get(index) {
    if (index < 0 || index >= this.length) return undefined;
    const start = this.offsets[index * 2];
    const end = this.offsets[index * 2 + 1];
    return this.text.substring(start, end);
  }

  getTextHandles() {
    const handles = new Set();
    const len = this.length;
    for (let i = 0; i < len; i += 2) {
      const codeStr = this.get(i);
      if (codeStr && codeStr.trim() === '0') {
        const type = this.get(i + 1)?.trim();
        if (type === 'TEXT' || type === 'MTEXT' || type === 'DIMENSION' || type === 'ATTRIB' || type === 'ATTDEF') {
          for (let k = i + 2; k < Math.min(len, i + 26); k += 2) {
            const kCode = this.get(k)?.trim();
            if (kCode === '0') break;
            if (kCode === '5') {
              const h = this.get(k + 1)?.trim();
              if (h) handles.add(h);
              break;
            }
          }
        }
      }
    }
    return handles;
  }
}

export class DXFHandler {
  static deserializeEntity(d) {
    if (!d || !d.type) return null;
    let ent = null;
    switch (d.type) {
      case 'LINE':
        if (d.p1 && d.p2) ent = new LineEntity(new Vec2(d.p1.x, d.p1.y), new Vec2(d.p2.x, d.p2.y));
        break;
      case 'POLYLINE':
      case 'LWPOLYLINE':
        if (Array.isArray(d.points)) {
          ent = new PolylineEntity(
            d.points.map(p => new Vec2(p.x, p.y)),
            !!d.closed,
            d.fillColor || 'none',
            d.fillOpacity !== undefined ? d.fillOpacity : 0.3,
            d.showOutline !== undefined ? d.showOutline : true,
            d.fillPattern || 'none',
            d.hatchScale !== undefined ? d.hatchScale : 1.0,
            d.hatchAngle !== undefined ? d.hatchAngle : 0,
            d.hatchColor || null
          );
          if (d.bulges && Array.isArray(d.bulges)) ent.bulges = [...d.bulges];
        }
        break;
      case 'RECTANGLE':
        if (d.p1 && d.p2) {
          ent = new RectangleEntity(
            new Vec2(d.p1.x, d.p1.y),
            new Vec2(d.p2.x, d.p2.y),
            d.fillColor || 'none',
            d.fillOpacity !== undefined ? d.fillOpacity : 0.3,
            d.showOutline !== undefined ? d.showOutline : true,
            d.fillPattern || 'none',
            d.hatchScale !== undefined ? d.hatchScale : 1.0,
            d.hatchAngle !== undefined ? d.hatchAngle : 0,
            d.hatchColor || null
          );
        }
        break;
      case 'CIRCLE':
        if (d.center && d.radius !== undefined) {
          ent = new CircleEntity(
            new Vec2(d.center.x, d.center.y),
            d.radius,
            d.fillColor || 'none',
            d.fillOpacity !== undefined ? d.fillOpacity : 0.3,
            d.showOutline !== undefined ? d.showOutline : true,
            d.fillPattern || 'none',
            d.hatchScale !== undefined ? d.hatchScale : 1.0,
            d.hatchAngle !== undefined ? d.hatchAngle : 0,
            d.hatchColor || null
          );
        }
        break;
      case 'ARC':
        if (d.center && d.radius !== undefined) {
          ent = new ArcEntity(new Vec2(d.center.x, d.center.y), d.radius, d.startAngle, d.endAngle, !!d.counterClockwise);
        }
        break;
      case 'POLYGON':
        if (d.center && d.radius !== undefined) {
          ent = new PolygonEntity(
            new Vec2(d.center.x, d.center.y),
            d.radius,
            d.sides || 6,
            d.fillColor || 'none',
            d.fillOpacity !== undefined ? d.fillOpacity : 0.3,
            d.showOutline !== undefined ? d.showOutline : true,
            d.fillPattern || 'none',
            d.hatchScale !== undefined ? d.hatchScale : 1.0,
            d.hatchAngle !== undefined ? d.hatchAngle : 0,
            d.hatchColor || null
          );
        } else if (Array.isArray(d.points)) {
          ent = new PolylineEntity(
            d.points.map(p => new Vec2(p.x, p.y)),
            true,
            d.fillColor || 'none',
            d.fillOpacity !== undefined ? d.fillOpacity : 0.3,
            d.showOutline !== undefined ? d.showOutline : true,
            d.fillPattern || 'none',
            d.hatchScale !== undefined ? d.hatchScale : 1.0,
            d.hatchAngle !== undefined ? d.hatchAngle : 0,
            d.hatchColor || null
          );
        }
        break;
      case 'SPLINE':
        if (Array.isArray(d.points)) {
          ent = SplineEntity.deserialize ? SplineEntity.deserialize(d) : new SplineEntity(d.points.map(p => new Vec2(p.x, p.y)), d.closed);
        }
        break;
      case 'HATCH':
        if (Array.isArray(d.boundaryPoints)) {
          ent = new HatchEntity(d.boundaryPoints.map(p => new Vec2(p.x, p.y)), d.pattern || d.fillPattern || 'solid');
          ent.scale = d.scale !== undefined ? d.scale : (d.hatchScale !== undefined ? d.hatchScale : 1.0);
          ent.angle = d.angle !== undefined ? d.angle : (d.hatchAngle !== undefined ? d.hatchAngle : 0);
          ent.fillColor = d.fillColor || 'BYLAYER';
          ent.fillOpacity = d.fillOpacity !== undefined ? d.fillOpacity : 0.5;
          if (Array.isArray(d.loops)) {
            ent.loops = d.loops.map(l => (Array.isArray(l) ? l.map(p => new Vec2(p.x, p.y)) : []));
          }
        }
        break;
      case 'WIPEOUT':
        if (Array.isArray(d.points) && d.points.length >= 3) {
          ent = new WipeoutEntity(d.points.map(p => new Vec2(p.x, p.y)));
        }
        break;
      case 'TEXT':
      case 'MTEXT':
        if (d.position) {
          ent = TextEntity.deserialize(d);
        }
        break;
      case 'ELLIPSE':
        if (d.center) {
          ent = new EllipseEntity(
            new Vec2(d.center.x, d.center.y),
            d.rx || d.radiusX || 10,
            d.ry || d.radiusY || 5,
            d.rotation || 0,
            d.fillColor || 'none',
            d.fillOpacity !== undefined ? d.fillOpacity : 0.3,
            d.showOutline !== undefined ? d.showOutline : true,
            d.fillPattern || 'none',
            d.hatchScale !== undefined ? d.hatchScale : 1.0,
            d.hatchAngle !== undefined ? d.hatchAngle : 0,
            d.hatchColor || null
          );
        }
        break;
      case 'INSERT':
        if (d.position) {
          ent = new InsertEntity(
            d.blockName || d.name,
            new Vec2(d.position.x, d.position.y),
            d.scale || 1,
            d.rotation || 0,
            d.view || 'plan',
            d.instanceAttributes || {}
          );
          if (d.isXref) ent.isXref = true;
          if (d.xrefPath) ent.xrefPath = d.xrefPath;
          if (d.xrefFade !== undefined) ent.xrefFade = d.xrefFade;
          if (d.showClipFrame !== undefined) ent.showClipFrame = d.showClipFrame;
          if (d.clipBoundary) {
            ent.clipBoundary = {
              shape: d.clipBoundary.shape || 'rect',
              points: (d.clipBoundary.points || []).map(p => new Vec2(p.x, p.y)),
              inverted: !!d.clipBoundary.inverted,
              enabled: d.clipBoundary.enabled !== false
            };
          }
        }
        break;
      case 'ATTDEF':
        if (d.position) {
          ent = AttdefEntity.deserialize ? AttdefEntity.deserialize(d) : new AttdefEntity(d.tag, d.prompt, d.defaultValue, new Vec2(d.position.x, d.position.y), d.textHeight, d.rotation, d.alignment);
        }
        break;
      case 'IMAGE':
        ent = ImageEntity.deserialize ? ImageEntity.deserialize(d) : new ImageEntity(d.url, d.position ? new Vec2(d.position.x, d.position.y) : new Vec2(0, 0), d.width || 1000, d.height || 1000, d.rotation || 0);
        break;
      case 'PRESENTATION_SHAPE':
        ent = PresentationShapeEntity.deserialize ? PresentationShapeEntity.deserialize(d) : null;
        break;
      case 'GROUP':
        ent = GroupEntity.deserialize ? GroupEntity.deserialize(d) : null;
        break;
      case 'VIEWPORT':
        ent = ViewportEntity.deserialize(d);
        break;
      case 'DIMENSION':
        if (typeof DimensionEntity !== 'undefined' && typeof DimensionEntity.deserialize === 'function') {
          ent = DimensionEntity.deserialize(d);
        } else if (d.p1 && d.p2) {
          ent = new DimensionEntity(d.dimType || 'linear', new Vec2(d.p1.x, d.p1.y), new Vec2(d.p2.x, d.p2.y), d.offset !== undefined ? d.offset : 5, d.p3 ? new Vec2(d.p3.x, d.p3.y) : null);
          if (d.orientation) ent.orientation = d.orientation;
          if (d.dimScale !== undefined) ent.dimScale = d.dimScale;
          if (d.textHeight !== undefined) ent.textHeight = d.textHeight;
          if (d.textRole !== undefined) ent.textRole = d.textRole;
          if (d.font) ent.font = d.font;
          if (d.terminator) ent.terminator = d.terminator;
          if (d.annotative !== undefined) ent.annotative = d.annotative;
          if (d.precision !== undefined) ent.precision = d.precision;
          if (d.preset !== undefined) ent.preset = d.preset;
          if (d.textOverride !== undefined) ent.textOverride = d.textOverride;
          if (d.dimSuffix !== undefined) ent.dimSuffix = d.dimSuffix;
          if (d.annotativeScales && Array.isArray(d.annotativeScales)) ent.annotativeScales = [...d.annotativeScales];
        }
        break;
      case 'TAG':
        if (d.position) {
          ent = new TagEntity(new Vec2(d.position.x, d.position.y), d.label, d.radius);
          if (d.font) ent.font = d.font;
          if (d.fontFamily) ent.fontFamily = d.fontFamily;
        }
        break;
      case 'LEADER':
        if (Array.isArray(d.points)) {
          ent = new LeaderEntity(d.points.map(p => new Vec2(p.x, p.y)), d.text, d);
          if (d.font) ent.font = d.font;
          if (d.fontFamily) ent.fontFamily = d.fontFamily;
        }
        break;
      case 'WALL':
        ent = ParametricWallEntity.deserialize ? ParametricWallEntity.deserialize(d) : new ParametricWallEntity(
          d.p1 ? new Vec2(d.p1.x, d.p1.y) : new Vec2(0, 0),
          d.p2 ? new Vec2(d.p2.x, d.p2.y) : new Vec2(0, 0),
          d.wallLayers || d.thickness || 200,
          d.height || 2700
        );
        break;
      case 'OPENING':
        ent = ParametricOpeningEntity.deserialize ? ParametricOpeningEntity.deserialize(d) : new ParametricOpeningEntity(d.wallId, d.kind || 'door', d.offset || 0, d.width || 900);
        break;
      case 'STAIR':
        ent = ParametricStairEntity.deserialize ? ParametricStairEntity.deserialize(d) : new ParametricStairEntity(d.p1 ? new Vec2(d.p1.x, d.p1.y) : new Vec2(0, 0), d.stairType || 'straight', d);
        break;
      case 'ROOM':
      case 'ROOM_TAG':
        ent = new RoomTagEntity(
          d.boundary ? d.boundary.map(p => new Vec2(p.x, p.y)) : [],
          d.position ? new Vec2(d.position.x, d.position.y) : null,
          d.name || 'ROOM',
          d.number || '101',
          d.unit || 'm2'
        );
        if (d.allCaps !== undefined) ent.allCaps = d.allCaps;
        if (d.showNumber !== undefined) ent.showNumber = d.showNumber;
        if (d.font) ent.font = d.font;
        if (d.fontFamily) ent.fontFamily = d.fontFamily;
        break;
      case 'FLOOR': {
        const floorEnt = FloorEntity.deserialize ? FloorEntity.deserialize(d) : new FloorEntity(
          d.boundaryPoints ? d.boundaryPoints.map(p => new Vec2(p.x, p.y)) : [],
          d.pattern || 'tile_grid',
          d.tileWidth || 600,
          d.tileHeight || 600,
          d.angle || 0
        );
        if (floorEnt && floorEnt.id !== undefined) {
          updateEntityIdCounter(floorEnt.id);
        }
        return floorEnt;
      }
      case 'COLUMN':
        ent = new ColumnEntity(
          d.center ? new Vec2(d.center.x, d.center.y) : new Vec2(0, 0),
          d.shape || 'rect',
          d.width || 400,
          d.depth || 400,
          d.rotation || 0,
          d.hatchPattern || 'concrete'
        );
        break;
      case 'GRIDLINE':
        ent = GridLineEntity.deserialize ? GridLineEntity.deserialize(d) : new GridLineEntity(
          d.p1 ? new Vec2(d.p1.x, d.p1.y) : new Vec2(0, 0),
          d.p2 ? new Vec2(d.p2.x, d.p2.y) : new Vec2(0, 0),
          d.tag || 'A',
          d.bubbleEnd !== false,
          !!d.bubbleStart
        );
        break;
      case 'ELEVATION_MARKER':
        ent = new ElevationMarkerEntity(
          d.position ? new Vec2(d.position.x, d.position.y) : new Vec2(0, 0),
          d.elevation || '+0.000',
          d.prefix,
          d.datumType
        );
        break;
      case 'ELEVATION_TARGET':
        ent = new ElevationTargetEntity(
          d.position ? new Vec2(d.position.x, d.position.y) : new Vec2(0, 0),
          d.direction || 0,
          d.viewNumber,
          d.sheetNumber
        );
        break;
      case 'CALLOUT_TARGET':
      case 'CALLOUT':
        ent = new CalloutTargetEntity(
          d.p1 ? new Vec2(d.p1.x, d.p1.y) : new Vec2(0, 0),
          d.p2 ? new Vec2(d.p2.x, d.p2.y) : new Vec2(1000, 1000),
          d.headPosition ? new Vec2(d.headPosition.x, d.headPosition.y) : null,
          d.detailNumber,
          d.sheetNumber,
          d.boundaryShape
        );
        break;
      case 'INTERIOR_ELEVATION':
      case 'INTERIOR_ELEVATION_TARGET':
        ent = new InteriorElevationTargetEntity(
          d.position ? new Vec2(d.position.x, d.position.y) : new Vec2(0, 0),
          d.sheetNumber,
          d.views,
          d.leaderEnd,
          d.showTitles,
          d.leaderArms,
          d.terminator || d.leaderArrowhead
        );
        if (d.activeViews) ent.activeViews = Object.assign({}, d.activeViews);
        if (d.paperRadius !== undefined) ent.paperRadius = d.paperRadius;
        if (d.paperTextHeight !== undefined) ent.paperTextHeight = d.paperTextHeight;
        if (d.terminator !== undefined) ent.terminator = d.terminator;
        break;

      case 'LEVEL_MARKER':
      case 'FLOOR_LEVEL_TAG':
      case 'FLOOR_LEVEL':
        ent = new FloorLevelTagEntity(
          d.p1 ? new Vec2(d.p1.x, d.p1.y) : new Vec2(0, 0),
          d.p2 ? new Vec2(d.p2.x, d.p2.y) : new Vec2(5000, 0),
          d.levelName || 'LEVEL 1',
          d.elevation || '+0.000',
          d.headSide,
          d.headStyle || 'triangle_target'
        );
        if (d.hasElbow !== undefined) ent.hasElbow = !!d.hasElbow;
        if (d.elbowOffset) ent.elbowOffset = { dx: d.elbowOffset.dx || 0, dy: d.elbowOffset.dy || 0 };
        if (d.elbowJogDistance !== undefined) ent.elbowJogDistance = d.elbowJogDistance;
        if (d.paperHeadSize !== undefined) ent.paperHeadSize = d.paperHeadSize;
        if (d.paperTextHeight !== undefined) ent.paperTextHeight = d.paperTextHeight;
        if (d.lineWeight !== undefined) ent.lineWeight = d.lineWeight;
        if (d.lineColor !== undefined) ent.lineColor = d.lineColor;
        if (d.linetype !== undefined) ent.linetype = d.linetype;
        break;
      case 'CEILING_LEVEL_TAG':
      case 'CEILING_LEVEL':
        ent = new CeilingLevelTagEntity(
          d.position ? new Vec2(d.position.x, d.position.y) : new Vec2(0, 0),
          d.ceilingHeight || 'CH +2800',
          d.ceilingType,
          d.badgeShape
        );
        break;
      case 'SECTION_LINE':
        ent = SectionLineEntity.deserialize ? SectionLineEntity.deserialize(d) : new SectionLineEntity(
          d.p1 ? new Vec2(d.p1.x, d.p1.y) : new Vec2(0, 0),
          d.p2 ? new Vec2(d.p2.x, d.p2.y) : new Vec2(5000, 0),
          d.sectionLetter || 'A',
          d.sheetNumber || 'A-301',
          d.direction
        );
        break;
      case 'REVCLOUD':
      case 'REVISION_CLOUD':
        ent = RevisionCloudEntity.fromJSON ? RevisionCloudEntity.fromJSON(d) : new RevisionCloudEntity(
          d.points ? d.points.map(p => new Vec2(p.x, p.y)) : [],
          d.revisionNumber || '1',
          d.arcLength || 120,
          d.paperArcLength || 3.2,
          d.paperDeltaSize || 2.2
        );
        if (d.deltaPosition) ent.deltaPosition = new Vec2(d.deltaPosition.x, d.deltaPosition.y);
        ent.showDelta = d.showDelta !== false;
        ent.inverted = !!d.inverted;
        ent.style = d.style || 'normal';
        break;
      case 'BREAK_SYMBOL':
      case 'BREAKLINE':
        ent = new BreakSymbolEntity(
          d.p1 ? new Vec2(d.p1.x, d.p1.y) : new Vec2(0, 0),
          d.p2 ? new Vec2(d.p2.x, d.p2.y) : new Vec2(1000, 0),
          d.breakSize || 200,
          d.showWipeout
        );
        break;
      case 'CEILING':
        ent = new ParametricCeilingEntity(
          d.boundary ? d.boundary.map(p => new Vec2(p.x, p.y)) : (d.poly ? d.poly.map(p => new Vec2(p.x, p.y)) : []),
          d.ceilingType || 'cove',
          d
        );
        break;
      case 'ROOF':
        ent = new ParametricRoofEntity(
          d.boundary ? d.boundary.map(p => new Vec2(p.x, p.y)) : (d.poly ? d.poly.map(p => new Vec2(p.x, p.y)) : []),
          d.roofType || 'hip',
          d
        );
        break;
      case 'TITLEBLOCK':
        ent = TitleBlockEntity.deserialize ? TitleBlockEntity.deserialize(d) : new TitleBlockEntity(
          d.origin || d.position ? new Vec2((d.origin || d.position).x, (d.origin || d.position).y) : new Vec2(0, 0),
          d.paperSize || 'A3',
          d.style || 'vertical_right',
          d,
          d
        );
        break;
      case 'BEAM':
        ent = new ParametricBeamEntity(
          d.p1 ? new Vec2(d.p1.x, d.p1.y) : new Vec2(0, 0),
          d.p2 ? new Vec2(d.p2.x, d.p2.y) : new Vec2(1000, 0),
          d.width || 250,
          d.depth || 450,
          d
        );
        break;
      case 'FOOTING':
        ent = new ParametricFootingEntity(
          d.center ? new Vec2(d.center.x, d.center.y) : new Vec2(0, 0),
          d.footingType || 'isolated',
          d
        );
        break;
      case 'TRUSS':
        ent = new RoofTrussEntity(
          d.p1 ? new Vec2(d.p1.x, d.p1.y) : new Vec2(0, 0),
          d.p2 ? new Vec2(d.p2.x, d.p2.y) : new Vec2(4000, 0),
          d.trussType || 'fink',
          d
        );
        break;
      case 'REBAR_SECTION':
        ent = new RebarSectionEntity(
          d.origin ? new Vec2(d.origin.x, d.origin.y) : new Vec2(0, 0),
          d.sectionType || 'column_section',
          d
        );
        break;
      case 'STRUCTURAL_SCHEDULE':
        ent = new StructuralScheduleEntity(
          d.origin ? new Vec2(d.origin.x, d.origin.y) : new Vec2(0, 0),
          d.scheduleType || 'column',
          d
        );
        break;
      case 'DOOR_WINDOW_SCHEDULE':
        ent = new DoorWindowScheduleEntity(
          d.origin ? new Vec2(d.origin.x, d.origin.y) : new Vec2(0, 0),
          d.scheduleType || 'door',
          d
        );
        break;
      case 'DRAWING_INDEX':
        ent = new DrawingIndexEntity(
          d.origin ? new Vec2(d.origin.x, d.origin.y) : new Vec2(0, 0),
          d
        );
        break;
      case 'MOODBOARD':
        ent = new MoodboardEntity(
          d.origin ? new Vec2(d.origin.x, d.origin.y) : new Vec2(0, 0),
          d
        );
        break;
      case 'MATERIAL_SWATCH':
        ent = MaterialSwatchEntity ? MaterialSwatchEntity.deserialize(d) : null;
        break;
      case 'PRESENTATION_SHAPE':
        ent = PresentationShapeEntity ? PresentationShapeEntity.deserialize(d) : null;
        break;
      case 'GROUP':
        ent = GroupEntity ? GroupEntity.deserialize(d) : null;
        break;
      case 'INTERIOR_SCHEDULE':
        ent = new InteriorScheduleEntity(
          d.origin ? new Vec2(d.origin.x, d.origin.y) : new Vec2(0, 0),
          d.scheduleType || 'material',
          d
        );
        break;
      case 'DUCT':
        ent = new DuctEntity(
          d.p1 ? new Vec2(d.p1.x, d.p1.y) : new Vec2(0, 0),
          d.p2 ? new Vec2(d.p2.x, d.p2.y) : new Vec2(1000, 0),
          d.width || 600,
          d.height || 350,
          d
        );
        break;
      case 'SPRINKLER_LAYOUT':
        ent = new SprinklerLayoutEntity(
          d.boundary ? d.boundary.map(p => new Vec2(p.x, p.y)) : [],
          d
        );
        break;
      case 'PIPE':
        ent = new PipeEntity(
          d.p1 ? new Vec2(d.p1.x, d.p1.y) : new Vec2(0, 0),
          d.p2 ? new Vec2(d.p2.x, d.p2.y) : new Vec2(1000, 0),
          d.systemType || 'sanitary',
          d.dn || 100,
          d
        );
        break;
      case 'PIPE_FITTING':
        ent = new PipeFittingEntity(
          d.position ? new Vec2(d.position.x, d.position.y) : new Vec2(0, 0),
          d.fittingType || 'elbow_90',
          d.inletDn || 100,
          d.outletDn || 100,
          d
        );
        break;
      case 'PANEL_BOARD':
        ent = new PanelBoardEntity(
          d.position ? new Vec2(d.position.x, d.position.y) : new Vec2(0, 0),
          d.boardType || 'DB',
          d.name || 'DB-1',
          d
        );
        break;
      case 'WIRING_CIRCUIT':
        ent = new WiringCircuitEntity(
          d.points ? d.points.map(p => new Vec2(p.x, p.y)) : [],
          d.circuitId || 'LP-1/C1',
          d
        );
        break;
      case 'ELECTRICAL_DEVICE':
        ent = new ElectricalDeviceEntity(
          d.position ? new Vec2(d.position.x, d.position.y) : new Vec2(0, 0),
          d.deviceCategory || 'lighting',
          d.deviceType || 'downlight',
          d
        );
        break;
      case 'LANDSCAPE':
        ent = new LandscapeEntity(d.kind || 'sidewalk');
        break;
      case 'LOT_SURVEY':
        ent = new LotSurveyEntity();
        break;
      case 'NORTH_SYMBOL':
        ent = new NorthSymbolEntity();
        break;
      case 'BEARING_SCHEDULE':
        ent = new BearingScheduleEntity(
          d.origin ? new Vec2(d.origin.x, d.origin.y) : new Vec2(0, 0),
          d.rows || [],
          d
        );
        break;
      case 'PRESENTATION_SHAPE':
        ent = PresentationShapeEntity.deserialize(d);
        break;
      case 'GROUP':
        ent = GroupEntity.deserialize(d);
        break;
      case 'MOODBOARD':
        ent = new MoodboardEntity(
          d.origin ? new Vec2(d.origin.x, d.origin.y) : new Vec2(0, 0),
          d
        );
        break;
      case 'MATERIAL_SWATCH':
        ent = MaterialSwatchEntity.deserialize(d);
        break;
      case 'XLINE':
      case 'RAY':
        if (d.basePoint && d.direction) {
          ent = new XLineEntity(new Vec2(d.basePoint.x, d.basePoint.y), new Vec2(d.direction.x, d.direction.y));
        } else if (d.basePoint) {
          ent = new XLineEntity(new Vec2(d.basePoint.x, d.basePoint.y), new Vec2(1, 0));
        }
        break;
      default:
        break;
    }
    if (ent) {
      if (d.id !== undefined) {
        ent.id = d.id;
        updateEntityIdCounter(d.id);
      }
      Object.assign(ent, d);
      if (d.font && !ent.font) ent.font = d.font;
      if (d.fontFamily && !ent.fontFamily) ent.fontFamily = d.fontFamily;
      if (d.font && !ent.fontFamily) ent.fontFamily = d.font;
      if (d.fontFamily && !ent.font) ent.font = d.fontFamily;
      if (d.p1) ent.p1 = new Vec2(d.p1.x, d.p1.y);
      if (d.p2) ent.p2 = new Vec2(d.p2.x, d.p2.y);
      if (d.p3) ent.p3 = new Vec2(d.p3.x, d.p3.y);
      if (d.basePoint) ent.basePoint = new Vec2(d.basePoint.x, d.basePoint.y);
      if (d.direction) ent.direction = new Vec2(d.direction.x, d.direction.y).normalize();
      if (d.center) ent.center = new Vec2(d.center.x, d.center.y);
      if (d.circleCenter) ent.circleCenter = new Vec2(d.circleCenter.x, d.circleCenter.y);
      if (d.clipPoints) ent.clipPoints = d.clipPoints.map(p => new Vec2(p.x, p.y));
      if (d.position) ent.position = new Vec2(d.position.x, d.position.y);
      if (d.origin) ent.origin = new Vec2(d.origin.x, d.origin.y);
      if (d.points) ent.points = d.points.map(p => new Vec2(p.x, p.y));
      if (d.boundary) ent.boundary = d.boundary.map(p => new Vec2(p.x, p.y));
      if (d.boundaryPoints) ent.boundaryPoints = d.boundaryPoints.map(p => new Vec2(p.x, p.y));
      if (d.loops && Array.isArray(d.loops)) ent.loops = d.loops.map(l => (Array.isArray(l) ? l.map(p => new Vec2(p.x, p.y)) : []));
      if (d.poly) ent.poly = d.poly.map(p => new Vec2(p.x, p.y));
      if (d.headPosition) ent.headPosition = new Vec2(d.headPosition.x, d.headPosition.y);
      if (d.leaderEnd) ent.leaderEnd = new Vec2(d.leaderEnd.x, d.leaderEnd.y);
      if (d.deltaPosition) ent.deltaPosition = new Vec2(d.deltaPosition.x, d.deltaPosition.y);
      if (d.tagOffset) ent.tagOffset = new Vec2(d.tagOffset.x, d.tagOffset.y);
      if (d.landingPoint) ent.landingPoint = new Vec2(d.landingPoint.x, d.landingPoint.y);
      if (d.branches) ent.branches = d.branches.map(br => br.map(p => new Vec2(p.x, p.y)));
      if (d.wallLayers && Array.isArray(d.wallLayers)) ent.wallLayers = JSON.parse(JSON.stringify(d.wallLayers));
      if (d.color) ent.color = d.color;
      if (d.layer) ent.layer = d.layer;
      if (d.lineType) ent.lineType = d.lineType;
      if (d.lineWeight !== undefined) ent.lineWeight = d.lineWeight;
      if (d.opacity !== undefined) ent.opacity = d.opacity;
      if (d.fillColor) ent.fillColor = d.fillColor;
      if (d.fillOpacity !== undefined) ent.fillOpacity = d.fillOpacity;
      if (d.fillPattern) ent.fillPattern = d.fillPattern;
      if (d.hatchScale !== undefined) ent.hatchScale = d.hatchScale;
      if (d.hatchAngle !== undefined) ent.hatchAngle = d.hatchAngle;
      if (d.hatchColor) ent.hatchColor = d.hatchColor;
      if (d.fillType) ent.fillType = d.fillType;
      if (d.filled !== undefined) ent.filled = d.filled;
      if (d.showOutline !== undefined) ent.showOutline = d.showOutline;
      if (d.hideBoundary !== undefined) ent.hideBoundary = d.hideBoundary;
      if (d.origin || d.hatchOrigin) {
        const orig = d.origin || d.hatchOrigin;
        ent.origin = new Vec2(orig.x, orig.y);
        ent.hatchOrigin = new Vec2(orig.x, orig.y);
      }
      if (d.space) ent.space = d.space;
      if (d.id) ent.id = d.id;
      if (d.groupId) ent.groupId = d.groupId;
      if (d.groupName) ent.groupName = d.groupName;
    }
    return ent;
  }

  static parse(text) {
    if (!text || typeof text !== 'string') return { entities: [], layers: new Map(), metadata: {} };
    const lines = new FastDXFLines(text);
    const entities = [];
    let i = 0;
    const layers = new Map();
    layers.set('0', new Layer('0', '#ffffff'));
    let metadata = null;
    const dimStyles = new Map();
    let headerDimTxt = 150.0;
    const blockRecordHandles = new Map();
    const anonymousBlockMap = new Map();
    
    while(i<lines.length) {
      const code=parseInt(lines[i]);
      const val=lines[i+1]?.trim()||'';
      
      if (code === 999 && val.startsWith('{"plinth_metadata":')) {
        try { 
          const parsedMeta = JSON.parse(val).plinth_metadata; 
          if (parsedMeta) {
            const existingBlocks = (metadata && metadata.blocks instanceof Map) ? metadata.blocks : new Map();
            metadata = parsedMeta;
            const blocksMap = existingBlocks;
            if (parsedMeta.blocks && typeof parsedMeta.blocks === 'object') {
              for (const [bname, bdata] of Object.entries(parsedMeta.blocks)) {
                if (!bdata) continue;
                const views = {};
                if (bdata.views) {
                  for (const [vk, vEnts] of Object.entries(bdata.views)) {
                    if (Array.isArray(vEnts)) {
                      views[vk] = vEnts.map(d => DXFHandler.deserializeEntity(d)).filter(Boolean);
                    }
                  }
                }
                const ents = (bdata.entities || []).map(d => DXFHandler.deserializeEntity(d)).filter(Boolean);
                const bp = new Vec2(bdata.basePoint?.x || 0, bdata.basePoint?.y || 0);
                const blockObj = new BlockEntity(
                  bname,
                  views.plan?.length > 0 ? views.plan : (ents.length > 0 ? ents : (views.front || views.side || [])),
                  bp,
                  bdata.category || 'Architecture',
                  bdata.dimensions || null,
                  bdata.tags || [],
                  views,
                  bdata.attributes || [],
                  bdata.stretchParameters || []
                );
                blockObj.isCustom = !!bdata.isCustom;
                if (Array.isArray(bdata.visibilityStates)) {
                  blockObj.visibilityStates = bdata.visibilityStates;
                }
                if (bdata.hasFlip) blockObj.hasFlip = true;
                blocksMap.set(bname, blockObj);
              }
            }
            metadata.blocks = blocksMap;
            if (parsedMeta.xrefs && typeof parsedMeta.xrefs === 'object') {
              const xrefsMap = (metadata && metadata.xrefs instanceof Map) ? metadata.xrefs : new Map();
              for (const [xname, xdata] of Object.entries(parsedMeta.xrefs)) {
                xrefsMap.set(xname, xdata);
              }
              metadata.xrefs = xrefsMap;
            }
          }
        } catch(e){}
      }
      
      if (!metadata) metadata = {};
      if (!metadata.blocks || !(metadata.blocks instanceof Map)) metadata.blocks = new Map();
      if (!metadata.xrefs || !(metadata.xrefs instanceof Map)) metadata.xrefs = new Map();

      if(code===0 && val==='SECTION') {
        i+=2;
        const secCode=parseInt(lines[i]);
        const secVal=lines[i+1]?.trim()||'';
        if(secCode===2 && secVal==='HEADER') {
          i+=2;
          while(i<lines.length) {
            const hc=parseInt(lines[i]);
            const hv=lines[i+1]?.trim()||'';
            if(hc===0 && hv==='ENDSEC') break;
            if(hc===9 && hv==='$DIMTXT') {
              if(parseInt(lines[i+2])===40) {
                const dt = parseFloat(lines[i+3]);
                if (!isNaN(dt) && dt > 0) headerDimTxt = dt;
              }
            }
            i+=2;
          }
        } else if(secCode===2 && secVal==='ENTITIES') {
          i+=2;
          let entIdx = 0;
          const textHandles = (typeof lines.getTextHandles === 'function') ? lines.getTextHandles() : new Set();
          const parseContext = { dimStyles, headerDimTxt, textHandles, anonymousBlockMap, blockRecordHandles };
          while(i<lines.length) {
            const ec=parseInt(lines[i]);
            const ev=lines[i+1]?.trim()||'';
            if(ec===0 && ev==='ENDSEC') break;
            if(ec===0) {
              const result = DXFHandler.parseEntity(lines, i, ev, parseContext);
              const toAdd = (result.entities && result.entities.length > 0) ? result.entities : (result.entity ? [result.entity] : []);
              for (const ent of toAdd) {
                ent._dxfIdx = entIdx++;
                entities.push(ent);
              }
              i = result.next;
              continue;
            }
            i+=2;
          }
        } else if(secCode===2 && secVal==='TABLES') {
          i+=2;
          while(i<lines.length) {
            const tc=parseInt(lines[i]);
            const tv=lines[i+1]?.trim()||'';
            if(tc===0 && tv==='ENDSEC') break;
            if(tc===0 && tv==='DIMSTYLE') {
              i+=2;
              let sname='Standard', sscale=1.0, stxt=headerDimTxt, sasz=30.0;
              while(i<lines.length) {
                const sc=parseInt(lines[i]);
                const sv=lines[i+1]?.trim()||'';
                if(sc===0) break;
                if(sc===2) sname=sv;
                if(sc===40) sscale=parseFloat(sv)||1.0;
                if(sc===140) stxt=parseFloat(sv)||headerDimTxt;
                if(sc===41) sasz=parseFloat(sv)||30.0;
                i+=2;
              }
              dimStyles.set(sname, { name: sname, dimScale: sscale, textHeight: stxt, arrowSize: sasz });
              continue;
            }
            if(tc===0 && tv==='LAYER') {
              i+=2;
              let lname='0',lcolor='#ffffff', lvisible=true, lfrozen=false, llocked=false;
              let llinetype='CONTINUOUS', llineweight=1.0;
              while(i<lines.length) {
                const lc=parseInt(lines[i]);
                const lv=lines[i+1]?.trim()||'';
                if(lc===0) break;
                if(lc===2) lname=lv;
                if(lc===62) {
                  const cval = parseInt(lv);
                  lvisible = cval > 0;
                  lcolor=DXFHandler.aciToHex(Math.abs(cval));
                }
                if(lc===420) {
                  const rgbInt = parseInt(lv);
                  if(!isNaN(rgbInt)) {
                    lcolor = '#' + (rgbInt & 0xFFFFFF).toString(16).padStart(6, '0');
                  }
                }
                if(lc===70) {
                  const flags = parseInt(lv);
                  lfrozen = (flags & 1) !== 0;
                  llocked = (flags & 16) !== 0;
                }
                if(lc===6) {
                  llinetype = lv;
                  const low = lv.toLowerCase();
                  if (low === 'continuous') llinetype = 'Continuous';
                  else if (low === 'dashed') llinetype = 'Dashed';
                  else if (low === 'dotted') llinetype = 'Dotted';
                  else if (low === 'dashdot') llinetype = 'DashDot';
                  else if (low === 'center') llinetype = 'Center';
                  else if (low === 'hidden') llinetype = 'Hidden';
                }
                if(lc===370) {
                  llineweight = dxfToLineweight(lv);
                }
                i+=2;
              }
              // Always update the layer — even if pre-seeded (e.g. layer '0')
              // Previously this was guarded by !layers.has(lname), which caused layer '0'
              // and any other pre-seeded layers to silently ignore all their saved properties.
              const layer = layers.has(lname) ? layers.get(lname) : new Layer(lname, lcolor);
              layer.color = lcolor;
              layer.visible = lvisible;
              layer.frozen = lfrozen;
              layer.locked = llocked;
              layer.linetype = llinetype;
              layer.lineweight = llineweight;
              if (!layers.has(lname)) layers.set(lname, layer);
              continue;
            }
            if(tc===0 && tv==='BLOCK_RECORD') {
              i+=2;
              let brName='', brHandle='';
              while(i<lines.length) {
                const bc=parseInt(lines[i]);
                const bv=lines[i+1]?.trim()||'';
                if(bc===0) break;
                if(bc===2) brName=bv;
                if(bc===5) brHandle=bv;
                i+=2;
              }
              if(brHandle && brName) {
                blockRecordHandles.set(brHandle, brName);
              }
              continue;
            }
            i+=2;
          }
        } else if(secCode===2 && secVal==='BLOCKS') {
          i+=2;
          while(i<lines.length) {
            const tc=parseInt(lines[i]);
            const tv=lines[i+1]?.trim()||'';
            if(tc===0 && tv==='ENDSEC') break;
            if(tc===0 && tv==='BLOCK') {
              i+=2;
              let bname='';
              let bx=0, by=0;
              let bHandle='';
              let bEffectiveName = null;
              let inXData = false;
              let xdataApp = '';
              while(i<lines.length) {
                const bc=parseInt(lines[i]);
                const bv=lines[i+1]?.trim()||'';
                if(bc===0) break;
                if(bc===2) bname=bv;
                if(bc===5) bHandle=bv;
                if(bc===10) bx=parseFloat(bv)||0;
                if(bc===20) by=parseFloat(bv)||0;
                if(bc===1001) {
                  inXData = true;
                  xdataApp = bv;
                }
                if(inXData && xdataApp === 'AcDbBlockRepBTag') {
                  if(bc===1000) bEffectiveName = bv;
                  if(bc===1005 && blockRecordHandles.has(bv)) {
                    bEffectiveName = blockRecordHandles.get(bv);
                  }
                }
                i+=2;
              }
              if(bname && bEffectiveName) {
                anonymousBlockMap.set(bname, bEffectiveName);
              }
              const blockEntities = [];
              const blockContext = { dimStyles, headerDimTxt, anonymousBlockMap, blockRecordHandles };
              const blockVisibilityStates = [];
              while(i<lines.length) {
                const ec=parseInt(lines[i]);
                const ev=lines[i+1]?.trim()||'';
                if(ec===0 && ev==='ENDBLK') break;
                if(ec===0) {
                  if(ev==='BLOCKVISIBILITYPARAMETER' || ev==='AcDbBlockVisibilityParameter') {
                    i+=2;
                    while(i<lines.length) {
                      const vc=parseInt(lines[i]);
                      const vv=lines[i+1]?.trim()||'';
                      if(vc===0) break;
                      if(vc===301 && vv && !blockVisibilityStates.includes(vv)) {
                        blockVisibilityStates.push(vv);
                      }
                      i+=2;
                    }
                    continue;
                  }
                  const result = DXFHandler.parseEntity(lines, i, ev, blockContext);
                  const toAdd = (result.entities && result.entities.length > 0) ? result.entities : (result.entity ? [result.entity] : []);
                  for (const ent of toAdd) {
                    blockEntities.push(ent);
                  }
                  i = result.next;
                  continue;
                }
                i+=2;
              }
              if(bname && !metadata.blocks.has(bname)) {
                const blockObj = new BlockEntity(bname, blockEntities, new Vec2(bx, by));
                blockObj.layers = new Map(layers);
                if (bEffectiveName) blockObj.effectiveBlockName = bEffectiveName;
                if (blockVisibilityStates.length > 0) {
                  blockObj.visibilityStates = blockVisibilityStates;
                  if (!blockObj.views) blockObj.views = {};
                  blockVisibilityStates.forEach(st => {
                    if (!blockObj.views[st]) blockObj.views[st] = [];
                  });
                }
                const bAtts = [];
                blockEntities.forEach(be => {
                  if (be && be.type === 'ATTDEF') bAtts.push(be);
                });
                if (bAtts.length > 0) blockObj.attributes = bAtts;
                metadata.blocks.set(bname, blockObj);
              }
              continue;
            }
            i+=2;
          }
        } else if(secCode===2 && secVal==='OBJECTS') {
          i+=2;
          while(i<lines.length) {
            const tc=parseInt(lines[i]);
            const tv=lines[i+1]?.trim()||'';
            if(tc===0 && tv==='ENDSEC') break;
            if(tc===0 && (tv==='BLOCKVISIBILITYPARAMETER' || tv==='AcDbBlockVisibilityParameter')) {
              i+=2;
              let vOwner = '';
              const vStates = [];
              while(i<lines.length) {
                const oc=parseInt(lines[i]);
                const ov=lines[i+1]?.trim()||'';
                if(oc===0) break;
                if(oc===301 && ov && !vStates.includes(ov)) vStates.push(ov);
                if(oc===330) vOwner = ov;
                i+=2;
              }
              if(vStates.length > 0 && vOwner && blockRecordHandles.has(vOwner)) {
                const bName = blockRecordHandles.get(vOwner);
                const blk = metadata.blocks.get(bName);
                if(blk) {
                  blk.visibilityStates = vStates;
                  if(!blk.views) blk.views = {};
                  vStates.forEach(s => {
                    if(!blk.views[s]) blk.views[s] = [];
                  });
                }
              }
              continue;
            }
            i+=2;
          }
        } else {
          while(i<lines.length) {
            if(parseInt(lines[i])===0 && lines[i+1]?.trim()==='ENDSEC') { i+=2; break; }
            i+=2;
          }
          continue;
        }
      }
      i+=2;
    }
    
    if (metadata && metadata.layouts) {
      const nameToId = {};
      for (let id in metadata.layouts) {
        nameToId[metadata.layouts[id].name] = id;
      }
      entities.forEach(e => {
        if (e.space && e.space !== 'model') {
          if (nameToId[e.space]) e.space = nameToId[e.space];
          else e.space = 'layout1'; // Fallback
        }
      });
    } else {
      entities.forEach(e => {
        if (e.space && e.space !== 'model') {
          e.space = 'layout1';
        }
      });
    }

    if (anonymousBlockMap.size > 0) {
      entities.forEach(e => {
        if (e && e.type === 'INSERT' && e.blockName && anonymousBlockMap.has(e.blockName)) {
          e.effectiveBlockName = anonymousBlockMap.get(e.blockName);
        }
      });
      metadata.anonymousBlockMap = Object.fromEntries(anonymousBlockMap);
    }
    if (metadata && metadata.layerExtended) {
      for (const lname in metadata.layerExtended) {
        const ext = metadata.layerExtended[lname];
        const l = layers.has(lname) ? layers.get(lname) : new Layer(lname, ext.color || '#ffffff');
        if (ext.color !== undefined) l.color = ext.color;
        if (ext.vpColor !== undefined) l.vpColor = ext.vpColor;
        if (ext.linetype !== undefined) l.linetype = ext.linetype;
        if (ext.lineweight !== undefined) l.lineweight = ext.lineweight;
        if (ext.visible !== undefined) l.visible = ext.visible;
        if (ext.locked !== undefined) l.locked = ext.locked;
        if (ext.frozen !== undefined) l.frozen = ext.frozen;
        if (ext.plot !== undefined) l.plot = ext.plot;
        if (ext.description !== undefined) l.description = ext.description;
        if (ext.discipline !== undefined) l.discipline = ext.discipline;
        if (!layers.has(lname)) layers.set(lname, l);
      }
    }
    // Restore extended shape fills, patterns, views, and bulges
    if (metadata && metadata.dxfEntityProps && typeof metadata.dxfEntityProps === 'object') {
      entities.forEach((ent, idx) => {
        const ep = metadata.dxfEntityProps[idx];
        if (ep) {
          if (ep.view !== undefined) ent.view = ep.view;
          if (ep.instanceAttributes !== undefined) ent.instanceAttributes = ep.instanceAttributes;
          if (ep.isCustom !== undefined) ent.isCustom = ep.isCustom;
          if (ep.fillColor !== undefined) ent.fillColor = ep.fillColor;
          if (ep.fillOpacity !== undefined) ent.fillOpacity = ep.fillOpacity;
          if (ep.fillPattern !== undefined) ent.fillPattern = ep.fillPattern;
          if (ep.pattern !== undefined) ent.pattern = ep.pattern;
          if (ep.hatchScale !== undefined) ent.hatchScale = ep.hatchScale;
          if (ep.hatchAngle !== undefined) ent.hatchAngle = ep.hatchAngle;
          if (ep.hatchColor !== undefined) ent.hatchColor = ep.hatchColor;
          if (ep.fillType !== undefined) ent.fillType = ep.fillType;
          if (ep.filled !== undefined) ent.filled = ep.filled;
          if (ep.showOutline !== undefined) ent.showOutline = ep.showOutline;
          if (ep.hideBoundary !== undefined) ent.hideBoundary = ep.hideBoundary;
          if (ep.origin || ep.hatchOrigin) {
            const orig = ep.origin || ep.hatchOrigin;
            ent.origin = new Vec2(orig.x, orig.y);
            ent.hatchOrigin = new Vec2(orig.x, orig.y);
          }
          if (ep.linetypeScale !== undefined) {
            const lts = parseFloat(ep.linetypeScale);
            if (!isNaN(lts) && lts > 0) ent.linetypeScale = lts;
          }
          if (ep.font !== undefined) {
            ent.font = ep.font;
            if (!ent.fontFamily || ent.fontFamily === 'Syne') ent.fontFamily = ep.font;
          }
          if (ep.fontFamily !== undefined) {
            ent.fontFamily = ep.fontFamily;
            if (!ent.font) ent.font = ep.fontFamily;
          }
          if (ep.bulges && Array.isArray(ep.bulges) && ep.bulges.length > 0) {
            ent.bulges = [...ep.bulges];
          }
          if (ent.fillPattern && ent.fillPattern !== 'none') {
            ent.fillType = 'pattern';
            ent.filled = true;
          } else if (ent.fillColor && ent.fillColor !== 'none' && ent.fillColor !== 'transparent') {
            ent.fillType = 'solid';
            ent.filled = true;
          }

          // Restore exact original shape types (Rectangle, Circle, Polygon) so shapes keep their native grips and properties
          if (ep.originalType === 'RECTANGLE' && ep.p1 && ep.p2) {
            const rect = new RectangleEntity(
              new Vec2(ep.p1.x, ep.p1.y),
              new Vec2(ep.p2.x, ep.p2.y),
              ent.fillColor,
              ent.fillOpacity,
              ent.showOutline,
              ent.fillPattern,
              ent.hatchScale,
              ent.hatchAngle,
              ent.hatchColor
            );
            rect.layer = ent.layer;
            rect.color = ent.color;
            rect.linetype = ent.linetype;
            rect.lineweight = ent.lineweight;
            rect.space = ent.space;
            rect.filled = ent.filled;
            rect.fillType = ent.fillType;
            rect.hideBoundary = ent.hideBoundary;
            entities[idx] = rect;
          } else if (ep.originalType === 'CIRCLE' && ep.center && ep.radius !== null && ep.radius !== undefined) {
            const circ = new CircleEntity(
              new Vec2(ep.center.x, ep.center.y),
              ep.radius,
              ent.fillColor,
              ent.fillOpacity,
              ent.showOutline,
              ent.fillPattern,
              ent.hatchScale,
              ent.hatchAngle,
              ent.hatchColor
            );
            circ.layer = ent.layer;
            circ.color = ent.color;
            circ.linetype = ent.linetype;
            circ.lineweight = ent.lineweight;
            circ.space = ent.space;
            circ.filled = ent.filled;
            circ.fillType = ent.fillType;
            circ.hideBoundary = ent.hideBoundary;
            entities[idx] = circ;
          } else if (ep.originalType === 'POLYGON' && ep.center && ep.radius !== null && ep.radius !== undefined) {
            const poly = new PolygonEntity(
              new Vec2(ep.center.x, ep.center.y),
              ep.radius,
              ep.sides || 6,
              ent.fillColor,
              ent.fillOpacity,
              ent.showOutline,
              ent.fillPattern,
              ent.hatchScale,
              ent.hatchAngle,
              ent.hatchColor
            );
            poly.layer = ent.layer;
            poly.color = ent.color;
            poly.linetype = ent.linetype;
            poly.lineweight = ent.lineweight;
            poly.space = ent.space;
            poly.filled = ent.filled;
            poly.fillType = ent.fillType;
            poly.hideBoundary = ent.hideBoundary;
            entities[idx] = poly;
          }
        }
      });
    }
    
    // Restore custom studio and engineering entities (Walls, Openings, Schedules, Moodboards, Rebar, MEP, Indexes)
    if (metadata && Array.isArray(metadata.customEntities) && metadata.customEntities.length > 0) {
      // 1. Filter out entities marked as exploded fallback in dxfEntityProps
      const filtered = entities.filter((ent) => {
        if (ent && ent._dxfIdx !== undefined && metadata.dxfEntityProps && metadata.dxfEntityProps[ent._dxfIdx]?.isFallback) {
          return false;
        }
        return true;
      });
      entities.length = 0;
      entities.push(...filtered);

      // 2. Legacy auto-deduplicator for drawings saved with raw exploded fallback linework
      const hasWalls = metadata.customEntities.some(c => c && (c.type === 'WALL' || c.type === 'PARAMETRIC_WALL'));
      const hasOpenings = metadata.customEntities.some(c => c && (c.type === 'DOOR' || c.type === 'WINDOW' || c.type === 'PARAMETRIC_OPENING' || c.type === 'OPENING'));
      const hasTitleBlocks = metadata.customEntities.some(c => c && (c.type === 'TITLEBLOCK' || c.type === 'TITLE_BLOCK'));
      const hasRooms = metadata.customEntities.some(c => c && (c.type === 'ROOM' || c.type === 'ROOM_TAG' || c.type === 'TAG'));
      const hasCols = metadata.customEntities.some(c => c && (c.type === 'COLUMN'));
      const hasGrids = metadata.customEntities.some(c => c && (c.type === 'GRIDLINE'));
      const hasDims = metadata.customEntities.some(c => c && c.type === 'DIMENSION');
      const hasSectionLines = metadata.customEntities.some(c => c && (c.type === 'SECTION_LINE' || c.type === 'SECTION'));
      const hasElevationMarkers = metadata.customEntities.some(c => c && (c.type === 'ELEVATION_MARKER' || c.type === 'ELEVATION_TARGET' || c.type === 'CALLOUT_TARGET' || c.type === 'INTERIOR_ELEVATION' || c.type === 'FLOOR_LEVEL_TAG' || c.type === 'CEILING_LEVEL_TAG' || c.type === 'LEVEL_MARKER'));
      const hasStairs = metadata.customEntities.some(c => c && (c.type === 'STAIR' || c.type === 'PARAMETRIC_STAIR'));
      const hasFloors = metadata.customEntities.some(c => c && (c.type === 'FLOOR' || c.type === 'CEILING' || c.type === 'ROOF'));
      const hasBeams = metadata.customEntities.some(c => c && (c.type === 'BEAM' || c.type === 'FOOTING' || c.type === 'PARAMETRIC_BEAM' || c.type === 'PARAMETRIC_FOOTING'));
      const hasClouds = metadata.customEntities.some(c => c && (c.type === 'REVCLOUD' || c.type === 'REVISION_CLOUD' || c.type === 'BREAK_SYMBOL' || c.type === 'BREAKLINE'));

      const cleaned = entities.filter(e => {
        if (!e) return false;
        // Purge loose wall linework/hatches if parametric walls exist
        if (hasWalls && (e.layer === 'A-WALL' || e.layer === 'A-WALL-PATT') && (e.type === 'LINE' || e.type === 'HATCH')) return false;
        // Purge loose door/window linework, arcs, and giant tag overlays if parametric openings exist
        if (hasOpenings) {
          if (e.layer === 'A-DOOR' || e.layer === 'A-DOOR-SWNG' || e.layer === 'A-GLAZ' || (e.layer === 'A-ANNO-TAGS' && (e.type === 'TEXT' || e.type === 'CIRCLE' || e.type === 'POLYLINE'))) return false;
          // Clean loose window/door cyan lines
          if (e.type === 'LINE' && (e.color === '#00ffff' || e.color === '#00FFFF' || e.color === 'cyan')) return false;
        }
        // Purge loose titleblock linework, borders, boxes, and text if titleblock entity exists
        if (hasTitleBlocks && (e.layer === 'A-ANNO-TTLB' || e.layer === 'G-ANNO-TTLB' || e.layer === 'TITLEBLOCK' || (e.space !== 'model' && (e.layer === 'A-ANNO-TEXT' || e.layer === '0' || e.layer === 'G-ANNO-TTLB' || e.layer === 'A-ANNO-TTLB')))) return false;
        // Purge loose room tag text and area polygons if room tags exist
        if (hasRooms) {
          if (e.layer === 'A-AREA-TAGS' || e.layer === 'A-AREA') return false;
          if ((e.type === 'TEXT' || e.type === 'MTEXT') && metadata.customEntities.some(r => r && (r.type === 'ROOM' || r.type === 'ROOM_TAG') && r.name && e.text && (e.text.trim().toLowerCase() === String(r.name).trim().toLowerCase()))) return false;
        }
        // Purge loose column linework if columns exist
        if (hasCols && e.layer === 'S-COLS' && (e.type === 'LINE' || e.type === 'POLYLINE' || e.type === 'CIRCLE')) return false;
        // Purge loose gridline linework/text/circles if gridlines exist
        if (hasGrids && (e.layer === 'S-GRID' || e.layer === 'A-ANNO-TAGS') && (e.type === 'LINE' || e.type === 'CIRCLE' || e.type === 'TEXT')) return false;
        // Purge loose section line linework, circles, and texts if section lines exist
        if (hasSectionLines && (e.layer === 'A-ANNO-SECT' || e.layer === 'A-ANNO-SYMB') && (e.type === 'LINE' || e.type === 'CIRCLE' || e.type === 'TEXT')) return false;
        // Purge loose elevation / datum symbols if elevation markers exist
        if (hasElevationMarkers && (e.layer === 'A-ANNO-SYMB' || e.layer === 'A-ANNO-TAGS' || e.layer === 'A-ANNO-DIMS') && (e.type === 'LINE' || e.type === 'CIRCLE' || e.type === 'POLYLINE' || e.type === 'TEXT')) return false;
        // Purge duplicate dimensions from raw parse if custom dimensions exist
        if (hasDims && e.type === 'DIMENSION') return false;
        // Purge loose stairs if stairs exist
        if (hasStairs && (e.layer === 'A-FLOR-STRS' || e.layer === 'A-STRS') && (e.type === 'LINE' || e.type === 'POLYLINE')) return false;
        // Purge loose floors/ceilings/roofs if parametric floors exist
        if (hasFloors && (e.layer === 'A-FLOR' || e.layer === 'A-CLNG' || e.layer === 'A-ROOF' || e.layer === 'A-FLOR-PATT' || e.layer === 'A-CLNG-PATT' || e.layer === 'A-ROOF-PATT') && (e.type === 'POLYLINE' || e.type === 'HATCH')) return false;
        // Purge loose beams/footings if parametric beams exist
        if (hasBeams && (e.layer === 'S-BEAM' || e.layer === 'S-FOOT') && (e.type === 'POLYLINE' || e.type === 'LINE')) return false;
        // Purge loose revision clouds / break symbols if custom entities exist
        if (hasClouds && (e.layer === 'A-ANNO-SYMB' || e.layer === 'A-ANNO-REV' || e.layer === 'A-ANNO-REVC') && (e.type === 'POLYLINE' || e.type === 'LINE' || e.type === 'TEXT')) return false;
        return true;
      });
      entities.length = 0;
      entities.push(...cleaned);

      metadata.customEntities.forEach(d => {
        if (!d || !d.type) return;
        // Merge or restore VIEWPORT from customEntities
        if (d.type === 'VIEWPORT') {
          const existsVp = entities.find(e => e.type === 'VIEWPORT' &&
            (!d.p1 || !e.p1 || (Math.abs(e.p1.x - d.p1.x) < 2 && Math.abs(e.p1.y - d.p1.y) < 2)) &&
            (e.space === d.space || (!e.space && !d.space) || (d.space && e.space && (d.space.toLowerCase() === e.space.toLowerCase() || d.space.replace(/\s+/g, '').toLowerCase() === e.space.replace(/\s+/g, '').toLowerCase()))));
          if (existsVp) {
            if (d.clipShape) existsVp.clipShape = d.clipShape;
            if (d.circleRadius !== undefined) existsVp.circleRadius = d.circleRadius;
            if (d.circleCenter) existsVp.circleCenter = new Vec2(d.circleCenter.x, d.circleCenter.y);
            if (d.clipPoints) existsVp.clipPoints = d.clipPoints.map(p => new Vec2(p.x, p.y));
            if (d.titleName) existsVp.titleName = d.titleName;
            if (d.titleNumber) existsVp.titleNumber = d.titleNumber;
            if (d.showTitle !== undefined) existsVp.showTitle = d.showTitle;
            if (d.hideOutline !== undefined) existsVp.hideOutline = d.hideOutline;
            if (d.titleFont) existsVp.titleFont = d.titleFont;
            if (d.titleSize !== undefined) existsVp.titleSize = d.titleSize;
            if (d.titleColor) existsVp.titleColor = d.titleColor;
            if (d.titleOffset) existsVp.titleOffset = new Vec2(d.titleOffset.x, d.titleOffset.y);
            if (d.viewScale !== undefined) {
              existsVp.viewScale = d.viewScale;
              existsVp.scale = d.viewScale;
            }
            if (d.frozenPresets && Array.isArray(d.frozenPresets)) {
              existsVp.frozenPresets = [...d.frozenPresets];
            }
            return;
          }
        }
        const exists = entities.some(e => (e.id && d.id && e.id === d.id));
        if (!exists) {
          try {
            const ent = DXFHandler.deserializeEntity(d);
            if (ent) entities.push(ent);
          } catch (err) {
            console.warn('Error deserializing custom entity:', d.type, err);
          }
        }
      });
    }

    return {entities, layers, metadata};
  }
  
  /**
   * Asynchronously parses DXF content using a dedicated background Web Worker
   * to avoid blocking the main UI / rendering thread.
   * Gracefully falls back to synchronous parsing if Workers are unavailable.
   */
  static async parseAsync(text) {
    const isElectron = (typeof process !== 'undefined' && !!process.versions?.electron) || (typeof window !== 'undefined' && !!window.electronIpc);
    if (!isElectron && typeof Worker !== 'undefined' && typeof window !== 'undefined') {
      try {
        const result = await new Promise((resolve, reject) => {
          const worker = new Worker(new URL('../workers/DXFParserWorker.js', import.meta.url), { type: 'module' });
          const reqId = Date.now() + Math.random();
          const timer = setTimeout(() => {
            worker.terminate();
            reject(new Error('DXF Worker parser timed out'));
          }, 20000);

          worker.onmessage = (e) => {
            const { action, success, result: parsedData, error } = e.data;
            if (action === 'DXF_PARSED') {
              clearTimeout(timer);
              worker.terminate();
              if (success && parsedData) {
                resolve(parsedData);
              } else {
                reject(new Error(error || 'Failed to parse DXF in worker'));
              }
            }
          };

          worker.onerror = (err) => {
            clearTimeout(timer);
            worker.terminate();
            reject(err);
          };

          worker.postMessage({ action: 'PARSE_DXF', id: reqId, content: text });
        });

        // Reconstruct live entities from serialized descriptors
        const entities = (result.entities || []).map(d => DXFHandler.deserializeEntity(d)).filter(Boolean);

        // Reconstruct layers Map
        const layers = new Map();
        if (Array.isArray(result.layers)) {
          result.layers.forEach(l => {
            const layer = new Layer(l.name, l.color || '#ffffff');
            layer.visible = l.visible !== false;
            layer.frozen = !!l.frozen;
            layer.locked = !!l.locked;
            if (l.linetype) layer.linetype = l.linetype;
            if (l.lineweight !== undefined) layer.lineweight = l.lineweight;
            if (l.vpColor) layer.vpColor = l.vpColor;
            if (l.plot !== undefined) layer.plot = l.plot;
            if (l.description) layer.description = l.description;
            if (l.discipline) layer.discipline = l.discipline;
            layers.set(l.name, layer);
          });
        }
        if (!layers.has('0')) {
          layers.set('0', new Layer('0', '#ffffff'));
        }

        // Reconstruct blocks Map if present in metadata
        const metadata = result.metadata || {};
        if (metadata.blocks && typeof metadata.blocks === 'object' && !(metadata.blocks instanceof Map)) {
          const blocksMap = new Map();
          for (const [bname, bdata] of Object.entries(metadata.blocks)) {
            if (!bdata) continue;
            const views = {};
            if (bdata.views) {
              for (const [vk, vEnts] of Object.entries(bdata.views)) {
                if (Array.isArray(vEnts)) {
                  views[vk] = vEnts.map(d => DXFHandler.deserializeEntity(d)).filter(Boolean);
                }
              }
            }
            const ents = (bdata.entities || []).map(d => DXFHandler.deserializeEntity(d)).filter(Boolean);
            const bp = new Vec2(bdata.basePoint?.x || 0, bdata.basePoint?.y || 0);
            const blockObj = new BlockEntity(
              bname,
              views.plan?.length > 0 ? views.plan : (ents.length > 0 ? ents : (views.front || views.side || [])),
              bp,
              bdata.category || 'Architecture',
              bdata.dimensions || null,
              bdata.tags || [],
              views,
              bdata.attributes || [],
              bdata.stretchParameters || []
            );
            blockObj.isCustom = !!bdata.isCustom;
            blocksMap.set(bname, blockObj);
          }
          metadata.blocks = blocksMap;
        }

        if (metadata.xrefs && typeof metadata.xrefs === 'object' && !(metadata.xrefs instanceof Map)) {
          const xrefsMap = new Map();
          for (const [xname, xdata] of Object.entries(metadata.xrefs)) {
            xrefsMap.set(xname, xdata);
          }
          metadata.xrefs = xrefsMap;
        }

        return { entities, layers, metadata };
      } catch (err) {
        console.warn('[DXFHandler] Web Worker parsing error or unavailable, falling back to sync:', err);
      }
    }

    // Fallback to synchronous parsing
    return DXFHandler.parse(text);
  }

  /**
   * Asynchronously serializes DXF content using a dedicated background Web Worker
   * to avoid blocking the main UI / rendering thread during saves and backups.
   * Gracefully falls back to synchronous write if Workers are unavailable.
   */
  static async writeAsync(entities, layers, metadata) {
    if (typeof Worker !== 'undefined' && typeof window !== 'undefined') {
      try {
        // Serialize entities for safe worker message passing
        const rawEntities = (entities || []).map(ent => {
          if (!ent) return null;
          if (typeof ent.serialize === 'function') {
            return ent.serialize();
          }
          return { ...ent };
        }).filter(Boolean);

        // Convert layers Map to plain array
        const rawLayers = [];
        if (layers instanceof Map) {
          layers.forEach((l, name) => {
            rawLayers.push({
              name,
              color: l.color,
              visible: l.visible,
              frozen: l.frozen,
              locked: l.locked,
              linetype: l.linetype,
              lineweight: l.lineweight,
              vpColor: l.vpColor,
              plot: l.plot,
              description: l.description,
              discipline: l.discipline
            });
          });
        }

        // Convert blocks Map to plain object with deep view serialization
        const rawMetadata = metadata ? { ...metadata } : {};
        if (metadata && metadata.blocks) {
          const blocksObj = {};
          const forEachBlock = (blk, bname) => {
            if (!blk) return;
            const views = {};
            if (blk.views) {
              for (const [vk, ventities] of Object.entries(blk.views)) {
                if (Array.isArray(ventities)) {
                  views[vk] = ventities.map(ent => (typeof ent.serialize === 'function' ? ent.serialize() : ent));
                }
              }
            }
            blocksObj[bname] = {
              name: blk.name || bname,
              category: blk.category || 'Architecture',
              dimensions: blk.dimensions || null,
              tags: blk.tags || [],
              basePoint: blk.basePoint ? { x: blk.basePoint.x, y: blk.basePoint.y } : { x: 0, y: 0 },
              entities: (blk.entities || []).map(ent => (typeof ent.serialize === 'function' ? ent.serialize() : ent)),
              views: Object.keys(views).length > 0 ? views : null,
              isCustom: !!blk.isCustom,
              attributes: blk.attributes || [],
              stretchParameters: blk.stretchParameters || []
            };
          };
          if (metadata.blocks instanceof Map) {
            metadata.blocks.forEach(forEachBlock);
          } else if (typeof metadata.blocks === 'object') {
            for (const [bname, blk] of Object.entries(metadata.blocks)) {
              forEachBlock(blk, bname);
            }
          }
          rawMetadata.blocks = blocksObj;
        }

        if (metadata && metadata.xrefs) {
          const xrefsObj = {};
          if (metadata.xrefs instanceof Map) {
            metadata.xrefs.forEach((v, k) => { xrefsObj[k] = v; });
          } else if (typeof metadata.xrefs === 'object') {
            Object.assign(xrefsObj, metadata.xrefs);
          }
          rawMetadata.xrefs = xrefsObj;
        }

        const result = await new Promise((resolve, reject) => {
          const worker = new Worker(new URL('../workers/DXFParserWorker.js', import.meta.url), { type: 'module' });
          const reqId = Date.now() + Math.random();
          const timer = setTimeout(() => {
            worker.terminate();
            reject(new Error('DXF Worker serializer timed out'));
          }, 60000);

          worker.onmessage = (e) => {
            const { action, success, dxf, error } = e.data;
            if (action === 'DXF_WRITTEN') {
              clearTimeout(timer);
              worker.terminate();
              if (success && typeof dxf === 'string') {
                resolve(dxf);
              } else {
                reject(new Error(error || 'Failed to serialize DXF in worker'));
              }
            }
          };

          worker.onerror = (err) => {
            clearTimeout(timer);
            worker.terminate();
            reject(err);
          };

          worker.postMessage({
            action: 'WRITE_DXF',
            id: reqId,
            entities: rawEntities,
            layers: rawLayers,
            metadata: rawMetadata
          });
        });

        return result;
      } catch (err) {
        console.warn('[DXFHandler] Web Worker writing error or unavailable, falling back to sync:', err);
      }
    }

    // Fallback to synchronous writing
    return DXFHandler.write(entities, layers, metadata);
  }
  
  static parseEntity(lines, start, type, context = {}) {
    let i=start+2;
    const props={};
    while(i<lines.length) {
      const c=parseInt(lines[i]);
      const v=lines[i+1]?.trim()||'';
      if(c===0) break;
      if(c===3 && (type === 'MTEXT' || type === 'TEXT')) {
        props.textChunks = (props.textChunks || '') + v;
      } else {
        props[c]=v;
      }
      i+=2;
    }
    
    let entity = null;
    let parsedEntities = null;
    
    switch(type) {
      case 'LINE': {
        const p1=new Vec2(parseFloat(props[10])||0, parseFloat(props[20])||0);
        const p2=new Vec2(parseFloat(props[11])||0, parseFloat(props[21])||0);
        entity=new LineEntity(p1,p2);
        break;
      }
      case 'XLINE': {
        const bp = new Vec2(parseFloat(props[10]) || 0, parseFloat(props[20]) || 0);
        const dir = new Vec2(parseFloat(props[11]) || 1, parseFloat(props[21]) || 0);
        entity = new XLineEntity(bp, dir);
        break;
      }
      case 'CIRCLE': {
        const c=new Vec2(parseFloat(props[10])||0, parseFloat(props[20])||0);
        const r=parseFloat(props[40])||1;
        entity=new CircleEntity(c,r);
        break;
      }
      case 'ARC': {
        const c=new Vec2(parseFloat(props[10])||0, parseFloat(props[20])||0);
        const r=parseFloat(props[40])||1;
        const sa=(parseFloat(props[50])||0)*Math.PI/180;
        const ea=(parseFloat(props[51])||360)*Math.PI/180;
        entity=new ArcEntity(c,r,sa,ea);
        break;
      }
      case 'HATCH': {
        let patternName = props[2] || 'SOLID';
        if (patternName === 'SOLID') patternName = 'solid';
        if (patternName === 'ANSI31') patternName = 'diagonal';
        if (patternName === 'ANSI37') patternName = 'cross';
        const scale = parseFloat(props[41]) || 1;
        const angle = (parseFloat(props[52]) || 0) * Math.PI / 180;

        let j = start + 2;
        const loops = [];
        let currentLoop = null;

        while (j < lines.length) {
          const jc = parseInt(lines[j]);
          const jv = lines[j + 1]?.trim() || '';
          if (jc === 0) break;

          // Group 92: Beginning of a new boundary path
          if (jc === 92) {
            const flag = parseInt(jv) || 0;
            currentLoop = {
              flag,
              isPolyline: (flag & 2) !== 0,
              isExternal: (flag & 1) !== 0,
              isTextbox: (flag & 8) !== 0,
              boundaryHandles: [],
              points: []
            };
            loops.push(currentLoop);
            j += 2;
            continue;
          }

          if (jc === 330 && currentLoop) {
            currentLoop.boundaryHandles.push(jv);
            j += 2;
            continue;
          }

          if (currentLoop) {
            if (currentLoop.isPolyline) {
              if (jc === 10) {
                const x = parseFloat(jv) || 0;
                let y = 0;
                if (j + 2 < lines.length && parseInt(lines[j + 2]) === 20) {
                  y = parseFloat(lines[j + 3]) || 0;
                  j += 2;
                }
                currentLoop.points.push(new Vec2(x, y));
              }
            } else {
              if (jc === 72) {
                const edgeType = parseInt(jv);
                if (edgeType === 1) { // Line edge
                  let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
                  let k = j + 2;
                  while (k < lines.length) {
                    const kc = parseInt(lines[k]);
                    const kv = lines[k + 1]?.trim() || '';
                    if (kc === 0 || kc === 72 || kc === 92 || kc === 97 || kc === 75 || kc === 76 || kc === 470 || kc === 98) break;
                    if (kc === 10) x1 = parseFloat(kv) || 0;
                    else if (kc === 20) y1 = parseFloat(kv) || 0;
                    else if (kc === 11) x2 = parseFloat(kv) || 0;
                    else if (kc === 21) y2 = parseFloat(kv) || 0;
                    k += 2;
                  }
                  const pts = currentLoop.points;
                  if (pts.length === 0) {
                    pts.push(new Vec2(x1, y1));
                  } else {
                    const last = pts[pts.length - 1];
                    if (Math.hypot(last.x - x1, last.y - y1) > 0.001) pts.push(new Vec2(x1, y1));
                  }
                  pts.push(new Vec2(x2, y2));
                  j = k;
                  continue;
                } else if (edgeType === 2) { // Circular Arc edge
                  let cx = 0, cy = 0, r = 0, sa = 0, ea = 360, isCCW = true;
                  let k = j + 2;
                  while (k < lines.length) {
                    const kc = parseInt(lines[k]);
                    const kv = lines[k + 1]?.trim() || '';
                    if (kc === 0 || kc === 72 || kc === 92 || kc === 97 || kc === 75 || kc === 76 || kc === 470 || kc === 98) break;
                    if (kc === 10) cx = parseFloat(kv) || 0;
                    else if (kc === 20) cy = parseFloat(kv) || 0;
                    else if (kc === 40) r = parseFloat(kv) || 0;
                    else if (kc === 50) sa = parseFloat(kv) || 0;
                    else if (kc === 51) ea = parseFloat(kv) || 0;
                    else if (kc === 73) isCCW = (parseInt(kv) !== 0);
                    k += 2;
                  }
                  if (r > 0) {
                    let saRad = sa * Math.PI / 180, eaRad = ea * Math.PI / 180;
                    let sweep = eaRad - saRad;
                    if (isCCW && sweep < 0) sweep += 2 * Math.PI;
                    if (!isCCW && sweep > 0) sweep -= 2 * Math.PI;
                    if (Math.abs(sweep) < 0.0001) sweep = 2 * Math.PI;
                    const numSteps = Math.max(16, Math.min(64, Math.ceil(Math.abs(sweep) / (Math.PI / 16))));
                    for (let s = 0; s <= numSteps; s++) {
                      const ang = saRad + (sweep * s / numSteps);
                      const px = cx + r * Math.cos(ang), py = cy + r * Math.sin(ang);
                      const pts = currentLoop.points;
                      if (pts.length > 0 && s === 0) {
                        const last = pts[pts.length - 1];
                        if (Math.hypot(last.x - px, last.y - py) < 0.001) continue;
                      }
                      pts.push(new Vec2(px, py));
                    }
                  }
                  j = k;
                  continue;
                } else if (edgeType === 3) { // Elliptic Arc edge
                  let cx = 0, cy = 0, mx = 1, my = 0, ratio = 1, sa = 0, ea = 360, isCCW = true;
                  let k = j + 2;
                  while (k < lines.length) {
                    const kc = parseInt(lines[k]);
                    const kv = lines[k + 1]?.trim() || '';
                    if (kc === 0 || kc === 72 || kc === 92 || kc === 97 || kc === 75 || kc === 76 || kc === 470 || kc === 98) break;
                    if (kc === 10) cx = parseFloat(kv) || 0;
                    else if (kc === 20) cy = parseFloat(kv) || 0;
                    else if (kc === 11) mx = parseFloat(kv) || 1;
                    else if (kc === 21) my = parseFloat(kv) || 0;
                    else if (kc === 40) ratio = parseFloat(kv) || 1;
                    else if (kc === 50) sa = parseFloat(kv) || 0;
                    else if (kc === 51) ea = parseFloat(kv) || 0;
                    else if (kc === 73) isCCW = (parseInt(kv) !== 0);
                    k += 2;
                  }
                  const majorR = Math.hypot(mx, my);
                  const minorR = majorR * ratio;
                  const rot = Math.atan2(my, mx);
                  let saRad = sa * Math.PI / 180, eaRad = ea * Math.PI / 180;
                  let sweep = eaRad - saRad;
                  if (isCCW && sweep < 0) sweep += 2 * Math.PI;
                  if (!isCCW && sweep > 0) sweep -= 2 * Math.PI;
                  if (Math.abs(sweep) < 0.0001) sweep = 2 * Math.PI;
                  const numSteps = Math.max(16, Math.min(64, Math.ceil(Math.abs(sweep) / (Math.PI / 16))));
                  for (let s = 0; s <= numSteps; s++) {
                    const ang = saRad + (sweep * s / numSteps);
                    const lx = majorR * Math.cos(ang), ly = minorR * Math.sin(ang);
                    const px = cx + lx * Math.cos(rot) - ly * Math.sin(rot);
                    const py = cy + lx * Math.sin(rot) + ly * Math.cos(rot);
                    const pts = currentLoop.points;
                    if (pts.length > 0 && s === 0) {
                      const last = pts[pts.length - 1];
                      if (Math.hypot(last.x - px, last.y - py) < 0.001) continue;
                    }
                    pts.push(new Vec2(px, py));
                  }
                  j = k;
                  continue;
                }
              }
            }
          }
          j += 2;
        }

        const validLoops = [];
        for (const loop of loops) {
          const pts = loop.points;
          if (pts.length > 2) {
            if (Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.001) {
              pts.pop();
            }
          }
          if (pts.length >= 3) {
            const isTextIsland = loop.isTextbox || (loop.boundaryHandles && loop.boundaryHandles.some(h => context.textHandles && context.textHandles.has(h)));
            loop.isTextIsland = isTextIsland;
            validLoops.push(loop);
          }
        }

        parsedEntities = [];
        if (validLoops.length > 0) {
          const outerLoops = validLoops.filter(l => l.isExternal && !l.isTextIsland);
          const innerLoops = validLoops.filter(l => !l.isExternal || l.isTextIsland);

          if (outerLoops.length === 0) {
            const nonTextLoops = validLoops.filter(l => !l.isTextIsland);
            for (const vl of nonTextLoops) {
              const ent = new HatchEntity(vl.points, patternName);
              ent.scale = scale;
              ent.angle = angle;
              parsedEntities.push(ent);
            }
          } else {
            const processedInner = new Set();
            for (const ol of outerLoops) {
              const ent = new HatchEntity(ol.points, patternName);
              ent.scale = scale;
              ent.angle = angle;
              const ob = ent.getBounds();
              const holes = [];
              for (const il of innerLoops) {
                const ip0 = il.points[0];
                if (ip0 && ip0.x >= ob.min.x && ip0.x <= ob.max.x && ip0.y >= ob.min.y && ip0.y <= ob.max.y) {
                  holes.push(il.points);
                  processedInner.add(il);
                }
              }
              if (holes.length > 0) {
                ent.loops = [ol.points, ...holes];
              }
              parsedEntities.push(ent);
            }
          }
        }
        entity = parsedEntities[0] || null;
        i = j;
        break;
      }
      case 'LWPOLYLINE': {
        const pts=[];
        const bulges=[];
        let j=start+2;
        let closed=false;
        if(props[70] && (parseInt(props[70])&1)) closed=true;
        while(j<lines.length) {
          const jc=parseInt(lines[j]);
          const jv=lines[j+1]?.trim()||'';
          if(jc===0) break;
          if(jc===10) {
            const x=parseFloat(jv)||0;
            const yv=lines[j+3]?.trim()||'0';
            pts.push(new Vec2(x,parseFloat(yv)||0));
            bulges.push(0);
          } else if(jc===42) {
            if (bulges.length > 0) {
              bulges[bulges.length - 1] = parseFloat(jv) || 0;
            }
          }
          j+=2;
        }
        entity=new PolylineEntity(pts);
        entity.closed=closed;
        entity.bulges=bulges;
        i = j;
        break;
      }
      case 'POLYLINE': {
        const pts=[];
        const bulges=[];
        let j=start+2;
        let closed=false;
        
        // Parse POLYLINE properties until the next entity (which should be VERTEX)
        while(j<lines.length) {
          const jc=parseInt(lines[j]);
          const jv=lines[j+1]?.trim()||'';
          if(jc===0) break;
          if(jc===70 && (parseInt(jv)&1)) closed=true;
          j+=2;
        }
        
        // Now parse VERTEX elements until SEQEND
        while(j<lines.length) {
          const jc=parseInt(lines[j]);
          const jv=lines[j+1]?.trim()||'';
          
          if(jc===0 && jv==='SEQEND') {
            j+=2;
            // Skip any properties SEQEND might have until the next 0
            while(j<lines.length && parseInt(lines[j])!==0) j+=2;
            break;
          }
          
          if(jc===0 && jv==='VERTEX') {
            let vx=0, vy=0, vb=0;
            j+=2;
            while(j<lines.length) {
              const vc=parseInt(lines[j]);
              const vv=lines[j+1]?.trim()||'';
              if(vc===0) break; // Next VERTEX or SEQEND
              if(vc===10) vx=parseFloat(vv);
              if(vc===20) vy=parseFloat(vv);
              if(vc===42) vb=parseFloat(vv)||0;
              j+=2;
            }
            pts.push(new Vec2(vx,vy));
            bulges.push(vb);
            continue; // j already points to the next 0
          }
          
          if(jc===0) break; // Unknown entity instead of SEQEND, break out safely
          j+=2;
        }
        
        entity=new PolylineEntity(pts);
        entity.closed=closed;
        entity.bulges=bulges;
        i = j;
        break;
      }
      case 'ELLIPSE': {
        const c=new Vec2(parseFloat(props[10])||0, parseFloat(props[20])||0);
        const ex=parseFloat(props[11])||1;
        const ey=parseFloat(props[21])||0;
        const ratio=parseFloat(props[40])||0.5;
        const rx=Math.sqrt(ex*ex+ey*ey);
        const ry=rx*ratio;
        const rot=Math.atan2(ey,ex);
        entity=new EllipseEntity(c,rx,ry,rot);
        break;
      }
      case 'TEXT': {
        const h = parseFloat(props[40]) || 2.5;
        const rawText = (props.textChunks || '') + (props[1] || '');
        const cleaned = DXFHandler.parseAutoCADMText(rawText);

        const hJust = parseInt(props[72]) || 0;
        const vJust = parseInt(props[73]) || 0;

        let p;
        if (hJust !== 0 || vJust !== 0) {
          // If 72 or 73 is nonzero, the second alignment point (11, 21) is the actual insertion/alignment point
          const x11 = props[11] !== undefined ? parseFloat(props[11]) : parseFloat(props[10]);
          const y21 = props[21] !== undefined ? parseFloat(props[21]) : parseFloat(props[20]);
          p = new Vec2(isNaN(x11) ? 0 : x11, isNaN(y21) ? 0 : y21);
        } else {
          p = new Vec2(parseFloat(props[10]) || 0, parseFloat(props[20]) || 0);
        }

        let align = 'left';
        if (hJust === 1) align = 'center';
        else if (hJust === 2) align = 'right';
        else if (hJust === 3) align = 'left'; // Aligned
        else if (hJust === 4) align = 'center'; // Middle
        else if (hJust === 5) align = 'left'; // Fit

        let valign = 'baseline';
        if (vJust === 1) valign = 'bottom';
        else if (vJust === 2) valign = 'middle';
        else if (vJust === 3) valign = 'top';
        else if (hJust === 4) valign = 'middle'; // Middle (72=4, 73=0)
        else valign = 'baseline';

        if (cleaned.align) align = cleaned.align;

        let rot = 0;
        if (props[50] !== undefined) {
          rot = (parseFloat(props[50]) || 0) * Math.PI / 180;
        }

        const textEntity = new TextEntity(p, cleaned.text, h, 'body', {
          align,
          valign,
          rotation: rot,
          hJust,
          vJust
        });
        if (cleaned.font) textEntity.font = cleaned.font;
        if (cleaned.bold) textEntity.bold = true;
        if (cleaned.italic) textEntity.italic = true;
        entity = textEntity;
        break;
      }
      case 'MTEXT': {
        const p = new Vec2(parseFloat(props[10]) || 0, parseFloat(props[20]) || 0);
        const h = parseFloat(props[40]) || 2.5;
        const rawText = (props.textChunks || '') + (props[1] || '');
        const cleaned = DXFHandler.parseAutoCADMText(rawText);

        const attachPt = parseInt(props[71]) || 1;
        let align = 'left';
        let valign = 'top';

        switch (attachPt) {
          case 1: align = 'left';   valign = 'top';    break;
          case 2: align = 'center'; valign = 'top';    break;
          case 3: align = 'right';  valign = 'top';    break;
          case 4: align = 'left';   valign = 'middle'; break;
          case 5: align = 'center'; valign = 'middle'; break;
          case 6: align = 'right';  valign = 'middle'; break;
          case 7: align = 'left';   valign = 'bottom'; break;
          case 8: align = 'center'; valign = 'bottom'; break;
          case 9: align = 'right';  valign = 'bottom'; break;
        }

        if (cleaned.align) align = cleaned.align;

        let rot = 0;
        if (props[50] !== undefined) {
          rot = (parseFloat(props[50]) || 0) * Math.PI / 180;
        } else if (props[11] !== undefined && props[21] !== undefined) {
          rot = Math.atan2(parseFloat(props[21]) || 0, parseFloat(props[11]) || 1);
        }

        const wrapW = parseFloat(props[41]);
        const wordWrap = !isNaN(wrapW) && wrapW > 0;

        const textEntity = new TextEntity(p, cleaned.text, h, 'body', {
          align,
          valign,
          rotation: rot,
          attachmentPoint: attachPt,
          wordWrap,
          wrapWidth: wordWrap ? wrapW : null
        });
        if (cleaned.font) textEntity.font = cleaned.font;
        if (cleaned.bold) textEntity.bold = true;
        if (cleaned.italic) textEntity.italic = true;
        entity = textEntity;
        break;
      }
      case 'ATTDEF': {
        const tag = props[2] || 'TAG';
        const prompt = props[3] || 'Enter value:';
        const defVal = props[1] || '';
        const cleaned = DXFHandler.parseAutoCADMText(defVal);
        const h = parseFloat(props[40]) || 2.5;
        const flags = parseInt(props[70]) || 0;

        const hJust = parseInt(props[72]) || 0;
        const vJust = parseInt(props[74]) || 0;

        let p;
        if (hJust !== 0 || vJust !== 0) {
          const x11 = props[11] !== undefined ? parseFloat(props[11]) : parseFloat(props[10]);
          const y21 = props[21] !== undefined ? parseFloat(props[21]) : parseFloat(props[20]);
          p = new Vec2(isNaN(x11) ? 0 : x11, isNaN(y21) ? 0 : y21);
        } else {
          p = new Vec2(parseFloat(props[10]) || 0, parseFloat(props[20]) || 0);
        }

        let align = 'left';
        if (hJust === 1) align = 'center';
        else if (hJust === 2) align = 'right';
        else if (hJust === 4) align = 'center';

        let rot = 0;
        if (props[50] !== undefined) {
          rot = (parseFloat(props[50]) || 0) * Math.PI / 180;
        }

        entity = new AttdefEntity(tag, prompt, cleaned.text, p, h, rot, align, flags);
        break;
      }
      case 'ATTRIB': {
        const tag = (props[2] || 'TAG').toUpperCase();
        const rawVal = props[1] || '';
        const cleaned = DXFHandler.parseAutoCADMText(rawVal);
        const h = parseFloat(props[40]) || 2.5;
        const flags = parseInt(props[70]) || 0;

        const hJust = parseInt(props[72]) || 0;
        const vJust = parseInt(props[74]) || 0;

        let p;
        if (hJust !== 0 || vJust !== 0) {
          const x11 = props[11] !== undefined ? parseFloat(props[11]) : parseFloat(props[10]);
          const y21 = props[21] !== undefined ? parseFloat(props[21]) : parseFloat(props[20]);
          p = new Vec2(isNaN(x11) ? 0 : x11, isNaN(y21) ? 0 : y21);
        } else {
          p = new Vec2(parseFloat(props[10]) || 0, parseFloat(props[20]) || 0);
        }

        let align = 'left';
        if (hJust === 1) align = 'center';
        else if (hJust === 2) align = 'right';
        else if (hJust === 4) align = 'center';

        let rot = 0;
        if (props[50] !== undefined) {
          rot = (parseFloat(props[50]) || 0) * Math.PI / 180;
        }

        entity = new AttribEntity(tag, cleaned.text, p, h, rot, align, flags);
        break;
      }
      case 'VIEWPORT': {
        const cx = parseFloat(props[10])||0;
        const cy = parseFloat(props[20])||0;
        const w = parseFloat(props[40])||100;
        const h = parseFloat(props[41])||100;
        const vcx = parseFloat(props[12])||0;
        const vcy = parseFloat(props[22])||0;
        const scale = parseFloat(props[45])||1;
        const p1 = new Vec2(cx - w/2, cy - h/2);
        const p2 = new Vec2(cx + w/2, cy + h/2);
        entity = new ViewportEntity(p1, p2, new Vec2(vcx, vcy), scale);
        break;
      }
      case 'INSERT': {
        const name = props[2] || '';
        const position = new Vec2(parseFloat(props[10])||0, parseFloat(props[20])||0);
        let scX = props[41] !== undefined ? parseFloat(props[41]) : 1.0;
        let scY = props[42] !== undefined ? parseFloat(props[42]) : 1.0;
        let rotDeg = parseFloat(props[50]) || 0;
        // AutoCAD DXF Arbitrary Axis Algorithm for 2D INSERT entities:
        // Group 230 is the Z-component of extrusion direction (normal vector Nz).
        // When Nz < -0.5, AutoCAD reflects the local X axis and inverts the rotation.
        const nz = props[230] !== undefined ? parseFloat(props[230]) : 1.0;
        if (nz < -0.5) {
          scX = -scX;
          rotDeg = -rotDeg;
        }
        const scale = (scX !== scY) ? new Vec2(scX, scY) : scX;
        const rotation = rotDeg * Math.PI / 180;
        const effectiveName = context?.anonymousBlockMap?.get(name) || name;
        const instanceAttributes = {};
        const attributeEntities = [];

        // Check if group 66 (Attributes follow) is set
        if (props[66] === '1') {
          let j = i;
          while (j < lines.length) {
            const jc = parseInt(lines[j]);
            const jv = lines[j + 1]?.trim() || '';
            if (jc === 0 && jv === 'SEQEND') {
              j += 2;
              while (j < lines.length && parseInt(lines[j]) !== 0) j += 2;
              break;
            }
            if (jc === 0 && jv === 'ATTRIB') {
              j += 2;
              const aProps = {};
              while (j < lines.length) {
                const ac = parseInt(lines[j]);
                const av = lines[j + 1]?.trim() || '';
                if (ac === 0) break;
                if (ac === 3) aProps.textChunks = (aProps.textChunks || '') + av;
                else aProps[ac] = av;
                j += 2;
              }
              const aTag = (aProps[2] || 'TAG').toUpperCase();
              const aValRaw = (aProps[1] !== undefined) ? aProps[1] : (aProps.textChunks || '');
              const aCleaned = DXFHandler.parseAutoCADMText(aValRaw);
              const aH = parseFloat(aProps[40]) || 2.5;
              const aFlags = parseInt(aProps[70]) || 0;
              const aHJust = parseInt(aProps[72]) || 0;
              const aVJust = parseInt(aProps[74]) || 0;
              let aP;
              if (aHJust !== 0 || aVJust !== 0) {
                const ax11 = aProps[11] !== undefined ? parseFloat(aProps[11]) : parseFloat(aProps[10]);
                const ay21 = aProps[21] !== undefined ? parseFloat(aProps[21]) : parseFloat(aProps[20]);
                aP = new Vec2(isNaN(ax11) ? 0 : ax11, isNaN(ay21) ? 0 : ay21);
              } else {
                aP = new Vec2(parseFloat(aProps[10]) || 0, parseFloat(aProps[20]) || 0);
              }
              let aAlign = 'left';
              if (aHJust === 1) aAlign = 'center';
              else if (aHJust === 2) aAlign = 'right';
              else if (aHJust === 4) aAlign = 'center';
              let aRot = 0;
              if (aProps[50] !== undefined) aRot = (parseFloat(aProps[50]) || 0) * Math.PI / 180;

              const attEntity = new AttribEntity(aTag, aCleaned.text, aP, aH, aRot, aAlign, aFlags);
              if (aProps[8]) attEntity.layer = aProps[8];
              if (aProps[62]) attEntity.color = DXFHandler.aciToHex(parseInt(aProps[62]));
              attributeEntities.push(attEntity);
              instanceAttributes[aTag] = aCleaned.text;
              continue;
            }
            if (jc === 0) {
              // Encountered next non-attrib entity
              break;
            }
            j += 2;
          }
          i = j;
        }

        entity = new InsertEntity(name, position, scale, rotation, 'plan', instanceAttributes, attributeEntities, effectiveName);
        break;
      }
      case 'WIPEOUT': {
        const pts = [];
        let j = start + 2;
        let ox = 0, oy = 0, ux = 0, uy = 0, vx = 0, vy = 0;
        while (j < lines.length) {
          const jc = parseInt(lines[j]);
          const jv = lines[j + 1]?.trim() || '';
          if (jc === 0) break;
          if (jc === 10) ox = parseFloat(jv) || 0;
          else if (jc === 20) oy = parseFloat(jv) || 0;
          else if (jc === 11) ux = parseFloat(jv) || 0;
          else if (jc === 21) uy = parseFloat(jv) || 0;
          else if (jc === 12) vx = parseFloat(jv) || 0;
          else if (jc === 22) vy = parseFloat(jv) || 0;
          else if (jc === 14) {
            const px = parseFloat(jv) || 0;
            const py = (lines[j + 2] && parseInt(lines[j + 2]) === 24) ? (parseFloat(lines[j + 3]) || 0) : 0;
            pts.push(new Vec2(px, py));
          }
          j += 2;
        }
        if (pts.length >= 3) {
          entity = new WipeoutEntity(pts);
        } else if (Math.hypot(ux, uy) > 0 && Math.hypot(vx, vy) > 0) {
          entity = new WipeoutEntity([
            new Vec2(ox, oy),
            new Vec2(ox + ux, oy + uy),
            new Vec2(ox + ux + vx, oy + uy + vy),
            new Vec2(ox + vx, oy + vy)
          ]);
        }
        return { entity, next: j };
      }
      case 'DIMENSION': {
        const p1 = new Vec2(parseFloat(props[13]) || 0, parseFloat(props[23]) || 0);
        const p2 = new Vec2(parseFloat(props[14]) || 0, parseFloat(props[24]) || 0);
        let dl = new Vec2(parseFloat(props[10]) || 0, parseFloat(props[20]) || 0);
        const textMid = new Vec2(parseFloat(props[11]) || 0, parseFloat(props[21]) || 0);
        const rawText = (props.textChunks || '') + (props[1] || '');
        const dimTypeFlag = parseInt(props[70]) || 0;
        const isAligned = (dimTypeFlag & 1) !== 0;

        // If dl is (0,0) (dummy/uninitialized in AutoCAD DXF blocks) and textMid is valid, use textMid!
        if (Math.hypot(dl.x, dl.y) < 0.001 && Math.hypot(textMid.x, textMid.y) > 0.001) {
          dl = textMid;
        }

        let isVert = false;
        let off = 0;

        if (isAligned) {
          const dx = p2.x - p1.x, dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          const midX = (p1.x + p2.x) / 2, midY = (p1.y + p2.y) / 2;
          off = (dl.x - midX) * nx + (dl.y - midY) * ny;
        } else {
          const hasGroup50 = props[50] !== undefined;
          if (hasGroup50) {
            const rotVal = parseFloat(props[50]) || 0;
            // Support both radians (pi/2, 3pi/2 from acadrust/WASM) and degrees (90, 270 from standard DXF)
            const isRadVert = Math.abs(rotVal - Math.PI / 2) < 0.05 || Math.abs(rotVal - 3 * Math.PI / 2) < 0.05;
            const normAng = (((rotVal % 360) + 360) % 360);
            const isDegVert = Math.abs(normAng - 90) < 5 || Math.abs(normAng - 270) < 5;
            isVert = isRadVert || isDegVert;
          } else {
            // Fallback if group 50 not specified: check extension line coordinate span
            isVert = Math.abs(p2.y - p1.y) > Math.abs(p2.x - p1.x);
          }
          if (isVert) {
            // For vertical linear dimensions, offset is along the X axis from p1.x
            off = dl.x - p1.x;
          } else {
            // For horizontal linear dimensions, offset is along the Y axis from p1.y
            off = dl.y - p1.y;
          }
        }

        // Safety guard: if offset is still extraordinarily large (> 50x span between p1 and p2) or NaN
        const span = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (isNaN(off) || (span > 10 && Math.abs(off) > span * 50)) {
          off = 150;
        }

        const orientation = isAligned ? 'aligned' : (isVert ? 'vertical' : 'horizontal');
        const dim = new DimensionEntity(isAligned ? 'aligned' : 'linear', p1, p2, off);
        dim.orientation = orientation;

        // Apply DIMSTYLE properties from drawing
        const styleName = props[3] || 'Standard';
        const dimStyles = context?.dimStyles;
        if (dimStyles && dimStyles.has(styleName)) {
          const ds = dimStyles.get(styleName);
          if (ds.textHeight) dim.textHeight = ds.textHeight;
          if (ds.arrowSize) dim.arrowSize = ds.arrowSize;
          if (ds.dimScale) dim.dimScale = ds.dimScale;
        } else if (context?.headerDimTxt) {
          dim.textHeight = context.headerDimTxt;
        } else {
          dim.textHeight = 150.0;
        }

        if (rawText && rawText !== '<>') {
          const cleanedText = DXFHandler.parseAutoCADMText(rawText);
          dim.textOverride = cleanedText.text;
        }
        entity = dim;
        break;
      }
    }
    
    const entitiesToProcess = (parsedEntities && parsedEntities.length > 0) ? parsedEntities : (entity ? [entity] : []);
    for (const ent of entitiesToProcess) {
      if(props[8]) ent.layer=props[8];
      if(props[420]) {
        const rgbInt = parseInt(props[420]);
        if (!isNaN(rgbInt)) {
          ent.color = '#' + (rgbInt & 0xFFFFFF).toString(16).padStart(6, '0');
        }
      } else if(props[62]) {
        ent.color=DXFHandler.aciToHex(parseInt(props[62]));
      }
      if(props[6]) ent.linetype=props[6];
      if(props[48] !== undefined) {
         const lts = parseFloat(props[48]);
         if (!isNaN(lts) && lts > 0) ent.linetypeScale = lts;
      }
      if(props[370] !== undefined) {
         ent.lineweight = dxfToLineweight(props[370]);
      } else {
         ent.lineweight = 'ByLayer';
      }
      if (ent.type === 'VIEWPORT' || ent.type === 'TITLEBLOCK') {
        ent.space = props[410] || 'layout1';
      } else if (props[67] && props[67] === '1') {
        ent.space = props[410] || 'layout1';
      } else {
        ent.space = 'model';
      }
    }
    return {entity: entitiesToProcess[0] || null, entities: entitiesToProcess, next:i};
  }
  
  static aciToHex(aci) {
    if (aci === 256) return 'ByLayer'; // DXF Color 256 is ByLayer
    if (aci === 0) return 'ByBlock';   // DXF Color 0 is ByBlock
    const colors={1:'#ff0000',2:'#ffff00',3:'#00ff00',4:'#00ffff',5:'#0000ff',6:'#ff00ff',7:'#ffffff',
      8:'#414141',9:'#808080',10:'#ff0000',20:'#ff3f00',30:'#ff7f00',40:'#ffbf00',50:'#ffff00',60:'#bfff00',
      70:'#00ff00',150:'#00ff7f',160:'#00ffbf',170:'#00bfff',180:'#007fff',190:'#0000ff',
      200:'#7f00ff',210:'#bf00ff',220:'#ff00ff',230:'#ff007f',240:'#ff003f',
      250:'#333333',251:'#505050',252:'#6e6e6e',253:'#909090',254:'#b4b4b4',255:'#ffffff'};
    return colors[aci]||'#ffffff';
  }
  
  static hexToACI(hex) {
    if (!hex || hex.toLowerCase() === 'bylayer') return 256; // 256 is ByLayer
    if (hex.toLowerCase() === 'byblock') return 0;
    const map={'#ff0000':1,'#ffff00':2,'#00ff00':3,'#00ffff':4,'#0000ff':5,'#ff00ff':6,'#ffffff':7};
    return map[hex.toLowerCase()]||7;
  }

  /**
   * Sanitizes AutoCAD MText formatting control codes, returning clean text,
   * extracted font family, styling (bold, italic), and paragraph alignment.
   * @param {string} raw 
   * @returns {{text: string, font: string|null, bold: boolean, italic: boolean, align: string|null}}
   */
  static parseAutoCADMText(raw) {
    if (!raw || typeof raw !== 'string') return { text: '', font: null, bold: false, italic: false, align: null };

    let text = raw;
    let font = null;
    let bold = false;
    let italic = false;
    let align = null;

    // 1. Detect paragraph alignment: \pxqc; (center), \pxqr; (right), \pxql; (left), \pxqj; (justified)
    if (/\\pxqc[^;]*;/i.test(text)) align = 'center';
    else if (/\\pxqr[^;]*;/i.test(text)) align = 'right';
    else if (/\\pxql[^;]*;/i.test(text)) align = 'left';
    else if (/\\pxqj[^;]*;/i.test(text)) align = 'justify';

    // 2. Extract font name, bold, italic from {\fFontName|b1|i0...; or \fFontName|b1|i0...;
    const fontMatch = text.match(/\\f([^|;]+)(?:\|b(\d+))?(?:\|i(\d+))?(?:\|[^;]+)?;/i);
    if (fontMatch) {
      font = fontMatch[1].trim();
      if (fontMatch[2] === '1') bold = true;
      if (fontMatch[3] === '1') italic = true;
    }

    // 3. Process newlines
    text = text.replace(/\\P/g, '\n');

    // 4. Process non-breaking space and special symbols
    text = text.replace(/\\~/g, ' ');
    text = text.replace(/%%c/gi, 'Ø');
    text = text.replace(/%%d/gi, '°');
    text = text.replace(/%%p/gi, '±');
    text = text.replace(/%%[uok]/gi, '');

    // 5. Replace stacked text \S...^...; with numerator/denominator or fraction
    text = text.replace(/\\S([^;^#\/]+)[\^#\/]([^;]*);/gi, '$1/$2');

    // 6. Remove formatting control codes:
    text = text.replace(/\\[fFpPAaCcHhWwQqTt][^;]*;/g, '');

    // 7. Remove toggle codes: \L, \l (underline), \O, \o (overline), \K, \k (strike)
    text = text.replace(/\\[LlOoKk]/g, '');

    // 8. Remove stray prefix tags like \pxqc without semicolon
    text = text.replace(/\\pxq[crlj]/gi, '');

    // 9. Remove braces used for scope grouping: { and }
    text = text.replace(/\\\{/g, '__ESCAPED_LBRACE__');
    text = text.replace(/\\\}/g, '__ESCAPED_RBRACE__');
    text = text.replace(/\\\\/g, '__ESCAPED_BSLASH__');

    text = text.replace(/[{}]/g, '');

    // Restore escaped characters
    text = text.replace(/__ESCAPED_LBRACE__/g, '{');
    text = text.replace(/__ESCAPED_RBRACE__/g, '}');
    text = text.replace(/__ESCAPED_BSLASH__/g, '\\');

    // 10. Clean up any trailing semicolon from unclosed tags
    text = text.replace(/^\s*\d+;\s*/, '');

    // Trim extraneous whitespace at ends of lines
    text = text.split('\n').map(l => l.trim()).join('\n').trim();

    return { text, font, bold, italic, align };
  }
  
  static write(entities, layers, metadata) {
    let dxf='';
    const nl='\r\n';
    let handleCounter = 1;
    const getH = () => (handleCounter++).toString(16).toUpperCase();
    
    const sec=(s)=>{dxf+=`  0${nl}SECTION${nl}  2${nl}${s}${nl}`;};
    const endsec=()=>{dxf+=`  0${nl}ENDSEC${nl}`;};
    const pair=(c,v)=>{dxf+=`${String(c).padStart(3)}${nl}${v}${nl}`;};
    const handle=(h)=>{pair(5, h);};
    const owner=(h)=>{pair(330, h);};
    
    const rootDictHandle = getH();
    const modelSpaceRecordHandle = getH();
    const paperSpaceRecordHandle = getH();
    const layoutDictHandle = getH();
    const modelLayoutHandle = getH();
    
    // Assign handles to layers
    const layerHandles = {};
    layers.forEach((l,name) => { layerHandles[name] = getH(); });
    const layerTableHandle = getH();
    const blockRecordTableHandle = getH();

    // Map layouts to their Paper_Space block records and layout object handles
    const layoutBlockRecords = {};
    const layoutsArray = [];
    const layoutObjectHandles = {};
    if (metadata && metadata.layouts) {
      let layoutIdx = 1;
      for (let key in metadata.layouts) {
        if (key !== 'model') {
          layoutsArray.push({
            key,
            name: metadata.layouts[key].name || key,
            paperWidth: metadata.layouts[key].paper?.w || 297,
            paperHeight: metadata.layouts[key].paper?.h || 210
          });
          layoutObjectHandles[key] = getH();
        }
        if (key !== 'model' && key !== 'layout1') {
          layoutBlockRecords[key] = {
            handle: getH(),
            name: `*Paper_Space${layoutIdx++}`
          };
        }
      }
    }
    if (layoutsArray.length === 0) {
      layoutsArray.push({ key: 'layout1', name: 'Layout 1', paperWidth: 297, paperHeight: 210 });
      layoutObjectHandles['layout1'] = getH();
    }

    sec('HEADER');
    pair(9,'$ACADVER'); pair(1,'AC1015'); // AC1015 = AutoCAD 2000
    pair(9,'$INSUNITS'); pair(70,'4'); // 4 = Millimeters
    pair(9,'$MEASUREMENT'); pair(70,'1'); // 1 = Metric ISO
    pair(9,'$LUNITS'); pair(70,'2'); // 2 = Decimal
    pair(9,'$LUPREC'); pair(70,'2');
    pair(9,'$AUNITS'); pair(70,'0'); // Decimal degrees
    pair(9,'$AUPREC'); pair(70,'2');
    pair(9,'$LTSCALE'); pair(40, (metadata && metadata.ltScale !== undefined ? metadata.ltScale : 1.0).toString());
    pair(9,'$DIMSCALE'); pair(40, (metadata && metadata.dimScale !== undefined ? metadata.dimScale : 1.0).toString());
    pair(9,'$TEXTSIZE'); pair(40, '14.0');
    pair(9,'$CELTYPE'); pair(6, 'ByLayer');
    pair(9,'$CLAYER'); pair(8, '0');
    pair(9,'$CECOLOR'); pair(62, '256');
    pair(9,'$HANDSEED'); pair(5, 'FFFF'); // AutoCAD will update this
    endsec();

    sec('CLASSES');
    endsec();
    
    sec('TABLES');
    
    const appidTableHandle = getH();
    pair(0, 'TABLE'); pair(2, 'APPID'); pair(5, appidTableHandle); pair(330, '0'); pair(100, 'AcDbSymbolTable'); pair(70, '1');
    pair(0, 'APPID'); pair(5, getH()); pair(330, appidTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbRegAppTableRecord'); pair(2, 'ACAD'); pair(70, '0');
    pair(0, 'ENDTAB');

    const dimstyleTableHandle = getH();
    pair(0, 'TABLE'); pair(2, 'DIMSTYLE'); pair(5, dimstyleTableHandle); pair(330, '0'); pair(100, 'AcDbSymbolTable'); pair(100, 'AcDbDimStyleTable'); pair(70, '1');
    pair(0, 'DIMSTYLE'); pair(105, getH()); pair(330, dimstyleTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbDimStyleTableRecord'); pair(2, 'Standard'); pair(70, '0'); pair(3, ''); pair(4, ''); pair(5, ''); pair(6, ''); pair(7, '');
    pair(140, '2.5'); // DIMTXT
    pair(141, '2.5'); // DIMASZ
    pair(40, '1.0');  // DIMSCALE
    pair(0, 'ENDTAB');

    const ltypeTableHandle = getH();
    pair(0, 'TABLE'); pair(2, 'LTYPE'); pair(5, ltypeTableHandle); pair(330, '0'); pair(100, 'AcDbSymbolTable'); pair(70, '11');
    pair(0, 'LTYPE'); pair(5, getH()); pair(330, ltypeTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbLinetypeTableRecord'); pair(2, 'ByBlock'); pair(70, '0'); pair(3, ''); pair(72, '65'); pair(73, '0'); pair(40, '0.0');
    pair(0, 'LTYPE'); pair(5, getH()); pair(330, ltypeTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbLinetypeTableRecord'); pair(2, 'ByLayer'); pair(70, '0'); pair(3, ''); pair(72, '65'); pair(73, '0'); pair(40, '0.0');
    pair(0, 'LTYPE'); pair(5, getH()); pair(330, ltypeTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbLinetypeTableRecord'); pair(2, 'CONTINUOUS'); pair(70, '0'); pair(3, 'Solid line'); pair(72, '65'); pair(73, '0'); pair(40, '0.0');
    pair(0, 'LTYPE'); pair(5, getH()); pair(330, ltypeTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbLinetypeTableRecord'); pair(2, 'CENTER'); pair(70, '0'); pair(3, 'Centerline ____ _ ____'); pair(72, '65'); pair(73, '4'); pair(40, '50.0'); pair(49, '30.0'); pair(49, '-5.0'); pair(49, '10.0'); pair(49, '-5.0');
    pair(0, 'LTYPE'); pair(5, getH()); pair(330, ltypeTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbLinetypeTableRecord'); pair(2, 'DASHED'); pair(70, '0'); pair(3, 'Dashed __ __ __'); pair(72, '65'); pair(73, '2'); pair(40, '20.0'); pair(49, '15.0'); pair(49, '-5.0');
    pair(0, 'LTYPE'); pair(5, getH()); pair(330, ltypeTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbLinetypeTableRecord'); pair(2, 'HIDDEN'); pair(70, '0'); pair(3, 'Hidden _ _ _'); pair(72, '65'); pair(73, '2'); pair(40, '10.0'); pair(49, '6.0'); pair(49, '-4.0');
    pair(0, 'LTYPE'); pair(5, getH()); pair(330, ltypeTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbLinetypeTableRecord'); pair(2, 'PHANTOM'); pair(70, '0'); pair(3, 'Phantom ___ _ _ ___'); pair(72, '65'); pair(73, '6'); pair(40, '60.0'); pair(49, '35.0'); pair(49, '-5.0'); pair(49, '8.0'); pair(49, '-5.0'); pair(49, '8.0'); pair(49, '-5.0');
    pair(0, 'LTYPE'); pair(5, getH()); pair(330, ltypeTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbLinetypeTableRecord'); pair(2, 'DASHDOT'); pair(70, '0'); pair(3, 'Dash dot __ . __ .'); pair(72, '65'); pair(73, '4'); pair(40, '20.0'); pair(49, '12.0'); pair(49, '-4.0'); pair(49, '0.0'); pair(49, '-4.0');
    pair(0, 'LTYPE'); pair(5, getH()); pair(330, ltypeTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbLinetypeTableRecord'); pair(2, 'DOT'); pair(70, '0'); pair(3, 'Dot . . . .'); pair(72, '65'); pair(73, '2'); pair(40, '6.0'); pair(49, '0.0'); pair(49, '-6.0');
    pair(0, 'LTYPE'); pair(5, getH()); pair(330, ltypeTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbLinetypeTableRecord'); pair(2, 'DIVIDE'); pair(70, '0'); pair(3, 'Divide __ . . __'); pair(72, '65'); pair(73, '6'); pair(40, '28.0'); pair(49, '12.0'); pair(49, '-4.0'); pair(49, '0.0'); pair(49, '-4.0'); pair(49, '0.0'); pair(49, '-4.0');
    pair(0, 'LTYPE'); pair(5, getH()); pair(330, ltypeTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbLinetypeTableRecord'); pair(2, 'BORDER'); pair(70, '0'); pair(3, 'Border __ __ . __ __'); pair(72, '65'); pair(73, '6'); pair(40, '36.0'); pair(49, '12.0'); pair(49, '-3.0'); pair(49, '12.0'); pair(49, '-3.0'); pair(49, '0.0'); pair(49, '-3.0');
    pair(0, 'ENDTAB');
    
    const styleTableHandle = getH();
    pair(0, 'TABLE'); pair(2, 'STYLE'); pair(5, styleTableHandle); pair(330, '0'); pair(100, 'AcDbSymbolTable'); pair(70, '1');
    pair(0, 'STYLE'); pair(5, getH()); pair(330, styleTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbTextStyleTableRecord'); pair(2, 'Standard'); pair(70, '0'); pair(40, '0.0'); pair(41, '1.0'); pair(50, '0.0'); pair(71, '0'); pair(42, '2.5'); pair(3, 'txt'); pair(4, '');
    pair(0, 'ENDTAB');
    
    const vportTableHandle = getH();
    pair(0, 'TABLE'); pair(2, 'VPORT'); pair(5, vportTableHandle); pair(330, '0'); pair(100, 'AcDbSymbolTable'); pair(70, '1');
    pair(0, 'VPORT'); pair(5, getH()); pair(330, vportTableHandle); pair(100, 'AcDbSymbolTableRecord'); pair(100, 'AcDbViewportTableRecord'); pair(2, '*ACTIVE'); pair(70, '0'); pair(10, '0.0'); pair(20, '0.0'); pair(11, '1.0'); pair(21, '1.0'); pair(12, '0.0'); pair(22, '0.0'); pair(13, '0.0'); pair(23, '0.0'); pair(14, '10.0'); pair(24, '10.0'); pair(15, '10.0'); pair(25, '10.0'); pair(16, '0.0'); pair(26, '0.0'); pair(36, '1.0'); pair(17, '0.0'); pair(27, '0.0'); pair(37, '0.0'); pair(40, '10.0'); pair(41, '1.5'); pair(42, '50.0'); pair(43, '0.0'); pair(44, '0.0'); pair(50, '0.0'); pair(51, '0.0'); pair(71, '0'); pair(72, '100'); pair(73, '1'); pair(74, '3'); pair(75, '1'); pair(76, '1'); pair(77, '0'); pair(78, '0'); pair(281, '0'); pair(65, '1'); pair(110, '0.0'); pair(120, '0.0'); pair(130, '0.0'); pair(111, '1.0'); pair(121, '0.0'); pair(131, '0.0'); pair(112, '0.0'); pair(122, '1.0'); pair(132, '0.0'); pair(79, '0'); pair(146, '0.0');
    pair(0, 'ENDTAB');

    const viewTableHandle = getH();
    pair(0, 'TABLE'); pair(2, 'VIEW'); pair(5, viewTableHandle); pair(330, '0'); pair(100, 'AcDbSymbolTable'); pair(70, '0');
    pair(0, 'ENDTAB');

    const ucsTableHandle = getH();
    pair(0, 'TABLE'); pair(2, 'UCS'); pair(5, ucsTableHandle); pair(330, '0'); pair(100, 'AcDbSymbolTable'); pair(70, '0');
    pair(0, 'ENDTAB');

    pair(0,'TABLE'); pair(2,'BLOCK_RECORD'); pair(5, blockRecordTableHandle); pair(330, '0'); pair(100,'AcDbSymbolTable'); pair(70,'0');
    pair(0,'BLOCK_RECORD'); pair(5, modelSpaceRecordHandle); pair(330, blockRecordTableHandle); pair(100,'AcDbSymbolTableRecord'); pair(100,'AcDbBlockTableRecord'); pair(2,'*Model_Space');
    pair(0,'BLOCK_RECORD'); pair(5, paperSpaceRecordHandle); pair(330, blockRecordTableHandle); pair(100,'AcDbSymbolTableRecord'); pair(100,'AcDbBlockTableRecord'); pair(2,'*Paper_Space');
    for (let key in layoutBlockRecords) {
      pair(0,'BLOCK_RECORD'); pair(5, layoutBlockRecords[key].handle); pair(330, blockRecordTableHandle); pair(100,'AcDbSymbolTableRecord'); pair(100,'AcDbBlockTableRecord'); pair(2, layoutBlockRecords[key].name);
    }
    if (metadata && metadata.blocks) {
      const forEachBlockRec = (block, name) => {
        if (!block) return;
        block.recordHandle = getH();
        pair(0,'BLOCK_RECORD'); pair(5, block.recordHandle); pair(330, blockRecordTableHandle); pair(100,'AcDbSymbolTableRecord'); pair(100,'AcDbBlockTableRecord'); pair(2, name);
      };
      if (metadata.blocks instanceof Map) {
        metadata.blocks.forEach(forEachBlockRec);
      } else if (typeof metadata.blocks === 'object') {
        for (const [name, block] of Object.entries(metadata.blocks)) {
          forEachBlockRec(block, name);
        }
      }
    }
    pair(0,'ENDTAB');

    pair(0,'TABLE'); pair(2,'LAYER'); pair(5, layerTableHandle); pair(330, '0'); pair(100,'AcDbSymbolTable'); pair(70, layers.size.toString());
    layers.forEach((l,name)=>{
      // Extended properties (vpColor, description, discipline, plot) are
      // not part of the standard DXF LAYER table — they are saved via plinth_metadata
      pair(0,'LAYER');
      handle(layerHandles[name]);
      owner(layerTableHandle);
      pair(100,'AcDbSymbolTableRecord');
      pair(100,'AcDbLayerTableRecord');
      pair(2,name);
      let flags = 0;
      if (l.frozen) flags |= 1;
      if (l.locked) flags |= 16;
      pair(70, flags.toString());
      const cval = DXFHandler.hexToACI(l.color);
      pair(62, (l.visible === false ? -cval : cval).toString());
      let ltype = String(l.linetype || 'CONTINUOUS').trim();
      if (ltype.toLowerCase() === 'bylayer') ltype = 'ByLayer';
      else if (ltype.toLowerCase() === 'byblock') ltype = 'ByBlock';
      else if (ltype.toLowerCase() === 'continuous' || ltype.toLowerCase() === 'solid') ltype = 'CONTINUOUS';
      else if (ltype.toLowerCase() === 'center' || ltype.toLowerCase() === 'centerline') ltype = 'CENTER';
      else if (ltype.toLowerCase() === 'dashed' || ltype.toLowerCase() === 'hidden') ltype = 'DASHED';
      else if (ltype.toLowerCase() === 'dotted' || ltype.toLowerCase() === 'dot') ltype = 'DOT';
      else if (ltype.toLowerCase() === 'dashdot' || ltype.toLowerCase() === 'dash_dot') ltype = 'DASHDOT';
      else if (ltype.toLowerCase() === 'phantom') ltype = 'PHANTOM';
      else if (ltype.toLowerCase() === 'divide') ltype = 'DIVIDE';
      else if (ltype.toLowerCase() === 'border') ltype = 'BORDER';
      else ltype = ltype.toUpperCase();
      pair(6, ltype);
      // Correct lineweight encoding:
      // 'ByLayer' string -> -1, 'ByBlock' -> -2, 'Default'/unknown -> -3, numeric mm -> hundredths
      const lwval = lineweightToDxf(l.lineweight);
      pair(370, lwval.toString());
      pair(390, '0');
    });
    pair(0,'ENDTAB');

    
    endsec();
    
    // Define writeEntity
    const dxfEntityProps = {};
    let dxfEntIdx = 0;

    const writeEntity = (e, defaultOwnerHandle, isBlockDef = false) => {
      let spaceOwner = defaultOwnerHandle;
      if (!defaultOwnerHandle) {
        if (!e.space || e.space === 'model') {
          spaceOwner = modelSpaceRecordHandle;
        } else if (e.space === 'layout1') {
          spaceOwner = paperSpaceRecordHandle;
        } else if (layoutBlockRecords[e.space]) {
          spaceOwner = layoutBlockRecords[e.space].handle;
        } else {
          spaceOwner = paperSpaceRecordHandle;
        }
      }

      const common = (type) => {
        if (!isBlockDef) {
          // Record DXF entity extra properties only when non-default styling exists to keep file size minimal
          const isNonPlan = e.view && e.view !== 'plan';
          const hasAttrs = e.instanceAttributes && Object.keys(e.instanceAttributes).length > 0;
          const hasFill = (e.fillColor && e.fillColor !== 'none' && e.fillColor !== 'transparent') || (e.fillPattern && e.fillPattern !== 'none');
          const hasCustomBulge = Array.isArray(e.bulges) && e.bulges.length > 0;
          const hasNonDefaultLts = (e.linetypeScale !== undefined && e.linetypeScale !== 1.0);
          const hasCustomFont = !!(e.font || e.fontFamily);

          const isNativeShape = ['RECTANGLE', 'POLYGON', 'CIRCLE'].includes(e.type);

          if (isNativeShape || isNonPlan || hasAttrs || hasFill || hasCustomBulge || hasNonDefaultLts || hasCustomFont || e.isCustom || e.isFallback || e.hideBoundary) {
            const ep = {};
            if (isNativeShape) {
              ep.originalType = e.type;
              if (e.p1) ep.p1 = { x: e.p1.x, y: e.p1.y };
              if (e.p2) ep.p2 = { x: e.p2.x, y: e.p2.y };
              if (e.center) ep.center = { x: e.center.x, y: e.center.y };
              if (e.radius !== undefined) ep.radius = e.radius;
              if (e.sides !== undefined) ep.sides = e.sides;
            }
            if (isNonPlan) ep.view = e.view;
            if (hasAttrs) ep.instanceAttributes = JSON.parse(JSON.stringify(e.instanceAttributes));
            if (e.isCustom) ep.isCustom = true;
            if (e.isFallback) ep.isFallback = true;
            if (e.font) ep.font = e.font;
            if (e.fontFamily) ep.fontFamily = e.fontFamily;
            if (e.fillColor && e.fillColor !== 'none') ep.fillColor = e.fillColor;
            if (e.fillOpacity !== undefined && e.fillOpacity !== 0.3) ep.fillOpacity = e.fillOpacity;
            if (e.fillPattern && e.fillPattern !== 'none') {
              ep.fillPattern = e.fillPattern;
              ep.pattern = e.fillPattern;
            } else if (e.pattern && e.pattern !== 'none') {
              ep.pattern = e.pattern;
              ep.fillPattern = e.pattern;
            }
            if (e.hatchScale !== undefined && e.hatchScale !== 1.0) ep.hatchScale = e.hatchScale;
            if (e.hatchAngle !== undefined && e.hatchAngle !== 0) ep.hatchAngle = e.hatchAngle;
            if (e.hatchColor) ep.hatchColor = e.hatchColor;
            if (hasFill) {
              ep.fillType = e.fillType || (e.fillPattern && e.fillPattern !== 'none' ? 'pattern' : 'solid');
              ep.filled = true;
            }
            if (e.showOutline !== undefined && !e.showOutline) ep.showOutline = false;
            if (e.hideBoundary) ep.hideBoundary = true;
            if (hasCustomBulge) ep.bulges = [...e.bulges];
            if (hasNonDefaultLts) ep.linetypeScale = e.linetypeScale;
            if (e.origin || e.hatchOrigin) {
              const orig = e.origin || e.hatchOrigin;
              ep.origin = { x: orig.x, y: orig.y };
              ep.hatchOrigin = { x: orig.x, y: orig.y };
            }
            dxfEntityProps[dxfEntIdx] = ep;
          }
          dxfEntIdx++;
        }

        pair(0, type);
        handle(getH());
        owner(spaceOwner);
        pair(100, 'AcDbEntity');
        if ((e.space || 'model') !== 'model') { 
          pair(67, '1'); 
          const layoutName = (metadata && metadata.layouts && metadata.layouts[e.space]) ? metadata.layouts[e.space].name : e.space;
          pair(410, layoutName); 
        }
        pair(8, e.layer);
        pair(62, DXFHandler.hexToACI(e.color));
        let entLt = String(e.linetype || 'ByLayer').trim();
        if (entLt.toLowerCase() === 'bylayer') entLt = 'ByLayer';
        else if (entLt.toLowerCase() === 'byblock') entLt = 'ByBlock';
        else if (entLt.toLowerCase() === 'continuous' || entLt.toLowerCase() === 'solid') entLt = 'CONTINUOUS';
        else if (entLt.toLowerCase() === 'center' || entLt.toLowerCase() === 'centerline') entLt = 'CENTER';
        else if (entLt.toLowerCase() === 'dashed' || entLt.toLowerCase() === 'hidden') entLt = 'DASHED';
        else if (entLt.toLowerCase() === 'dotted' || entLt.toLowerCase() === 'dot') entLt = 'DOT';
        else if (entLt.toLowerCase() === 'dashdot' || entLt.toLowerCase() === 'dash_dot') entLt = 'DASHDOT';
        else if (entLt.toLowerCase() === 'phantom') entLt = 'PHANTOM';
        else if (entLt.toLowerCase() === 'divide') entLt = 'DIVIDE';
        else if (entLt.toLowerCase() === 'border') entLt = 'BORDER';
        else entLt = entLt.toUpperCase();
        pair(6, entLt);
        if (e.linetypeScale !== undefined && e.linetypeScale !== null) {
          const lts = parseFloat(e.linetypeScale);
          if (!isNaN(lts) && lts > 0 && Math.abs(lts - 1.0) > 1e-4) {
            pair(48, lts.toString());
          }
        }
        const entLw = lineweightToDxf(e.lineweight);
        pair(370, entLw.toString());
      };

      const rawWriteLine = (p1, p2, layer, color, linetype, lineweight, space) => {
        writeEntity({
          type: 'LINE',
          p1,
          p2,
          layer: layer || e.layer || '0',
          color: color || e.color || '#ffffff',
          linetype: linetype || e.linetype || 'ByLayer',
          lineweight: lineweight !== undefined ? lineweight : (e.lineweight || 'ByLayer'),
          space: space || e.space || 'model',
          isFallback: true
        }, spaceOwner, isBlockDef);
      };

      const rawWritePolyline = (points, closed, bulges, layer, color, linetype, lineweight, space) => {
        writeEntity({
          type: 'POLYLINE',
          points,
          closed: !!closed,
          bulges: bulges || [],
          layer: layer || e.layer || '0',
          color: color || e.color || '#ffffff',
          linetype: linetype || e.linetype || 'ByLayer',
          lineweight: lineweight !== undefined ? lineweight : (e.lineweight || 'ByLayer'),
          space: space || e.space || 'model',
          isFallback: true
        }, spaceOwner, isBlockDef);
      };

      const rawWriteCircle = (center, radius, layer, color, linetype, lineweight, space) => {
        writeEntity({
          type: 'CIRCLE',
          center,
          radius,
          layer: layer || e.layer || '0',
          color: color || e.color || '#ffffff',
          linetype: linetype || e.linetype || 'ByLayer',
          lineweight: lineweight !== undefined ? lineweight : (e.lineweight || 'ByLayer'),
          space: space || e.space || 'model',
          isFallback: true
        }, spaceOwner, isBlockDef);
      };

      const rawWriteArc = (center, radius, startAngle, endAngle, layer, color, linetype, lineweight, space) => {
        writeEntity({
          type: 'ARC',
          center,
          radius,
          startAngle,
          endAngle,
          layer: layer || e.layer || '0',
          color: color || e.color || '#ffffff',
          linetype: linetype || e.linetype || 'ByLayer',
          lineweight: lineweight !== undefined ? lineweight : (e.lineweight || 'ByLayer'),
          space: space || e.space || 'model',
          isFallback: true
        }, spaceOwner, isBlockDef);
      };

      const rawWriteText = (position, text, height, rotation, align, layer, color, space) => {
        writeEntity({
          type: 'TEXT',
          position,
          text: String(text || ''),
          height: height || 14,
          rotation: rotation || 0,
          align: align || 'left',
          layer: layer || e.layer || '0',
          color: color || e.color || '#ffffff',
          space: space || e.space || 'model',
          isFallback: true
        }, spaceOwner, isBlockDef);
      };

      const rawWriteHatch = (points, pattern, scale, angle, color, layer, space) => {
        writeEntity({
          type: 'HATCH',
          points,
          boundaryPoints: points,
          pattern: pattern || 'SOLID',
          scale: scale !== undefined ? scale : 1.0,
          angle: angle || 0,
          color: color || e.color || '#888888',
          layer: layer || e.layer || '0',
          space: space || e.space || 'model',
          isFallback: true
        }, spaceOwner, isBlockDef);
      };

      switch(e.type) {
        case 'HATCH': {
          common('HATCH');
          pair(100, 'AcDbHatch');
          const orig = e.origin || e.hatchOrigin;
          const ox = (orig && typeof orig.x === 'number') ? (parseFloat(orig.x) || 0).toFixed(6) : '0';
          const oy = (orig && typeof orig.y === 'number') ? (parseFloat(orig.y) || 0).toFixed(6) : '0';
          pair(10, ox); pair(20, oy); pair(30, '0');
          pair(210, '0'); pair(220, '0'); pair(230, '1');
          
          let rawPat = String(e.pattern || e.fillPattern || 'SOLID').toUpperCase();
          let isSolid = (rawPat === 'SOLID' || rawPat === 'NONE' || !rawPat);
          let dxfPattern = isSolid ? 'SOLID' : rawPat;
          if (rawPat === 'DIAGONAL') dxfPattern = 'ANSI31';
          if (rawPat === 'CROSS') dxfPattern = 'ANSI37';
          if (rawPat === 'STEEL') dxfPattern = 'ANSI32';
          if (rawPat === 'BRICK') dxfPattern = 'AR-B816';
          if (rawPat === 'CONCRETE') dxfPattern = 'AR-CONC';
          if (rawPat === 'SAND') dxfPattern = 'AR-SAND';
          
          pair(2, dxfPattern);
          pair(70, isSolid ? 1 : 0);
          pair(71, 0); // non-associative
          pair(91, 1); // 1 boundary path
          pair(92, 2); // 2 = polyline path
          
          const pts = e.points || e.boundaryPoints || [];
          pair(72, 0); // has bulge? no
          pair(73, 1); // is closed? yes
          pair(93, pts.length);
          pts.forEach(p => {
            if (p) {
              pair(10, (parseFloat(p.x) || 0).toFixed(6));
              pair(20, (parseFloat(p.y) || 0).toFixed(6));
              pair(42, 0); // bulge 0
            }
          });
          pair(97, 0); // 0 source boundary objects
          
          if (!isSolid) {
            pair(75, 0);
            pair(76, 1);
            pair(52, (parseFloat(e.angle || e.hatchAngle || 0) || 0).toFixed(4));
            pair(41, (parseFloat(e.scale || e.hatchScale || 1.0) || 1.0).toFixed(4));
            pair(77, 0);
            pair(78, 1);
            pair(53, 0); pair(43, 0); pair(44, 0); pair(45, 0); pair(46, 0); pair(79, 0);
          }
          break;
        }
        case 'LINE': {
          common('LINE');
          pair(100, 'AcDbLine');
          const p1 = e.p1 || { x: 0, y: 0 };
          const p2 = e.p2 || { x: 0, y: 0 };
          pair(10, (parseFloat(p1.x) || 0).toFixed(6)); pair(20, (parseFloat(p1.y) || 0).toFixed(6)); pair(30, '0');
          pair(11, (parseFloat(p2.x) || 0).toFixed(6)); pair(21, (parseFloat(p2.y) || 0).toFixed(6)); pair(31, '0');
          break;
        }
        case 'XLINE': {
          common('XLINE');
          pair(100, 'AcDbXline');
          const bp = e.basePoint || { x: 0, y: 0 };
          const dir = e.direction || { x: 1, y: 0 };
          pair(10, (parseFloat(bp.x) || 0).toFixed(6)); pair(20, (parseFloat(bp.y) || 0).toFixed(6)); pair(30, '0');
          pair(11, (parseFloat(dir.x) || 1).toFixed(6)); pair(21, (parseFloat(dir.y) || 0).toFixed(6)); pair(31, '0');
          break;
        }
        case 'POLYLINE':
        case 'LWPOLYLINE':
        case 'RECTANGLE':
        case 'POLYGON': {
          common('POLYLINE');
          pair(100, 'AcDb2dPolyline');
          pair(66, '1'); // Entities follow
          pair(10, '0'); pair(20, '0'); pair(30, '0');
          
          let pts = e.points;
          let isClosed = e.closed;
          let bulges = e.bulges || [];
          
          if (e.type === 'RECTANGLE' && e.p1 && e.p2) {
             pts = [ e.p1, { x: e.p2.x, y: e.p1.y }, e.p2, { x: e.p1.x, y: e.p2.y } ];
             isClosed = true;
          } else if (e.type === 'POLYGON' && typeof e.getPoints === 'function') {
             pts = e.getPoints();
             isClosed = true;
          }
          pair(70, isClosed ? '1' : '0');
          
          if (pts) {
            pts.forEach((p, idx) => {
              if (p) {
                pair(0, 'VERTEX');
                handle(getH());
                owner(spaceOwner);
                pair(100, 'AcDbEntity');
                pair(8, e.layer);
                pair(100, 'AcDbVertex');
                pair(100, 'AcDb2dVertex');
                pair(10, (parseFloat(p.x) || 0).toFixed(6)); pair(20, (parseFloat(p.y) || 0).toFixed(6)); pair(30, '0');
                if (bulges && bulges[idx] !== undefined && Math.abs(bulges[idx]) >= 1e-6) {
                  pair(42, (parseFloat(bulges[idx]) || 0).toFixed(6));
                }
              }
            });
          }
          pair(0, 'SEQEND');
          handle(getH());
          owner(spaceOwner);
          pair(100, 'AcDbEntity');
          pair(8, e.layer);

          // AutoCAD Solid Fill / Smart Fill / Hatch Pattern generation
          const hasFill = e.filled || (e.fillColor && e.fillColor !== 'none' && e.fillColor !== 'transparent') || (e.fillPattern && e.fillPattern !== 'none');
          if (hasFill && pts && pts.length >= 3) {
            const hatchPattern = (e.fillPattern && e.fillPattern !== 'none') ? e.fillPattern : 'SOLID';
            rawWriteHatch(pts, hatchPattern, e.hatchScale || e.scale || 1.0, e.hatchAngle || e.angle || 0, e.fillColor || e.color, e.layer, e.space);
          }
          break;
        }
        case 'CIRCLE': {
          common('CIRCLE');
          pair(100, 'AcDbCircle');
          const c = e.center || { x: 0, y: 0 };
          pair(10, (parseFloat(c.x) || 0).toFixed(6)); pair(20, (parseFloat(c.y) || 0).toFixed(6)); pair(30, '0');
          pair(40, (parseFloat(e.radius) || 1).toFixed(6));

          // Circle Fill/Hatch generation
          const hasFill = e.filled || (e.fillColor && e.fillColor !== 'none' && e.fillColor !== 'transparent') || (e.fillPattern && e.fillPattern !== 'none');
          if (hasFill && e.radius > 0) {
            const numSegments = 32;
            const pts = [];
            for (let s = 0; s < numSegments; s++) {
              const theta = (s / numSegments) * Math.PI * 2;
              pts.push({ x: c.x + e.radius * Math.cos(theta), y: c.y + e.radius * Math.sin(theta) });
            }
            const hatchPattern = (e.fillPattern && e.fillPattern !== 'none') ? e.fillPattern : 'SOLID';
            rawWriteHatch(pts, hatchPattern, e.hatchScale || e.scale || 1.0, e.hatchAngle || e.angle || 0, e.fillColor || e.color, e.layer, e.space);
          }
          break;
        }
        case 'ARC': {
          common('ARC');
          pair(100, 'AcDbCircle');
          const c = e.center || { x: 0, y: 0 };
          pair(10, (parseFloat(c.x) || 0).toFixed(6)); pair(20, (parseFloat(c.y) || 0).toFixed(6)); pair(30, '0');
          pair(40, (parseFloat(e.radius) || 1).toFixed(6));
          pair(100, 'AcDbArc');
          pair(50, (((parseFloat(e.startAngle) || 0) * 180) / Math.PI).toFixed(6));
          pair(51, (((parseFloat(e.endAngle) || (Math.PI * 2)) * 180) / Math.PI).toFixed(6));
          break;
        }
        case 'ATTDEF': {
          common('ATTDEF');
          pair(100, 'AcDbText');
          const pos = e.position || { x: 0, y: 0 };
          const tag = String(e.tag || 'TAG').toUpperCase();
          const defVal = String(e.defaultValue || e.value || '');
          const prompt = String(e.prompt || 'Enter value:');
          const textH = parseFloat(e.textHeight) || 2.5;
          const rot = parseFloat(e.rotation) || 0;
          const flags = parseInt(e.flags) || 0;
          pair(10, (parseFloat(pos.x) || 0).toFixed(6)); pair(20, (parseFloat(pos.y) || 0).toFixed(6)); pair(30, '0');
          pair(40, textH.toFixed(6));
          pair(1, defVal);
          pair(50, ((rot * 180) / Math.PI).toFixed(6));
          pair(7, 'Standard');
          const hJust = e.alignment === 'center' ? 1 : (e.alignment === 'right' ? 2 : 0);
          pair(72, String(hJust));
          pair(11, (parseFloat(pos.x) || 0).toFixed(6)); pair(21, (parseFloat(pos.y) || 0).toFixed(6)); pair(31, '0');
          pair(100, 'AcDbAttributeDefinition');
          pair(2, tag);
          pair(3, prompt);
          pair(70, String(flags));
          pair(74, '0');
          break;
        }
        case 'INSERT': {
          common('INSERT');
          pair(100, 'AcDbBlockReference');
          pair(2, e.blockName || e.name || 'Block');
          const pos = e.position || { x: 0, y: 0 };
          const scX = (e.scale && typeof e.scale === 'object') ? (e.scale.x !== undefined ? e.scale.x : 1) : (parseFloat(e.scale) || 1);
          const scY = (e.scale && typeof e.scale === 'object') ? (e.scale.y !== undefined ? e.scale.y : 1) : (parseFloat(e.scale) || 1);
          pair(10, (parseFloat(pos.x) || 0).toFixed(6)); pair(20, (parseFloat(pos.y) || 0).toFixed(6)); pair(30, '0');
          pair(41, Number(scX).toFixed(6));
          pair(42, Number(scY).toFixed(6));
          const rot = parseFloat(e.rotation) || 0;
          pair(50, (((rot) * 180) / Math.PI).toFixed(6));

          // Export ATTRIB entities if attributes follow
          const bAttrs = (typeof e.getBlockAttributes === 'function') 
            ? e.getBlockAttributes() 
            : (Array.isArray(e.attributeEntities) ? e.attributeEntities : []);
          if (bAttrs && bAttrs.length > 0) {
            pair(66, '1'); // Attributes follow
            const cos = Math.cos(rot);
            const sin = Math.sin(rot);
            const insX = parseFloat(pos.x) || 0;
            const insY = parseFloat(pos.y) || 0;
            const insLayer = e.layer || '0';

            bAttrs.forEach(att => {
              if (!att || !att.tag) return;
              const aTag = String(att.tag).toUpperCase();
              const aVal = (typeof e.getAttributeValue === 'function') ? e.getAttributeValue(aTag) : (att.value || att.defaultValue || '');
              const rawP = att.position || { x: 0, y: 0 };
              const dx = (rawP.x || 0) * scX;
              const dy = (rawP.y || 0) * scY;
              const ax = insX + dx * cos - dy * sin;
              const ay = insY + dx * sin + dy * cos;
              const aRot = ((att.rotation || 0) + rot) * 180 / Math.PI;
              const aH = (parseFloat(att.textHeight) || 2.5) * Math.max(Math.abs(scX), Math.abs(scY));
              const aFlags = parseInt(att.flags) || 0;
              const aHJust = att.alignment === 'center' ? 1 : (att.alignment === 'right' ? 2 : 0);

              pair(0, 'ATTRIB');
              handle(getH());
              owner(spaceOwner);
              pair(100, 'AcDbEntity');
              if ((e.space || 'model') !== 'model') {
                pair(67, '1');
                const layoutName = (metadata && metadata.layouts && metadata.layouts[e.space]) ? metadata.layouts[e.space].name : e.space;
                pair(410, layoutName);
              }
              pair(8, att.layer || insLayer);
              pair(100, 'AcDbText');
              pair(10, ax.toFixed(6)); pair(20, ay.toFixed(6)); pair(30, '0');
              pair(40, aH.toFixed(6));
              pair(1, String(aVal));
              pair(50, aRot.toFixed(6));
              pair(7, 'Standard');
              pair(72, String(aHJust));
              pair(11, ax.toFixed(6)); pair(21, ay.toFixed(6)); pair(31, '0');
              pair(100, 'AcDbAttribute');
              pair(2, aTag);
              pair(70, String(aFlags));
              pair(74, '0');
            });

            pair(0, 'SEQEND');
            handle(getH());
            owner(spaceOwner);
            pair(100, 'AcDbEntity');
            if ((e.space || 'model') !== 'model') {
              pair(67, '1');
              const layoutName = (metadata && metadata.layouts && metadata.layouts[e.space]) ? metadata.layouts[e.space].name : e.space;
              pair(410, layoutName);
            }
            pair(8, insLayer);
          }
          break;
        }
        case 'TEXT':
        case 'MTEXT': {
          // Real TextEntity instances are serialized exclusively via the customEntities JSON blob
          // which preserves all properties (wrapWidth, shadow, opacity, etc.).
          // Plain fallback TEXT objects (isFallback:true, created by rawWriteText) still write standard DXF.
          if (typeof e.serialize === 'function' && !e.isFallback) return;
          // --- Fallback DXF write for rawWriteText plain objects ---
          common(e.type === 'MTEXT' ? 'MTEXT' : 'TEXT');
          if (e.type === 'MTEXT') {
            pair(100, 'AcDbMText');
          } else {
            pair(100, 'AcDbText');
          }
          const pos = e.position || e.p1 || { x: 0, y: 0 };
          const textStr = String(e.text || '');
          const textH = parseFloat(e.height) || parseFloat(e.textHeight) || 14;
          pair(10, (parseFloat(pos.x) || 0).toFixed(6)); pair(20, (parseFloat(pos.y) || 0).toFixed(6)); pair(30, '0');
          pair(40, textH.toFixed(6));
          if (e.type === 'MTEXT') {
            pair(41, (e.wrapWidth || (textStr.length * textH * 0.8)).toFixed(6));
            let attach = e.attachmentPoint;
            if (!attach) {
              const va = e.valign || 'bottom';
              const ha = e.align || 'left';
              if (va === 'top') {
                attach = ha === 'center' ? 2 : (ha === 'right' ? 3 : 1);
              } else if (va === 'middle') {
                attach = ha === 'center' ? 5 : (ha === 'right' ? 6 : 4);
              } else {
                attach = ha === 'center' ? 8 : (ha === 'right' ? 9 : 7);
              }
            }
            pair(71, String(attach || 1));
            pair(72, '1');
          }
          pair(1, textStr);
          pair(7, 'Standard');
          if (e.rotation) pair(50, (((parseFloat(e.rotation) || 0) * 180) / Math.PI).toFixed(6));
          if (e.type !== 'MTEXT') {
            const hJust = e.hJust !== undefined ? e.hJust : (e.align === 'center' ? 1 : (e.align === 'right' ? 2 : 0));
            const vJust = e.vJust !== undefined ? e.vJust : (e.valign === 'top' ? 3 : (e.valign === 'middle' ? 2 : (e.valign === 'bottom' ? 1 : 0)));
            if (hJust !== 0 || vJust !== 0) {
              pair(11, (parseFloat(pos.x) || 0).toFixed(6));
              pair(21, (parseFloat(pos.y) || 0).toFixed(6));
              pair(31, '0');
              pair(72, String(hJust));
              pair(73, String(vJust));
            }
            pair(100, 'AcDbText');
          }
          break;
        }
        case 'DIMENSION': {
          common('DIMENSION');
          pair(100, 'AcDbDimension');
          pair(2, '*D0');
          pair(3, 'Standard');
          const p1 = e.p1 || { x: 0, y: 0 };
          const p2 = e.p2 || { x: 100, y: 0 };
          const off = parseFloat(e.offset) || 20;
          const dx = p2.x - p1.x, dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          
          let dimLineX = (p1.x + p2.x) / 2 + nx * off;
          let dimLineY = (p1.y + p2.y) / 2 + ny * off;
          if (e.orientation === 'horizontal') {
            dimLineX = (p1.x + p2.x) / 2;
            dimLineY = p1.y + off;
          } else if (e.orientation === 'vertical') {
            dimLineX = p1.x + off;
            dimLineY = (p1.y + p2.y) / 2;
          }
          
          const isLinear = (e.orientation === 'horizontal' || e.orientation === 'vertical');
          const midX = isLinear ? dimLineX : ((p1.x + p2.x) / 2 + nx * off);
          const midY = isLinear ? dimLineY : ((p1.y + p2.y) / 2 + ny * off);
          
          pair(10, dimLineX.toFixed(6)); pair(20, dimLineY.toFixed(6)); pair(30, '0');
          pair(11, midX.toFixed(6)); pair(21, midY.toFixed(6)); pair(31, '0');
          
          const isAligned = (e.dimType === 'aligned' || e.orientation === 'aligned');
          pair(70, isAligned ? '1' : '0');
          pair(71, '5');
          pair(1, e.text ? String(e.text) : '');
          
          pair(100, isAligned ? 'AcDbAlignedDimension' : 'AcDbRotatedDimension');
          pair(13, (parseFloat(p1.x) || 0).toFixed(6)); pair(23, (parseFloat(p1.y) || 0).toFixed(6)); pair(33, '0');
          pair(14, (parseFloat(p2.x) || 0).toFixed(6)); pair(24, (parseFloat(p2.y) || 0).toFixed(6)); pair(34, '0');
          
          if (!isAligned) {
            let rotDeg = 0;
            if (e.orientation === 'vertical') rotDeg = 90;
            else if (e.orientation === 'horizontal') rotDeg = 0;
            else rotDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
            pair(50, rotDeg.toFixed(6));
          }
          break;
        }
        case 'PARAMETRIC_WALL':
        case 'WALL': {
          const p1 = e.p1 || { x: 0, y: 0 };
          const p2 = e.p2 || { x: 100, y: 0 };
          const thickness = parseFloat(e.thickness) || 150;
          const dx = p2.x - p1.x, dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          
          let leftOff = thickness / 2, rightOff = thickness / 2;
          if (e.justification === 'left') { leftOff = 0; rightOff = thickness; }
          else if (e.justification === 'right') { leftOff = thickness; rightOff = 0; }
          
          const p1L = { x: p1.x + nx * leftOff, y: p1.y + ny * leftOff };
          const p2L = { x: p2.x + nx * leftOff, y: p2.y + ny * leftOff };
          const p1R = { x: p1.x - nx * rightOff, y: p1.y - ny * rightOff };
          const p2R = { x: p2.x - nx * rightOff, y: p2.y - ny * rightOff };
          
          const wallLayer = e.layer || 'A-WALL';
          const wallColor = e.color || '#ffffff';
          
          // Left and Right outer face lines
          rawWriteLine(p1L, p2L, wallLayer, wallColor, 'CONTINUOUS', 0.35, e.space);
          rawWriteLine(p1R, p2R, wallLayer, wallColor, 'CONTINUOUS', 0.35, e.space);
          
          // End-caps
          rawWriteLine(p1L, p1R, wallLayer, wallColor, 'CONTINUOUS', 0.35, e.space);
          rawWriteLine(p2L, p2R, wallLayer, wallColor, 'CONTINUOUS', 0.35, e.space);
          
          // Multi-layer internal strokes & core hatch
          if (Array.isArray(e.layers) && e.layers.length > 1) {
            let curOffset = -rightOff;
            e.layers.forEach(layer => {
              const th = parseFloat(layer.thickness) || 0;
              const nextOffset = curOffset + th;
              
              if (curOffset > -rightOff + 1e-4 && curOffset < leftOff - 1e-4) {
                const l1 = { x: p1.x + nx * curOffset, y: p1.y + ny * curOffset };
                const l2 = { x: p2.x + nx * curOffset, y: p2.y + ny * curOffset };
                rawWriteLine(l1, l2, wallLayer, '#888888', 'CONTINUOUS', 0.15, e.space);
              }
              
              const isCore = layer.function === 'structure' || layer.function === 'core' || layer.isCore || (layer.material && /concrete|block|masonry|brick|cmu|stud/i.test(layer.material));
              if (isCore) {
                const c1L = { x: p1.x + nx * nextOffset, y: p1.y + ny * nextOffset };
                const c2L = { x: p2.x + nx * nextOffset, y: p2.y + ny * nextOffset };
                const c2R = { x: p2.x + nx * curOffset, y: p2.y + ny * curOffset };
                const c1R = { x: p1.x + nx * curOffset, y: p1.y + ny * curOffset };
                rawWriteHatch([c1L, c2L, c2R, c1R], 'ANSI31', 20.0, 45, '#666666', wallLayer + '-PATT', e.space);
              }
              curOffset = nextOffset;
            });
          } else if (e.filled || e.pattern || e.fillPattern) {
            rawWriteHatch([p1L, p2L, p2R, p1R], e.pattern || e.fillPattern || 'ANSI31', 20.0, 45, '#666666', wallLayer + '-PATT', e.space);
          }
          break;
        }
        case 'PARAMETRIC_OPENING':
        case 'OPENING':
        case 'DOOR':
        case 'WINDOW': {
          const isDoor = (e.openingType === 'door' || e.type === 'DOOR' || e.kind === 'door' || e.kind === 'pocket' || e.kind === 'opening');
          let pos = e.position || { x: 0, y: 0 };
          let width = parseFloat(e.width) || 900;
          let rot = parseFloat(e.rotation) || 0;
          let wallThick = 200;

          if (e.wallId) {
            const wall = entities.find(w => w && (w.id === e.wallId || String(w.id) === String(e.wallId)));
            if (wall && typeof e.frame === 'function') {
              const f = e.frame(wall);
              if (f && f.pos) {
                pos = { x: f.pos.x, y: f.pos.y };
                rot = f.ang || 0;
                wallThick = f.t || 200;
              }
            } else if (wall && wall.p1 && wall.p2) {
              const p1 = wall.p1, p2 = wall.p2;
              const dx = p2.x - p1.x, dy = p2.y - p1.y;
              const len = Math.hypot(dx, dy);
              if (len > 0.001) {
                const nx = dx / len, ny = dy / len;
                const offset = parseFloat(e.offset) || 0;
                pos = { x: p1.x + nx * offset, y: p1.y + ny * offset };
                rot = Math.atan2(dy, dx);
                wallThick = wall.thickness || 200;
              }
            }
          }
          const cos = Math.cos(rot), sin = Math.sin(rot);
          const layer = (e.layer && e.layer !== '0') ? e.layer : (isDoor ? 'A-DOOR' : 'A-GLAZ');
          
          if (isDoor) {
            const jw = 40;
            const j1 = { x: pos.x - (width/2)*cos, y: pos.y - (width/2)*sin };
            const j2 = { x: pos.x + (width/2)*cos, y: pos.y + (width/2)*sin };
            
            // Door leaf line
            const leafEnd = { x: j1.x - (width - jw)*sin, y: j1.y + (width - jw)*cos };
            rawWriteLine(j1, leafEnd, layer, '#00ffff', 'CONTINUOUS', 0.25, e.space);
            
            // Door swing arc
            rawWriteArc(j1, width - jw, rot, rot + Math.PI/2, 'A-DOOR-SWNG', '#888888', 'CONTINUOUS', 0.15, e.space);
            
            // Door Tag
            if (e.tag || e.mark || e.tagLabel) {
              const tagText = String(e.tag || e.mark || e.tagLabel);
              rawWriteCircle(pos, 150, 'A-ANNO-TAGS', '#ffffff', 'CONTINUOUS', 0.18, e.space);
              rawWriteText(pos, tagText, 100, 0, 'center', 'A-ANNO-TAGS', '#ffffff', e.space);
            }
          } else {
            // Window frame and glazing lines
            const w1 = { x: pos.x - (width/2)*cos, y: pos.y - (width/2)*sin };
            const w2 = { x: pos.x + (width/2)*cos, y: pos.y + (width/2)*sin };
            rawWriteLine(w1, w2, layer, '#00ffff', 'CONTINUOUS', 0.35, e.space);
            
            const off = 25;
            const nx = -sin * off, ny = cos * off;
            rawWriteLine({ x: w1.x + nx, y: w1.y + ny }, { x: w2.x + nx, y: w2.y + ny }, layer, '#00ffff', 'CONTINUOUS', 0.18, e.space);
            rawWriteLine({ x: w1.x - nx, y: w1.y - ny }, { x: w2.x - nx, y: w2.y - ny }, layer, '#00ffff', 'CONTINUOUS', 0.18, e.space);
            
            // Window Tag
            if (e.tag || e.mark || e.tagLabel) {
              const tagText = String(e.tag || e.mark || e.tagLabel);
              const rad = 150;
              const dPts = [
                { x: pos.x, y: pos.y + rad },
                { x: pos.x + rad, y: pos.y },
                { x: pos.x, y: pos.y - rad },
                { x: pos.x - rad, y: pos.y }
              ];
              rawWritePolyline(dPts, true, [], 'A-ANNO-TAGS', '#ffffff', 'CONTINUOUS', 0.18, e.space);
              rawWriteText(pos, tagText, 100, 0, 'center', 'A-ANNO-TAGS', '#ffffff', e.space);
            }
          }
          break;
        }
        case 'TITLEBLOCK': {
          const p1 = e.p1 || { x: 0, y: 0 };
          const w = parseFloat(e.width) || 841;
          const h = parseFloat(e.height) || 594;
          const p2 = { x: p1.x + w, y: p1.y + h };
          const tbLayer = e.layer || 'A-ANNO-TTLB';
          const space = e.space || 'layout1';
          
          // Outer paper border
          rawWritePolyline([p1, { x: p2.x, y: p1.y }, p2, { x: p1.x, y: p2.y }], true, [], tbLayer, '#ffffff', 'CONTINUOUS', 0.7, space);
          
          // Margin border
          const mLeft = 20, mOther = 10;
          const mp1 = { x: p1.x + mLeft, y: p1.y + mOther };
          const mp2 = { x: p2.x - mOther, y: p2.y - mOther };
          rawWritePolyline([mp1, { x: mp2.x, y: mp1.y }, mp2, { x: mp1.x, y: mp2.y }], true, [], tbLayer, '#ffffff', 'CONTINUOUS', 0.35, space);
          
          // Title block box (bottom right)
          const tbW = Math.min(180, w * 0.25);
          const tbH = Math.min(65, h * 0.15);
          const tbp1 = { x: mp2.x - tbW, y: mp1.y };
          const tbp2 = { x: mp2.x, y: mp1.y + tbH };
          rawWritePolyline([tbp1, { x: tbp2.x, y: tbp1.y }, tbp2, { x: tbp1.x, y: tbp2.y }], true, [], tbLayer, '#ffffff', 'CONTINUOUS', 0.35, space);
          
          // Title block divider lines
          rawWriteLine({ x: tbp1.x, y: tbp1.y + tbH * 0.6 }, { x: tbp2.x, y: tbp1.y + tbH * 0.6 }, tbLayer, '#ffffff', 'CONTINUOUS', 0.25, space);
          rawWriteLine({ x: tbp1.x, y: tbp1.y + tbH * 0.3 }, { x: tbp2.x, y: tbp1.y + tbH * 0.3 }, tbLayer, '#ffffff', 'CONTINUOUS', 0.25, space);
          
          // Text fields
          const projName = e.projectName || 'PROJECT NAME';
          const sheetTitle = e.sheetTitle || 'FLOOR PLAN';
          const sheetNum = e.sheetNumber || 'A-101';
          const scaleStr = e.scale || '1:100';
          const dateStr = e.date || new Date().toISOString().split('T')[0];
          
          rawWriteText({ x: tbp1.x + 5, y: tbp2.y - 12 }, projName, 3.5, 0, 'left', tbLayer, '#ffffff', space);
          rawWriteText({ x: tbp1.x + 5, y: tbp2.y - 25 }, sheetTitle, 5.0, 0, 'left', tbLayer, '#ffffff', space);
          rawWriteText({ x: tbp1.x + 5, y: tbp1.y + 12 }, `SCALE: ${scaleStr}`, 2.5, 0, 'left', tbLayer, '#ffffff', space);
          rawWriteText({ x: tbp1.x + 5, y: tbp1.y + 5 }, `DATE: ${dateStr}`, 2.5, 0, 'left', tbLayer, '#ffffff', space);
          rawWriteText({ x: tbp2.x - 30, y: tbp1.y + 10 }, sheetNum, 8.0, 0, 'left', tbLayer, '#ffffff', space);
          break;
        }
        case 'LEADER': {
          const pts = e.points || (e.p1 && e.p2 ? [e.p1, e.p2] : []);
          if (pts.length >= 2) {
            const layer = e.layer || 'A-ANNO-LEDR';
            rawWritePolyline(pts, false, [], layer, e.color || '#ffffff', 'CONTINUOUS', 0.25, e.space);
            
            // Arrowhead at first point
            const p0 = pts[0], p1 = pts[1];
            const adx = p0.x - p1.x, ady = p0.y - p1.y;
            const alen = Math.hypot(adx, ady) || 1;
            const ax = adx / alen, ay = ady / alen;
            const asize = (parseFloat(e.arrowSize) || 10);
            const aL = { x: p0.x - ax * asize - ay * (asize * 0.35), y: p0.y - ay * asize + ax * (asize * 0.35) };
            const aR = { x: p0.x - ax * asize + ay * (asize * 0.35), y: p0.y - ay * asize - ax * (asize * 0.35) };
            rawWritePolyline([p0, aL, aR], true, [], layer, e.color || '#ffffff', 'CONTINUOUS', 0.25, e.space);
            
            // Text at last point
            if (e.text) {
              const lastPt = pts[pts.length - 1];
              rawWriteText({ x: lastPt.x + 5, y: lastPt.y }, String(e.text), parseFloat(e.textHeight) || 12, 0, 'left', layer, e.color || '#ffffff', e.space);
            }
          }
          break;
        }
        case 'ROOM_TAG':
        case 'ROOM':
        case 'TAG': {
          const pos = e.position || e.p1 || { x: 0, y: 0 };
          const roomName = e.name || e.roomName || e.text || 'ROOM';
          const roomArea = e.area !== undefined ? `${Number(e.area).toFixed(1)} m²` : (e.subText || '');
          const layer = e.layer || 'A-AREA-TAGS';
          
          rawWriteText(pos, String(roomName), parseFloat(e.textHeight) || 14, 0, 'center', layer, '#ffffff', e.space);
          if (roomArea) {
            rawWriteText({ x: pos.x, y: pos.y - 18 }, String(roomArea), (parseFloat(e.textHeight) || 14) * 0.75, 0, 'center', layer, '#aaaaaa', e.space);
          }
          if (Array.isArray(e.points) && e.points.length >= 3) {
            rawWritePolyline(e.points, true, [], 'A-AREA', '#444444', 'CONTINUOUS', 0.15, e.space);
          }
          break;
        }
        case 'COLUMN': {
          const pos = e.position || e.p1 || { x: 0, y: 0 };
          const w = parseFloat(e.width) || parseFloat(e.radius) * 2 || 300;
          const h = parseFloat(e.height) || parseFloat(e.radius) * 2 || 300;
          const layer = e.layer || 'S-COLS';
          if (e.shape === 'circle' || e.radius) {
            rawWriteCircle(pos, w / 2, layer, '#00ff00', 'CONTINUOUS', 0.35, e.space);
          } else {
            const cp1 = { x: pos.x - w/2, y: pos.y - h/2 };
            const cp2 = { x: pos.x + w/2, y: pos.y + h/2 };
            rawWritePolyline([cp1, { x: cp2.x, y: cp1.y }, cp2, { x: cp1.x, y: cp2.y }], true, [], layer, '#00ff00', 'CONTINUOUS', 0.35, e.space);
            rawWriteLine(cp1, cp2, layer, '#00ff00', 'CONTINUOUS', 0.18, e.space);
            rawWriteLine({ x: cp1.x, y: cp2.y }, { x: cp2.x, y: cp1.y }, layer, '#00ff00', 'CONTINUOUS', 0.18, e.space);
          }
          break;
        }
        case 'BEAM':
        case 'FOOTING': {
          const pts = e.points || (e.p1 && e.p2 ? [e.p1, { x: e.p2.x, y: e.p1.y }, e.p2, { x: e.p1.x, y: e.p2.y }] : []);
          if (pts.length >= 2) {
            const layer = e.layer || (e.type === 'BEAM' ? 'S-BEAM' : 'S-FOOT');
            rawWritePolyline(pts, true, [], layer, '#00ff00', 'CONTINUOUS', 0.35, e.space);
          }
          break;
        }
        case 'GRIDLINE': {
          const p1 = e.p1 || { x: 0, y: 0 };
          const p2 = e.p2 || { x: 0, y: 1000 };
          const layer = e.layer || 'S-GRID';
          let gridLw = 0.18;
          if (e.lineweight !== undefined && e.lineweight !== null && e.lineweight !== 'ByLayer' && e.lineweight !== '') {
            const parsed = parseFloat(e.lineweight);
            if (!isNaN(parsed)) {
              gridLw = parsed > 2 ? parsed / 100 : parsed;
            }
          }
          const bubbleRad = parseFloat(e.bubbleRadius) || 200;
          const bubblePos = e.bubblePos || 'end';
          const hasStartBubble = (bubblePos === 'start' || bubblePos === 'both');
          const hasEndBubble = (bubblePos === 'end' || bubblePos === 'both');

          let lineStart = { x: p1.x, y: p1.y };
          let lineEnd = { x: p2.x, y: p2.y };
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy);
          if (len > 0.001) {
            const ux = dx / len;
            const uy = dy / len;
            if (hasStartBubble && len > bubbleRad) {
              lineStart.x += ux * bubbleRad;
              lineStart.y += uy * bubbleRad;
            }
            if (hasEndBubble && len > bubbleRad) {
              lineEnd.x -= ux * bubbleRad;
              lineEnd.y -= uy * bubbleRad;
            }
          }
          rawWriteLine(lineStart, lineEnd, layer, e.color || '#ff0000', e.linetype || 'CENTER', gridLw, e.space);
          const tag = e.tag || e.label || '1';
          if (hasEndBubble) {
            rawWriteCircle(p2, bubbleRad, layer, e.color || '#ff0000', 'CONTINUOUS', 0.35, e.space);
            rawWriteText(p2, String(tag), bubbleRad * 0.9, 0, 'center', layer, '#ffffff', e.space);
          }
          if (hasStartBubble) {
            rawWriteCircle(p1, bubbleRad, layer, e.color || '#ff0000', 'CONTINUOUS', 0.35, e.space);
            rawWriteText(p1, String(tag), bubbleRad * 0.9, 0, 'center', layer, '#ffffff', e.space);
          }
          break;
        }
        case 'FLOOR':
        case 'CEILING':
        case 'ROOF': {
          const pts = e.points || (e.p1 && e.p2 ? [e.p1, { x: e.p2.x, y: e.p1.y }, e.p2, { x: e.p1.x, y: e.p2.y }] : []);
          if (pts.length >= 3) {
            const layer = e.layer || (e.type === 'FLOOR' ? 'A-FLOR' : (e.type === 'CEILING' ? 'A-CLNG' : 'A-ROOF'));
            rawWritePolyline(pts, true, [], layer, '#aaaaaa', 'CONTINUOUS', 0.25, e.space);
            if (e.pattern || e.fillPattern || e.filled) {
              rawWriteHatch(pts, e.pattern || e.fillPattern || 'ANSI31', parseFloat(e.scale) || 20.0, parseFloat(e.angle) || 0, '#666666', layer + '-PATT', e.space);
            }
          }
          break;
        }
        case 'STAIR': {
          const pts = e.points || (e.p1 && e.p2 ? [e.p1, { x: e.p2.x, y: e.p1.y }, e.p2, { x: e.p1.x, y: e.p2.y }] : []);
          const layer = e.layer || 'A-FLOR-STRS';
          if (pts.length >= 4) {
            rawWritePolyline(pts, true, [], layer, '#ffffff', 'CONTINUOUS', 0.35, e.space);
            const numTreads = parseInt(e.treads) || 12;
            for (let t = 1; t < numTreads; t++) {
              const frac = t / numTreads;
              const t1 = { x: pts[0].x + (pts[3].x - pts[0].x) * frac, y: pts[0].y + (pts[3].y - pts[0].y) * frac };
              const t2 = { x: pts[1].x + (pts[2].x - pts[1].x) * frac, y: pts[1].y + (pts[2].y - pts[1].y) * frac };
              rawWriteLine(t1, t2, layer, '#aaaaaa', 'CONTINUOUS', 0.18, e.space);
            }
          }
          break;
        }
        case 'SECTION_LINE':
        case 'CALLOUT_TARGET':
        case 'ELEVATION_TARGET':
        case 'LEVEL_MARKER':
        case 'FLOOR_LEVEL_TAG':
        case 'CEILING_LEVEL_TAG':
        case 'BREAK_SYMBOL': {
          const pos = e.position || e.p1 || { x: 0, y: 0 };
          const layer = e.layer || 'A-ANNO-SYMB';
          if (e.type === 'SECTION_LINE' && e.p1 && e.p2) {
            const secLayer = e.layer || 'A-ANNO-SECT';
            const secTag = e.sectionLetter || e.tag || 'A';
            rawWriteLine(e.p1, e.p2, secLayer, '#00ffff', 'PHANTOM', 0.35, e.space);
            rawWriteCircle(e.p1, 200, secLayer, '#00ffff', 'CONTINUOUS', 0.25, e.space);
            rawWriteCircle(e.p2, 200, secLayer, '#00ffff', 'CONTINUOUS', 0.25, e.space);
            rawWriteText(e.p1, secTag, 160, 0, 'center', secLayer, '#ffffff', e.space);
            rawWriteText(e.p2, secTag, 160, 0, 'center', secLayer, '#ffffff', e.space);
          } else if (Array.isArray(e.points) && e.points.length >= 2) {
            rawWritePolyline(e.points, !!e.closed, e.bulges || [], layer, e.color || '#ffffff', 'CONTINUOUS', 0.25, e.space);
          } else if (e.text || e.label || e.tag) {
            rawWriteText(pos, String(e.text || e.label || e.tag), 14, 0, 'left', layer, '#ffffff', e.space);
          }
          break;
        }
        case 'REVCLOUD': {
          const layer = e.layer || 'A-ANNO-REVC';
          const color = e.color || '#f59e0b';
          if (Array.isArray(e.points) && e.points.length >= 2) {
            const pts = e.points;
            const chordLen = e.paperArcLength ? e.paperArcLength * 35 : (e.arcLength || 120);
            const invertSign = e.inverted ? -1 : 1;
            const bulgeVal = 0.70 * invertSign;
            const arcVerts = [];
            const bulges = [];

            for (let i = 0; i < pts.length; i++) {
              const pA = pts[i];
              const pB = pts[(i + 1) % pts.length];
              const dx = pB.x - pA.x, dy = pB.y - pA.y;
              const segLen = Math.hypot(dx, dy);
              if (segLen < 1e-4) continue;
              const numArcs = Math.max(1, Math.round(segLen / chordLen));
              const stepX = dx / numArcs, stepY = dy / numArcs;
              for (let k = 0; k < numArcs; k++) {
                arcVerts.push(new Vec2(pA.x + stepX * k, pA.y + stepY * k));
                bulges.push(bulgeVal);
              }
            }
            if (arcVerts.length >= 2) {
              rawWritePolyline(arcVerts, true, bulges, layer, color, 'CONTINUOUS', 0.35, e.space);
            }

            if (e.showDelta !== false && pts.length > 0) {
              const dPos = e.deltaPosition || (typeof e.getDefaultDeltaPosition === 'function' ? e.getDefaultDeltaPosition() : new Vec2(pts[0].x + 40, pts[0].y + 40));
              const dSize = Math.max(12, (e.paperDeltaSize || 2.2) * 8);
              const cx = dPos.x, cy = dPos.y;
              const triPts = [
                new Vec2(cx, cy + dSize * 1.15),
                new Vec2(cx + dSize, cy - dSize * 0.85),
                new Vec2(cx - dSize, cy - dSize * 0.85)
              ];
              rawWritePolyline(triPts, true, [0, 0, 0], layer, color, 'CONTINUOUS', 0.35, e.space);
              rawWriteText(new Vec2(cx, cy - dSize * 0.1), String(e.revisionNumber ?? '1'), dSize * 0.9, 0, 'center', layer, '#ffffff', e.space);
            }
          }
          break;
        }
        case 'DUCT':
        case 'SPRINKLER_LAYOUT':
        case 'PIPE':
        case 'PIPE_FITTING':
        case 'PANEL_BOARD':
        case 'WIRING_CIRCUIT':
        case 'ELECTRICAL_DEVICE':
        case 'LANDSCAPE':
        case 'LOT_SURVEY':
        case 'NORTH_SYMBOL':
        case 'BEARING_SCHEDULE':
        case 'PRESENTATION_SHAPE':
        case 'GROUP': {
          if (typeof e.getTransformedEntities === 'function') {
            const subEnts = e.getTransformedEntities();
            if (Array.isArray(subEnts)) {
              subEnts.forEach(se => writeEntity(se, spaceOwner, isBlockDef));
            }
          } else if (Array.isArray(e.points) && e.points.length >= 2) {
            rawWritePolyline(e.points, !!e.closed, e.bulges || [], e.layer || '0', e.color || '#ffffff', e.linetype || 'CONTINUOUS', e.lineweight, e.space);
          } else if (e.p1 && e.p2) {
            rawWriteLine(e.p1, e.p2, e.layer || '0', e.color || '#ffffff', e.linetype || 'CONTINUOUS', e.lineweight, e.space);
          }
          break;
        }
        case 'VIEWPORT': {
          common('VIEWPORT');
          pair(100, 'AcDbViewport');
          const p1 = e.p1 || { x: 0, y: 0 };
          const p2 = e.p2 || { x: 100, y: 100 };
          const cx = ((p1.x + p2.x) / 2).toFixed(6);
          const cy = ((p1.y + p2.y) / 2).toFixed(6);
          const width = Math.abs(p2.x - p1.x).toFixed(6);
          const height = Math.abs(p2.y - p1.y).toFixed(6);
          const vc = e.viewCenter || { x: 0, y: 0 };
          pair(10, cx); pair(20, cy); pair(30, '0');
          pair(40, width);
          pair(41, height);
          pair(12, (parseFloat(vc.x) || 0).toFixed(6));
          pair(22, (parseFloat(vc.y) || 0).toFixed(6));
          pair(45, (parseFloat(e.viewScale) || 1).toFixed(6));
          pair(68, '1');
          pair(69, '2');
          break;
        }
        case 'ELLIPSE': {
          common('ELLIPSE');
          pair(100, 'AcDbEllipse');
          const c = e.center || { x: 0, y: 0 };
          pair(10, (parseFloat(c.x) || 0).toFixed(6)); pair(20, (parseFloat(c.y) || 0).toFixed(6)); pair(30, '0');
          const rx = parseFloat(e.rx) || 10, ry = parseFloat(e.ry) || 5;
          const rot = parseFloat(e.rotation) || 0;
          const mx = rx * Math.cos(rot);
          const my = rx * Math.sin(rot);
          pair(11, mx.toFixed(6)); pair(21, my.toFixed(6)); pair(31, '0');
          pair(210, '0'); pair(220, '0'); pair(230, '1');
          const ratio = (rx > 0) ? (ry / rx) : 1;
          pair(40, ratio.toFixed(6));
          pair(41, '0');
          pair(42, (Math.PI * 2).toFixed(6));
          break;
        }
        case 'WIPEOUT': {
          common('WIPEOUT');
          pair(100, 'AcDbWipeout');
          const pts = e.points || [];
          if (pts.length >= 3) {
            pair(90, '0');
            const minX = Math.min(...pts.map(p => p.x));
            const minY = Math.min(...pts.map(p => p.y));
            const maxX = Math.max(...pts.map(p => p.x));
            const maxY = Math.max(...pts.map(p => p.y));
            const w = maxX - minX;
            const h = maxY - minY;
            pair(10, minX.toFixed(6)); pair(20, minY.toFixed(6)); pair(30, '0');
            pair(11, w.toFixed(6)); pair(21, '0'); pair(31, '0');
            pair(12, '0'); pair(22, h.toFixed(6)); pair(32, '0');
            pair(13, w.toFixed(6)); pair(23, h.toFixed(6));
            pair(70, '1');
            pair(71, '2');
            pair(91, pts.length.toString());
            pts.forEach(p => {
              pair(14, (parseFloat(p.x) || 0).toFixed(6));
              pair(24, (parseFloat(p.y) || 0).toFixed(6));
            });
          }
          break;
        }
      }
    };

    sec('BLOCKS');
    const writeBlock = (name, recordHandle, ents) => {
      pair(0,'BLOCK');
      handle(getH());
      owner(recordHandle);
      pair(100, 'AcDbEntity');
      pair(8,'0');
      pair(100, 'AcDbBlockBegin');
      pair(2, name);
      pair(70,'0');
      pair(10,'0'); pair(20,'0'); pair(30,'0');
      pair(3, name);
      pair(1, '');
      
      const blockDefaultOwner = recordHandle;
      if (ents && ents.length > 0) {
        ents.forEach(be => {
          writeEntity(be, blockDefaultOwner, true);
        });
      }
      
      pair(0,'ENDBLK');
      handle(getH());
      owner(recordHandle);
      pair(100, 'AcDbEntity');
      pair(8,'0');
      pair(100, 'AcDbBlockEnd');
    };

    writeBlock('*Model_Space', modelSpaceRecordHandle, []);
    writeBlock('*Paper_Space', paperSpaceRecordHandle, []);
    for (let lk in layoutBlockRecords) {
      writeBlock(`*Paper_Space${layoutBlockRecords[lk].idSuffix}`, layoutBlockRecords[lk].handle, []);
    }

    if (metadata && metadata.blocks) {
      const forEachBlockDef = (block, name) => {
        if (!block) return;
        pair(0,'BLOCK');
        handle(getH());
        owner(block.recordHandle);
        pair(100, 'AcDbEntity');
        pair(8,'0');
        pair(100, 'AcDbBlockBegin');
        pair(2, name);
        pair(70,'0');
        pair(10, (block.basePoint ? block.basePoint.x.toFixed(6) : '0'));
        pair(20, (block.basePoint ? block.basePoint.y.toFixed(6) : '0'));
        pair(30, '0');
        pair(3, name);
        pair(1, '');

        const blockEnts = (block.views && block.views.plan && block.views.plan.length > 0) ? block.views.plan : (block.entities || []);
        if (blockEnts && blockEnts.length > 0) {
          blockEnts.forEach(be => {
            writeEntity(be, block.recordHandle, true);
          });
        }

        pair(0,'ENDBLK');
        handle(getH());
        owner(block.recordHandle);
        pair(100, 'AcDbEntity');
        pair(8,'0');
        pair(100, 'AcDbBlockEnd');
      };
      if (metadata.blocks instanceof Map) {
        metadata.blocks.forEach(forEachBlockDef);
      } else if (typeof metadata.blocks === 'object') {
        for (const [name, block] of Object.entries(metadata.blocks)) {
          forEachBlockDef(block, name);
        }
      }
    }

    endsec();

    sec('ENTITIES');
    entities.forEach(e => {
      writeEntity(e, null, false);
    });
    endsec();

    sec('OBJECTS');
    pair(0,'DICTIONARY');
    handle(getH());
    pair(100,'AcDbDictionary');
    pair(281,'1'); // Hard ownership
    pair(3,'ACAD_LAYOUT'); pair(350, layoutDictHandle);
    
    pair(0,'DICTIONARY');
    handle(layoutDictHandle);
    pair(100,'AcDbDictionary');
    pair(281,'1');
    
    // Model layout dictionary entry
    pair(3,'Model'); pair(350, modelLayoutHandle);
    // Dynamic Layouts dictionary entries
    layoutsArray.forEach(lo => {
      pair(3, lo.name); pair(350, layoutObjectHandles[lo.key]);
    });
    
    // Write Model layout object
    pair(0,'LAYOUT');
    handle(modelLayoutHandle);
    pair(100,'AcDbPlotSettings');
    pair(100,'AcDbLayout');
    pair(1,'Model');
    pair(70,'1'); // Active in model tab
    pair(71,'0'); // Tab order = 0
    pair(10,'0'); pair(20,'0'); // Limits min
    pair(11,'420'); pair(21,'297'); // Limits max
    pair(12,'0'); pair(22,'0'); pair(32,'0'); // Insertion base
    pair(14,'0'); pair(24,'0'); pair(34,'0'); // Extents min
    pair(15,'0'); pair(25,'0'); pair(35,'0'); // Extents max
    pair(146,'0'); // Elevation
    pair(13,'0'); pair(23,'0'); pair(33,'0'); // UCS origin
    pair(16,'1'); pair(26,'0'); pair(36,'0'); // UCS X
    pair(17,'0'); pair(27,'1'); pair(37,'0'); // UCS Y
    pair(76,'0'); // Orthographic UCS type
    pair(330, modelSpaceRecordHandle);
    pair(10,'0'); pair(20,'0');
    pair(11,'0'); pair(21,'0');
    pair(12,'0'); pair(22,'0');
    pair(14,'0'); pair(24,'0');
    pair(15,'0'); pair(25,'0');
    pair(146,'0'); pair(147,'0');
    
    // Write Dynamic Layouts objects
    layoutsArray.forEach((lo, idx) => {
      pair(0,'LAYOUT');
      handle(layoutObjectHandles[lo.key]);
      pair(100,'AcDbPlotSettings');
      pair(100,'AcDbLayout');
      pair(1, lo.name);
      pair(70,'0');
      pair(71, (idx + 1).toString()); // Tab order
      pair(10,'0'); pair(20,'0');
      pair(11, (lo.paperWidth || 297).toString()); pair(21, (lo.paperHeight || 210).toString());
      pair(12,'0'); pair(22,'0'); pair(32,'0');
      pair(14,'0'); pair(24,'0'); pair(34,'0');
      pair(15,'0'); pair(25,'0'); pair(35,'0');
      pair(146,'0');
      pair(13,'0'); pair(23,'0'); pair(33,'0');
      pair(16,'1'); pair(26,'0'); pair(36,'0');
      pair(17,'0'); pair(27,'1'); pair(37,'0');
      pair(76,'0');
      if (lo.key === 'layout1') {
        pair(330, paperSpaceRecordHandle);
      } else if (layoutBlockRecords[lo.key]) {
        pair(330, layoutBlockRecords[lo.key].handle);
      }
      pair(10, '0'); pair(20, '0');
    });
    
    endsec();
    
    if (metadata) {
      const metaCopy = { ...metadata };
      // Serialize full blocks with multi-views and geometry
      if (metadata.blocks) {
        const serializedBlocks = {};
        const forEachBlockMeta = (block, name) => {
          if (!block) return;
          const views = {};
          if (block.views) {
            for (const [vk, ventities] of Object.entries(block.views)) {
              if (Array.isArray(ventities)) {
                views[vk] = ventities.map(e => e.serialize ? e.serialize() : e);
              }
            }
          }
          serializedBlocks[name] = {
            name: block.name || name,
            category: block.category || 'Architecture',
            tags: block.tags || [],
            basePoint: block.basePoint ? { x: block.basePoint.x, y: block.basePoint.y } : { x: 0, y: 0 },
            dimensions: block.dimensions || null,
            entities: (block.entities || []).map(e => e.serialize ? e.serialize() : e),
            views: views,
            isCustom: !!block.isCustom,
            attributes: block.attributes || [],
            stretchParameters: block.stretchParameters || [],
            visibilityStates: block.visibilityStates || [],
            hasFlip: !!block.hasFlip
          };
        };
        if (metadata.blocks instanceof Map) {
          metadata.blocks.forEach(forEachBlockMeta);
        } else if (typeof metadata.blocks === 'object') {
          for (const [name, block] of Object.entries(metadata.blocks)) {
            forEachBlockMeta(block, name);
          }
        }
        metaCopy.blocks = serializedBlocks;
      }

      if (metadata.xrefs) {
        const xrefsObj = {};
        if (metadata.xrefs instanceof Map) {
          metadata.xrefs.forEach((v, k) => { xrefsObj[k] = v; });
        } else if (typeof metadata.xrefs === 'object') {
          Object.assign(xrefsObj, metadata.xrefs);
        }
        metaCopy.xrefs = xrefsObj;
      }

      // Serialize extended layer properties not covered by standard DXF LAYER table
      // (vpColor, description, discipline, plot) so they survive save/load
      const layerExtended = {};
      layers.forEach((l, name) => {
        layerExtended[name] = {
          color: l.color,
          vpColor: l.vpColor || l.color,
          linetype: l.linetype,
          lineweight: l.lineweight,
          visible: l.visible !== false,
          locked: !!l.locked,
          frozen: !!l.frozen,
          plot: l.plot !== false,
          description: l.description || '',
          discipline: l.discipline || 'Architectural'
        };
      });
      // Collect and serialize custom studio & parametric entities (Schedules, Moodboard, MEP, Rebar)
      const customEntities = [];
      const customTypes = new Set([
        'MOODBOARD', 'INTERIOR_SCHEDULE', 'STRUCTURAL_SCHEDULE', 'DOOR_WINDOW_SCHEDULE',
        'DRAWING_INDEX', 'PARAMETRIC_BEAM', 'PARAMETRIC_FOOTING', 'TRUSS', 'REBAR_SECTION',
        'DUCT', 'SPRINKLER_LAYOUT', 'PIPE', 'PIPE_FITTING', 'PANEL_BOARD', 'WIRING_CIRCUIT',
        'ELECTRICAL_DEVICE', 'WALL', 'PARAMETRIC_WALL', 'PARAMETRIC_OPENING', 'OPENING', 'DOOR', 'WINDOW',
        'PARAMETRIC_STAIR', 'STAIR', 'FLOOR', 'CEILING', 'ROOF', 'TITLE_BLOCK', 'TITLEBLOCK', 'IMAGE', 'LEADER',
        'LOT_SURVEY', 'NORTH_SYMBOL', 'ELEVATION_TARGET', 'CALLOUT_TARGET', 'CALLOUT',
        'INTERIOR_ELEVATION', 'INTERIOR_ELEVATION_TARGET', 'ELEVATION_MARKER', 'LEVEL_MARKER', 'FLOOR_LEVEL_TAG',
        'FLOOR_LEVEL', 'CEILING_LEVEL_TAG', 'CEILING_LEVEL', 'SECTION_LINE', 'REVCLOUD',
        'REVISION_CLOUD', 'BREAK_SYMBOL', 'BREAKLINE', 'LANDSCAPE', 'TAG', 'ROOM', 'ROOM_TAG',
        'COLUMN', 'GRIDLINE', 'PRESENTATION_SHAPE', 'GROUP', 'VIEWPORT', 'DIMENSION',
        'XLINE', 'RAY', 'TEXT', 'MTEXT'
      ]);

      const standardDxfTypes = new Set([
        'LINE', 'CIRCLE', 'ARC', 'POLYLINE', 'LWPOLYLINE', 'RECTANGLE', 'POLYGON',
        'ELLIPSE', 'SPLINE', 'POINT', 'INSERT', 'XLINE', 'RAY', 'WIPEOUT',
        'HATCH', 'DIMENSION', 'VIEWPORT'
      ]);

      entities.forEach(e => {
        if (!e) return;
        if (customTypes.has(e.type) || (typeof e.serialize === 'function' && !standardDxfTypes.has(e.type))) {
          try {
            const ser = (typeof e.serialize === 'function') ? e.serialize() : e;
            if (ser) {
              customEntities.push(ser);
            }
          } catch (err) {
            console.warn('Error serializing custom entity:', e.type, err);
          }
        }
      });
      metaCopy.customEntities = customEntities;

      // Strip bulky dataUrl strings from DXF comment 999 to avoid comment length overflows
      if (Array.isArray(metaCopy.projectMedia)) {
        metaCopy.projectMedia = metaCopy.projectMedia.map(m => {
          if (!m) return m;
          const { dataUrl, ...cleanItem } = m;
          return cleanItem;
        });
      }

      metaCopy.layerExtended = layerExtended;
      metaCopy.dxfEntityProps = dxfEntityProps;
      pair(999, JSON.stringify({ plinth_metadata: metaCopy }));
    }
    
    pair(0,'EOF');
    return dxf;
  }
}