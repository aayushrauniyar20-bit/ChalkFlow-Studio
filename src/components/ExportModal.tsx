import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FileText,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import type {BoardDocument, ExportOptions, ThemeMode} from '../types';
import {
  copyBoardPNGToClipboard,
  exportBoardJSON,
  exportBoardPDF,
  exportBoardPNG,
  exportBoardSVG,
} from '../lib/export';
import {sortFramesInSequence} from '../lib/geometry';

interface ExportModalProps {
  isOpen: boolean;
  board: BoardDocument;
  theme: ThemeMode;
  activeFrameId?: string | null;
  onClose: () => void;
  onToast: (message: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  board,
  theme,
  activeFrameId,
  onClose,
  onToast,
}) => {
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [transparent, setTransparent] = useState(false);
  const [darkBg, setDarkBg] = useState(theme === 'dark');
  const [onlyFrameId, setOnlyFrameId] = useState<string>('all');
  const [includePageNumbers, setIncludePageNumbers] = useState(true);
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const frames = useMemo(
    () => sortFramesInSequence(board.elements.filter((e) => e.type === 'frame')),
    [board.elements]
  );

  const framesById = useMemo(
    () => new Map(frames.map((f) => [f.id, f])),
    [frames]
  );

  useEffect(() => {
    if (isOpen) {
      setDarkBg(theme === 'dark');
      setOnlyFrameId(activeFrameId || 'all');
      setOrderedIds(frames.map((f) => f.id));
      setExcludedIds(new Set());
      setCopied(false);
    }
  }, [isOpen, theme, activeFrameId, frames]);

  if (!isOpen) return null;

  const selectedOrderedFrameIds = orderedIds.filter((id) => !excludedIds.has(id));

  const moveFrameOrder = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= orderedIds.length) return;
    setOrderedIds((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const toggleIncludeFrame = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const buildOptions = (format: ExportOptions['format']): ExportOptions => ({
    format,
    scale,
    transparent,
    darkBackground: darkBg,
    padding: 36,
    onlyFrameId: onlyFrameId === 'all' ? null : onlyFrameId,
    orderedFrameIds: selectedOrderedFrameIds,
    includePageNumbers,
  });

  const handlePNG = async () => {
    setBusy(true);
    try {
      await exportBoardPNG(board, buildOptions('png'));
      onToast(`Exported PNG (${scale}x)`);
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to export PNG.');
    } finally {
      setBusy(false);
    }
  };

  const handlePDF = async () => {
    if (onlyFrameId === 'all' && frames.length > 0 && selectedOrderedFrameIds.length === 0) {
      onToast('Select at least one frame to include in the PDF.');
      return;
    }
    setBusy(true);
    try {
      const count = await exportBoardPDF(board, buildOptions('pdf'));
      onToast(`Exported PDF (${count} page${count === 1 ? '' : 's'})`);
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to export PDF.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    setBusy(true);
    try {
      const ok = await copyBoardPNGToClipboard(board, buildOptions('png'));
      if (ok) {
        setCopied(true);
        onToast('Copied PNG to clipboard');
        setTimeout(() => setCopied(false), 1800);
      } else {
        onToast('Clipboard image copy not supported in this browser.');
      }
    } catch {
      onToast('Clipboard copy failed. Try downloading PNG instead.');
    } finally {
      setBusy(false);
    }
  };

  const handleSVG = () => {
    try {
      exportBoardSVG(board, buildOptions('svg'));
      onToast('Exported vector SVG');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to export SVG.');
    }
  };

  const handleJSON = () => {
    exportBoardJSON(board);
    onToast('Saved local .chalkflow.json file');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px] dark:bg-black/55"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Export board"
        className="cf-panel cf-subtle-scroll max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--cf-border)] pb-3.5">
          <div>
            <h2 className="text-base font-semibold text-[var(--cf-ink)]">Export & Save Board</h2>
            <p className="mt-0.5 text-xs text-[var(--cf-ink-muted)] tabular-nums">
              {board.title} · {board.elements.filter((e) => e.type !== 'frame').length} elements
              {frames.length > 0 && ` · ${frames.length} slides`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-4 text-xs">
          {/* Scope */}
          {frames.length > 0 && (
            <div className="flex items-center justify-between gap-4">
              <span className="font-medium text-[var(--cf-ink)]">Area</span>
              <select
                aria-label="Export area"
                value={onlyFrameId}
                onChange={(e) => setOnlyFrameId(e.target.value)}
                className="max-w-[230px] rounded-lg border border-[var(--cf-border)] bg-[var(--cf-surface-muted)] px-2.5 py-1.5 text-xs text-[var(--cf-ink)] focus:border-[var(--cf-accent)] focus:outline-none"
              >
                <option value="all">Full canvas / All PDF slides</option>
                {frames.map((f, idx) => (
                  <option key={f.id} value={f.id}>
                    {f.name || `Slide ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Scale */}
          <div className="flex items-center justify-between gap-4">
            <span className="font-medium text-[var(--cf-ink)]">Resolution</span>
            <div className="flex gap-1 rounded-lg bg-[var(--cf-surface-muted)] p-0.5">
              {([1, 2, 3] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScale(s)}
                  className={`rounded-md px-3 py-1 font-mono text-xs font-medium tabular-nums transition-colors ${
                    scale === s
                      ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                      : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-col gap-2.5">
            <label className="flex cursor-pointer items-center justify-between">
              <span className="font-medium text-[var(--cf-ink)]">Transparent background (PNG/SVG)</span>
              <input
                type="checkbox"
                checked={transparent}
                onChange={(e) => setTransparent(e.target.checked)}
                className="h-4 w-4 accent-[var(--cf-accent)]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between">
              <span className="font-medium text-[var(--cf-ink)]">Dark chalkboard colors</span>
              <input
                type="checkbox"
                checked={darkBg}
                onChange={(e) => setDarkBg(e.target.checked)}
                className="h-4 w-4 accent-[var(--cf-accent)]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between">
              <span className="font-medium text-[var(--cf-ink)]">Page numbers & slide titles (PDF)</span>
              <input
                type="checkbox"
                checked={includePageNumbers}
                onChange={(e) => setIncludePageNumbers(e.target.checked)}
                className="h-4 w-4 accent-[var(--cf-accent)]"
              />
            </label>
          </div>

          {/* PDF Page Sequence Organizer */}
          {frames.length > 0 && onlyFrameId === 'all' && (
            <div className="flex flex-col gap-2 border-t border-[var(--cf-border)] pt-3.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--cf-ink)]">PDF Page Sequence</span>
                <span className="font-mono text-[11px] text-[var(--cf-ink-muted)] tabular-nums">
                  {selectedOrderedFrameIds.length} of {orderedIds.length} pages
                </span>
              </div>
              <div className="cf-subtle-scroll max-h-40 divide-y divide-[var(--cf-border)] overflow-y-auto rounded-xl border border-[var(--cf-border)] bg-[var(--cf-surface-muted)]/60">
                {orderedIds.map((id, idx) => {
                  const frame = framesById.get(id);
                  if (!frame) return null;
                  const included = !excludedIds.has(id);
                  const pageNumber = included
                    ? selectedOrderedFrameIds.indexOf(id) + 1
                    : null;

                  return (
                    <div
                      key={id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 transition-opacity ${
                        included ? 'opacity-100' : 'opacity-50'
                      }`}
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={included}
                          onChange={() => toggleIncludeFrame(id)}
                          className="h-3.5 w-3.5 shrink-0 accent-[var(--cf-accent)]"
                        />
                        <span className="w-5 shrink-0 font-mono text-[11px] text-[var(--cf-ink-muted)] tabular-nums">
                          {pageNumber !== null ? `${pageNumber}.` : '—'}
                        </span>
                        <span className="truncate text-xs text-[var(--cf-ink)]">
                          {frame.name?.trim() || `Slide ${idx + 1}`}
                        </span>
                      </label>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveFrameOrder(idx, -1)}
                          aria-label="Move page up"
                          title="Move earlier"
                          className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface)] hover:text-[var(--cf-ink)] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === orderedIds.length - 1}
                          onClick={() => moveFrameOrder(idx, 1)}
                          aria-label="Move page down"
                          title="Move later"
                          className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface)] hover:text-[var(--cf-ink)] disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Export Buttons */}
          <div className="flex flex-col gap-2 border-t border-[var(--cf-border)] pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={handlePDF}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--cf-accent)] px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[var(--cf-accent-hover)] disabled:opacity-50 dark:text-[#13161A]"
            >
              <FileText className="h-4 w-4" />
              {onlyFrameId === 'all' && frames.length > 1
                ? `Export PDF (${selectedOrderedFrameIds.length} Sequenced Pages)`
                : 'Export PDF'}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handlePNG}
                className="flex items-center justify-center gap-2 rounded-xl border border-[var(--cf-border)] bg-[var(--cf-surface-muted)] px-4 py-2 text-xs font-medium text-[var(--cf-ink)] whitespace-nowrap transition-colors hover:opacity-90 disabled:opacity-50"
              >
                <ImageIcon className="h-4 w-4" />
                Export PNG
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleCopy}
                className="flex items-center justify-center gap-2 rounded-xl border border-[var(--cf-border)] bg-[var(--cf-surface-muted)] px-4 py-2 text-xs font-medium text-[var(--cf-ink)] whitespace-nowrap transition-colors hover:opacity-90 disabled:opacity-50"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy PNG'}
              </button>
              <button
                type="button"
                onClick={handleSVG}
                className="flex items-center justify-center gap-2 rounded-xl border border-[var(--cf-border)] bg-[var(--cf-surface)] px-4 py-2 text-xs font-medium text-[var(--cf-ink)] whitespace-nowrap transition-colors hover:bg-[var(--cf-surface-muted)]"
              >
                <FileCode2 className="h-4 w-4" />
                Vector SVG
              </button>
              <button
                type="button"
                onClick={handleJSON}
                className="flex items-center justify-center gap-2 rounded-xl border border-[var(--cf-border)] bg-[var(--cf-surface)] px-4 py-2 text-xs font-medium text-[var(--cf-ink)] whitespace-nowrap transition-colors hover:bg-[var(--cf-surface-muted)]"
              >
                <FileJson className="h-4 w-4" />
                Save Local File
              </button>
            </div>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-[var(--cf-ink-muted)]">
            <Download className="h-3.5 w-3.5 shrink-0" />
            All exports render locally on your PC — no uploads or internet required.
          </p>
        </div>
      </div>
    </div>
  );
};
