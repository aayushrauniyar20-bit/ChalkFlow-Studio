export type ElementType =
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'freedraw'
  | 'text'
  | 'frame';

export type ToolType =
  | 'select'
  | 'hand'
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
  | 'arrow'
  | 'line'
  | 'freedraw'
  | 'text'
  | 'frame'
  | 'laser'
  | 'eraser';

export type FillStyle = 'hachure' | 'cross-hatch' | 'solid';
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type FontFamily = 'hand' | 'sans' | 'mono';
export type TextAlign = 'left' | 'center' | 'right';
export type Arrowhead = 'none' | 'arrow' | 'dot' | 'bar';
export type GridMode = 'none' | 'dot' | 'line' | 'chalk';
export type ThemeMode = 'light' | 'dark';

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface Binding {
  elementId: string;
  anchorX: number; // normalized 0..1 inside target element bounds
  anchorY: number; // normalized 0..1 inside target element bounds
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  roughness: number;
  opacity: number;
  roundness: number; // 0 = sharp, 1 = rounded
  seed: number;
  locked?: boolean;
  // For line, arrow, freedraw: relative to (x, y)
  points?: Point[];
  startArrowhead?: Arrowhead;
  endArrowhead?: Arrowhead;
  startBinding?: Binding | null;
  endBinding?: Binding | null;
  // For text
  text?: string;
  fontFamily?: FontFamily;
  fontSize?: number;
  textAlign?: TextAlign;
  // For frame
  name?: string;
  // Optional frame parent reference for organizational clarity
  frameId?: string | null;
  // For embedded images (future-proof/import compatible)
  updatedAt?: number;
}

export interface Camera {
  scrollX: number;
  scrollY: number;
  zoom: number;
}

export interface StylePreset {
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  roughness: number;
  opacity: number;
  roundness: number;
  fontFamily: FontFamily;
  fontSize: number;
  textAlign: TextAlign;
  startArrowhead: Arrowhead;
  endArrowhead: Arrowhead;
}

export interface BoardDocument {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  elements: CanvasElement[];
  camera: Camera;
  gridMode: GridMode;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  cx: number;
  cy: number;
}

export type HandlePosition =
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | 'rotate'
  | 'start'
  | 'end';

export interface LaserPoint {
  x: number;
  y: number;
  timestamp: number;
}

export interface ExportOptions {
  format: 'png' | 'svg' | 'json' | 'pdf';
  scale: 1 | 2 | 3;
  transparent: boolean;
  darkBackground: boolean;
  padding: number;
  onlyFrameId?: string | null;
  orderedFrameIds?: string[];
  includePageNumbers?: boolean;
}

export interface SnapLine {
  orientation: 'horizontal' | 'vertical';
  value: number;
}
