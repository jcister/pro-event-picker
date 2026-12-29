import { Download, Share, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'pro_event_picker_pwa_dismissed_v1';

interface InstallPwaBannerProps {
  hidden?: boolean;
}

export function InstallPwaBanner({ hidden = false }: InstallPwaBannerProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);
    if (standalone) return;

    const ua = window.navigator.userAgent;
    const isIos = /iphone|ipad|ipod/i.test(ua);
    const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios|opios/i.test(ua);
    if (isIos && isSafari) {
      setIsIosSafari(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } catch {
      // ignore prompt errors
    } finally {
      setInstalling(false);
    }
  };

  if (hidden || isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIosSafari) return null;

  return (
    <div
      role="region"
      aria-label="Install Pro Event Picker app"
      className="fixed bottom-4 left-4 right-4 sm:left-5 sm:right-auto sm:max-w-sm z-40 gala-panel rounded-2xl p-3.5 shadow-2xl border border-white/15 flex items-center gap-3"
    >
      <img
        src="/icon-192.png"
        alt="Pro Event Picker"
        className="w-11 h-11 rounded-xl shrink-0 shadow-md"
      />

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[var(--text-main)] leading-tight">
          Install Pro Event Picker
        </p>
        {deferredPrompt ? (
          <p className="mt-0.5 text-xs text-[var(--text-muted)] leading-snug">
            Launch like a native app &amp; run draws offline.
          </p>
        ) : (
          <p className="mt-0.5 text-xs text-[var(--text-muted)] leading-snug">
            Tap <Share className="inline w-3.5 h-3.5 -mt-0.5 mx-0.5 text-[var(--stage-gold)]" />{' '}
            Share, then <strong>Add to Home Screen</strong>.
          </p>
        )}
      </div>

      {deferredPrompt && (
        <button
          type="button"
          disabled={installing}
          onClick={handleInstall}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl gala-primary-btn text-xs font-semibold transition-transform active:scale-95 disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{installing ? 'Installing…' : 'Install'}</span>
        </button>
      )}

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss install banner"
        className="shrink-0 p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-white/10 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
