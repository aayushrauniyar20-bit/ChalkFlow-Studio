import React, {useState} from 'react';
import {MonitorDown, X} from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  {keys: 'V', desc: 'Select & transform elements'},
  {keys: 'H / Space + Drag', desc: 'Pan infinite canvas'},
  {keys: 'R / D / O', desc: 'Rectangle, Diamond, Ellipse'},
  {keys: 'A / L', desc: 'Smart Arrow & Line'},
  {keys: 'P / T / E', desc: 'Freehand Pen, Text, Eraser'},
  {keys: 'F', desc: 'Add 16:9 Presentation Frame'},
  {keys: 'K', desc: 'Fading Laser Pointer'},
  {keys: 'Ctrl + Z / Shift + Z', desc: 'Undo / Redo'},
  {keys: 'Ctrl + D', desc: 'Duplicate selection'},
  {keys: 'Delete / Backspace', desc: 'Delete selected elements'},
  {keys: 'Mouse Wheel / Ctrl ±', desc: 'Zoom canvas in or out'},
  {keys: '← / →', desc: 'Jump between slides in Present Mode'},
  {keys: 'Esc', desc: 'Exit Present Mode or clear selection'},
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({isOpen, onClose}) => {
  const [tab, setTab] = useState<'shortcuts' | 'windows'>('shortcuts');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px] dark:bg-black/55"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Shortcuts and Windows desktop guide"
        className="cf-panel w-full max-w-lg rounded-2xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[var(--cf-border)] pb-3">
          <div className="flex items-center gap-1 rounded-lg bg-[var(--cf-surface-muted)] p-0.5">
            <button
              type="button"
              onClick={() => setTab('shortcuts')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'shortcuts'
                  ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                  : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
              }`}
            >
              Keyboard Shortcuts
            </button>
            <button
              type="button"
              onClick={() => setTab('windows')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === 'windows'
                  ? 'bg-[var(--cf-surface)] text-[var(--cf-ink)] shadow-sm'
                  : 'text-[var(--cf-ink-muted)] hover:text-[var(--cf-ink)]'
              }`}
            >
              <MonitorDown className="h-3.5 w-3.5" />
              Windows Desktop (.exe)
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cf-ink-muted)] hover:bg-[var(--cf-surface-muted)] hover:text-[var(--cf-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {tab === 'shortcuts' ? (
          <div className="cf-subtle-scroll mt-3.5 max-h-[60vh] overflow-y-auto">
            <div className="divide-y divide-[var(--cf-border)] text-xs">
              {SHORTCUTS.map((item) => (
                <div key={item.keys} className="flex items-center justify-between gap-4 py-2">
                  <span className="text-[var(--cf-ink)]">{item.desc}</span>
                  <kbd className="shrink-0 rounded-md border border-[var(--cf-border)] bg-[var(--cf-surface-muted)] px-2 py-0.5 font-mono text-[11px] text-[var(--cf-ink-muted)]">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3 text-xs leading-relaxed text-[var(--cf-ink)]">
            <p className="text-[var(--cf-ink-muted)]">
              ChalkFlow Studio works completely offline in two ways on Windows:
            </p>
            <div className="rounded-xl border border-[var(--cf-border)] bg-[var(--cf-surface-muted)] p-3">
              <div className="font-semibold text-[var(--cf-ink)]">
                Option 1 · Instant Install (No Code Needed)
              </div>
              <p className="mt-1 text-[var(--cf-ink-muted)]">
                Open ChalkFlow Studio in Microsoft Edge or Google Chrome, click the Install Desktop
                App button in the top right (or browser address bar icon), and pin it to your
                Windows taskbar. All assets cache locally for 100% offline use.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--cf-border)] bg-[var(--cf-surface-muted)] p-3">
              <div className="font-semibold text-[var(--cf-ink)]">
                Option 2 · Standalone Windows Installer (.exe)
              </div>
              <p className="mt-1 text-[var(--cf-ink-muted)]">
                This project includes ready-to-use Electron scripts (`electron/main.cjs`,
                `electron/preload.cjs`, and `electron-builder.yml`). On your Windows PC with Node.js
                installed:
              </p>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-[#13161A] p-2.5 font-mono text-[11px] text-[#ECEFF4]">
{`npm install
npm install -D electron electron-builder
npm run electron:build:win`}
              </pre>
              <p className="mt-1.5 text-[11px] text-[var(--cf-ink-muted)]">
                Outputs a standalone Windows `.exe` installer and portable executable in the
                `release/` folder.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
