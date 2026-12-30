import React, {useMemo, useState} from 'react';
import {Copy, FolderOpen, Pencil, Plus, Search, Trash2, X} from 'lucide-react';
import type {BoardDocument} from '../types';

interface BoardLibraryDrawerProps {
  isOpen: boolean;
  boards: BoardDocument[];
  activeBoardId: string;
  onClose: () => void;
  onSelectBoard: (id: string) => void;
  onCreateBoard: () => void;
  onRenameBoard: (id: string, title: string) => void;
  onDuplicateBoard: (id: string) => void;
  onDeleteBoard: (id: string) => void;
  onImportFile: () => void;
}

function formatRelative(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(ts).toLocaleDateString();
}

export const BoardLibraryDrawer: React.FC<BoardLibraryDrawerProps> = ({
  isOpen,
  boards,
  activeBoardId,
  onClose,
  onSelectBoard,
  onCreateBoard,
  onRenameBoard,
  onDuplicateBoard,
  onDeleteBoard,
  onImportFile,
}) => {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return boards;
    return boards.filter((b) => b.title.toLowerCase().includes(q));
  }, [boards, query]);

  if (!isOpen) return null;

  const commitRename = (id: string) => {
    const trimmed = draftTitle.trim();
    if (trimmed) onRenameBoard(id, trimmed);
    setEditingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex bg-black/25 backdrop-blur-[1px] dark:bg-black/45"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Local boards library"
        className="cf-panel flex h-full w-full max-w-xs flex-col border-y-0 border-l-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--cf-border)] px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-[var(--cf-ink)]">Your Local Boards</h2>
            <p className="text-[11px] text-[var(--cf-ink-muted)] tabular-nums">
              {boards.length} saved offline
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close library"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2 border-b border-[var(--cf-border)] p-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCreateBoard}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--cf-accent)] px-3 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[var(--cf-accent-hover)] dark:text-[#13161A]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Board
            </button>
            <button
              type="button"
              onClick={onImportFile}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--cf-border)] bg-[var(--cf-surface-muted)] px-3 py-2 text-xs font-medium text-[var(--cf-ink)] whitespace-nowrap transition-colors hover:opacity-90"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Open
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--cf-ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search boards..."
              className="w-full rounded-lg border border-[var(--cf-border)] bg-[var(--cf-surface-muted)] py-1.5 pr-3 pl-8 text-xs text-[var(--cf-ink)] placeholder:text-[var(--cf-ink-muted)] focus:border-[var(--cf-accent)] focus:outline-none"
            />
          </div>
        </div>

        <div className="cf-subtle-scroll flex-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-[var(--cf-ink-muted)]">
              No local boards match your search.
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {filtered.map((board) => {
                const isActive = board.id === activeBoardId;
                const frameCount = board.elements.filter((e) => e.type === 'frame').length;
                const itemCount = board.elements.filter((e) => e.type !== 'frame').length;

                return (
                  <div
                    key={board.id}
                    className={`group flex items-start justify-between gap-2 rounded-lg px-3 py-2.5 transition-colors ${
                      isActive
                        ? 'bg-[var(--cf-accent-soft)]'
                        : 'hover:bg-[var(--cf-surface-muted)]'
                    }`}
                  >
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() => onSelectBoard(board.id)}
                      onDoubleClick={() => {
                        setEditingId(board.id);
                        setDraftTitle(board.title);
                      }}
                    >
                      {editingId === board.id ? (
                        <input
                          type="text"
                          autoFocus
                          onFocus={(e) => e.currentTarget.select()}
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onBlur={() => commitRename(board.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(board.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full rounded border border-[var(--cf-accent)] bg-[var(--cf-surface)] px-1.5 py-0.5 text-xs font-medium text-[var(--cf-ink)] focus:outline-none"
                        />
                      ) : (
                        <div
                          className={`truncate text-xs font-semibold ${
                            isActive ? 'text-[var(--cf-accent-ink)]' : 'text-[var(--cf-ink)]'
                          }`}
                        >
                          {board.title}
                        </div>
                      )}
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--cf-ink-muted)] tabular-nums">
                        <span>{itemCount} items</span>
                        {frameCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{frameCount} slides</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{formatRelative(board.updatedAt)}</span>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5 opacity-70 group-hover:opacity-100">
                      <button
                        type="button"
                        title="Rename board"
                        aria-label={`Rename ${board.title}`}
                        onClick={() => {
                          setEditingId(board.id);
                          setDraftTitle(board.title);
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface)] hover:text-[var(--cf-ink)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Duplicate board"
                        aria-label={`Duplicate ${board.title}`}
                        onClick={() => onDuplicateBoard(board.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface)] hover:text-[var(--cf-ink)]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {boards.length > 1 && (
                        <button
                          type="button"
                          title="Delete board"
                          aria-label={`Delete ${board.title}`}
                          onClick={() => onDeleteBoard(board.id)}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-red-600 hover:bg-red-500/15 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-[var(--cf-border)] px-4 py-3 text-[11px] text-[var(--cf-ink-muted)]">
          Auto-saved in browser IndexedDB. Open any `.chalkflow.json` or `.excalidraw` file anytime.
        </div>
      </div>
    </div>
  );
};
