import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  Lock,
  Trash2,
  Unlock,
} from 'lucide-react';
import type {
  Arrowhead,
  CanvasElement,
  FillStyle,
  FontFamily,
  StrokeStyle,
  StylePreset,
  TextAlign,
  ThemeMode,
  ToolType,
} from '../types';
import {
  FILL_COLORS,
  FONT_SIZES,
  ROUGHNESS_LEVELS,
  STROKE_COLORS,
  STROKE_WIDTHS,
  resolveFillColor,
  resolveStrokeColor,
} from '../lib/constants';

interface StyleInspectorProps {
  activeTool: ToolType;
  selectedElements: CanvasElement[];
  preset: StylePreset;
  theme: ThemeMode;
  onUpdateStyle: (patch: Partial<StylePreset>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onToggleLock: () => void;
  onRenameFrame?: (name: string) => void;
}

export const StyleInspector: React.FC<StyleInspectorProps> = ({
  activeTool,
  selectedElements,
  preset,
  theme,
  onUpdateStyle,
  onDuplicate,
  onDelete,
  onBringToFront,
  onSendToBack,
  onToggleLock,
  onRenameFrame,
}) => {
  const hasSelection = selectedElements.length > 0;
  const primary = hasSelection ? selectedElements[0] : null;
  const singleFrame =
    selectedElements.length === 1 && primary?.type === 'frame' ? primary : null;

  const currentStroke = primary ? primary.strokeColor : preset.strokeColor;
  const currentBg = primary ? primary.backgroundColor : preset.backgroundColor;
  const currentFillStyle: FillStyle = primary ? primary.fillStyle : preset.fillStyle;
  const currentStrokeWidth = primary ? primary.strokeWidth : preset.strokeWidth;
  const currentStrokeStyle: StrokeStyle = primary ? primary.strokeStyle : preset.strokeStyle;
  const currentRoughness = primary ? primary.roughness : preset.roughness;
  const currentOpacity = primary ? primary.opacity : preset.opacity;
  const currentRoundness = primary ? primary.roundness : preset.roundness;
  const currentFontFamily: FontFamily = primary?.fontFamily ?? preset.fontFamily;
  const currentFontSize = primary?.fontSize ?? preset.fontSize;
  const currentTextAlign: TextAlign = primary?.textAlign ?? preset.textAlign;
  const currentEndArrow: Arrowhead = primary?.endArrowhead ?? preset.endArrowhead;
  const currentStartArrow: Arrowhead = primary?.startArrowhead ?? preset.startArrowhead;

  const isTextContext =
    activeTool === 'text' || selectedElements.some((e) => e.type === 'text');
  const isShapeContext =
    activeTool === 'rectangle' ||
    activeTool === 'diamond' ||
    activeTool === 'ellipse' ||
    selectedElements.some(
      (e) => e.type === 'rectangle' || e.type === 'diamond' || e.type === 'ellipse'
    );
  const isArrowContext =
    activeTool === 'arrow' || selectedElements.some((e) => e.type === 'arrow');

  const isLocked = selectedElements.length > 0 && selectedElements.every((e) => e.locked);

  return (
    <aside
      aria-label="Element properties"
      className="cf-panel cf-subtle-scroll flex max-h-[calc(100vh-148px)] w-[232px] flex-col gap-3.5 overflow-y-auto rounded-xl p-3.5 text-xs"
    >
      {singleFrame && onRenameFrame && (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="frame-name-input"
            className="text-[11px] font-medium text-[var(--cf-ink-muted)]"
          >
            Frame Title
          </label>
          <input
            id="frame-name-input"
            type="text"
            value={singleFrame.name ?? ''}
            onChange={(e) => onRenameFrame(e.target.value)}
            placeholder="Slide name"
            className="w-full rounded-lg border border-[var(--cf-border)] bg-[var(--cf-surface-muted)] px-2.5 py-1.5 text-xs text-[var(--cf-ink)] focus:border-[var(--cf-accent)] focus:outline-none"
          />
        </div>
      )}

      {/* Stroke Color */}
      {!singleFrame && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-[var(--cf-ink-muted)]">Stroke</span>
          <div className="grid grid-cols-4 gap-1.5">
            {STROKE_COLORS.map((swatch) => {
              const display = resolveStrokeColor(swatch.value, theme);
              const active = currentStroke.toUpperCase() === swatch.value.toUpperCase();
              return (
                <button
                  key={swatch.value}
                  type="button"
                  title={swatch.label}
                  aria-label={swatch.label}
                  onClick={() => onUpdateStyle({strokeColor: swatch.value})}
                  className={`flex h-7 w-full items-center justify-center rounded-md border transition-transform hover:scale-105 ${
                    active
                      ? 'border-[var(--cf-accent)] ring-2 ring-[var(--cf-accent)]/30'
                      : 'border-[var(--cf-border)]'
                  }`}
                  style={{backgroundColor: display}}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Background Fill */}
      {isShapeContext && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-[var(--cf-ink-muted)]">Fill</span>
          <div className="grid grid-cols-4 gap-1.5">
            {FILL_COLORS.map((swatch) => {
              const display = resolveFillColor(swatch.value, theme);
              const active = currentBg.toUpperCase() === swatch.value.toUpperCase();
              const isNone = swatch.value === 'transparent';
              return (
                <button
                  key={swatch.value}
                  type="button"
                  title={swatch.label}
                  aria-label={swatch.label}
                  onClick={() => onUpdateStyle({backgroundColor: swatch.value})}
                  className={`relative flex h-7 w-full items-center justify-center overflow-hidden rounded-md border transition-transform hover:scale-105 ${
                    active
                      ? 'border-[var(--cf-accent)] ring-2 ring-[var(--cf-accent)]/30'
                      : 'border-[var(--cf-border)]'
                  }`}
                  style={{backgroundColor: isNone ? 'transparent' : display}}
                >
                  {isNone && (
                    <span className="h-px w-8 -rotate-45 bg-[var(--cf-ink-muted)]/50" />
                  )}
                </button>
              );
            })}
          </div>

          {currentBg !== 'transparent' && (
            <div className="mt-1 grid grid-cols-3 gap-1 rounded-lg bg-[var(--cf-surface-muted)] p-0.5">
              {(['hachure', 'cross-hatch', 'solid'] as FillStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => onUpdateStyle({fillStyle: style})}
                  className={`rounded-md px-1.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    currentFillStyle === style
                      ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                      : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
                  }`}
                >
                  {style === 'hachure' ? 'Hatch' : style === 'cross-hatch' ? 'Cross' : 'Solid'}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Stroke Width & Style */}
      {!singleFrame && !isTextContext && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-[var(--cf-ink-muted)]">Stroke Width</span>
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-[var(--cf-surface-muted)] p-0.5">
            {STROKE_WIDTHS.map((sw) => (
              <button
                key={sw.value}
                type="button"
                title={sw.label}
                onClick={() => onUpdateStyle({strokeWidth: sw.value})}
                className={`flex h-7 items-center justify-center rounded-md transition-colors ${
                  currentStrokeWidth === sw.value
                    ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                    : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
                }`}
              >
                <span
                  className="block w-4 rounded-full bg-current"
                  style={{height: Math.min(5, Math.max(1.5, sw.value * 0.85))}}
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {!singleFrame && !isTextContext && activeTool !== 'freedraw' && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-[var(--cf-ink-muted)]">Line Style</span>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--cf-surface-muted)] p-0.5">
            {(['solid', 'dashed', 'dotted'] as StrokeStyle[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onUpdateStyle({strokeStyle: st})}
                className={`rounded-md px-1.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                  currentStrokeStyle === st
                    ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                    : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Sloppiness / Roughness */}
      {!singleFrame && !isTextContext && activeTool !== 'freedraw' && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-[var(--cf-ink-muted)]">Sketch Feel</span>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--cf-surface-muted)] p-0.5">
            {ROUGHNESS_LEVELS.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => onUpdateStyle({roughness: r.value})}
                className={`rounded-md px-1.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  Math.abs(currentRoughness - r.value) < 0.25
                    ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                    : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Corner Roundness for rectangles */}
      {(activeTool === 'rectangle' || selectedElements.some((e) => e.type === 'rectangle')) && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-[var(--cf-ink-muted)]">Corners</span>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--cf-surface-muted)] p-0.5">
            <button
              type="button"
              onClick={() => onUpdateStyle({roundness: 0})}
              className={`rounded-md py-1 text-[11px] font-medium transition-colors ${
                currentRoundness === 0
                  ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                  : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
              }`}
            >
              Sharp
            </button>
            <button
              type="button"
              onClick={() => onUpdateStyle({roundness: 1})}
              className={`rounded-md py-1 text-[11px] font-medium transition-colors ${
                currentRoundness > 0
                  ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                  : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
              }`}
            >
              Rounded
            </button>
          </div>
        </div>
      )}

      {/* Arrowheads */}
      {isArrowContext && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-[var(--cf-ink-muted)]">Arrowheads</span>
          <div className="grid grid-cols-2 gap-1.5">
            <select
              aria-label="Start arrowhead"
              value={currentStartArrow}
              onChange={(e) => onUpdateStyle({startArrowhead: e.target.value as Arrowhead})}
              className="rounded-md border border-[var(--cf-border)] bg-[var(--cf-surface-muted)] px-2 py-1 text-[11px] text-[var(--cf-ink)] focus:border-[var(--cf-accent)] focus:outline-none"
            >
              <option value="none">Start: None</option>
              <option value="arrow">Start: Arrow</option>
              <option value="dot">Start: Dot</option>
              <option value="bar">Start: Bar</option>
            </select>
            <select
              aria-label="End arrowhead"
              value={currentEndArrow}
              onChange={(e) => onUpdateStyle({endArrowhead: e.target.value as Arrowhead})}
              className="rounded-md border border-[var(--cf-border)] bg-[var(--cf-surface-muted)] px-2 py-1 text-[11px] text-[var(--cf-ink)] focus:border-[var(--cf-accent)] focus:outline-none"
            >
              <option value="arrow">End: Arrow</option>
              <option value="none">End: None</option>
              <option value="dot">End: Dot</option>
              <option value="bar">End: Bar</option>
            </select>
          </div>
        </div>
      )}

      {/* Typography controls */}
      {isTextContext && (
        <>
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[var(--cf-ink-muted)]">Font</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--cf-surface-muted)] p-0.5">
              {(
                [
                  {id: 'hand', label: 'Hand'},
                  {id: 'sans', label: 'Sans'},
                  {id: 'mono', label: 'Code'},
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onUpdateStyle({fontFamily: f.id})}
                  className={`rounded-md py-1 text-[11px] font-medium transition-colors ${
                    currentFontFamily === f.id
                      ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                      : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[var(--cf-ink-muted)]">Size</span>
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-[var(--cf-surface-muted)] p-0.5">
              {FONT_SIZES.map((fs) => (
                <button
                  key={fs.value}
                  type="button"
                  onClick={() => onUpdateStyle({fontSize: fs.value})}
                  className={`rounded-md py-1 text-[11px] font-medium transition-colors ${
                    currentFontSize === fs.value
                      ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                      : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
                  }`}
                >
                  {fs.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[var(--cf-ink-muted)]">Align</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--cf-surface-muted)] p-0.5">
              {(
                [
                  {id: 'left', icon: AlignLeft, label: 'Left'},
                  {id: 'center', icon: AlignCenter, label: 'Center'},
                  {id: 'right', icon: AlignRight, label: 'Right'},
                ] as const
              ).map(({id, icon: Icon, label}) => (
                <button
                  key={id}
                  type="button"
                  aria-label={label}
                  onClick={() => onUpdateStyle({textAlign: id})}
                  className={`flex h-7 items-center justify-center rounded-md transition-colors ${
                    currentTextAlign === id
                      ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                      : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Opacity Slider */}
      {!singleFrame && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--cf-ink-muted)]">
            <span className="font-medium">Opacity</span>
            <span className="font-mono tabular-nums">{currentOpacity}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            value={currentOpacity}
            onChange={(e) => onUpdateStyle({opacity: Number(e.target.value)})}
            className="h-1.5 w-full cursor-pointer accent-[var(--cf-accent)]"
          />
        </div>
      )}

      {/* Layer & Element Actions */}
      {hasSelection && (
        <div className="flex flex-col gap-1.5 border-t border-[var(--cf-border)] pt-3">
          <span className="text-[11px] font-medium text-[var(--cf-ink-muted)]">Actions</span>
          <div className="grid grid-cols-5 gap-1">
            <button
              type="button"
              onClick={onBringToFront}
              title="Bring to front"
              aria-label="Bring to front"
              className="flex h-8 items-center justify-center rounded-lg bg-[var(--cf-surface-muted)] text-[var(--cf-ink-muted)] transition-colors hover:text-[var(--cf-ink)]"
            >
              <ArrowUpToLine className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onSendToBack}
              title="Send to back"
              aria-label="Send to back"
              className="flex h-8 items-center justify-center rounded-lg bg-[var(--cf-surface-muted)] text-[var(--cf-ink-muted)] transition-colors hover:text-[var(--cf-ink)]"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onDuplicate}
              title="Duplicate (Ctrl+D)"
              aria-label="Duplicate"
              className="flex h-8 items-center justify-center rounded-lg bg-[var(--cf-surface-muted)] text-[var(--cf-ink-muted)] transition-colors hover:text-[var(--cf-ink)]"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleLock}
              title={isLocked ? 'Unlock' : 'Lock'}
              aria-label={isLocked ? 'Unlock' : 'Lock'}
              className={`flex h-8 items-center justify-center rounded-lg transition-colors ${
                isLocked
                  ? 'bg-[var(--cf-accent-soft)] text-[var(--cf-accent-ink)]'
                  : 'bg-[var(--cf-surface-muted)] text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
              }`}
            >
              {isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onDelete}
              title="Delete (Del)"
              aria-label="Delete"
              className="flex h-8 items-center justify-center rounded-lg bg-[var(--cf-surface-muted)] text-red-600 transition-colors hover:bg-red-500/15 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
