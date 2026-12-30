import type {
  BoardDocument,
  CanvasElement,
  ElementType,
  StylePreset,
} from '../types';
import {DEFAULT_LIGHT_INK} from './constants';
import {measureTextBounds} from './geometry';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `el_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2147483647) + 1;
}

export function createElement(
  type: ElementType,
  x: number,
  y: number,
  preset: StylePreset,
  overrides: Partial<CanvasElement> = {}
): CanvasElement {
  return {
    id: createId(),
    type,
    x,
    y,
    width: 0,
    height: 0,
    angle: 0,
    strokeColor: preset.strokeColor,
    backgroundColor: preset.backgroundColor,
    fillStyle: preset.fillStyle,
    strokeWidth: preset.strokeWidth,
    strokeStyle: preset.strokeStyle,
    roughness: preset.roughness,
    opacity: preset.opacity,
    roundness: preset.roundness,
    seed: randomSeed(),
    updatedAt: Date.now(),
    ...overrides,
  };
}

export function createStarterBoard(): BoardDocument {
  const frameId = 'frame-welcome-1';
  const frame: CanvasElement = {
    id: frameId,
    type: 'frame',
    name: '01 · Welcome Lesson',
    x: -480,
    y: -270,
    width: 960,
    height: 540,
    angle: 0,
    strokeColor: '#64748B',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: 0,
    seed: 101,
  };

  const titleText = 'How to Teach Clearly on ChalkFlow';
  const titleSize = measureTextBounds(titleText, 38, 'hand');

  const titleEl: CanvasElement = {
    id: 'welcome-title',
    type: 'text',
    x: -titleSize.width / 2,
    y: -212,
    width: titleSize.width,
    height: titleSize.height,
    angle: 0,
    strokeColor: DEFAULT_LIGHT_INK,
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    roundness: 0,
    seed: 102,
    text: titleText,
    fontFamily: 'hand',
    fontSize: 38,
    textAlign: 'center',
    frameId,
  };

  const subtitleText = '16:9 YouTube Frame · 100% Offline · Free Forever';
  const subtitleSize = measureTextBounds(subtitleText, 16, 'sans');
  const subtitleEl: CanvasElement = {
    id: 'welcome-subtitle',
    type: 'text',
    x: -subtitleSize.width / 2,
    y: -158,
    width: subtitleSize.width,
    height: subtitleSize.height,
    angle: 0,
    strokeColor: '#64748B',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: 0,
    seed: 103,
    text: subtitleText,
    fontFamily: 'sans',
    fontSize: 16,
    textAlign: 'center',
    frameId,
  };

  const box1: CanvasElement = {
    id: 'welcome-box-1',
    type: 'rectangle',
    x: -380,
    y: -70,
    width: 210,
    height: 118,
    angle: 0,
    strokeColor: '#4F46E5',
    backgroundColor: '#E0E7FF',
    fillStyle: 'hachure',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1.1,
    opacity: 100,
    roundness: 1,
    seed: 201,
    frameId,
  };

  const box1Label: CanvasElement = {
    id: 'welcome-box-1-text',
    type: 'text',
    x: -342,
    y: -36,
    width: 136,
    height: 52,
    angle: 0,
    strokeColor: DEFAULT_LIGHT_INK,
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: 0,
    seed: 202,
    text: '1. Sketch Ideas\n(R / O / D / P)',
    fontFamily: 'hand',
    fontSize: 22,
    textAlign: 'center',
    frameId,
  };

  const box2: CanvasElement = {
    id: 'welcome-box-2',
    type: 'diamond',
    x: -102,
    y: -96,
    width: 204,
    height: 170,
    angle: 0,
    strokeColor: '#D97706',
    backgroundColor: '#FEF3C7',
    fillStyle: 'hachure',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1.1,
    opacity: 100,
    roundness: 1,
    seed: 203,
    frameId,
  };

  const box2Label: CanvasElement = {
    id: 'welcome-box-2-text',
    type: 'text',
    x: -60,
    y: -36,
    width: 120,
    height: 52,
    angle: 0,
    strokeColor: DEFAULT_LIGHT_INK,
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: 0,
    seed: 204,
    text: '2. Highlight\nLaser (K)',
    fontFamily: 'hand',
    fontSize: 22,
    textAlign: 'center',
    frameId,
  };

  const box3: CanvasElement = {
    id: 'welcome-box-3',
    type: 'ellipse',
    x: 170,
    y: -70,
    width: 210,
    height: 118,
    angle: 0,
    strokeColor: '#059669',
    backgroundColor: '#D1FAE5',
    fillStyle: 'hachure',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1.1,
    opacity: 100,
    roundness: 1,
    seed: 205,
    frameId,
  };

  const box3Label: CanvasElement = {
    id: 'welcome-box-3-text',
    type: 'text',
    x: 206,
    y: -36,
    width: 138,
    height: 52,
    angle: 0,
    strokeColor: DEFAULT_LIGHT_INK,
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: 0,
    seed: 206,
    text: '3. Record & Save\nPNG / SVG / JSON',
    fontFamily: 'hand',
    fontSize: 22,
    textAlign: 'center',
    frameId,
  };

  const arrow1: CanvasElement = {
    id: 'welcome-arrow-1',
    type: 'arrow',
    x: -170,
    y: -11,
    width: 68,
    height: 0.1,
    angle: 0,
    strokeColor: DEFAULT_LIGHT_INK,
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    roundness: 0,
    seed: 301,
    points: [
      {x: 0, y: 0},
      {x: 68, y: 0},
    ],
    startArrowhead: 'none',
    endArrowhead: 'arrow',
    startBinding: {elementId: 'welcome-box-1', anchorX: 1, anchorY: 0.5},
    endBinding: {elementId: 'welcome-box-2', anchorX: 0, anchorY: 0.5},
    frameId,
  };

  const arrow2: CanvasElement = {
    id: 'welcome-arrow-2',
    type: 'arrow',
    x: 102,
    y: -11,
    width: 68,
    height: 0.1,
    angle: 0,
    strokeColor: DEFAULT_LIGHT_INK,
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    roundness: 0,
    seed: 302,
    points: [
      {x: 0, y: 0},
      {x: 68, y: 0},
    ],
    startArrowhead: 'none',
    endArrowhead: 'arrow',
    startBinding: {elementId: 'welcome-box-2', anchorX: 1, anchorY: 0.5},
    endBinding: {elementId: 'welcome-box-3', anchorX: 0, anchorY: 0.5},
    frameId,
  };

  const tipText = 'Try switching to Dark Chalkboard (top right) or press K for the Laser Pointer.';
  const tipSize = measureTextBounds(tipText, 20, 'hand');
  const tipEl: CanvasElement = {
    id: 'welcome-tip',
    type: 'text',
    x: -tipSize.width / 2,
    y: 146,
    width: tipSize.width,
    height: tipSize.height,
    angle: 0,
    strokeColor: '#0284C7',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: 0,
    seed: 401,
    text: tipText,
    fontFamily: 'hand',
    fontSize: 20,
    textAlign: 'center',
    frameId,
  };

  const underline: CanvasElement = {
    id: 'welcome-underline',
    type: 'line',
    x: -240,
    y: 184,
    width: 480,
    height: 2,
    angle: 0,
    strokeColor: '#0284C7',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1.5,
    opacity: 70,
    roundness: 0,
    seed: 402,
    points: [
      {x: 0, y: 0},
      {x: 480, y: 0},
    ],
    frameId,
  };

  const frame2: CanvasElement = {
    id: 'frame-welcome-2',
    type: 'frame',
    name: '02 · Scratchpad',
    x: 620,
    y: -270,
    width: 960,
    height: 540,
    angle: 0,
    strokeColor: '#64748B',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: 0,
    seed: 501,
  };

  const frame2Heading = 'Slide 2: Blank Teaching Space';
  const f2Size = measureTextBounds(frame2Heading, 32, 'hand');
  const frame2Title: CanvasElement = {
    id: 'welcome-f2-title',
    type: 'text',
    x: 620 + (960 - f2Size.width) / 2,
    y: -200,
    width: f2Size.width,
    height: f2Size.height,
    angle: 0,
    strokeColor: DEFAULT_LIGHT_INK,
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 85,
    roundness: 0,
    seed: 502,
    text: frame2Heading,
    fontFamily: 'hand',
    fontSize: 32,
    textAlign: 'center',
    frameId: 'frame-welcome-2',
  };

  const f2Note = 'Press the arrows at the bottom right to smoothly fly between frames during recording.';
  const f2NoteSize = measureTextBounds(f2Note, 18, 'sans');
  const frame2Note: CanvasElement = {
    id: 'welcome-f2-note',
    type: 'text',
    x: 620 + (960 - f2NoteSize.width) / 2,
    y: -146,
    width: f2NoteSize.width,
    height: f2NoteSize.height,
    angle: 0,
    strokeColor: '#64748B',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    strokeStyle: 'solid',
    roughness: 0,
    opacity: 100,
    roundness: 0,
    seed: 503,
    text: f2Note,
    fontFamily: 'sans',
    fontSize: 18,
    textAlign: 'center',
    frameId: 'frame-welcome-2',
  };

  return {
    id: 'board-welcome',
    title: 'Welcome Lesson',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    camera: {scrollX: 0, scrollY: 0, zoom: 1},
    gridMode: 'dot',
    elements: [
      frame,
      frame2,
      box1,
      box1Label,
      box2,
      box2Label,
      box3,
      box3Label,
      arrow1,
      arrow2,
      titleEl,
      subtitleEl,
      tipEl,
      underline,
      frame2Title,
      frame2Note,
    ],
  };
}

export function createBlankBoard(title = 'Untitled Board'): BoardDocument {
  return {
    id: createId(),
    title,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    camera: {scrollX: 0, scrollY: 0, zoom: 1},
    gridMode: 'dot',
    elements: [],
  };
}

/**
 * Normalizes both native `.chalkflow.json` files and imported `.excalidraw` JSON files
 * into ChalkFlow Studio's internal CanvasElement array.
 */
export function parseImportedBoardJSON(rawText: string): {
  title?: string;
  elements: CanvasElement[];
  gridMode?: BoardDocument['gridMode'];
} {
  const data = JSON.parse(rawText);
  const rawElements: any[] = Array.isArray(data?.elements) ? data.elements : [];

  const elements: CanvasElement[] = [];
  for (const r of rawElements) {
    if (!r || r.isDeleted) continue;
    const mappedType: ElementType | null =
      r.type === 'rectangle' ||
      r.type === 'diamond' ||
      r.type === 'ellipse' ||
      r.type === 'line' ||
      r.type === 'arrow' ||
      r.type === 'freedraw' ||
      r.type === 'text' ||
      r.type === 'frame'
        ? r.type
        : null;
    if (!mappedType) continue;

    // Normalize Excalidraw tuple points [[x,y], ...] or ChalkFlow {x,y}[]
    const points = Array.isArray(r.points)
      ? r.points.map((pt: any) =>
          Array.isArray(pt)
            ? {x: Number(pt[0]) || 0, y: Number(pt[1]) || 0, pressure: pt[2]}
            : {x: Number(pt?.x) || 0, y: Number(pt?.y) || 0, pressure: pt?.pressure}
        )
      : undefined;

    const fontMap = (ff: any): CanvasElement['fontFamily'] => {
      if (ff === 'hand' || ff === 'sans' || ff === 'mono') return ff;
      if (ff === 2) return 'sans';
      if (ff === 3) return 'mono';
      return 'hand';
    };

    const el: CanvasElement = {
      id: typeof r.id === 'string' ? r.id : createId(),
      type: mappedType,
      x: Number(r.x) || 0,
      y: Number(r.y) || 0,
      width: Number(r.width) || 0,
      height: Number(r.height) || 0,
      angle: Number(r.angle) || 0,
      strokeColor: typeof r.strokeColor === 'string' ? r.strokeColor : DEFAULT_LIGHT_INK,
      backgroundColor: typeof r.backgroundColor === 'string' ? r.backgroundColor : 'transparent',
      fillStyle:
        r.fillStyle === 'solid' || r.fillStyle === 'cross-hatch' || r.fillStyle === 'hachure'
          ? r.fillStyle
          : 'hachure',
      strokeWidth: Number(r.strokeWidth) || 2,
      strokeStyle:
        r.strokeStyle === 'dashed' || r.strokeStyle === 'dotted' || r.strokeStyle === 'solid'
          ? r.strokeStyle
          : 'solid',
      roughness: typeof r.roughness === 'number' ? r.roughness : 1,
      opacity: typeof r.opacity === 'number' ? r.opacity : 100,
      roundness: typeof r.roundness === 'number' ? r.roundness : r.roundness ? 1 : 0,
      seed: typeof r.seed === 'number' ? r.seed : randomSeed(),
      locked: Boolean(r.locked),
      points,
      startArrowhead: r.startArrowhead ?? 'none',
      endArrowhead: r.endArrowhead ?? (mappedType === 'arrow' ? 'arrow' : 'none'),
      startBinding: r.startBinding?.anchorX !== undefined ? r.startBinding : null,
      endBinding: r.endBinding?.anchorX !== undefined ? r.endBinding : null,
      text: typeof r.text === 'string' ? r.text : undefined,
      fontFamily: mappedType === 'text' ? fontMap(r.fontFamily) : undefined,
      fontSize: typeof r.fontSize === 'number' ? r.fontSize : 24,
      textAlign:
        r.textAlign === 'center' || r.textAlign === 'right' || r.textAlign === 'left'
          ? r.textAlign
          : 'left',
      name: typeof r.name === 'string' ? r.name : undefined,
      frameId: typeof r.frameId === 'string' ? r.frameId : null,
    };

    elements.push(el);
  }

  return {
    title: typeof data?.title === 'string' ? data.title : undefined,
    gridMode:
      data?.gridMode === 'none' ||
      data?.gridMode === 'dot' ||
      data?.gridMode === 'line' ||
      data?.gridMode === 'chalk'
        ? data.gridMode
        : undefined,
    elements,
  };
}

export function serializeBoardJSON(board: BoardDocument): string {
  return JSON.stringify(
    {
      type: 'chalkflow',
      version: 1,
      source: 'ChalkFlow Studio',
      title: board.title,
      gridMode: board.gridMode,
      elements: board.elements.map((el) => ({
        ...el,
        isDeleted: false,
      })),
    },
    null,
    2
  );
}
