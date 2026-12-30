import type {FontFamily, StylePreset, ThemeMode, ToolType} from '../types';

export const DEFAULT_LIGHT_INK = '#1B1F24';
export const DEFAULT_DARK_INK = '#ECEFF4';

export const STROKE_COLORS = [
  {value: '#1B1F24', label: 'Ink / Chalk'},
  {value: '#4F46E5', label: 'Indigo'},
  {value: '#0284C7', label: 'Sky Blue'},
  {value: '#059669', label: 'Emerald'},
  {value: '#D97706', label: 'Amber'},
  {value: '#DC2626', label: 'Coral Red'},
  {value: '#9333EA', label: 'Violet'},
  {value: '#64748B', label: 'Slate'},
];

export const FILL_COLORS = [
  {value: 'transparent', label: 'None'},
  {value: '#E0E7FF', label: 'Soft Indigo'},
  {value: '#DBEAFE', label: 'Soft Blue'},
  {value: '#D1FAE5', label: 'Soft Mint'},
  {value: '#FEF3C7', label: 'Soft Amber'},
  {value: '#FEE2E2', label: 'Soft Coral'},
  {value: '#F3E8FF', label: 'Soft Violet'},
  {value: '#E2E8F0', label: 'Soft Slate'},
];

export const DEFAULT_STYLE_PRESET: StylePreset = {
  strokeColor: DEFAULT_LIGHT_INK,
  backgroundColor: 'transparent',
  fillStyle: 'hachure',
  strokeWidth: 2,
  strokeStyle: 'solid',
  roughness: 1,
  opacity: 100,
  roundness: 1,
  fontFamily: 'hand',
  fontSize: 24,
  textAlign: 'left',
  startArrowhead: 'none',
  endArrowhead: 'arrow',
};

export const FONT_STACKS: Record<FontFamily, string> = {
  hand: '"Patrick Hand", "Caveat", "Segoe Print", cursive',
  sans: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
};

export const FONT_SIZES = [
  {value: 16, label: 'S'},
  {value: 24, label: 'M'},
  {value: 34, label: 'L'},
  {value: 48, label: 'XL'},
];

export const STROKE_WIDTHS = [
  {value: 1.5, label: 'Fine'},
  {value: 2, label: 'Medium'},
  {value: 3.5, label: 'Bold'},
  {value: 6, label: 'Marker'},
];

export const ROUGHNESS_LEVELS = [
  {value: 0, label: 'Clean'},
  {value: 1, label: 'Sketch'},
  {value: 2.2, label: 'Rough'},
];

export interface ToolDefinition {
  id: ToolType;
  label: string;
  shortcut: string;
  group: 'nav' | 'shape' | 'draw' | 'present';
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {id: 'select', label: 'Select', shortcut: 'V', group: 'nav'},
  {id: 'hand', label: 'Pan', shortcut: 'H', group: 'nav'},
  {id: 'rectangle', label: 'Rectangle', shortcut: 'R', group: 'shape'},
  {id: 'diamond', label: 'Diamond', shortcut: 'D', group: 'shape'},
  {id: 'ellipse', label: 'Ellipse', shortcut: 'O', group: 'shape'},
  {id: 'arrow', label: 'Arrow', shortcut: 'A', group: 'shape'},
  {id: 'line', label: 'Line', shortcut: 'L', group: 'shape'},
  {id: 'freedraw', label: 'Draw', shortcut: 'P', group: 'draw'},
  {id: 'text', label: 'Text', shortcut: 'T', group: 'draw'},
  {id: 'eraser', label: 'Eraser', shortcut: 'E', group: 'draw'},
  {id: 'frame', label: 'Frame', shortcut: 'F', group: 'present'},
  {id: 'laser', label: 'Laser', shortcut: 'K', group: 'present'},
];

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 5;
export const LASER_LIFETIME_MS = 1200;
export const MAX_HISTORY_ENTRIES = 100;

export function getCanvasBackground(theme: ThemeMode): string {
  return theme === 'dark' ? '#13161A' : '#FAF9F6';
}

/**
 * Smart contrast mapping so diagrams drawn in default dark ink on Light Paper
 * automatically render as crisp chalk white on Dark Chalkboard (and vice versa).
 */
export function resolveStrokeColor(color: string, theme: ThemeMode): string {
  const upper = color.toUpperCase();
  if (theme === 'dark') {
    if (upper === '#1B1F24' || upper === '#000000' || upper === '#1E1E1E' || upper === '#111827') {
      return DEFAULT_DARK_INK;
    }
    if (upper === '#4F46E5') return '#818CF8';
    if (upper === '#0284C7') return '#38BDF8';
    if (upper === '#059669') return '#34D399';
    if (upper === '#D97706') return '#FBBF24';
    if (upper === '#DC2626') return '#F87171';
    if (upper === '#9333EA') return '#C084FC';
    if (upper === '#64748B') return '#94A3B8';
  }
  return color;
}

export function resolveFillColor(color: string, theme: ThemeMode): string {
  if (!color || color === 'transparent') return 'transparent';
  if (theme === 'dark') {
    const map: Record<string, string> = {
      '#E0E7FF': 'rgba(129, 140, 248, 0.22)',
      '#DBEAFE': 'rgba(56, 189, 248, 0.20)',
      '#D1FAE5': 'rgba(52, 211, 153, 0.20)',
      '#FEF3C7': 'rgba(251, 191, 36, 0.20)',
      '#FEE2E2': 'rgba(248, 113, 113, 0.20)',
      '#F3E8FF': 'rgba(192, 132, 252, 0.22)',
      '#E2E8F0': 'rgba(148, 163, 184, 0.20)',
    };
    return map[color.toUpperCase()] ?? color;
  }
  return color;
}
