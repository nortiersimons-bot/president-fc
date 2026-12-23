/** Le bureau du président, à toucher : le téléphone sonne, le courrier s'empile, les coupes et les photos s'ouvrent. */
import { vibrer } from '../vibration.ts';
import { useEffect, useState, type ReactNode } from 'react';
import { assurerMemoire, assurerVie, bureauDe, decisionsOuvertes, portraitDuLook, type Partie, type PhotoEquipe, type ResultatDecision, type SourceDecision } from '@president-fc/engine';
import { DecisionCarte, ResultatCarte } from '../Decisions.tsx';
import { Carnet } from '../Entourage.tsx';
import { moiDe, traitsDe } from '../moi.ts';
import { demanderOnglet } from '../nav.ts';
import { graineDe } from './etat.ts';
import { toilePhoto } from './photo2d.ts';
import { Icone, Scene, type Repere } from './Relief.tsx';
import type { MondeSalle } from './salles.ts';

/** Ceux qui appellent au lieu d'écrire. */
const APPELS: SourceDecision[] = ['presse', 'tele', 'recrue'];
type Objet = 'carnet' | 'telephone' | 'courrier' | 'coupes' | 'photos';

export function PhotoDessin({ f }: { f: PhotoEquipe }) {
  return <canvas className="photo-equipe" role="img" aria-label={`Photo d’équipe ${f.annee}-${f.annee + 1} : ${f.gens.map((g) => g.nom).join(', ')}`} ref={(c) => { if (!c) return; const t = toilePhoto(f, 900); c.width = t.width; c.height = t.height; c.getContext('2d')!.drawImage(t, 0, 0); }} />;
}

export function BureauRelief({ p, onChange, go, repli }: { p: Partie; onChange: (t?: string) => void; go: (m: 'club') => void; repli: ReactNode }) {
  const [sel, setSel] = useState<Objet | null>(null), [vu, setVu] = useState<ResultatDecision | null>(null), [quelle, setQuelle] = useState(0);
  const d = decisionsOuvertes(p), appels = d.filter((x) => APPELS.includes(x.source)), plis = d.filter((x) => !APPELS.includes(x.source)), offre = assurerVie(p).offre, b = bureauDe(p), t = [...assurerMemoire(p).trophees].reverse(), photos = [...(p.photos ?? [])].reverse(), club = p.pyramid.clubs[p.clubId]!;
  const nAppels = appels.length + (offre ? 1 : 0), mois = Number(p.date.slice(5, 7));
  const etat = { graine: graineDe(p.clubId) + 3, couleurs: [...club.colors] as [string, string], rang: b.decor, club: club.short, plis: Math.min(5, plis.length), appels: nAppels, trophees: Math.min(8, t.length), fanions: Math.min(5, b.fanions + (p.sorties?.fanions?.length ?? 0)), photos: (p.photos ?? []).slice(-4), ...moiDe(p), nuit: mois >= 11 || mois <= 2, anciens: (p.siege?.anciens ?? []).map((a) => traitsDe(portraitDuLook(a.look))) };
  const ouvrir = (o: Objet) => { setVu(null); setQuelle(0); setSel(o); }, fermer = () => { setSel(null); setVu(null); };
  const file = sel === 'telephone' ? appels : sel === 'courrier' ? plis : [], photo = photos[Math.min(quelle, photos.length - 1)];
  const pin = (id: Objet, icone: string, label: string, n: number, texte: string): Repere<MondeSalle> => ({ id, on: sel === id, ...(n && (id === 'telephone' || id === 'courrier') ? { ton: 'alerte' as const } : {}), at: (m) => (sel && sel !== id ? null : m.at[id] ?? null), label, contenu: <><span className="r"><Icone n={icone} /></span>{texte}</>, onClick: () => ouvrir(id) });
  useEffect(() => { if (nAppels) vibrer('telephone'); }, []);
  return (
    <>
      <Scene<MondeSalle>
        famille="bureau" cle={JSON.stringify(etat)} creer={(u) => u.creerBureau(etat)} vue={(m) => (sel && m.vues[sel]) || m.vues.salle!} cleVue={sel ?? 'salle'} label={b.nom} className="relief-cadre relief-salle" repli={repli}
        reperes={[
          pin('telephone', 'telephone', nAppels ? `${nAppels} appel${nAppels > 1 ? 's' : ''} : décrocher` : 'Téléphone', nAppels, nAppels ? 'Décrocher' : 'Téléphone'),
          pin('courrier', 'lettre', plis.length ? `${plis.length} pli${plis.length > 1 ? 's' : ''} : ouvrir` : 'Courrier', plis.length, plis.length ? `${plis.length} pli${plis.length > 1 ? 's' : ''}` : 'Courrier'),
          pin('coupes', 'coupe', `${t.length} trophée${t.length > 1 ? 's' : ''} : regarder`, t.length, t.length ? `${t.length}` : 'Étagère'),
          pin('carnet', 'carnet', 'Carnet d’adresses : ouvrir', 0, 'Carnet'),
          pin('photos', 'photo', `${photos.length} photo${photos.length > 1 ? 's' : ''} d’équipe : regarder`, photos.length, 'Photos'),
        ]}
      />
      {sel && (
        <section className="bureau-objet" aria-label={{ telephone: 'Téléphone', courrier: 'Courrier', coupes: 'Trophées', photos: 'Photos d’équipe', carnet: 'Carnet d’adresses' }[sel]}>
          {sel === 'carnet' ? <Carnet p={p} onChange={onChange} /> : vu ? <ResultatCarte p={p} r={vu} onFermer={() => setVu(null)} />
            : file[0] ? <DecisionCarte key={file[0].cle} p={p} d={file[0]} onTranche={(r) => { setVu(r); onChange(); }} />
              : sel === 'telephone' && offre ? <div className="bureau-ligne"><p><strong>{offre.nom}</strong> voudrait parler partenariat.</p><button className="v2-primary" onClick={() => { demanderOnglet('partenaires'); go('club'); }}>Négocier</button></div>
                : sel === 'telephone' ? <p>Pas un appel. Profitez-en, ça ne durera pas.</p>
                  : sel === 'courrier' ? <p>La corbeille est vide. Le facteur se repose.</p>
                    : sel === 'coupes' ? (t.length ? <ul className="bureau-coupes">{t.map((x, i) => <li key={i}><Icone n="coupe" /><strong>{x.titre}</strong><span>{x.annee}-{x.annee + 1}</span></li>)}</ul> : <p>L’étagère attend sa première coupe. Pour l’instant, elle tient des classeurs.</p>)
                      : photo ? <><PhotoDessin f={photo} />{photos.length > 1 && <div className="bureau-pages"><button className="v2-ghost" disabled={quelle >= photos.length - 1} onClick={() => setQuelle(quelle + 1)}>Plus ancienne</button><button className="v2-ghost" disabled={quelle === 0} onClick={() => setQuelle(quelle - 1)}>Plus récente</button></div>}</>
                        : <p>Un clou et une trace sur le mur. Le photographe passe entre la fin juillet et septembre.</p>}
          <button className="v2-ghost" onClick={fermer}>Revenir au bureau</button>
        </section>
      )}
    </>
  );
}
