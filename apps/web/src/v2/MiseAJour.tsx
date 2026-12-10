/** Réglages : version installée, dernière version en ligne, et mise à jour forcée. */
import { useEffect, useState } from 'react';
import { ENGINE_VERSION } from '@president-fc/engine';
import { Card } from './ui.tsx';

declare const __PFC_BUILD__: string;

function plusRecente(a: string, b: string): boolean {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

export function MiseAJour() {
  const [enLigne, setEnLigne] = useState<string | null>(null);
  const [etat, setEtat] = useState<'verif' | 'ok' | 'hors-ligne'>('verif');
  const [encours, setEncours] = useState(false);
  const verifier = async () => {
    setEtat('verif');
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
      const j = (await r.json()) as { version: string };
      setEnLigne(j.version);
      setEtat('ok');
    } catch {
      setEtat('hors-ligne');
    }
  };
  useEffect(() => { void verifier(); }, []);
  const forcer = async () => {
    setEncours(true);
    try {
      // On oublie l'ancienne version : service worker et fichiers en cache. Les parties sauvegardées ne sont pas touchées.
      const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
      await Promise.all(regs.map((r) => r.unregister()));
      if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
    } finally {
      location.replace(`${location.pathname}?maj=${Date.now()}`);
    }
  };
  const aJour = enLigne !== null && !plusRecente(enLigne, ENGINE_VERSION);
  const date = new Date(__PFC_BUILD__).toLocaleString('fr-BE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return (
    <Card title="Mise à jour du jeu">
      <ul className="v2-ca">
        <li><strong>Version installée : {ENGINE_VERSION}</strong><small className="v2-muted">mise en ligne le {date}</small></li>
        <li>
          <strong>Dernière version en ligne : {etat === 'verif' ? 'vérification…' : etat === 'hors-ligne' ? 'impossible de vérifier (pas de réseau)' : enLigne}</strong>
          {etat === 'ok' && <small className="v2-muted">{aJour ? 'Vous avez la dernière version.' : 'Une version plus récente existe : forcez la mise à jour.'}</small>}
        </li>
      </ul>
      <p className="v2-muted">La mise à jour forcée recharge le jeu depuis Internet. Vos parties sauvegardées sont conservées.</p>
      <div className="v2-actions">
        <button className="v2-ghost" onClick={() => void verifier()}>Vérifier</button>
        <button className={aJour ? 'v2-ghost' : 'v2-primary'} disabled={encours} onClick={() => void forcer()}>{encours ? 'Mise à jour…' : 'Forcer la mise à jour'}</button>
      </div>
    </Card>
  );
}
