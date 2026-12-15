import React, { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className={`flex items-center justify-center gap-1.5 rounded-xl bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] font-serif shadow-sm transition cursor-pointer ${
          variant === 'full' ? 'w-full py-2.5 px-4 text-xs' : 'px-3 py-1.5 text-xs'
        }`}
        title="Add Aethel Study to your device homescreen"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Add to Homescreen</span>
      </button>
    );
  }

  return (
    <>
      <button
        onClick={() => setShowGuide(true)}
        className={`flex items-center justify-center gap-1.5 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] bg-[#FAF5ED] dark:bg-[#161412] text-[#4A0E12] dark:text-[#E5B869] hover:bg-[#E8DEC8]/40 font-serif transition cursor-pointer ${
          variant === 'full' ? 'w-full py-2.5 px-4 text-xs' : 'px-3 py-1.5 text-xs'
        }`}
        title="Install Aethel Study as a Homescreen App"
      >
        <Smartphone className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Homescreen App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] p-6 shadow-2xl">
            <span className="font-editorial text-[10px] tracking-widest text-[#C29577] uppercase">
              Installable Sanctuary
            </span>
            <h3 className="font-display text-lg font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1">
              Add Aethel Study to Homescreen
            </h3>
            {isIOS ? (
              <p className="mt-3 text-xs text-[#6B5B52] dark:text-[#B5A89E] leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.<br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.<br />
                3. Tap <strong>Add</strong> to launch Aethel Study like a native app.
              </p>
            ) : (
              <p className="mt-3 text-xs text-[#6B5B52] dark:text-[#B5A89E] leading-relaxed">
                Open your browser menu (or address bar install icon) and select <strong>Install Aethel Study</strong> or <strong>Add to Home screen</strong> for standalone offline access.
              </p>
            )}
            <button
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#4A0E12] py-2 text-xs font-serif text-[#FAF5ED] hover:bg-[#370A0D] transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#4A0E12] border border-[#E5B869] px-3.5 py-2 text-xs font-serif text-[#FAF5ED] shadow-lg">
      <WifiOff className="w-3.5 h-3.5 text-[#E5B869]" />
      <span>Offline Mode — Local records remain available.</span>
    </div>
  );
};
