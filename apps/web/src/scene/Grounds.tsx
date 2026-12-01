/**
 * Transformation v2 · lot E : les lieux du club habités par leurs gens, chacun avec son propre décor.
 *
 * - Centre d'entraînement : la pelouse vue d'en haut ; la séance du moment s'il y en a une (planning de l'entraîneur),
 *   les joueurs disponibles à l'exercice, l'infirmerie et les suspendus à part, les joueurs qui attendent le président.
 * - Académie : le tableau en liège du recruteur jeunes, une fiche épinglée par jeune (niveau estimé, minutes avec
 *   l'équipe première, approche étrangère en cours).
 * - Salle de presse : le mur des partenaires, les micros des médias qui attendent une réponse, les coupures de presse.
 * - Local des supporters : les bâches de chaque organisation au plafond, ce que chacune a retenu en dernier, le sens
 *   de sa confiance.
 * Tout est lu dans le moteur (grounds.ts) à chaque affichage (la partie change en place) ; chaque geste appelle une
 * action existante du moteur.
 */
import { useState } from 'react';
import {
  FREE_INTERVIEW_DAYS, FREE_TOPICS, academyView, stadiumScene, cents, formatEuros, pressRoomView, supportersLocalView, trainingView,
  type Career, type FreeTopic, type Position, type TrainingPlayer,
} from '@president-fc/engine';
import { shortDate } from '../format.ts';
import { PlayerConversationSheet } from './SceneSheets.tsx';
import { useNarrow } from './CampusScene.tsx';
import { SimDossierSheet } from '../p5/SimDossier.tsx';

const eur = (e: number) => formatEuros(cents(Math.round(e) * 100));
/** Encre lisible sur un fond : noir ou blanc, celle qui contraste le plus (WCAG). */
const ink = (bg: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(bg.trim());
  if (!m) return '#fff';
  const n = parseInt(m[1]!, 16);
  const ch = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
  return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05) ? '#111' : '#fff';
};
const initials = (last: string) => last.replace(/^(van |de |le |la |du |da )/i, '').slice(0, 3).toUpperCase();

/* ------------------------------------------------------------------ */
/* Centre d'entraînement                                               */
/* ------------------------------------------------------------------ */

type Group = 'gk' | 'def' | 'mid' | 'att';
const GROUP_OF: Record<Position, Group> = { GK: 'gk', CB: 'def', FB: 'def', DM: 'mid', CM: 'mid', AM: 'mid', W: 'att', ST: 'att' };
const DRILL: Record<Group, string> = { gk: 'Gardiens : arrêts', def: 'Défenseurs : rondo', mid: 'Milieux : conservation', att: 'Attaquants : finition' };

/** Où se tient chaque joueur pendant la séance : un exercice par ligne, placement déterministe. */
function spots(list: TrainingPlayer[]) {
  const by: Record<Group, TrainingPlayer[]> = { gk: [], def: [], mid: [], att: [] };
  for (const p of list) by[GROUP_OF[p.position]].push(p);
  const out: { p: TrainingPlayer; x: number; y: number }[] = [];
  by.gk.forEach((p, i) => out.push({ p, x: 30 + (i % 2) * 22, y: 92 + Math.floor(i / 2) * 26 + (i % 2) * 12 }));
  const ring = (arr: TrainingPlayer[], cx: number, cy: number, r: number) => arr.forEach((p, i) => {
    const a = (i / Math.max(1, arr.length)) * Math.PI * 2 - Math.PI / 2;
    out.push({ p, x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.8 });
  });
  ring(by.def, 128, 110, Math.max(26, by.def.length * 5.5));
  ring(by.mid, 232, 110, Math.max(26, by.mid.length * 5.5));
  by.att.forEach((p, i) => out.push({ p, x: 318 + (i % 2) * 18, y: 50 + i * (120 / Math.max(1, by.att.length - 1 || 1)) }));
  return out;
}

export function TrainingGround({ career, onOpenPlayer, onAct }: { career: Career; onOpenPlayer: (id: string) => void; onAct: (fn: (c: Career) => string) => void }) {
  const v = trainingView(career);
  const colors = career.world.clubs[career.clubId]!.colors ?? ['#1f6f43', '#ffffff'];
  const shirt = colors[0].toLowerCase() === '#ffffff' ? colors[1] : colors[0];
  const [talk, setTalk] = useState<string | null>(null);
  const [dossier, setDossier] = useState<number | null>(null);
  const groupe = v.players.filter((p) => p.status === 'groupe');
  const placed = v.session.on ? spots(groupe) : [];
  const waiting = v.players.filter((p) => p.waiting);
  const out = v.players.filter((p) => p.status !== 'groupe');
  const open = (p: TrainingPlayer) => (p.waiting ? setTalk(p.id) : onOpenPlayer(p.id));
  return (
    <section className="tg" data-testid="training-ground" data-session={v.session.on ? 'on' : 'off'}>
      <header className="tg-head">
        <div>
          <span className="p5-kicker">Centre d’entraînement · {v.partLabel.toLowerCase()}</span>
          <h2>{v.session.on ? v.session.label.charAt(0).toUpperCase() + v.session.label.slice(1) : 'Terrain vide'}</h2>
          <p className="small">
            {v.coach ? <>{v.coach.name}, entraîneur : {v.coach.present ? v.coach.doing : v.coach.where}. </> : 'Pas d’entraîneur en poste. '}
            {v.ds && <>{v.ds.name}, directeur sportif : {v.ds.where}.</>}
          </p>
        </div>
        {v.nextMatch && <span className="tg-next">{v.nextMatch.inDays === 0 ? 'Match aujourd’hui' : v.nextMatch.inDays === 1 ? 'Match demain' : `Match dans ${v.nextMatch.inDays} jours`}<b>{v.nextMatch.home ? 'contre' : 'à'} {v.nextMatch.opponent}</b></span>}
      </header>
      <div className="tg-body">
        <svg className="tg-pitch" viewBox="0 0 400 220" role="img" aria-label={v.session.on ? `${groupe.length} joueurs à l’entraînement, ${v.counts.blesses} à l’infirmerie, ${v.counts.suspendus} suspendus.` : v.session.label}>
          <rect width="400" height="220" fill="#2d6e35" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={i * 50} width="25" height="220" fill="#ffffff" opacity="0.04" />)}
          <g className="tg-lines">
            <rect x="8" y="8" width="384" height="204" fill="none" />
            <path d="M200 8V212" />
            <circle cx="200" cy="110" r="26" fill="none" />
            <rect x="8" y="60" width="46" height="100" fill="none" />
            <rect x="346" y="60" width="46" height="100" fill="none" />
            <rect x="2" y="92" width="6" height="36" fill="none" />
            <rect x="392" y="92" width="6" height="36" fill="none" />
          </g>
          {v.session.on && (
            <g className="tg-cones" aria-hidden="true">
              {[[100, 70], [156, 70], [100, 150], [156, 150], [204, 70], [260, 70], [204, 150], [260, 150]].map(([x, y], i) => <path key={i} d={`M${x! - 3} ${y! + 3}L${x} ${y! - 4}L${x! + 3} ${y! + 3}Z`} />)}
              {[0, 1, 2, 3, 4].map((i) => <circle key={`b${i}`} cx={364 + (i % 2) * 6} cy={80 + i * 15} r="2.4" fill="#fff" />)}
            </g>
          )}
          {v.session.on && (['gk', 'def', 'mid', 'att'] as Group[]).map((g) => {
            const x = { gk: 40, def: 128, mid: 232, att: 330 }[g];
            return groupe.some((p) => GROUP_OF[p.position] === g) ? <text key={g} x={x} y={g === 'att' ? 30 : 192} textAnchor="middle" className="tg-drill">{DRILL[g]}</text> : null;
          })}
          {placed.map(({ p, x, y }) => (
            <g key={p.id} className={`tg-pl ${p.waiting ? 'wait' : ''}`} data-player={p.id} role="button" tabIndex={0} aria-label={`${p.name}, ${p.posLabel}${p.waiting ? ` : attend une réponse (${p.waiting})` : ''}`}
              onClick={() => open(p)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(p); } }}>
              <circle cx={x} cy={y} r="13" fill="transparent" />
              <circle cx={x} cy={y} r="9" fill={p.position === 'GK' ? '#e8b931' : shirt} stroke="#0b1118" strokeWidth="1" />
              <text x={x} y={y + 2.6} textAnchor="middle" fill={p.position === 'GK' ? '#111' : ink(shirt)} className="tg-ini">{initials(p.lastName)}</text>
              {p.morale < 40 && <circle cx={x - 8} cy={y - 8} r="2.6" fill="#f85149" />}
              {p.waiting && <g><circle cx={x + 8} cy={y - 9} r="5" fill="#ffbf47" /><text x={x + 8} y={y - 6.6} textAnchor="middle" className="tg-bang">!</text></g>}
            </g>
          ))}
          {v.session.on && v.coach && (
            <g className="tg-coach" aria-hidden="true">
              <rect x="186" y="200" width="28" height="12" rx="3" />
              <text x="200" y="209" textAnchor="middle">Coach</text>
            </g>
          )}
          {!v.session.on && (
            <g className="tg-empty">
              <rect x="90" y="88" width="220" height="44" rx="6" />
              <text x="200" y="106" textAnchor="middle">Pas de séance</text>
              <text x="200" y="122" textAnchor="middle" className="sub">{v.coach ? `l’entraîneur est ${v.coach.where}` : 'pas d’entraîneur en poste'}</text>
            </g>
          )}
        </svg>
        <aside className="tg-side">
          {waiting.length > 0 && (
            <div className="tg-box wait" data-testid="training-waiting">
              <h3>Ils attendent une réponse</h3>
              {waiting.map((p) => (
                <button key={p.id} className="secondary" data-player={p.id} onClick={() => setTalk(p.id)}>
                  <strong>{p.name}</strong><small>{p.waiting}</small>
                </button>
              ))}
            </div>
          )}
          <div className="tg-box infirm" data-testid="training-infirmary">
            <h3>Infirmerie <b>{v.counts.blesses}</b></h3>
            {v.counts.blesses === 0 ? <p className="small">Personne.</p> : (
              <ul>{out.filter((p) => p.status === 'blesse').map((p) => <li key={p.id}><button className="link" onClick={() => onOpenPlayer(p.id)}>{p.name}</button><small>{p.posLabel} · {p.detail}</small></li>)}</ul>
            )}
          </div>
          <div className="tg-box susp" data-testid="training-suspended">
            <h3>Suspendus <b>{v.counts.suspendus}</b></h3>
            {v.counts.suspendus === 0 ? <p className="small">Personne.</p> : (
              <ul>{out.filter((p) => p.status === 'suspendu').map((p) => <li key={p.id}><button className="link" onClick={() => onOpenPlayer(p.id)}>{p.name}</button><small>{p.posLabel} · {p.detail}</small></li>)}</ul>
            )}
          </div>
          <p className="small tg-note">{v.session.on ? `${v.counts.groupe} joueurs à l’exercice. Touchez un joueur pour sa fiche.` : `${v.counts.groupe} joueurs disponibles, au repos.`} La séance est l’affaire de l’entraîneur.</p>
        </aside>
      </div>
      {talk && dossier === null && <PlayerConversationSheet career={career} playerId={talk} onClose={() => setTalk(null)} onOpenDossier={setDossier} onPerson={() => setTalk(null)} />}
      {dossier !== null && <SimDossierSheet career={career} id={dossier} onClose={() => { setDossier(null); setTalk(null); }} onAct={onAct} />}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Académie                                                            */
/* ------------------------------------------------------------------ */

const ROLE_TXT: Record<string, string> = { titulaire: 'titulaire en équipe première', rotation: 'dans la rotation', remplaçant: 'pas encore de place', absent: 'indisponible' };

export function AcademyBoard({ career, onOpenPlayer, onAnswer }: { career: Career; onOpenPlayer: (id: string) => void; onAnswer: (id: string, keep: boolean) => void }) {
  const v = academyView(career);
  const ended = career.phase === 'ended';
  const cols = [
    { label: '19 ans', list: v.youth.filter((y) => y.age >= 19) },
    { label: '18 ans', list: v.youth.filter((y) => y.age === 18) },
    { label: '17 ans et moins', list: v.youth.filter((y) => y.age <= 17) },
  ].filter((c) => c.list.length);
  return (
    <section className="ab" data-testid="academy-board">
      <header className="ab-head">
        <div>
          <span className="p5-kicker">Académie · tableau du recruteur jeunes</span>
          <h2>{v.youth.length ? `${v.youth.length} jeune${v.youth.length > 1 ? 's' : ''} du club dans l’effectif` : 'Aucun jeune dans l’effectif'}</h2>
          <p className="small">
            {v.scout ? <>{v.scout.name} : {v.scout.present ? v.scout.doing : v.scout.where}.</> : 'Pas de recruteur jeunes en poste.'}
            {' '}Qualité du centre : {v.quality.toFixed(1).replace('.', ',')}/20.
          </p>
        </div>
      </header>
      <div className="ab-cork">
        {cols.length === 0 && <p className="ab-empty">Le tableau est vide : aucun joueur de 19 ans ou moins sous contrat.</p>}
        {cols.map((col) => (
          <div key={col.label} className="ab-col">
            <h3>{col.label}</h3>
            {col.list.map((y, i) => {
              const ratio = v.firstTeamLevel ? Math.min(1, y.level / v.firstTeamLevel) : 0;
              return (
                <article key={y.id} className={`ab-note ${y.approach ? 'hot' : ''}`} style={{ ['--tilt' as string]: `${((i * 7 + y.age) % 5) - 2}deg` }} data-testid="academy-note" data-player={y.id}>
                  <i className="ab-pin" aria-hidden="true" />
                  <button className="ab-name link" onClick={() => onOpenPlayer(y.id)}>{y.name}</button>
                  <span className="small">{y.posLabel} · {y.age} ans</span>
                  <span className="ab-lvl" title="Niveau estimé par le staff, comparé au onze habituel">
                    <span className="ab-bar"><span style={{ width: `${Math.round(ratio * 100)}%` }} /></span>
                    <small>niveau {y.level} · onze habituel {v.firstTeamLevel}</small>
                  </span>
                  <span className="small">{y.minutes > 0 ? `${y.minutes} min sur les 5 derniers matchs` : 'aucune minute récente'} · {ROLE_TXT[y.role]}</span>
                  {y.prospect && <span className="ab-tag">Meilleur espoir selon le recruteur</span>}
                  {y.approach && (
                    <div className="ab-approach" data-testid="academy-approach">
                      <strong>Approché ({y.approach.country})</strong>
                      <span className="small">Premier contrat pro demandé : {eur(y.approach.wageAsked)} par mois. S’il part : {eur(y.approach.compensation)} d’indemnité de formation. Réponse avant le {shortDate(y.approach.decideBy)}.</span>
                      <span className="ab-actions">
                        <button className="primary" disabled={ended} onClick={() => onAnswer(y.approach!.id, true)}>Proposer le contrat</button>
                        <button className="secondary" disabled={ended} onClick={() => onAnswer(y.approach!.id, false)}>Le laisser partir</button>
                      </span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Salle de presse                                                     */
/* ------------------------------------------------------------------ */

export function PressRoom({ career, onAnswer, onFree }: { career: Career; onAnswer: (id: string, answerId: string) => void; onFree: (t: FreeTopic) => void }) {
  const v = pressRoomView(career);
  const club = career.world.clubs[career.clubId]!;
  const colors = club.colors ?? ['#1f6f43', '#ffffff'];
  const [topic, setTopic] = useState<FreeTopic | null>(null);
  const ended = career.phase === 'ended';
  const iv = v.pending[0];
  const mics = v.pending.length ? v.pending.map((p) => p.outlet) : [];
  const narrow = useNarrow();
  const wallBg = colors[0].toLowerCase() === '#ffffff' ? colors[1] : colors[0];
  const short = (club.shortName ?? club.name).toUpperCase();
  // Mur des partenaires : le club et ses partenaires sous contrat dont le nom est connu (rien d'inventé).
  const wall = [short, ...stadiumScene(career).boards.map((b) => b.toUpperCase())];
  return (
    <section className="pr" data-testid="press-room" data-pending={v.pending.length}>
      <div className="pr-stage">
        <svg viewBox={narrow ? '0 0 400 170' : '-200 0 800 170'} role="img" aria-label={iv ? `Salle de presse : ${iv.outlet} attend votre réponse.` : 'Salle de presse : aucun média n’attend de réponse.'}>
          <rect x="-200" width="800" height="170" fill={wallBg} />
          {Array.from({ length: 36 }, (_, i) => (
            <text key={i} x={-170 + (i % 12) * 68} y={20 + Math.floor(i / 12) * 24} textAnchor="middle" className="pr-wall" fill={ink(wallBg)}>{wall[(i + Math.floor(i / 12)) % wall.length]!.slice(0, 12)}</text>
          ))}
          <rect x="-200" y="112" width="800" height="58" fill="#1a1d22" />
          <rect x="70" y="104" width="260" height="14" rx="2" fill="#2a2f37" />
          <rect x="70" y="118" width="260" height="30" fill="#22262d" />
          <rect x="186" y="78" width="28" height="26" rx="3" fill="#30353e" />
          {mics.map((o, i) => {
            const x = 200 + (i - (mics.length - 1) / 2) * 46;
            return (
              <g key={i} className="pr-mic">
                <path d={`M200 90 L${x} 70`} stroke="#0b0d10" strokeWidth="1.5" />
                <rect x={x - 17} y={56} width="34" height="12" rx="2" fill="#e9eef3" />
                <text x={x} y={65} textAnchor="middle" className="pr-flag">{o.split(' ')[0]}</text>
                <circle cx={x} cy={72} r="4" fill="#0b0d10" />
              </g>
            );
          })}
          {!mics.length && <text x="200" y="137" textAnchor="middle" className="pr-quiet">Aucun micro sur la table</text>}
        </svg>
        <span className={`pr-climate m${v.media >= 60 ? 'ok' : v.media >= 45 ? 'mid' : 'bad'}`}>{v.mediaLabel} · {v.media}/100</span>
      </div>
      <div className="pr-floor">
        {iv ? (
          <div className="pr-q" data-testid="press-question">
            <span className="p5-kicker">{iv.outlet} · réponse {iv.daysLeft <= 0 ? 'aujourd’hui' : `avant le ${shortDate(iv.decideBy)}`}</span>
            <p className="pr-ask">« {iv.question} »</p>
            <div className="pr-answers">
              {iv.answers.map((a) => (
                <button key={a.id} className="secondary" data-testid="press-answer" data-answer={a.id} disabled={ended} onClick={() => onAnswer(iv.id, a.id)}>
                  <strong>{a.label}</strong><small>{a.effect}</small>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="pr-q calm">
            <span className="p5-kicker">Aucun média n’attend de réponse</span>
            {v.last && <p className="small">Dernière question ({v.last.outlet}, {shortDate(v.last.date)}) : « {v.last.question} » Votre réponse : {v.last.answer.toLowerCase()}.</p>}
          </div>
        )}
        <div className="pr-free">
          <h3>Convoquer la presse</h3>
          <p className="small">{v.freeNext ? `Les médias vous ont entendu récemment : prochaine interview utile le ${shortDate(v.freeNext)}.` : `Une interview utile toutes les ${FREE_INTERVIEW_DAYS} jours. Elle prend un créneau de l’agenda.`}</p>
          <div className="pr-topics" role="radiogroup" aria-label="Sujet de l’interview">
            {(Object.keys(FREE_TOPICS) as FreeTopic[]).map((k) => (
              <button key={k} role="radio" aria-checked={topic === k} className={topic === k ? 'on' : ''} disabled={ended || !!v.freeNext} onClick={() => setTopic(k)}>{FREE_TOPICS[k].label}</button>
            ))}
          </div>
          {topic && !v.freeNext && <button className="primary" data-testid="press-free" disabled={ended} onClick={() => { onFree(topic); setTopic(null); }}>Donner l’interview · {FREE_TOPICS[topic].effect}</button>}
        </div>
        <div className="pr-clips" data-testid="press-clippings">
          <h3>Coupures de presse</h3>
          {v.review.length === 0 ? <p className="small">Rien dans la presse pour l’instant.</p> : v.review.map((r, i) => (
            <blockquote key={i} className="pr-clip" style={{ ['--tilt' as string]: `${(i % 3) - 1}deg` }}>
              <cite>{r.outlet} · {shortDate(r.date)}</cite>
              <p>{r.text}</p>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Local des supporters                                                */
/* ------------------------------------------------------------------ */

const SHADE: Record<string, number> = { ultras: 0.55, dissidents: 0.4, federation: 0, abonnes: 0.15, familles: -0.35, anciens: 0.3, benevoles: -0.2 };
function shade(hex: string, k: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1]!, 16);
  const f = (c: number) => Math.round(k >= 0 ? c * (1 - k) : c + (255 - c) * -k);
  return `#${[f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

export function SupportersLocal({ career }: { career: Career }) {
  const v = supportersLocalView(career);
  const colors = career.world.clubs[career.clubId]!.colors ?? ['#1f6f43', '#ffffff'];
  const base = colors[0].toLowerCase() === '#ffffff' ? colors[1] : colors[0];
  const go = (kind: string) => {
    const el = document.querySelector(`[data-testid=org-card][data-kind="${kind}"]`);
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); (el as HTMLElement).classList.add('flash'); setTimeout(() => (el as HTMLElement).classList.remove('flash'), 1200); }
  };
  return (
    <section className="sl sup-local" data-testid="supporters-local">
      <header className="sl-head">
        <span className="p5-kicker">Local des supporters</span>
        <h2>{v.orgs.length} organisations autour du club</h2>
        {v.ties.length > 0 && <p className="small">{v.ties.map((t) => `${t.a} et ${t.b} : ${t.label}`).join(' · ')}.</p>}
      </header>
      <div className="sl-beam" aria-hidden="true" />
      <ul className="sl-banners">
        {v.orgs.map((o) => {
          const bg = shade(base, SHADE[o.kind] ?? 0);
          const trend = o.trend > 0 ? 'up' : o.trend < 0 ? 'down' : 'flat';
          return (
            <li key={o.id} data-testid="supporters-banner" data-kind={o.kind} data-trend={trend}>
              <button className="sl-banner" style={{ background: bg, color: ink(bg) }} onClick={() => go(o.kind)} aria-label={`${o.name} : ${o.members} membres, confiance ${o.trust}/100${trend === 'up' ? ', en hausse' : trend === 'down' ? ', en baisse' : ''}. Voir la fiche.`}>
                <strong>{o.name}</strong>
                <span>{o.members.toLocaleString('fr-BE')} membres{o.split ? ' · scission' : ''}</span>
                <span className="sl-trust">Confiance {o.trust} <b className={`sl-t ${trend}`}>{trend === 'up' ? '▲' : trend === 'down' ? '▼' : '='}</b></span>
              </button>
              <div className="sl-voice">
                <span className="small"><b>{o.leader.name}</b>, {o.leader.lineLabel}{o.leader.recent ? ` · nouveau responsable depuis le ${shortDate(o.leader.since)}` : ''}</span>
                {o.lastWord ? <p>« {o.lastWord.text} » <small>{shortDate(o.lastWord.date)}</small></p> : <p className="muted-c">Rien de marquant retenu pour l’instant.</p>}
                {o.claims.length > 0 && <p className="sl-claim small">Demande : {o.claims.join(' ; ')}</p>}
                {o.tension >= 60 && <p className="sl-claim small">Tensions internes fortes ({o.tension}/100)</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
