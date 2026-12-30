import getStroke from 'perfect-freehand';
import rough from 'roughjs';
import type {Options} from 'roughjs/bin/core';
import type {RoughCanvas} from 'roughjs/bin/canvas';
import type {
  Arrowhead,
  Camera,
  CanvasElement,
  GridMode,
  LaserPoint,
  Point,
  ThemeMode,
} from '../types';
import {
  FONT_STACKS,
  LASER_LIFETIME_MS,
  getCanvasBackground,
  resolveFillColor,
  resolveStrokeColor,
} from './constants';
import {
  getElementBounds,
  getHandlePositions,
  isElementInViewport,
  normalizeRect,
} from './geometry';

export function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return '';
  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ['M', ...stroke[0], 'Q'] as (string | number)[]
  );
  d.push('Z');
  return d.join(' ');
}

function getLineDash(style: CanvasElement['strokeStyle'], width: number): number[] {
  if (style === 'dashed') return [Math.max(8, width * 4), Math.max(6, width * 2.5)];
  if (style === 'dotted') return [Math.max(1.5, width * 0.7), Math.max(5, width * 2.5)];
  return [];
}

function buildRoughOptions(el: CanvasElement, theme: ThemeMode): Options {
  const stroke = resolveStrokeColor(el.strokeColor, theme);
  const fill = resolveFillColor(el.backgroundColor, theme);
  const opts: Options = {
    seed: el.seed,
    stroke,
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
    bowing: el.roughness > 0 ? 1 : 0,
    strokeLineDash: getLineDash(el.strokeStyle, el.strokeWidth),
    fillStyle: el.fillStyle === 'solid' ? 'solid' : el.fillStyle === 'cross-hatch' ? 'cross-hatch' : 'hachure',
    fillWeight: Math.max(1, el.strokeWidth * 0.65),
    hachureGap: Math.max(6, el.strokeWidth * 3.8),
  };
  if (fill && fill !== 'transparent') {
    opts.fill = fill;
  }
  return opts;
}

function drawRoundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): string {
  const radius = Math.min(r, w / 2, h / 2);
  return [
    `M ${x + radius} ${y}`,
    `L ${x + w - radius} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + radius}`,
    `L ${x + w} ${y + h - radius}`,
    `Q ${x + w} ${y + h} ${x + w - radius} ${y + h}`,
    `L ${x + radius} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - radius}`,
    `L ${x} ${y + radius}`,
    `Q ${x} ${y} ${x + radius} ${y}`,
    'Z',
  ].join(' ');
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  type: Arrowhead,
  strokeWidth: number,
  color: string
) {
  if (!type || type === 'none') return;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const size = Math.max(10, strokeWidth * 4.5);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);

  if (type === 'arrow') {
    const a1 = angle + Math.PI * 0.82;
    const a2 = angle - Math.PI * 0.82;
    ctx.beginPath();
    ctx.moveTo(to.x + Math.cos(a1) * size, to.y + Math.sin(a1) * size);
    ctx.lineTo(to.x, to.y);
    ctx.lineTo(to.x + Math.cos(a2) * size, to.y + Math.sin(a2) * size);
    ctx.stroke();
  } else if (type === 'dot') {
    ctx.beginPath();
    ctx.arc(to.x, to.y, Math.max(4, strokeWidth * 2), 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'bar') {
    const perp = angle + Math.PI / 2;
    const half = size * 0.65;
    ctx.beginPath();
    ctx.moveTo(to.x + Math.cos(perp) * half, to.y + Math.sin(perp) * half);
    ctx.lineTo(to.x - Math.cos(perp) * half, to.y - Math.sin(perp) * half);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  rc: RoughCanvas,
  el: CanvasElement,
  theme: ThemeMode,
  options?: {isEditingText?: boolean; hideFrameChrome?: boolean; presentingFrame?: boolean}
) {
  if (el.type === 'text' && options?.isEditingText) return;

  const b = getElementBounds(el);
  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, el.opacity / 100));

  if (el.angle) {
    ctx.translate(b.cx, b.cy);
    ctx.rotate(el.angle);
    ctx.translate(-b.cx, -b.cy);
  }

  const stroke = resolveStrokeColor(el.strokeColor, theme);

  if (el.type === 'frame') {
    if (!options?.hideFrameChrome) {
      const nr = normalizeRect(el.x, el.y, el.width, el.height);
      const isDark = theme === 'dark';
      const isPresentingFrame = Boolean(options?.presentingFrame);

      // Subtle frame backdrop tint so slide edges stand out clearly
      ctx.save();
      ctx.fillStyle = isDark
        ? isPresentingFrame
          ? 'rgba(255, 255, 255, 0.032)'
          : 'rgba(255, 255, 255, 0.025)'
        : isPresentingFrame
          ? 'rgba(27, 31, 36, 0.024)'
          : 'rgba(27, 31, 36, 0.018)';
      ctx.fillRect(nr.x, nr.y, nr.width, nr.height);

      // Frame border (slightly crisper in Present Mode so educators never draw off-frame)
      ctx.strokeStyle = isDark
        ? isPresentingFrame
          ? 'rgba(148, 163, 184, 0.65)'
          : 'rgba(148, 163, 184, 0.45)'
        : isPresentingFrame
          ? 'rgba(100, 116, 139, 0.65)'
          : 'rgba(100, 116, 139, 0.45)';
      ctx.lineWidth = isPresentingFrame ? 2 : 1.5;
      ctx.setLineDash([]);
      ctx.strokeRect(nr.x, nr.y, nr.width, nr.height);

      // Label above frame
      const label = el.name || 'Frame';
      ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = isDark ? '#9AA4B2' : '#5C6470';
      ctx.textBaseline = 'bottom';
      ctx.fillText(label, nr.x, nr.y - 8);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  if (el.type === 'rectangle') {
    const nr = normalizeRect(el.x, el.y, el.width, el.height);
    const opts = buildRoughOptions(el, theme);
    if (el.roundness > 0) {
      const r = Math.min(20, Math.min(nr.width, nr.height) * 0.2);
      rc.path(drawRoundedRectPath(nr.x, nr.y, nr.width, nr.height, r), opts);
    } else {
      rc.rectangle(nr.x, nr.y, nr.width, nr.height, opts);
    }
  } else if (el.type === 'ellipse') {
    const nr = normalizeRect(el.x, el.y, el.width, el.height);
    rc.ellipse(
      nr.x + nr.width / 2,
      nr.y + nr.height / 2,
      Math.max(nr.width, 1),
      Math.max(nr.height, 1),
      buildRoughOptions(el, theme)
    );
  } else if (el.type === 'diamond') {
    const nr = normalizeRect(el.x, el.y, el.width, el.height);
    const cx = nr.x + nr.width / 2;
    const cy = nr.y + nr.height / 2;
    rc.polygon(
      [
        [cx, nr.y],
        [nr.x + nr.width, cy],
        [cx, nr.y + nr.height],
        [nr.x, cy],
      ],
      buildRoughOptions(el, theme)
    );
  } else if (el.type === 'line' || el.type === 'arrow') {
    const pts = el.points ?? [];
    if (pts.length >= 2) {
      const absPts: [number, number][] = pts.map((p) => [el.x + p.x, el.y + p.y]);
      const opts = buildRoughOptions(el, theme);
      if (absPts.length === 2) {
        rc.line(absPts[0][0], absPts[0][1], absPts[1][0], absPts[1][1], opts);
      } else {
        rc.linearPath(absPts, opts);
      }
      if (el.type === 'arrow') {
        const first = {x: absPts[0][0], y: absPts[0][1]};
        const second = {x: absPts[1][0], y: absPts[1][1]};
        const prev = {x: absPts[absPts.length - 2][0], y: absPts[absPts.length - 2][1]};
        const last = {x: absPts[absPts.length - 1][0], y: absPts[absPts.length - 1][1]};
        drawArrowhead(ctx, second, first, el.startArrowhead ?? 'none', el.strokeWidth, stroke);
        drawArrowhead(ctx, prev, last, el.endArrowhead ?? 'arrow', el.strokeWidth, stroke);
      }
    }
  } else if (el.type === 'freedraw') {
    const pts = el.points ?? [];
    if (pts.length >= 1) {
      const input = pts.map((p) => [el.x + p.x, el.y + p.y, p.pressure ?? 0.5]);
      const outline = getStroke(input, {
        size: el.strokeWidth * 2.15,
        thinning: 0.45,
        smoothing: 0.55,
        streamline: 0.5,
        simulatePressure: true,
      });
      const pathData = getSvgPathFromStroke(outline);
      if (pathData) {
        const path = new Path2D(pathData);
        ctx.fillStyle = stroke;
        ctx.fill(path);
      }
    }
  } else if (el.type === 'text') {
    const fontSize = el.fontSize ?? 24;
    const fontFamily = el.fontFamily ?? 'hand';
    const align = el.textAlign ?? 'left';
    const lineHeight = fontSize * 1.25;
    const lines = (el.text ?? '').split('\n');
    ctx.font = `${fontSize}px ${FONT_STACKS[fontFamily]}`;
    ctx.fillStyle = stroke;
    ctx.textBaseline = 'top';
    ctx.textAlign = align;

    const nr = normalizeRect(el.x, el.y, el.width, el.height);
    let drawX = nr.x;
    if (align === 'center') drawX = nr.x + nr.width / 2;
    if (align === 'right') drawX = nr.x + nr.width;

    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], drawX, nr.y + i * lineHeight);
    }
  }

  ctx.restore();
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  width: number,
  height: number,
  gridMode: GridMode,
  theme: ThemeMode
) {
  if (gridMode === 'none') return;

  // Pick grid spacing dynamically based on zoom so lines never clutter
  let step = 28;
  while (step * camera.zoom < 16) step *= 2;
  while (step * camera.zoom > 96) step /= 2;

  const startX = Math.floor((-camera.scrollX) / step) * step;
  const startY = Math.floor((-camera.scrollY) / step) * step;
  const endX = startX + width / camera.zoom + step * 2;
  const endY = startY + height / camera.zoom + step * 2;

  ctx.save();
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(camera.scrollX, camera.scrollY);

  if (gridMode === 'dot') {
    ctx.fillStyle = theme === 'dark' ? 'rgba(236, 239, 244, 0.14)' : 'rgba(27, 31, 36, 0.13)';
    const radius = Math.max(1.1 / camera.zoom, 0.9);
    for (let x = startX; x <= endX; x += step) {
      for (let y = startY; y <= endY; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (gridMode === 'line' || gridMode === 'chalk') {
    ctx.strokeStyle =
      gridMode === 'chalk'
        ? theme === 'dark'
          ? 'rgba(129, 140, 248, 0.09)'
          : 'rgba(79, 70, 229, 0.08)'
        : theme === 'dark'
          ? 'rgba(236, 239, 244, 0.06)'
          : 'rgba(27, 31, 36, 0.06)';
    ctx.lineWidth = 1 / camera.zoom;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += step) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += step) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();

    if (gridMode === 'chalk') {
      // Subtle major grid every 4 cells for structured math/physics lessons
      const major = step * 4;
      const mStartX = Math.floor((-camera.scrollX) / major) * major;
      const mStartY = Math.floor((-camera.scrollY) / major) * major;
      ctx.strokeStyle =
        theme === 'dark' ? 'rgba(129, 140, 248, 0.16)' : 'rgba(79, 70, 229, 0.14)';
      ctx.beginPath();
      for (let x = mStartX; x <= endX; x += major) {
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
      }
      for (let y = mStartY; y <= endY; y += major) {
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function renderStaticScene(
  canvas: HTMLCanvasElement,
  elements: CanvasElement[],
  camera: Camera,
  theme: ThemeMode,
  gridMode: GridMode,
  options?: {editingElementId?: string | null; isPresenting?: boolean}
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const viewW = canvas.width / dpr;
  const viewH = canvas.height / dpr;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Fill background
  ctx.fillStyle = getCanvasBackground(theme);
  ctx.fillRect(0, 0, viewW, viewH);

  // Draw drafting grid
  if (!options?.isPresenting) {
    drawGrid(ctx, camera, viewW, viewH, gridMode, theme);
  }

  // Transform to world space
  ctx.save();
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(camera.scrollX, camera.scrollY);

  const rc = rough.canvas(canvas);

  // Draw frames first so shapes sit visually above frame backgrounds
  for (const el of elements) {
    if (el.type !== 'frame') continue;
    if (!isElementInViewport(el, camera, viewW, viewH, 120)) continue;
    drawElement(ctx, rc, el, theme, {presentingFrame: options?.isPresenting});
  }

  // Draw non-frame elements
  for (const el of elements) {
    if (el.type === 'frame') continue;
    if (!isElementInViewport(el, camera, viewW, viewH, 120)) continue;
    drawElement(ctx, rc, el, theme, {
      isEditingText: options?.editingElementId === el.id,
    });
  }

  ctx.restore();
  ctx.restore();
}

export interface OverlayRenderState {
  draftElement: CanvasElement | null;
  selectedElements: CanvasElement[];
  marquee: {x: number; y: number; width: number; height: number} | null;
  snapIndicator: Point | null;
  laserTrail: LaserPoint[];
  eraserCursor: Point | null;
  isPresenting: boolean;
}

export function renderOverlayScene(
  canvas: HTMLCanvasElement,
  camera: Camera,
  theme: ThemeMode,
  state: OverlayRenderState
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const viewW = canvas.width / dpr;
  const viewH = canvas.height / dpr;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, viewW, viewH);

  ctx.save();
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(camera.scrollX, camera.scrollY);

  const accent = theme === 'dark' ? '#818CF8' : '#4F46E5';
  const rc = rough.canvas(canvas);

  // Live draft element while dragging
  if (state.draftElement) {
    drawElement(ctx, rc, state.draftElement, theme);
  }

  // Arrow snap anchor highlight
  if (state.snapIndicator && !state.isPresenting) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(state.snapIndicator.x, state.snapIndicator.y, 7 / camera.zoom, 0, Math.PI * 2);
    ctx.fillStyle = theme === 'dark' ? 'rgba(129, 140, 248, 0.35)' : 'rgba(79, 70, 229, 0.25)';
    ctx.fill();
    ctx.lineWidth = 2 / camera.zoom;
    ctx.strokeStyle = accent;
    ctx.stroke();
    ctx.restore();
  }

  // Selection boxes & resize handles
  if (!state.isPresenting && state.selectedElements.length > 0) {
    for (const el of state.selectedElements) {
      const b = getElementBounds(el);
      const pad = 6 / camera.zoom;
      ctx.save();

      if (el.type === 'line' || el.type === 'arrow') {
        if (state.selectedElements.length === 1 && el.points && el.points.length >= 2) {
          const handles = getHandlePositions(el, camera.zoom);
          for (const key of ['start', 'end'] as const) {
            const pt = handles[key];
            if (!pt) continue;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 5.5 / camera.zoom, 0, Math.PI * 2);
            ctx.fillStyle = theme === 'dark' ? '#1D2128' : '#FFFFFF';
            ctx.fill();
            ctx.lineWidth = 2 / camera.zoom;
            ctx.strokeStyle = accent;
            ctx.stroke();
          }
        }
      } else {
        if (el.angle) {
          ctx.translate(b.cx, b.cy);
          ctx.rotate(el.angle);
          ctx.translate(-b.cx, -b.cy);
        }
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5 / camera.zoom;
        ctx.setLineDash([5 / camera.zoom, 4 / camera.zoom]);
        ctx.strokeRect(
          b.minX - pad,
          b.minY - pad,
          b.width + pad * 2,
          b.height + pad * 2
        );
        ctx.setLineDash([]);

        if (state.selectedElements.length === 1 && !el.locked) {
          const hs = 8 / camera.zoom;
          const x1 = b.minX - pad;
          const y1 = b.minY - pad;
          const x2 = b.maxX + pad;
          const y2 = b.maxY + pad;
          const pts: Point[] = [
            {x: x1, y: y1},
            {x: b.cx, y: y1},
            {x: x2, y: y1},
            {x: x2, y: b.cy},
            {x: x2, y: y2},
            {x: b.cx, y: y2},
            {x: x1, y: y2},
            {x: x1, y: b.cy},
          ];
          for (const pt of pts) {
            ctx.fillStyle = theme === 'dark' ? '#1D2128' : '#FFFFFF';
            ctx.strokeStyle = accent;
            ctx.lineWidth = 1.5 / camera.zoom;
            ctx.fillRect(pt.x - hs / 2, pt.y - hs / 2, hs, hs);
            ctx.strokeRect(pt.x - hs / 2, pt.y - hs / 2, hs, hs);
          }

          // Rotation knob
          const rotY = y1 - 26 / camera.zoom;
          ctx.beginPath();
          ctx.moveTo(b.cx, y1);
          ctx.lineTo(b.cx, rotY);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(b.cx, rotY, 5 / camera.zoom, 0, Math.PI * 2);
          ctx.fillStyle = theme === 'dark' ? '#1D2128' : '#FFFFFF';
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  // Marquee selection rectangle
  if (state.marquee && !state.isPresenting) {
    const nr = normalizeRect(
      state.marquee.x,
      state.marquee.y,
      state.marquee.width,
      state.marquee.height
    );
    ctx.save();
    ctx.fillStyle = theme === 'dark' ? 'rgba(129, 140, 248, 0.14)' : 'rgba(79, 70, 229, 0.10)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1 / camera.zoom;
    ctx.fillRect(nr.x, nr.y, nr.width, nr.height);
    ctx.strokeRect(nr.x, nr.y, nr.width, nr.height);
    ctx.restore();
  }

  // Eraser ring cursor
  if (state.eraserCursor && !state.isPresenting) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(state.eraserCursor.x, state.eraserCursor.y, 12 / camera.zoom, 0, Math.PI * 2);
    ctx.strokeStyle = theme === 'dark' ? '#F87171' : '#DC2626';
    ctx.lineWidth = 1.5 / camera.zoom;
    ctx.fillStyle = 'rgba(220, 38, 38, 0.12)';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Luminous fading Laser Pointer trail (works in both edit & present modes)
  if (state.laserTrail.length > 0) {
    const now = performance.now();
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < state.laserTrail.length; i++) {
      const p0 = state.laserTrail[i - 1];
      const p1 = state.laserTrail[i];
      const age = now - p1.timestamp;
      if (age > LASER_LIFETIME_MS) continue;
      // Ignore jumps when user lifts pointer between strokes
      if (p1.timestamp - p0.timestamp > 120) continue;

      const life = Math.max(0, 1 - age / LASER_LIFETIME_MS);
      const glowWidth = (10 * life + 2) / camera.zoom;
      const coreWidth = (3.6 * life + 0.8) / camera.zoom;

      // Outer crimson glow
      ctx.strokeStyle = `rgba(239, 68, 68, ${life * 0.45})`;
      ctx.lineWidth = glowWidth;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      // Inner bright core
      ctx.strokeStyle = `rgba(255, 241, 242, ${life * 0.95})`;
      ctx.lineWidth = coreWidth;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    const head = state.laserTrail[state.laserTrail.length - 1];
    const headLife = Math.max(0, 1 - (now - head.timestamp) / LASER_LIFETIME_MS);
    if (headLife > 0.05) {
      ctx.beginPath();
      ctx.arc(head.x, head.y, (8 * headLife) / camera.zoom, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(239, 68, 68, ${headLife * 0.45})`;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(head.x, head.y, (3.8 * headLife) / camera.zoom, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${headLife})`;
      ctx.fill();
    }

    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}
