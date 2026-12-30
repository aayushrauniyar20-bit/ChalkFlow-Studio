import React from 'react';
import {
  ArrowRight,
  Circle,
  Diamond,
  Eraser,
  Frame,
  Hand,
  Minus,
  MousePointer2,
  PenTool,
  Pointer,
  Square,
  Type,
} from 'lucide-react';
import type {ToolType} from '../types';
import {TOOL_DEFINITIONS} from '../lib/constants';

const TOOL_ICONS: Record<ToolType, React.ComponentType<{className?: string}>> = {
  select: MousePointer2,
  hand: Hand,
  rectangle: Square,
  diamond: Diamond,
  ellipse: Circle,
  arrow: ArrowRight,
  line: Minus,
  freedraw: PenTool,
  text: Type,
  eraser: Eraser,
  frame: Frame,
  laser: Pointer,
};

interface ToolbarProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({activeTool, onSelectTool}) => {
  return (
    <nav
      aria-label="Drawing tools"
      className="cf-panel flex items-center gap-0.5 rounded-xl px-1.5 py-1.5"
    >
      {TOOL_DEFINITIONS.map((tool, idx) => {
        const Icon = TOOL_ICONS[tool.id];
        const isActive = activeTool === tool.id;
        const prevGroup = idx > 0 ? TOOL_DEFINITIONS[idx - 1].group : tool.group;
        const showDivider = prevGroup !== tool.group;
        const isLaser = tool.id === 'laser';

        return (
          <React.Fragment key={tool.id}>
            {showDivider && (
              <span
                aria-hidden="true"
                className="mx-1 h-5 w-px shrink-0 bg-[var(--cf-border)]"
              />
            )}
            <button
              type="button"
              onClick={() => onSelectTool(tool.id)}
              title={`${tool.label} (${tool.shortcut})`}
              aria-label={tool.label}
              aria-pressed={isActive}
              className={`group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--cf-accent)] ${
                isActive
                  ? isLaser
                    ? 'bg-red-500/15 text-red-600 dark:bg-red-500/25 dark:text-red-400'
                    : 'bg-[var(--cf-accent-soft)] text-[var(--cf-accent-ink)]'
                  : 'text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
              <span
                className={`pointer-events-none absolute right-0.5 bottom-0.5 text-[9px] leading-none font-mono tabular-nums ${
                  isActive
                    ? isLaser
                      ? 'text-red-600/80 dark:text-red-300'
                      : 'text-[var(--cf-accent-ink)]/75'
                    : 'text-[var(--cf-ink-muted)]/60'
                }`}
              >
                {tool.shortcut}
              </span>
            </button>
          </React.Fragment>
        );
      })}
    </nav>
  );
};
