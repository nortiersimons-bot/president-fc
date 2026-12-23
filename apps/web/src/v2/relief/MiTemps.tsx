/** La mi-temps derrière le bar : trois postes, une file devant chacun, et le président qui envoie son monde où il faut. */
import { useEffect, useRef, useState } from 'react';
import { appeler, avancerFile, deplacer, fileDe, ouvrirFile, type FileBar, type MatchJoue, type Partie, type PosteBar } from '@president-fc/engine';
import { Visage } from '../Visage.tsx';
import { occasion, sifflet } from '../son.ts';
import { Icone, Scene } from './Relief.tsx';
import type { MondeSalle } from './salles.ts';
import { etatBuvette } from './Salles.tsx';

export interface ServiceFait { servis: number; partis: number }
const NOM: Record<PosteBar, string> = { pompe: 'Boissons', caisse: 'Caisse', frites: 'Frites', cafe: 'Café' };
const humeur = (n: number, bras: number) => (n > 2 + bras * 2 || (n > 1 && !bras) ? 'rouge' : n > 1 + bras ? 'jaune' : 'vert');

export function MiTempsEcran({ p, m, renfort, onFin }: { p: Partie; m: MatchJoue; renfort: boolean; onFin: (r: ServiceFait | null) => void }) {
  const [f] = useState<FileBar>(() => ouvrirFile(p, m, renfort)), [parti, setParti] = useState(false), [choisi, setChoisi] = useState<string | null>(null), [, voir] = useState(0);
  const [etat] = useState(() => ({ ...etatBuvette(p), postes: f.postes })), bouton = useRef<HTMLButtonElement>(null);
  // De gauche à droite comme derrière le comptoir.
  const postes: PosteBar[] = ['pompe', 'caisse', f.postes[2]!];
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [parti, f.finie]);
  useEffect(() => {
    if (!parti) return;
    let raf = 0, avant = 0, cumul = 0;
    const tour = (t: number) => {
      const dt = avant ? Math.min(.25, (t - avant) / 1000) : 0; avant = t; cumul += dt;
      if (cumul >= .1) { const perdus = f.partis; avancerFile(f, cumul); cumul %= .1; if (f.partis > perdus && !f.finie) occasion(); voir((n) => n + 1); }
      if (f.finie) { sifflet(1); return; }
      raf = requestAnimationFrame(tour);
    };
    raf = requestAnimationFrame(tour);
    return () => cancelAnimationFrame(raf);
  }, [parti]);
  const envoyer = (x: PosteBar) => { if (!parti || f.finie) return; if (choisi) { deplacer(f, choisi, x); setChoisi(null); } else appeler(f, x); voir((n) => n + 1); };
  const reste = Math.max(0, Math.ceil(f.duree - f.t)), part = f.servis / Math.max(1, f.servis + f.partis);
  return (
    <div className="relief-balade mitemps" role="dialog" aria-modal="true" aria-label="La buvette à la mi-temps">
      <Scene<MondeSalle>
        famille="mitemps" cle={JSON.stringify(etat)} creer={(u) => u.creerBuvette(etat)} regler={(x) => x.suivreFile?.(f)} vue={(x) => x.vues.salle!} cleVue="salle" label="Le bar à la mi-temps" className="relief-plein" repli={null}
        marge={() => (innerWidth < 900 ? [0, 210] : [0, 150])}
        reperes={[
          ...postes.map((x) => { const n = fileDe(f, x).length; return { id: x, ton: 'nom' as const, at: (w: MondeSalle) => (parti && n > 0 ? w.at[x] ?? null : null), contenu: <b className={`mt-n ${humeur(n, f.serveurs.filter((s) => s.poste === x).length)}`}>{n}</b> }; }),
          ...f.serveurs.map((s, i) => ({ id: s.id, ton: 'nom' as const, on: choisi === s.id, at: (w: MondeSalle) => w.at[`s${i}`] ?? null, contenu: s.court })),
        ]}
      />
      <div className="mots-haut"><div><strong>Mi-temps</strong><span className="mt-temps" role="timer" aria-label={`${reste} secondes`}><i style={{ width: `${(1 - f.t / f.duree) * 100}%` }} /></span></div>{!f.finie && <button onClick={() => onFin(parti ? { servis: f.servis, partis: f.clients.length - f.servis } : null)}>Quitter</button>}</div>
      <div className="mots-bas">
        {f.finie ? (
          <div className="mt-bilan" aria-live="polite">
            <h3>{part >= .85 ? 'Tout le monde a eu son verre !' : part >= .65 ? 'Belle mi-temps au bar' : part >= .45 ? 'On a paré au plus pressé' : 'La file a eu le dernier mot'}</h3>
            <dl><div><dt>Servis</dt><dd>{f.servis}</dd></div><div><dt>Repartis sans rien</dt><dd>{f.partis}</dd></div></dl>
            <button ref={bouton} className="v2-primary" onClick={() => onFin({ servis: f.servis, partis: f.partis })}>Retour au match</button>
          </div>
        ) : (
          <>
            <p>{!parti ? 'Touchez un poste : quelqu’un y court.' : choisi ? `Où envoyer ${choisi === 'moi' ? 'le président' : f.serveurs.find((s) => s.id === choisi)?.court} ?` : `${f.servis} servis${f.partis ? ` · ${f.partis} repartis` : ''}`}</p>
            <div className="mt-postes">
              {postes.map((x) => {
                const n = fileDe(f, x).length, ici = f.serveurs.filter((s) => s.poste === x);
                return (
                  <div key={x} className={`mt-poste ${parti ? humeur(n, ici.length) : ''}`}>
                    <button className="aller" onClick={() => envoyer(x)} aria-label={`${NOM[x]} : ${n} qui attendent, ${ici.length} qui servent. Envoyer quelqu’un.`}><Icone n={x === 'caisse' ? 'billet' : x === 'frites' ? 'frites' : x === 'cafe' ? 'cafe' : 'biere'} /><strong>{NOM[x]}</strong><b>{n}</b></button>
                    <div className="bras">{ici.map((s) => <button key={s.id} className={choisi === s.id ? 'on' : ''} aria-pressed={choisi === s.id} aria-label={`Choisir ${s.nom}`} disabled={!parti} onClick={() => setChoisi(choisi === s.id ? null : s.id)}><Visage p={p} id={s.genre === 'moi' ? 'president' : s.id} nom={s.nom} genre={s.genre === 'moi' ? 'owner' : 'supporter'} taille={40} /></button>)}</div>
                  </div>
                );
              })}
            </div>
            {!parti && <button ref={bouton} className="v2-primary" onClick={() => setParti(true)}>Ouvrir le bar</button>}
          </>
        )}
      </div>
    </div>
  );
}
