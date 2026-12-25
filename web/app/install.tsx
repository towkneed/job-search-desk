'use client';

import { useState, useEffect } from 'react';
import { Download } from 'lucide-react';
type Prompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{
    outcome: string;
  }>;
};

export function useInstall() {
  const [request, setRequest] = useState<Prompt | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const offer = (event: Event) => {
      event.preventDefault();
      setRequest(event as Prompt);
    };
    const finish = () => {
      setInstalled(true);
      setRequest(null);
    };
    if (window.matchMedia('(display-mode: standalone)').matches) finish();
    window.addEventListener('beforeinstallprompt', offer);
    window.addEventListener('appinstalled', finish);
    return () => {
      window.removeEventListener('beforeinstallprompt', offer);
      window.removeEventListener('appinstalled', finish);
    };
  }, []);
  async function install() {
    if (!request) return;
    setRequest(null);
    try {
      await request.prompt();
      if ((await request.userChoice).outcome === 'accepted') setInstalled(true);
    } catch {/* The manual instructions below remain available. */}
  }
  if (installed) return null;
  return <article className="pad">
    <h2>Install Job Desk</h2>
    <p>Open the dashboard in its own window. Keep the server running while you work.</p>
    {request ? <button className="primary" onClick={install}><Download />Install Job Desk</button> : <p>In the Chrome menu, choose <b>Cast, save, and share</b>, then <b>Install page as app</b>.</p>}
  </article>;
}
