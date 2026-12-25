'use client';

import {useEffect, useState, useSyncExternalStore} from 'react';

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'}>;
};

const installedKey = 'magical-housee-web-app-installed';

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & {standalone?: boolean}).standalone === true;
}

function installedSnapshot() {
  try { return isStandalone() || localStorage.getItem(installedKey) === '1'; }
  catch { return isStandalone(); }
}
function subscribeInstalled(callback:()=>void) {
  const media=window.matchMedia('(display-mode: standalone)');
  window.addEventListener('storage',callback);
  window.addEventListener('appinstalled',callback);
  window.addEventListener('housee-install-changed',callback);
  media.addEventListener('change',callback);
  return ()=>{window.removeEventListener('storage',callback);window.removeEventListener('appinstalled',callback);window.removeEventListener('housee-install-changed',callback);media.removeEventListener('change',callback);};
}
export function useInstallApp() {
  const installed=useSyncExternalStore(subscribeInstalled,installedSnapshot,()=>false);
  const [promptEvent, setPromptEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallEvent);
      // A new install prompt after a previous installation means the app was removed.
      try { localStorage.removeItem(installedKey); } catch {}
      window.dispatchEvent(new Event('housee-install-changed'));
    };
    const onInstalled = () => {
      setPromptEvent(null);
      try { localStorage.setItem(installedKey, '1'); } catch {}
      window.dispatchEvent(new Event('housee-install-changed'));
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    setPromptEvent(null);
    return choice.outcome === 'accepted';
  }

  return {installed, canPrompt: !!promptEvent, install};
}
