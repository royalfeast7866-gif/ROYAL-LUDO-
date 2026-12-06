import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8A158]/45 bg-[#123325] hover:bg-[#194532] px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 text-[#E2B866]" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 text-[#E2B866]" />
        )}
        <span>{isInstallable ? 'Install Android App' : 'Get Android App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install Android App Guide"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#C8A158]/40 bg-[#0E261C] p-5 text-[#FAF6EE] shadow-2xl flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-[#FAF6EE]">
                {isIOS ? 'Install on iPhone / iPad' : 'Install on Android Phone'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#16382A] hover:bg-[#1E4A38] text-emerald-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-sm text-emerald-100/85 space-y-2 list-decimal list-inside">
                <li>
                  Tap the <strong>Share</strong> icon in Safari.
                </li>
                <li>
                  Tap <strong>Add to Home Screen</strong> to launch fullscreen like an app.
                </li>
              </ol>
            ) : (
              <ol className="text-sm text-emerald-100/85 space-y-2 list-decimal list-inside">
                <li>
                  Open this game in <strong>Google Chrome</strong> on your Android phone.
                </li>
                <li>
                  Tap the <strong>⋮ Menu</strong> in the top-right corner.
                </li>
                <li>
                  Tap <strong>Add to Home screen</strong> or <strong>Install app</strong> to play
                  fullscreen and offline.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-1 w-full py-2.5 rounded-xl font-semibold text-sm text-[#1A120B] bg-[#E2B866] hover:bg-[#ECC77D] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
