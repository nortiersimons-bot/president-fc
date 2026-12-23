/**
 * Stade et bureau illustrés (dessinés en code) : ils changent avec les installations, leur état, le niveau du club
 * et son palmarès. Onglet « Stade » du menu Club : chantiers, devis, remise en état.
 */
import { AreneCarte } from './relief/Arene.tsx';
import { CentreCarte } from './relief/Centre.tsx';
import { allerA } from './nav.ts';
import {
  abandonnerProjet, acheterEquipement, agrandir, assurerPlaces, assurerStade, blocsProposes, dossierRefuse, assurerVie, bureauDe, devis, EQUIPEMENTS, exigences, enPro, motsInstallation, INSTALLATIONS, LEVEL_LABELS,
  lancerProjet, meteoDu, projetsEnCours, METEO, niveau, prochainRendezVous, remettreEnEtat, type Equipement, type Installation, type Partie, type Resultat,
} from '@president-fc/engine';
import { DecorListe } from './relief/Amenager.tsx';
import { BatirRelief } from './relief/Ecrans.tsx';
import { reliefPossible } from './relief/Relief.tsx';
import { Card, contrast, dateCourte, Pli } from './ui.tsx';
import { euros, Jauge } from './ClubVie.tsx';

/* ---------- Illustration du stade ---------- */

export function StadeDessin({ p, compact }: { p: Partie; compact?: boolean }) {
  const s = assurerStade(p);
  const c = p.pyramid.clubs[p.clubId]!;
  const [c1, c2] = c.colors;
  const I = s.installations;
  const chantiers = projetsEnCours(p).filter((x) => x.etape === 'travaux').map((x) => x.installation);
  const usure = (i: Installation) => 1 - I[i].etat / 100;
  const t = I.terrain;
  const herbe = t.niveau === 2 ? '#2f9e4a' : t.niveau === 1 ? '#4c9a3c' : '#6f9a3a';
  const herbe2 = t.niveau === 2 ? '#34a852' : t.niveau === 1 ? '#56a544' : '#7aa443';
  const ville = p.pyramid.series[p.seriesId]!.level <= 2;
  const public_ = Math.min(60, Math.round((assurerVie(p).derniereAffluence || 30) / (ville ? 200 : 8)));
  const meteo = meteoDu(p, p.date);
  const rdv = prochainRendezVous(p);
  const soir = !!rdv && rdv.date === p.date && rdv.homeId === p.clubId && I.eclairage.niveau >= 1 && ['10', '11', '12', '01', '02', '03'].includes(p.date.slice(5, 7));
  const gris = meteo.type === 'pluie' || meteo.type === 'nuages' || meteo.type === 'neige' || meteo.type === 'froid';
  const ciel: [string, string] = soir ? ['#0f1a33', '#2a3a5c'] : gris ? ['#a7b1ba', '#dde3e8'] : ['#9fd0f0', '#e4f2fb'];
  const label = `Le stade (${METEO[meteo.type].nom.toLowerCase()}${soir ? ', soir de match' : ''}) : ${INSTALLATIONS.map((i) => motsInstallation(p, i).niveaux[I[i].niveau]).join(', ').toLowerCase()}.`;
  return (
    <svg className={`v2-stade ${compact ? 'compact' : ''}`} viewBox="0 0 400 220" role="img" aria-label={label}>
      <defs>
        <linearGradient id="st-ciel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={ciel[0]} />
          <stop offset="1" stopColor={ciel[1]} />
        </linearGradient>
        <pattern id="st-bandes" width="40" height="220" patternUnits="userSpaceOnUse">
          <rect width="20" height="220" fill={herbe} />
          <rect x="20" width="20" height="220" fill={herbe2} />
        </pattern>
      </defs>
      <rect width="400" height="220" fill="url(#st-ciel)" />
      {/* Arrière-plan : village ou ville */}
      {ville ? (
        <g fill="#b7c4cf">
          <rect x="0" y="40" width="40" height="60" /><rect x="45" y="25" width="30" height="75" /><rect x="300" y="30" width="35" height="70" /><rect x="340" y="48" width="60" height="52" />
        </g>
      ) : (
        <g>
          <path d="M0 78 Q60 58 120 72 T240 66 T400 70 V100 H0 Z" fill="#a9c98d" />
          {[30, 85, 350, 380].map((x) => <g key={x}><rect x={x - 1.5} y="62" width="3" height="16" fill="#7a5a3a" /><circle cx={x} cy="58" r="9" fill="#5f8f4a" /></g>)}
          <g transform="translate(205 46)"><rect width="16" height="26" fill="#d8cbb8" /><path d="M-2 0 L8 -12 L18 0 Z" fill="#8a4b3a" /><rect x="6" y="-24" width="4" height="14" fill="#8a8a8a" /></g>
        </g>
      )}
      {/* Abords du terrain */}
      <rect y="96" width="400" height="124" fill={ville ? '#8f9aa3' : '#86b061'} />
      {/* Pelouse en perspective */}
      <path d="M70 100 H330 L392 196 H8 Z" fill={t.niveau >= 1 ? 'url(#st-bandes)' : herbe} />
      {t.niveau < 2 && usure('terrain') > 0.25 && (
        <g fill="#9b7b4a" opacity={Math.min(0.9, usure('terrain') * 1.2)}>
          <ellipse cx="200" cy="147" rx={14 + usure('terrain') * 20} ry="7" />
          <ellipse cx="62" cy="150" rx="10" ry="12" /><ellipse cx="338" cy="150" rx="10" ry="12" />
        </g>
      )}
      <g fill="none" stroke="#fff" strokeOpacity={t.niveau === 2 ? 0.95 : 0.75} strokeWidth="1.4">
        <path d="M74 103 H326 L386 193 H14 Z" />
        <path d="M200 103 V193" />
        <ellipse cx="200" cy="146" rx="34" ry="13" />
        <path d="M58 128 H92 L86 168 H40" /><path d="M342 128 H308 L314 168 H360" />
      </g>
      <g stroke="#fff" strokeWidth="2"><path d="M42 140 V152 M32 158 V170" /><path d="M358 140 V152 M368 158 V170" /></g>
      {/* Buvette (fond gauche) */}
      <g transform="translate(6 58)">
        {I.buvette.niveau === 0 && <g><rect y="14" width="60" height="28" fill="#b8a07a" /><path d="M-3 16 L30 4 L63 16 Z" fill="#7d7d7d" /><rect x="8" y="22" width="16" height="10" fill="#f6e7b0" /><rect x="34" y="22" width="12" height="20" fill="#6d5a40" /></g>}
        {I.buvette.niveau === 1 && <g><rect y="8" width="64" height="34" fill="#b55d45" /><path d="M-3 10 L32 -2 L67 10 Z" fill="#555" /><rect x="6" y="16" width="34" height="12" fill="#f6e7b0" /><rect x="46" y="18" width="12" height="24" fill="#5a4630" /><rect x="10" y="2" width="30" height="7" fill={c1} /></g>}
        {I.buvette.niveau === 2 && <g><rect y="-6" width="70" height="48" fill="#e9e4da" /><rect y="-10" width="70" height="6" fill={c1} /><rect x="4" y="2" width="62" height="12" fill="#bfe0f2" /><rect x="4" y="20" width="40" height="14" fill="#f6e7b0" /><rect x="50" y="20" width="14" height="22" fill="#5a4630" /><rect x="-4" y="34" width="78" height="3" fill={c2} /></g>}
        <rect x="0" y="42" width="70" height="0" />
        {I.buvette.etat < 40 && <path d="M8 30 l6 4 M40 12 l-4 6" stroke="#5b4a35" strokeWidth="1" />}
      </g>
      {/* Tribune (fond, au centre) */}
      <g>
        {I.tribune.niveau === 0 && <g stroke="#cfd6dc" strokeWidth="2"><path d="M110 98 H290" />{Array.from({ length: 10 }, (_, k) => <path key={k} d={`M${112 + k * 20} 98 V92`} />)}</g>}
        {I.tribune.niveau === 1 && <g><rect x="140" y="74" width="120" height="24" fill="#8d97a0" /><path d="M134 66 H266 L262 72 H138 Z" fill={c1} /><rect x="136" y="66" width="3" height="32" fill="#555" /><rect x="261" y="66" width="3" height="32" fill="#555" />{[0, 1, 2].map((r) => <rect key={r} x="144" y={78 + r * 6} width="112" height="3" fill={r % 2 ? c2 : c1} opacity=".85" />)}</g>}
        {I.tribune.niveau === 2 && <g><rect x="105" y="62" width="190" height="36" fill="#7d8790" /><path d="M96 50 H304 L298 60 H102 Z" fill={c1} /><path d="M96 50 H304" stroke={c2} strokeWidth="2" />{[0, 1, 2, 3, 4].map((r) => <rect key={r} x="110" y={64 + r * 6.5} width="180" height="3.5" fill={r % 2 ? c2 : c1} opacity=".85" />)}<text x="200" y="58" textAnchor="middle" fontSize="7" fontWeight="800" fill={contrast(c1)} fontFamily="Barlow Condensed, system-ui">{c.short.toUpperCase()}</text></g>}
        {I.tribune.niveau > 0 && Array.from({ length: Math.min(public_, I.tribune.niveau === 2 ? 60 : 30) }, (_, k) => (
          <circle key={k} cx={(I.tribune.niveau === 2 ? 112 : 146) + ((k * 37) % (I.tribune.niveau === 2 ? 176 : 108))} cy={(I.tribune.niveau === 2 ? 67 : 79) + (k % (I.tribune.niveau === 2 ? 5 : 3)) * (I.tribune.niveau === 2 ? 6.5 : 6)} r="1.6" fill={k % 3 ? '#2b2b2b' : c1} />
        ))}
      </g>
      {/* Vestiaires (fond droit) */}
      <g transform="translate(326 66)">
        {I.vestiaires.niveau === 0 && <g><rect width="64" height="30" fill="#c9c2b0" /><rect width="64" height="4" fill="#8f8a7c" />{[6, 22, 38].map((x) => <rect key={x} x={x} y="10" width="10" height="7" fill="#9bb4c2" />)}<rect x="52" y="12" width="8" height="18" fill="#6b6b6b" /></g>}
        {I.vestiaires.niveau === 1 && <g><rect y="-2" width="66" height="34" fill="#d9c3a5" /><rect y="-4" width="66" height="4" fill="#666" />{[6, 22, 38].map((x) => <rect key={x} x={x} y="8" width="11" height="9" fill="#bfe0f2" />)}<rect x="53" y="12" width="9" height="20" fill={c1} /></g>}
        {I.vestiaires.niveau === 2 && <g><rect y="-10" width="70" height="42" fill="#f0eee8" /><rect y="-12" width="70" height="4" fill="#444" /><rect x="4" y="-4" width="44" height="14" fill="#bfe0f2" /><rect x="4" y="14" width="44" height="4" fill={c1} /><rect x="54" y="10" width="11" height="22" fill={c2} stroke="#444" strokeWidth=".5" /></g>}
      </g>
      {/* Éclairage */}
      {(() => {
        const e = I.eclairage.niveau;
        const h = [26, 52, 74][e]!;
        const pos = e === 0 ? [[90, 100], [310, 100]] : [[64, 100], [336, 100], [20, 196], [380, 196]];
        return pos.map(([x, y], k) => (
          <g key={k}>
            <rect x={x! - 1} y={y! - h} width="2" height={h} fill="#6f777e" />
            <rect x={x! - (e === 0 ? 3 : e === 1 ? 6 : 9)} y={y! - h - 5} width={e === 0 ? 6 : e === 1 ? 12 : 18} height="5" rx="1" fill="#3d4349" />
            <rect x={x! - (e === 0 ? 2 : e === 1 ? 5 : 8)} y={y! - h - 1} width={e === 0 ? 4 : e === 1 ? 10 : 16} height="1.5" fill="#fff6c8" />
          </g>
        ));
      })()}
      {/* Main courante et public au bord du terrain */}
      <g>
        <path d="M6 205 H394" stroke="#d6dde3" strokeWidth="3" />
        {Array.from({ length: Math.min(public_, 40) }, (_, k) => {
          const x = 20 + ((k * 53) % 360);
          return <g key={k}><circle cx={x} cy={207} r="3" fill={k % 4 ? '#2e2e2e' : c1} /><rect x={x - 3} y={210} width="6" height="8" rx="2" fill={k % 3 ? '#4a5560' : c2} /></g>;
        })}
      </g>
      {/* Météo et soir de match */}
      {soir && <g>{[[64, 26], [336, 26], [20, 122], [380, 122]].map(([x, y], k) => <ellipse key={k} cx={x} cy={y} rx="40" ry="22" fill="#fff6c8" opacity=".18" />)}<rect width="400" height="220" fill="#0b1530" opacity=".18" /></g>}
      {meteo.type === 'pluie' && <g stroke="#dfe8f0" strokeWidth=".8" opacity=".7">{Array.from({ length: 70 }, (_, k) => { const x = (k * 61) % 400; const y = (k * 37) % 210; return <path key={k} d={`M${x} ${y} l-3 8`} />; })}</g>}
      {meteo.type === 'neige' && <g fill="#fff" opacity=".9">{Array.from({ length: 60 }, (_, k) => <circle key={k} cx={(k * 67) % 400} cy={(k * 41) % 215} r={k % 3 ? 1 : 1.6} />)}<path d="M70 100 H330 L392 196 H8 Z" fill="#fff" opacity=".35" /></g>}
      {meteo.type === 'vent' && <g stroke="#fff" strokeWidth="1" fill="none" opacity=".6"><path d="M20 30 q30 -8 60 0 t60 0" /><path d="M240 20 q30 -8 60 0 t60 0" /></g>}
      {/* Chantier en cours */}
      {chantiers.map((c) => <Chantier key={c} ou={c} />)}
      {/* Le stade grandit avec ses places : tribune d'en face, puis virages fermés. */}
      {(() => {
        const pl = assurerPlaces(p);
        const out = [];
        if (pl.assises + pl.debout >= 8_000) {
          out.push(<path key="vg" d="M0 104 L60 104 L4 196 H0 Z" fill="#7d8790" />, <path key="vd" d="M400 104 L340 104 L396 196 H400 Z" fill="#7d8790" />);
          out.push(...[0, 1, 2, 3].map((r) => <path key={`vgr${r}`} d={`M${48 - r * 12} ${120 + r * 18} l-6 10`} stroke={c1} strokeWidth="3" />));
        }
        if (pl.assises >= 2_000) {
          out.push(<rect key="f" x="0" y="200" width="400" height="20" fill="#6f7880" />);
          out.push(...[0, 1].map((r) => <rect key={`fr${r}`} x="10" y={203 + r * 8} width="380" height="4" fill={r ? c2 : c1} opacity=".85" />));
        }
        return out;
      })()}
    </svg>
  );
}

function Chantier({ ou }: { ou: Installation }) {
  const x = ou === 'buvette' ? 40 : ou === 'vestiaires' ? 356 : ou === 'terrain' ? 200 : ou === 'eclairage' ? 64 : 200;
  const y = ou === 'terrain' ? 150 : 96;
  return (
    <g aria-hidden="true">
      <path d={`M${x + 10} ${y} V${y - 70} H${x - 30}`} stroke="#e8a20c" strokeWidth="3" fill="none" />
      <path d={`M${x - 26} ${y - 70} V${y - 50}`} stroke="#555" strokeWidth="1" />
      <g fill="#e8a20c">{[-30, -12, 6, 24].map((d) => <rect key={d} x={x + d} y={y + 2} width="14" height="4" />)}</g>
      <g fill="#333">{[-23, -5, 13, 31].map((d) => <rect key={d} x={x + d} y={y + 2} width="4" height="4" />)}</g>
    </g>
  );
}

/* ---------- Illustration du bureau ---------- */

export function BureauDessin({ p }: { p: Partie }) {
  const b = bureauDe(p);
  const [c1, c2] = p.pyramid.clubs[p.clubId]!.colors;
  const mur = ['#e6d7bd', '#dfe3e6', '#e9e2d6', '#5b3f2e'][b.decor]!;
  const sol = ['#9a7b5a', '#8d8f93', '#a5835f', '#3c2a20'][b.decor]!;
  return (
    <svg className="v2-bureau" viewBox="0 0 400 170" role="img" aria-label={`${b.nom}. ${b.coupes} coupe(s), ${b.fanions} fanion(s) de montée, ${b.photos} photo(s) d’équipe.`}>
      <rect width="400" height="130" fill={mur} />
      <rect y="130" width="400" height="40" fill={sol} />
      {b.decor === 3 && <g stroke="#4a3122" strokeWidth="1">{Array.from({ length: 13 }, (_, k) => <path key={k} d={`M${k * 32} 70 V130`} />)}<path d="M0 70 H400" /></g>}
      {/* Fenêtre (bureau au stade et bureau présidentiel) */}
      {b.decor >= 2 && (
        <g>
          <rect x="230" y="18" width={b.decor === 3 ? 160 : 110} height="70" fill="#9fd0f0" stroke="#fff" strokeWidth="4" />
          <path d={`M230 70 H${b.decor === 3 ? 390 : 340} V88 H230 Z`} fill="#4c9a3c" />
          {b.decor === 3 && <path d="M232 52 H388 V66 H232 Z" fill={c1} opacity=".85" />}
          <path d={`M${b.decor === 3 ? 310 : 285} 18 V88`} stroke="#fff" strokeWidth="3" />
        </g>
      )}
      {/* Comptoir de la buvette */}
      {b.decor === 0 && (
        <g>
          <rect x="250" y="70" width="150" height="60" fill="#7b5a3c" />
          <rect x="250" y="66" width="150" height="6" fill="#5e432c" />
          {[275, 300, 325].map((x) => <g key={x}><rect x={x} y="44" width="5" height="22" fill="#c0c4c8" /><circle cx={x + 2.5} cy="42" r="4" fill={c1} /></g>)}
          <rect x="350" y="20" width="40" height="28" fill="#2d2d2d" /><text x="370" y="38" textAnchor="middle" fontSize="8" fill="#ffe28a" fontFamily="system-ui">BAR</text>
        </g>
      )}
      {/* Calendrier, armoire */}
      {b.decor === 1 && (
        <g>
          <rect x="300" y="40" width="60" height="90" fill="#8b9096" /><path d="M300 70 H360 M300 100 H360" stroke="#6b7076" />
          <rect x="230" y="22" width="44" height="34" fill="#fff" stroke="#ccc" /><rect x="230" y="22" width="44" height="8" fill={c1} />
        </g>
      )}
      {/* Étagère des trophées */}
      <rect x="20" y="58" width="180" height="5" fill="#6b4a30" />
      {Array.from({ length: Math.min(b.coupes, 6) }, (_, k) => (
        <g key={k} transform={`translate(${32 + k * 28} 28)`}>
          <path d="M0 2 H16 V10 C16 18 11 22 8 22 C5 22 0 18 0 10 Z" fill="#e5b93b" />
          <rect x="5" y="22" width="6" height="4" fill="#c99a25" /><rect x="2" y="26" width="12" height="4" fill="#5a4030" />
        </g>
      ))}
      {b.coupes === 0 && <text x="110" y="52" textAnchor="middle" fontSize="8" fill="#00000066" fontFamily="system-ui">place pour les coupes</text>}
      {/* Fanions de montée */}
      {Array.from({ length: Math.min(b.fanions, 5) }, (_, k) => (
        <g key={k} transform={`translate(${24 + k * 26} 70)`}>
          <path d="M0 0 H18 L9 22 Z" fill={k % 2 ? c2 : c1} stroke="#00000033" />
        </g>
      ))}
      {/* Photos d'équipe */}
      {Array.from({ length: Math.min(b.photos, 4) }, (_, k) => (
        <g key={k} transform={`translate(${150 + (k % 2) * 34} ${70 + Math.floor(k / 2) * 26})`}>
          <rect width="28" height="20" fill="#f2efe6" stroke="#5a4030" strokeWidth="2" />
          <path d="M4 16 H24" stroke={c1} strokeWidth="5" /><g fill="#333">{[7, 12, 17, 22].map((x) => <circle key={x} cx={x} cy="10" r="2" />)}</g>
        </g>
      ))}
      {/* Bureau ou table */}
      {b.decor === 0 ? (
        <g><rect x="60" y="112" width="120" height="6" fill="#e9e9e9" /><rect x="68" y="118" width="4" height="30" fill="#bbb" /><rect x="168" y="118" width="4" height="30" fill="#bbb" />
          <rect x="80" y="104" width="34" height="8" fill="#f4d36b" /><circle cx="140" cy="108" r="5" fill="#d9a441" /></g>
      ) : (
        <g>
          <rect x="40" y="108" width={b.decor === 3 ? 200 : 160} height="10" fill={b.decor === 3 ? '#6e4024' : '#a07850'} />
          <rect x="48" y="118" width={b.decor === 3 ? 184 : 144} height="34" fill={b.decor === 3 ? '#5a331d' : '#8c6744'} />
          {b.decor >= 2 && <g><rect x="140" y="80" width="40" height="26" fill="#222" /><rect x="157" y="106" width="6" height="4" fill="#444" /><rect x="143" y="83" width="34" height="20" fill={c1} opacity=".6" /></g>}
          <rect x="60" y="100" width="40" height="8" fill="#f4f1e8" stroke="#ccc" />
        </g>
      )}
      {/* Écharpe du club */}
      <path d="M215 20 V54" stroke={c1} strokeWidth="8" strokeDasharray="6 6" /><path d="M215 26 V54" stroke={c2} strokeWidth="8" strokeDasharray="6 6" strokeDashoffset="6" />
    </svg>
  );
}

/* ---------- Onglet Stade ---------- */

export function StadeVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const s = assurerStade(p);
  const act = (r: Resultat) => onChange(r.texte);
  const projets = projetsEnCours(p);
  const l = niveau(p);
  const ex = l > 1 && l <= 6 ? exigences(p, l - 1) : [];
  const relief = reliefPossible(), Bloc = relief ? Pli : Card;
  return (
    <>
      {relief && <BatirRelief p={p} onChange={onChange} repli={<StadeDessin p={p} />} />}
      {ex.length > 0 && (
        <Card title={`Pour monter en ${LEVEL_LABELS[l - 1]}`}>
          <ul className="v2-exig">
            {ex.map((e, i) => <li key={i} className={e.ok ? 'ok' : 'ko'}><span aria-hidden="true">{e.ok ? '✓' : '✗'}</span> {e.quoi}</li>)}
          </ul>
          <p className="v2-muted">{ex.every((e) => e.ok) ? 'Licence en ordre : en cas de montée, rien ne bloque.' : 'Sans tout cela, un champion reste dans sa division et le suivant monte à sa place.'}</p>
        </Card>
      )}
      <Card title="Le stade">
        {!relief && <StadeDessin p={p} />}
        {projets.map((pr) => (
          <div key={pr.installation} className="v2-offre">
            <p>
              <strong>{motsInstallation(p, pr.installation).niveaux[pr.niveauVise]}</strong> :{' '}
              {pr.etape === 'dossier' ? `dossier à l’examen, réponse vers le ${dateCourte(pr.fin)}` : `travaux en cours jusqu’au ${dateCourte(pr.fin)}`}
            </p>
            {pr.etape === 'dossier' && <div className="v2-actions"><button className="v2-ghost" onClick={() => act(abandonnerProjet(p, pr.installation))}>Retirer le dossier</button></div>}
          </div>
        ))}
        <div className="v2-actions"><button className="v2-ghost" onClick={() => allerA({ quoi: 'devant' })}>Accès, vélos et familles</button></div>
      </Card>
      {!relief && <Card title="Le décor"><DecorListe p={p} onChange={onChange} /></Card>}
      <AreneCarte p={p} />
      <CentreCarte p={p} />
      <CapaciteCarte p={p} onChange={onChange} />
      {INSTALLATIONS.map((i) => {
        const f = motsInstallation(p, i);
        const e = s.installations[i];
        const d = devis(p, i);
        return (
          <Bloc key={i} title={`${f.nom} · ${f.niveaux[e.niveau]}`}>
            <Jauge value={e.etat} label={`État : ${f.nom}`} large />
            <p className="v2-muted">{f.effet}</p>
            {d && (
              <dl className="v2-devis">
                <div><dt>Projet</dt><dd>{f.niveaux[d.niveauVise]}</dd></div>
                <div><dt>Coût total</dt><dd>{euros(d.cout)}</dd></div>
                <div><dt>Subside de la Région</dt><dd>{d.subside ? euros(d.subside) : 'aucun (déjà aidé il y a moins de six ans)'}</dd></div>
                <div><dt>Part de la commune</dt><dd>{d.partCommune ? euros(d.partCommune) : 'la commune ne suit pas'}</dd></div>
                <div className="club"><dt>Part du club</dt><dd>{euros(d.partClub)}</dd></div>
              </dl>
            )}
            <div className="v2-actions">
              {d && <button className="v2-ghost" disabled={projets.some((x) => x.installation === i)} onClick={() => act(lancerProjet(p, i))}>Monter le dossier</button>}
              <button className="v2-ghost" onClick={() => act(remettreEnEtat(p, i))}>{enPro(p) ? 'Faire remettre en état par l’équipe technique' : 'Remise en état par les bénévoles'}</button>
            </div>
          </Bloc>
        );
      })}
      {(!enPro(p) || (Object.keys(EQUIPEMENTS) as Equipement[]).some((e) => !s.equipements?.[e])) && <Card title="Équipements">
        <ul className="v2-ca">
          {(Object.keys(EQUIPEMENTS) as Equipement[]).map((e) => (
            <li key={e}>
              <strong>{EQUIPEMENTS[e].nom}{s.equipements?.[e] ? ' · installé' : ` · ${euros(EQUIPEMENTS[e].cout)}`}</strong>
              <small className="v2-muted">{EQUIPEMENTS[e].effet}</small>
              {!s.equipements?.[e] && <button className="v2-ghost" onClick={() => act(acheterEquipement(p, e))}>Installer</button>}
            </li>
          ))}
        </ul>
      </Card>}
    </>
  );
}

/** Places assises et debout, remplissage et agrandissements. */
function CapaciteCarte({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const pl = assurerPlaces(p);
  const total = pl.assises + pl.debout;
  const recents = (p.courbes?.match ?? []).slice(-5);
  const moyenne = recents.length ? Math.round(recents.reduce((a, m) => a + m.affluence, 0) / recents.length) : null;
  const blocs = blocsProposes(p);
  const subsidiable = blocs.some((b) => b.subside > 0);
  return (
    <Card title={`${pl.nom ?? 'Capacité'} · ${total.toLocaleString('fr-BE')} places`}>
      <div className="v2-kpis v2-kpis-3">
        <div><small>Assises</small><strong>{pl.assises.toLocaleString('fr-BE')}</strong></div>
        <div><small>Debout</small><strong>{pl.debout.toLocaleString('fr-BE')}</strong></div>
        <div><small>Remplissage</small><strong>{moyenne === null ? '—' : `${Math.min(100, Math.round((moyenne / total) * 100))} %`}</strong></div>
      </div>
      {pl.complets > 0 && <p className="v2-muted">Guichets fermés {pl.complets} fois : des supporters restent dehors.</p>}
      {pl.chantiers.map((c, i) => c.etape === 'dossier'
        ? <p key={i}><strong>Dossier déposé :</strong> {c.places.toLocaleString('fr-BE')} places {c.type}, {c.accorde ? `subside accordé, le chantier attend ${euros(c.cout - (c.subside ?? 0))} en caisse` : `réponse de la Région vers le ${dateCourte(c.fin)}`}</p>
        : <p key={i}><strong>Chantier :</strong> {c.places.toLocaleString('fr-BE')} places {c.type}, ouverture le {dateCourte(c.fin)}</p>)}
      <details className="v2-agrandir">
        <summary>Agrandir le stade</summary>
        {niveau(p) >= 5 && <p className="v2-muted">{subsidiable ? 'Avec un subside, la Région paie la moitié, mais elle répond après quatre mois et peut refuser. Sans subside, vous payez tout et les travaux commencent de suite.' : 'Pas de subside possible pour l’instant : il faut une commune bien disposée ou un bail de trente ans, et six ans depuis le dernier subside.'}</p>}
        <ul>
          {blocs.map((b) => (
            <li key={`${b.type}${b.places}`}>
              <span>+{b.places.toLocaleString('fr-BE')} places {b.type}<small className="v2-muted"> · {b.jours} jours de travaux</small></span>
              {b.subside > 0 && !dossierRefuse(p, b.type) && <button className="v2-mini" disabled={pl.chantiers.some((c) => c.type === b.type)} onClick={() => onChange(agrandir(p, b.type, b.places, true).texte)}>Avec subside · {euros(b.cout - b.subside)}</button>}
              <button className="v2-mini" disabled={pl.chantiers.some((c) => c.type === b.type)} onClick={() => onChange(agrandir(p, b.type, b.places).texte)}>{b.subside > 0 ? 'Tout payer' : 'Lancer'} · {euros(b.cout)}</button>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}
