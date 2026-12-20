import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, WifiOff, Wifi, X, Share } from 'lucide-react';

export default function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [showIosTip, setShowIosTip] = useState(false);
  const [updateRegistration, setUpdateRegistration] = useState(null);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [justReconnected, setJustReconnected] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  useEffect(() => {
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true;

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      if (!isStandalone && !sessionStorage.getItem('pwa_install_dismissed')) {
        setShowInstallBanner(true);
      }
    };

    const handleAppInstalled = () => {
      setShowInstallBanner(false);
      setDeferredPrompt(null);
    };

    const handleUpdateAvailable = (e) => {
      setUpdateRegistration(e.detail || null);
    };

    const handleOnline = () => {
      setIsOnline(true);
      setJustReconnected(true);
      window.dispatchEvent(new CustomEvent('leadscanner:sync-offline-queue'));
      setTimeout(() => setJustReconnected(false), 4000);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setJustReconnected(false);
    };

    const handlePendingCount = (e) => {
      setPendingSyncCount(Number(e.detail?.count || 0));
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('sw:update-available', handleUpdateAvailable);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('leadscanner:offline-queue-updated', handlePendingCount);

    // Dica discreta para iPhone/iPad Safari quando ainda não está instalado
    const ua = navigator.userAgent || '';
    const isIos = /iphone|ipad|ipod/i.test(ua);
    const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    if (isIos && isSafari && !isStandalone && !localStorage.getItem('pwa_ios_tip_dismissed')) {
      setShowIosTip(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('sw:update-available', handleUpdateAvailable);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('leadscanner:offline-queue-updated', handlePendingCount);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowInstallBanner(false);
    }
    setDeferredPrompt(null);
  };

  const handleUpdateClick = () => {
    if (updateRegistration?.waiting) {
      updateRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  };

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[9999] pointer-events-none flex flex-col items-center gap-2 px-3"
      style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}
    >
      {!isOnline && (
        <div className="pointer-events-auto w-full max-w-md bg-amber-500/95 text-slate-950 px-3.5 py-2 rounded-xl shadow-lg flex items-center justify-between gap-2 text-xs font-semibold backdrop-blur-md">
          <div className="flex items-center gap-2">
            <WifiOff size={15} className="shrink-0" />
            <span>
              Modo Offline — exibindo dados em cache
              {pendingSyncCount > 0 ? ` (${pendingSyncCount} pendente${pendingSyncCount > 1 ? 's' : ''})` : ''}
            </span>
          </div>
        </div>
      )}

      {isOnline && justReconnected && (
        <div className="pointer-events-auto w-full max-w-md bg-emerald-600/95 text-white px-3.5 py-2 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold backdrop-blur-md">
          <Wifi size={15} className="shrink-0" />
          <span>Conexão restabelecida! Sincronizando alterações...</span>
        </div>
      )}

      {updateRegistration && (
        <div className="pointer-events-auto w-full max-w-md bg-purple-700/95 text-white px-3.5 py-2.5 rounded-xl shadow-xl border border-purple-400/40 flex items-center justify-between gap-2 text-xs">
          <span className="font-medium">Nova versão do Lead Scanner disponível</span>
          <button
            onClick={handleUpdateClick}
            className="flex items-center gap-1.5 bg-white text-purple-900 font-bold px-3 py-1.5 rounded-lg shrink-0"
          >
            <RefreshCw size={13} /> Atualizar
          </button>
        </div>
      )}

      {showInstallBanner && (
        <div className="pointer-events-auto w-full max-w-md bg-[#131629]/95 text-white px-3.5 py-2.5 rounded-xl shadow-xl border border-purple-500/40 flex items-center justify-between gap-2 text-xs backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icons/icon-192.png" alt="Lead Scanner" className="w-8 h-8 rounded-lg shrink-0" />
            <div className="truncate">
              <div className="font-bold text-white truncate">Instalar Lead Scanner</div>
              <div className="text-[11px] text-gray-300 truncate">Use como aplicativo na tela inicial</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleInstallClick}
              className="flex items-center gap-1 bg-purple-600 hover:bg-purple-500 text-white font-semibold px-3 py-1.5 rounded-lg"
            >
              <Download size={13} /> Instalar
            </button>
            <button
              onClick={() => {
                setShowInstallBanner(false);
                sessionStorage.setItem('pwa_install_dismissed', '1');
              }}
              aria-label="Fechar"
              className="p-1.5 text-gray-400 hover:text-white"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {showIosTip && !showInstallBanner && (
        <div className="pointer-events-auto w-full max-w-md bg-[#131629]/95 text-white px-3.5 py-2.5 rounded-xl shadow-xl border border-blue-500/35 flex items-center justify-between gap-2 text-xs backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            <Share size={15} className="text-blue-400 shrink-0" />
            <span className="text-[11px] text-gray-200 leading-snug">
              Instale no iPhone: toque em <strong>Compartilhar</strong> e depois em <strong>Adicionar à Tela de Início</strong>.
            </span>
          </div>
          <button
            onClick={() => {
              setShowIosTip(false);
              localStorage.setItem('pwa_ios_tip_dismissed', '1');
            }}
            aria-label="Fechar"
            className="p-1.5 text-gray-400 hover:text-white shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
