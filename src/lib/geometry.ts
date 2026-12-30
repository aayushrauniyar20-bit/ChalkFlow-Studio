import type {
  Binding,
  Bounds,
  Camera,
  CanvasElement,
  HandlePosition,
  Point,
} from '../types';
import {FONT_STACKS} from './constants';

export function screenToWorld(sx: number, sy: number, camera: Camera): Point {
  return {
    x: sx / camera.zoom - camera.scrollX,
    y: sy / camera.zoom - camera.scrollY,
  };
}

export function worldToScreen(wx: number, wy: number, camera: Camera): Point {
  return {
    x: (wx + camera.scrollX) * camera.zoom,
    y: (wy + camera.scrollY) * camera.zoom,
  };
}

export function normalizeRect(
  x: number,
  y: number,
  w: number,
  h: number
): {x: number; y: number; width: number; height: number} {
  return {
    x: w < 0 ? x + w : x,
    y: h < 0 ? y + h : y,
    width: Math.abs(w),
    height: Math.abs(h),
  };
}

export function rotatePoint(
  px: number,
  py: number,
  cx: number,
  cy: number,
  angle: number
): Point {
  if (!angle) return {x: px, y: py};
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

let measureCtx: CanvasRenderingContext2D | null = null;
function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCtx) {
    const canvas = document.createElement('canvas');
    measureCtx = canvas.getContext('2d');
  }
  return measureCtx;
}

export function measureTextBounds(
  text: string,
  fontSize: number,
  fontFamily: CanvasElement['fontFamily'] = 'hand'
): {width: number; height: number} {
  const lines = (text || ' ').split('\n');
  const lineHeight = fontSize * 1.25;
  const ctx = getMeasureContext();
  if (!ctx) {
    const longest = Math.max(...lines.map((l) => l.length), 1);
    return {
      width: Math.max(longest * fontSize * 0.56, 20),
      height: Math.max(lines.length * lineHeight, lineHeight),
    };
  }
  ctx.font = `${fontSize}px ${FONT_STACKS[fontFamily]}`;
  let maxW = 20;
  for (const line of lines) {
    const metrics = ctx.measureText(line || ' ');
    maxW = Math.max(maxW, metrics.width);
  }
  return {
    width: Math.ceil(maxW) + 4,
    height: Math.ceil(lines.length * lineHeight),
  };
}

export function getElementBounds(el: CanvasElement): Bounds {
  if ((el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') && el.points?.length) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of el.points) {
      const px = el.x + p.x;
      const py = el.y + p.y;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    const width = Math.max(maxX - minX, 0.001);
    const height = Math.max(maxY - minY, 0.001);
    return {
      x: minX,
      y: minY,
      width,
      height,
      minX,
      minY,
      maxX,
      maxY,
      cx: minX + width / 2,
      cy: minY + height / 2,
    };
  }

  const norm = normalizeRect(el.x, el.y, el.width, el.height);
  return {
    ...norm,
    minX: norm.x,
    minY: norm.y,
    maxX: norm.x + norm.width,
    maxY: norm.y + norm.height,
    cx: norm.x + norm.width / 2,
    cy: norm.y + norm.height / 2,
  };
}

export function getCommonBounds(elements: CanvasElement[]): Bounds | null {
  if (!elements.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const b = getElementBounds(el);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  const width = maxX - minX;
  const height = maxY - minY;
  return {
    x: minX,
    y: minY,
    width,
    height,
    minX,
    minY,
    maxX,
    maxY,
    cx: minX + width / 2,
    cy: minY + height / 2,
  };
}

export function isElementInViewport(
  el: CanvasElement,
  camera: Camera,
  viewWidth: number,
  viewHeight: number,
  margin = 80
): boolean {
  const b = getElementBounds(el);
  const topLeft = screenToWorld(-margin, -margin, camera);
  const bottomRight = screenToWorld(viewWidth + margin, viewHeight + margin, camera);
  return (
    b.maxX >= topLeft.x &&
    b.minX <= bottomRight.x &&
    b.maxY >= topLeft.y &&
    b.minY <= bottomRight.y
  );
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function hitTestElement(
  el: CanvasElement,
  worldPoint: Point,
  tolerance = 8
): boolean {
  const b = getElementBounds(el);

  // Transform test point into element's unrotated local space
  const p = el.angle
    ? rotatePoint(worldPoint.x, worldPoint.y, b.cx, b.cy, -el.angle)
    : worldPoint;

  if (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') {
    const pts = el.points ?? [];
    if (pts.length === 0) return false;
    if (pts.length === 1) {
      return Math.hypot(p.x - (el.x + pts[0].x), p.y - (el.y + pts[0].y)) <= tolerance;
    }
    const extra = Math.max(tolerance, el.strokeWidth * 1.5);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = {x: el.x + pts[i].x, y: el.y + pts[i].y};
      const c = {x: el.x + pts[i + 1].x, y: el.y + pts[i + 1].y};
      if (distanceToSegment(p, a, c) <= extra) return true;
    }
    return false;
  }

  if (el.type === 'text') {
    return (
      p.x >= b.minX - tolerance &&
      p.x <= b.maxX + tolerance &&
      p.y >= b.minY - tolerance &&
      p.y <= b.maxY + tolerance
    );
  }

  if (el.type === 'frame') {
    // Hit frame border or label strip above top-left
    const labelHit =
      p.x >= b.minX &&
      p.x <= b.minX + Math.min(b.width, 220) &&
      p.y >= b.minY - 30 &&
      p.y <= b.minY + 4;
    if (labelHit) return true;
    const onLeft = Math.abs(p.x - b.minX) <= tolerance && p.y >= b.minY - tolerance && p.y <= b.maxY + tolerance;
    const onRight = Math.abs(p.x - b.maxX) <= tolerance && p.y >= b.minY - tolerance && p.y <= b.maxY + tolerance;
    const onTop = Math.abs(p.y - b.minY) <= tolerance && p.x >= b.minX - tolerance && p.x <= b.maxX + tolerance;
    const onBottom = Math.abs(p.y - b.maxY) <= tolerance && p.x >= b.minX - tolerance && p.x <= b.maxX + tolerance;
    return onLeft || onRight || onTop || onBottom;
  }

  const hasFill = el.backgroundColor && el.backgroundColor !== 'transparent';

  if (el.type === 'rectangle') {
    const inside =
      p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY;
    if (hasFill && inside) return true;
    const onOuter =
      p.x >= b.minX - tolerance &&
      p.x <= b.maxX + tolerance &&
      p.y >= b.minY - tolerance &&
      p.y <= b.maxY + tolerance;
    const onInner =
      p.x > b.minX + tolerance &&
      p.x < b.maxX - tolerance &&
      p.y > b.minY + tolerance &&
      p.y < b.maxY - tolerance;
    return onOuter && !onInner;
  }

  if (el.type === 'ellipse') {
    const rx = Math.max(b.width / 2, 1);
    const ry = Math.max(b.height / 2, 1);
    const nx = (p.x - b.cx) / rx;
    const ny = (p.y - b.cy) / ry;
    const d = Math.hypot(nx, ny);
    if (hasFill && d <= 1.02) return true;
    const normTol = tolerance / Math.min(rx, ry);
    return Math.abs(d - 1) <= Math.max(normTol, 0.08);
  }

  if (el.type === 'diamond') {
    const rx = Math.max(b.width / 2, 1);
    const ry = Math.max(b.height / 2, 1);
    const d = Math.abs(p.x - b.cx) / rx + Math.abs(p.y - b.cy) / ry;
    if (hasFill && d <= 1.02) return true;
    const normTol = tolerance / Math.min(rx, ry);
    return Math.abs(d - 1) <= Math.max(normTol, 0.1);
  }

  return false;
}

export function getHandlePositions(
  el: CanvasElement,
  zoom: number
): Record<HandlePosition, Point> | Partial<Record<HandlePosition, Point>> {
  if ((el.type === 'line' || el.type === 'arrow') && el.points && el.points.length >= 2) {
    const first = el.points[0];
    const last = el.points[el.points.length - 1];
    return {
      start: {x: el.x + first.x, y: el.y + first.y},
      end: {x: el.x + last.x, y: el.y + last.y},
    };
  }
  const b = getElementBounds(el);
  const pad = 6 / zoom;
  const x1 = b.minX - pad;
  const y1 = b.minY - pad;
  const x2 = b.maxX + pad;
  const y2 = b.maxY + pad;
  const cx = b.cx;
  const cy = b.cy;
  const rotOffset = 26 / zoom;

  const raw: Record<Exclude<HandlePosition, 'start' | 'end'>, Point> = {
    nw: {x: x1, y: y1},
    n: {x: cx, y: y1},
    ne: {x: x2, y: y1},
    e: {x: x2, y: cy},
    se: {x: x2, y: y2},
    s: {x: cx, y: y2},
    sw: {x: x1, y: y2},
    w: {x: x1, y: cy},
    rotate: {x: cx, y: y1 - rotOffset},
  };

  if (!el.angle) return raw;
  const rotated: Partial<Record<HandlePosition, Point>> = {};
  (Object.keys(raw) as Array<keyof typeof raw>).forEach((k) => {
    rotated[k] = rotatePoint(raw[k].x, raw[k].y, cx, cy, el.angle);
  });
  return rotated;
}

export function hitTestHandle(
  el: CanvasElement,
  worldPoint: Point,
  zoom: number
): HandlePosition | null {
  const handles = getHandlePositions(el, zoom);
  const hitRadius = 9 / zoom;
  for (const key of Object.keys(handles) as HandlePosition[]) {
    const pt = handles[key];
    if (!pt) continue;
    if (Math.hypot(worldPoint.x - pt.x, worldPoint.y - pt.y) <= hitRadius) {
      return key;
    }
  }
  return null;
}

export function getBindingWorldPoint(
  elements: CanvasElement[],
  binding: Binding
): Point | null {
  const target = elements.find((e) => e.id === binding.elementId);
  if (!target) return null;
  const b = getElementBounds(target);
  const px = b.minX + binding.anchorX * b.width;
  const py = b.minY + binding.anchorY * b.height;
  return rotatePoint(px, py, b.cx, b.cy, target.angle);
}

export function findSnapTarget(
  elements: CanvasElement[],
  worldPoint: Point,
  excludeIds: Set<string>,
  threshold = 22
): {binding: Binding; snappedPoint: Point; elementId: string} | null {
  let best: {binding: Binding; snappedPoint: Point; elementId: string; dist: number} | null = null;

  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (excludeIds.has(el.id)) continue;
    if (el.type !== 'rectangle' && el.type !== 'diamond' && el.type !== 'ellipse') continue;

    const b = getElementBounds(el);
    const anchors: Array<{ax: number; ay: number}> = [
      {ax: 0.5, ay: 0},
      {ax: 1, ay: 0.5},
      {ax: 0.5, ay: 1},
      {ax: 0, ay: 0.5},
    ];
    for (const a of anchors) {
      const wp = rotatePoint(
        b.minX + a.ax * b.width,
        b.minY + a.ay * b.height,
        b.cx,
        b.cy,
        el.angle
      );
      const dist = Math.hypot(worldPoint.x - wp.x, worldPoint.y - wp.y);
      if (dist <= threshold && (!best || dist < best.dist)) {
        best = {
          binding: {elementId: el.id, anchorX: a.ax, anchorY: a.ay},
          snappedPoint: wp,
          elementId: el.id,
          dist,
        };
      }
    }
  }

  return best
    ? {binding: best.binding, snappedPoint: best.snappedPoint, elementId: best.elementId}
    : null;
}

export function updateBoundArrows(
  elements: CanvasElement[],
  movedIds: Set<string>
): CanvasElement[] {
  return elements.map((el) => {
    if ((el.type !== 'arrow' && el.type !== 'line') || !el.points || el.points.length < 2) {
      return el;
    }
    const updateStart = el.startBinding && movedIds.has(el.startBinding.elementId);
    const updateEnd = el.endBinding && movedIds.has(el.endBinding.elementId);
    if (!updateStart && !updateEnd) return el;

    const pts = el.points.map((p) => ({x: el.x + p.x, y: el.y + p.y}));
    if (updateStart && el.startBinding) {
      const sp = getBindingWorldPoint(elements, el.startBinding);
      if (sp) pts[0] = sp;
    }
    if (updateEnd && el.endBinding) {
      const ep = getBindingWorldPoint(elements, el.endBinding);
      if (ep) pts[pts.length - 1] = ep;
    }

    const origin = pts[0];
    const rel = pts.map((p) => ({x: p.x - origin.x, y: p.y - origin.y}));
    const bounds = getElementBounds({...el, x: origin.x, y: origin.y, points: rel});
    return {
      ...el,
      x: origin.x,
      y: origin.y,
      width: bounds.width,
      height: bounds.height,
      points: rel,
    };
  });
}

export function rectIntersectsBounds(rect: Bounds, target: Bounds): boolean {
  return (
    rect.minX <= target.maxX &&
    rect.maxX >= target.minX &&
    rect.minY <= target.maxY &&
    rect.maxY >= target.minY
  );
}

export function getElementsInsideFrame(
  elements: CanvasElement[],
  frame: CanvasElement
): CanvasElement[] {
  const fb = getElementBounds(frame);
  return elements.filter((el) => {
    if (el.id === frame.id || el.type === 'frame') return false;
    const eb = getElementBounds(el);
    return eb.cx >= fb.minX && eb.cx <= fb.maxX && eb.cy >= fb.minY && eb.cy <= fb.maxY;
  });
}

function extractSequenceNumber(name?: string): number | null {
  if (!name) return null;
  const trimmed = name.trim();
  // Match leading numbers like "01 · Intro", "2. Concepts", "3 - Summary"
  const leading = trimmed.match(/^(\d+)\s*[·.\-:/)]/);
  if (leading) return parseInt(leading[1], 10);
  // Match "Slide 2", "Page 3", "Frame 4"
  const labeled = trimmed.match(/^(?:slide|page|frame|part)\s*(\d+)\b/i);
  if (labeled) return parseInt(labeled[1], 10);
  // Match bare numeric name "1", "02"
  const bare = trimmed.match(/^(\d+)$/);
  if (bare) return parseInt(bare[1], 10);
  return null;
}

/**
 * Sequences frames into a clean, predictable presentation & PDF page order:
 * 1. Explicit numeric prefixes/labels (e.g. "01 · Intro", "Slide 2") come first, sorted numerically.
 * 2. Remaining frames follow natural reading order (top-to-bottom rows, left-to-right within a row).
 */
export function sortFramesInSequence(frames: CanvasElement[]): CanvasElement[] {
  return [...frames].sort((a, b) => {
    const numA = extractSequenceNumber(a.name);
    const numB = extractSequenceNumber(b.name);

    if (numA !== null && numB !== null && numA !== numB) {
      return numA - numB;
    }
    if (numA !== null && numB === null) return -1;
    if (numA === null && numB !== null) return 1;

    const ba = getElementBounds(a);
    const bb = getElementBounds(b);
    const rowThreshold = Math.min(ba.height, bb.height) * 0.45;
    if (Math.abs(ba.minY - bb.minY) > Math.max(40, rowThreshold)) {
      return ba.minY - bb.minY;
    }
    return ba.minX - bb.minX;
  });
}
