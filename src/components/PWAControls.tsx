import React, {useState} from 'react';
import {Download, WifiOff} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--cf-accent)] px-2.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[var(--cf-accent-hover)] dark:text-[#13161A]"
      >
        <Download className="h-3.5 w-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--cf-border)] bg-[var(--cf-surface)] px-2.5 text-xs font-medium text-[var(--cf-ink)] whitespace-nowrap hover:bg-[var(--cf-surface-muted)]"
        >
          Install
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
            <div className="cf-panel w-full max-w-sm rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-[var(--cf-ink)]">
                Install ChalkFlow Studio
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[var(--cf-ink-muted)]">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Select <strong>Add to Home Screen</strong> for offline access.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-[var(--cf-surface-muted)] py-2 text-xs font-medium text-[var(--cf-ink)]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 left-4 z-40 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/95 px-3 py-1.5 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5" />
      Offline Mode — Saved locally
    </div>
  );
};
