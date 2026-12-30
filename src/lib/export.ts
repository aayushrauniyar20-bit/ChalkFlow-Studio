import {jsPDF} from 'jspdf';
import getStroke from 'perfect-freehand';
import rough from 'roughjs';
import type {BoardDocument, CanvasElement, ExportOptions, ThemeMode} from '../types';
import {
  FONT_STACKS,
  getCanvasBackground,
  resolveFillColor,
  resolveStrokeColor,
} from './constants';
import {serializeBoardJSON} from './elements';
import {
  getCommonBounds,
  getElementBounds,
  getElementsInsideFrame,
  normalizeRect,
  sortFramesInSequence,
} from './geometry';
import {drawElement, getSvgPathFromStroke} from './renderer';

function getExportSelection(
  elements: CanvasElement[],
  onlyFrameId?: string | null
): {items: CanvasElement[]; bounds: ReturnType<typeof getCommonBounds>} {
  if (onlyFrameId) {
    const frame = elements.find((e) => e.id === onlyFrameId);
    if (frame) {
      const inside = getElementsInsideFrame(elements, frame);
      return {items: inside, bounds: getElementBounds(frame)};
    }
  }
  const visible = elements.filter((e) => e.type !== 'frame');
  return {
    items: visible,
    bounds: getCommonBounds(visible.length ? visible : elements),
  };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeFilename(name: string): string {
  return (name || 'chalkflow-board')
    .toLowerCase()
    .replace(/[^a-z0-9\-_ ]+/g, '')
    .trim()
    .replace(/\s+/g, '-') || 'chalkflow-board';
}

export async function renderBoardToPNGBlob(
  elements: CanvasElement[],
  options: ExportOptions
): Promise<Blob | null> {
  const {items, bounds} = getExportSelection(elements, options.onlyFrameId);
  if (!bounds) return null;

  const pad = options.padding;
  const width = Math.max(100, Math.ceil(bounds.width + pad * 2));
  const height = Math.max(100, Math.ceil(bounds.height + pad * 2));
  const scale = options.scale;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const theme: ThemeMode = options.darkBackground ? 'dark' : 'light';
  ctx.scale(scale, scale);

  if (!options.transparent) {
    ctx.fillStyle = getCanvasBackground(theme);
    ctx.fillRect(0, 0, width, height);
  }

  ctx.translate(-bounds.minX + pad, -bounds.minY + pad);
  const rc = rough.canvas(canvas);

  for (const el of items) {
    drawElement(ctx, rc, el, theme, {hideFrameChrome: true});
  }

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export async function exportBoardPNG(board: BoardDocument, options: ExportOptions) {
  const blob = await renderBoardToPNGBlob(board.elements, options);
  if (!blob) throw new Error('Nothing to export on this board yet.');
  const suffix = options.onlyFrameId ? '-slide' : '';
  triggerDownload(blob, `${sanitizeFilename(board.title)}${suffix}.png`);
}

export async function copyBoardPNGToClipboard(
  board: BoardDocument,
  options: ExportOptions
): Promise<boolean> {
  const blob = await renderBoardToPNGBlob(board.elements, options);
  if (!blob) return false;
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    return false;
  }
  await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
  return true;
}

export function exportBoardSVG(board: BoardDocument, options: ExportOptions) {
  const {items, bounds} = getExportSelection(board.elements, options.onlyFrameId);
  if (!bounds) throw new Error('Nothing to export on this board yet.');

  const pad = options.padding;
  const width = Math.max(100, Math.ceil(bounds.width + pad * 2));
  const height = Math.max(100, Math.ceil(bounds.height + pad * 2));
  const theme: ThemeMode = options.darkBackground ? 'dark' : 'light';

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('xmlns', svgNS);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  if (!options.transparent) {
    const bgRect = document.createElementNS(svgNS, 'rect');
    bgRect.setAttribute('width', '100%');
    bgRect.setAttribute('height', '100%');
    bgRect.setAttribute('fill', getCanvasBackground(theme));
    svg.appendChild(bgRect);
  }

  const rootGroup = document.createElementNS(svgNS, 'g');
  rootGroup.setAttribute('transform', `translate(${-bounds.minX + pad}, ${-bounds.minY + pad})`);
  svg.appendChild(rootGroup);

  const rs = rough.svg(svg);

  for (const el of items) {
    if (el.type === 'frame') continue;
    const stroke = resolveStrokeColor(el.strokeColor, theme);
    const fill = resolveFillColor(el.backgroundColor, theme);
    const b = getElementBounds(el);

    const g = document.createElementNS(svgNS, 'g');
    g.setAttribute('opacity', String(Math.max(0.05, Math.min(1, el.opacity / 100))));
    if (el.angle) {
      const deg = (el.angle * 180) / Math.PI;
      g.setAttribute('transform', `rotate(${deg} ${b.cx} ${b.cy})`);
    }

    const roughOpts = {
      seed: el.seed,
      stroke,
      strokeWidth: el.strokeWidth,
      roughness: el.roughness,
      fill: fill !== 'transparent' ? fill : undefined,
      fillStyle: el.fillStyle,
      strokeLineDash:
        el.strokeStyle === 'dashed'
          ? [10, 6]
          : el.strokeStyle === 'dotted'
            ? [2, 6]
            : undefined,
    };

    if (el.type === 'rectangle') {
      const nr = normalizeRect(el.x, el.y, el.width, el.height);
      g.appendChild(rs.rectangle(nr.x, nr.y, nr.width, nr.height, roughOpts));
    } else if (el.type === 'ellipse') {
      const nr = normalizeRect(el.x, el.y, el.width, el.height);
      g.appendChild(
        rs.ellipse(nr.x + nr.width / 2, nr.y + nr.height / 2, nr.width, nr.height, roughOpts)
      );
    } else if (el.type === 'diamond') {
      const nr = normalizeRect(el.x, el.y, el.width, el.height);
      const cx = nr.x + nr.width / 2;
      const cy = nr.y + nr.height / 2;
      g.appendChild(
        rs.polygon(
          [
            [cx, nr.y],
            [nr.x + nr.width, cy],
            [cx, nr.y + nr.height],
            [nr.x, cy],
          ],
          roughOpts
        )
      );
    } else if (el.type === 'line' || el.type === 'arrow') {
      const pts = el.points ?? [];
      if (pts.length >= 2) {
        const abs: [number, number][] = pts.map((p) => [el.x + p.x, el.y + p.y]);
        g.appendChild(rs.linearPath(abs, roughOpts));
        if (el.type === 'arrow' && (el.endArrowhead ?? 'arrow') === 'arrow') {
          const prev = abs[abs.length - 2];
          const last = abs[abs.length - 1];
          const ang = Math.atan2(last[1] - prev[1], last[0] - prev[0]);
          const size = Math.max(10, el.strokeWidth * 4.5);
          const a1 = ang + Math.PI * 0.82;
          const a2 = ang - Math.PI * 0.82;
          const head = document.createElementNS(svgNS, 'path');
          head.setAttribute(
            'd',
            `M ${last[0] + Math.cos(a1) * size} ${last[1] + Math.sin(a1) * size} L ${last[0]} ${last[1]} L ${last[0] + Math.cos(a2) * size} ${last[1] + Math.sin(a2) * size}`
          );
          head.setAttribute('fill', 'none');
          head.setAttribute('stroke', stroke);
          head.setAttribute('stroke-width', String(el.strokeWidth));
          head.setAttribute('stroke-linecap', 'round');
          head.setAttribute('stroke-linejoin', 'round');
          g.appendChild(head);
        }
      }
    } else if (el.type === 'freedraw') {
      const pts = el.points ?? [];
      if (pts.length >= 1) {
        const outline = getStroke(
          pts.map((p) => [el.x + p.x, el.y + p.y, p.pressure ?? 0.5]),
          {
            size: el.strokeWidth * 2.15,
            thinning: 0.45,
            smoothing: 0.55,
            streamline: 0.5,
            simulatePressure: true,
          }
        );
        const path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', getSvgPathFromStroke(outline));
        path.setAttribute('fill', stroke);
        g.appendChild(path);
      }
    } else if (el.type === 'text') {
      const fontSize = el.fontSize ?? 24;
      const fontFamily = el.fontFamily ?? 'hand';
      const lines = (el.text ?? '').split('\n');
      const align = el.textAlign ?? 'left';
      const nr = normalizeRect(el.x, el.y, el.width, el.height);
      const anchor = align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start';
      const tx = align === 'center' ? nr.x + nr.width / 2 : align === 'right' ? nr.x + nr.width : nr.x;

      lines.forEach((line, idx) => {
        const t = document.createElementNS(svgNS, 'text');
        t.setAttribute('x', String(tx));
        t.setAttribute('y', String(nr.y + idx * fontSize * 1.25 + fontSize * 0.92));
        t.setAttribute('font-size', String(fontSize));
        t.setAttribute('font-family', FONT_STACKS[fontFamily]);
        t.setAttribute('fill', stroke);
        t.setAttribute('text-anchor', anchor);
        t.textContent = line;
        g.appendChild(t);
      });
    }

    rootGroup.appendChild(g);
  }

  const serialized = new XMLSerializer().serializeToString(svg);
  const blob = new Blob([serialized], {type: 'image/svg+xml;charset=utf-8'});
  triggerDownload(blob, `${sanitizeFilename(board.title)}.svg`);
}

export function exportBoardJSON(board: BoardDocument) {
  const json = serializeBoardJSON(board);
  const blob = new Blob([json], {type: 'application/json'});
  triggerDownload(blob, `${sanitizeFilename(board.title)}.chalkflow.json`);
}

function renderElementsToDataURL(
  items: CanvasElement[],
  bounds: NonNullable<ReturnType<typeof getCommonBounds>>,
  theme: ThemeMode,
  scale: number,
  padding: number,
  footerText?: string
): {dataUrl: string; pageWidth: number; pageHeight: number} {
  const footerHeight = footerText ? 26 : 0;
  const contentWidth = Math.max(100, Math.ceil(bounds.width + padding * 2));
  const contentHeight = Math.max(100, Math.ceil(bounds.height + padding * 2));
  const pageWidth = contentWidth;
  const pageHeight = contentHeight + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = pageWidth * scale;
  canvas.height = pageHeight * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for PDF export.');
  }

  ctx.scale(scale, scale);
  ctx.fillStyle = getCanvasBackground(theme);
  ctx.fillRect(0, 0, pageWidth, pageHeight);

  ctx.save();
  ctx.translate(-bounds.minX + padding, -bounds.minY + padding);
  const rc = rough.canvas(canvas);
  for (const el of items) {
    drawElement(ctx, rc, el, theme, {hideFrameChrome: true});
  }
  ctx.restore();

  if (footerText) {
    ctx.save();
    ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = theme === 'dark' ? 'rgba(236, 239, 244, 0.55)' : 'rgba(27, 31, 36, 0.48)';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillText(footerText, pageWidth - Math.max(16, padding * 0.6), contentHeight + footerHeight / 2 - 2);
    ctx.restore();
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    pageWidth,
    pageHeight,
  };
}

/**
 * Exports either a single selected frame, a user-ordered sequence of frames,
 * or the entire canvas as a crisp, offline-generated multi-page PDF.
 */
export async function exportBoardPDF(
  board: BoardDocument,
  options: ExportOptions
): Promise<number> {
  const theme: ThemeMode = options.darkBackground ? 'dark' : 'light';
  // PDF pages always use a crisp solid background so viewers never show unintended black/grey voids
  const scale = Math.min(options.scale, 2.5);
  const includePageNumbers = options.includePageNumbers !== false;

  const allFrames = sortFramesInSequence(
    board.elements.filter((e) => e.type === 'frame')
  );

  let targetFrames: CanvasElement[] = [];
  if (options.onlyFrameId) {
    const match = allFrames.find((f) => f.id === options.onlyFrameId);
    if (match) targetFrames = [match];
  } else if (options.orderedFrameIds && options.orderedFrameIds.length > 0) {
    const byId = new Map(allFrames.map((f) => [f.id, f]));
    targetFrames = options.orderedFrameIds
      .map((id) => byId.get(id))
      .filter((f): f is CanvasElement => Boolean(f));
  } else {
    targetFrames = allFrames;
  }

  // Fallback: no frames selected / created -> export full canvas as a single page
  if (targetFrames.length === 0) {
    const visible = board.elements.filter((e) => e.type !== 'frame');
    const bounds = getCommonBounds(visible);
    if (!bounds) {
      throw new Error('Nothing to export on this board yet.');
    }
    const {dataUrl, pageWidth, pageHeight} = renderElementsToDataURL(
      visible,
      bounds,
      theme,
      scale,
      options.padding,
      includePageNumbers ? `${board.title}  ·  1 / 1` : undefined
    );
    const orientation = pageWidth >= pageHeight ? 'landscape' : 'portrait';
    const doc = new jsPDF({
      orientation,
      unit: 'pt',
      format: [pageWidth, pageHeight],
      compress: true,
    });
    doc.addImage(dataUrl, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
    doc.save(`${sanitizeFilename(board.title)}.pdf`);
    return 1;
  }

  let doc: jsPDF | null = null;
  const total = targetFrames.length;

  for (let i = 0; i < total; i++) {
    const frame = targetFrames[i];
    const frameBounds = getElementBounds(frame);
    const inside = getElementsInsideFrame(board.elements, frame);
    const label = frame.name?.trim() || `Slide ${i + 1}`;
    const footer = includePageNumbers ? `${label}  ·  ${i + 1} / ${total}` : undefined;

    const {dataUrl, pageWidth, pageHeight} = renderElementsToDataURL(
      inside,
      frameBounds,
      theme,
      scale,
      Math.min(options.padding, 20),
      footer
    );

    const orientation = pageWidth >= pageHeight ? 'landscape' : 'portrait';

    if (!doc) {
      doc = new jsPDF({
        orientation,
        unit: 'pt',
        format: [pageWidth, pageHeight],
        compress: true,
      });
    } else {
      doc.addPage([pageWidth, pageHeight], orientation);
    }

    doc.addImage(dataUrl, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
  }

  if (!doc) {
    throw new Error('No pages available to export.');
  }

  const suffix = options.onlyFrameId ? '-slide' : `-${total}-pages`;
  doc.save(`${sanitizeFilename(board.title)}${suffix}.pdf`);
  return total;
}
