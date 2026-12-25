"use client";

import { Download, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useInstallApp } from "./use-install-app";

export default function InstallPrompt() {
  const {installed, canPrompt, install} = useInstallApp();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => undefined);
  }, []);


  if (dismissed || !canPrompt || installed) return null;
  return <aside className="install-prompt" aria-label="Install Magical Housee">
    <div><b>Keep Magical Housee close</b><span>Install this web app on your device.</span></div>
    <button className="install-action" onClick={async () => { await install(); setDismissed(true); }}><Download size={16}/> Install</button>
    <button className="dismiss-install" aria-label="Dismiss install prompt" onClick={() => setDismissed(true)}><X size={17}/></button>
  </aside>;
}
