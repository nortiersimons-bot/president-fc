/** L'argent, de près : la facture au crayon rouge, la boîte à biscuits des supporters, la télé qui ne paie plus. */
import { useEffect, useRef, useState } from 'react';
import {
  avanceBanque, cameraPossible, deciderTele, deuxSignatures, duPret, emprunterAuxSupporters, factureEnMain, fileDuPret, filmerMatch, FOURNISSEURS, pretARendre, pretPossible, rembourserSupporters, repondreFacture, TAUX_PRET, teleMenace,
  type GesteFacture, type Indice, type Partie, type Preteur, type VoieTele,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { Card, insecable } from '../ui.tsx';
import { vibrer } from '../vibration.ts';
import type { EtatCadreur, MondeCadreur } from './cadreur.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatFactures, MondeFactures } from './factures.ts';
import type { EtatGuichet, MondeGuichet } from './guichet.ts';
import { adverse } from './pre.ts';
import { Scene } from './Relief.tsx';

const TEINTES = { brasseur: '#b8752a', maillots: '#2f6fa8', electricite: '#c9a21a', jardin: '#3f8f4a' };

/* ---------- La facture ---------- */
const DIT: Record<Indice, string> = { logo: 'Le dessin regarde de l’autre côté. Un dessin ne se retourne pas tout seul.', adresse: 'L’adresse a une lettre de travers. Presque rien. Presque.', compte: 'Le compte n’est plus le même. Ça arrive. Aux honnêtes gens aussi.', delai: 'Avant midi, avec un point d’exclamation. D’habitude, ils oublient de réclamer.', faute: 'Deux fautes dans la phrase la plus polie du monde.' };
export function FactureEcran({ p, onChange, onFin }: Props) {
  const [f] = useState(() => { const x = factureEnMain(p); return x ? { ...x } : null; }), [vus, setVus] = useState<Indice[]>([]), [mot, setMot] = useState(''), [tampon, setTampon] = useState<string | null>(null), [fausse, setFausse] = useState(false), [fin, setFin] = useState(''); useEffect(() => { if (!f) onFin(); }, []); if (!f) return null;
  const q = FOURNISSEURS[f.qui], etat: EtatFactures = { couleurs: couleurs(p), nom: q.nom, objet: q.objet, montant: euros(f.montant), adresse: q.adresse, faux: q.faux, indices: f.indices, teinte: TEINTES[f.qui] };
  const entourer = (i: Indice | null) => { if (!i || fin) return; if (i !== 'compte' && !f.indices.includes(i)) { setMot('Là, rien ne change. Vous rangez le crayon.'); vibrer('rate'); return; } setMot(DIT[i]); if (!vus.includes(i)) { setVus([...vus, i]); vibrer('bon'); } };
  const finir = (x: GesteFacture) => { const r = repondreFacture(p, x, vus); setFausse(r.fausse); setTampon(r.fausse ? 'FAUX' : 'VRAIE'); setFin(r.texte); vibrer((x === 'payer') === r.fausse && x !== 'appeler' ? 'rate' : 'signature'); onChange(); };
  const signer = () => { setFin(deuxSignatures(p).texte); setFausse(false); vibrer('signature'); onChange(); };
  const corps = (
    <Cadre titre={q.nom} sous="« Nous avons changé de banque »" sortie="Plus tard" fin={fausse ? '' : fin} bouton="Refermer le classeur" onFin={onFin}>
      {fausse ? <><h3 role="status">{insecable(fin)}</h3><button className="v2-primary" onClick={signer}>Exiger deux signatures, désormais</button><button className="v2-ghost clair" onClick={onFin}>Garder nos habitudes</button></>
        : <><h3 role="status">{insecable(mot || 'À gauche, celle de l’an dernier. À droite, celle de ce matin. Touchez ce qui a changé.')}</h3><div className="entree-choix trois"><button onClick={() => finir('payer')}><strong>Payer</strong><small>{euros(f.montant)}, et on n’en parle plus</small></button><button onClick={() => finir('appeler')}><strong>Appeler</strong><small>Le numéro de l’an dernier</small></button><button onClick={() => finir('jeter')}><strong>C’est un faux</strong><small>À la corbeille</small></button></div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Une facture à vérifier">
      <Scene<MondeFactures> famille="factures" cle={JSON.stringify(etat)} creer={(u) => u.creerFactures(etat)} regler={(w) => w.regler({ vus, tampon })} vif viser={(w, r) => entourer(w.viser(r))} vue={(w) => w.vues.bureau!} cleVue="bureau" label="Deux factures sur le bureau" className="relief-plein" marge={marge(230)} repli={<>{!fin && <div className="live-places corps">{(['logo', 'adresse', 'compte', 'delai', 'faute'] as Indice[]).map((i) => <button key={i} onClick={() => entourer(i)}>{{ logo: 'Le dessin', adresse: 'L’adresse', compte: 'Le compte', delai: 'Le délai', faute: 'Le merci' }[i]}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- La boîte à biscuits ---------- */
const guichet = (p: Partie, l: Preteur[], retour: boolean): EtatGuichet => ({ couleurs: couleurs(p), moi: moiDe(p), retour, gens: l.map((x) => ({ ...autrui(p, `preteur:${x.prenom}`, x.prenom, 'supporter', { echarpe: x.age > 40 }, Math.max(18, x.age)), taille: x.age < 14 ? .66 : 1 })) });
export function PretEcran({ p, onChange, onFin }: Props) {
  const [du] = useState(() => { const x = pretARendre(p); return x ? { ...x } : null; }), [ouvert] = useState(() => !!du || pretPossible(p)), [taux, setTaux] = useState<number | null>(null), [i, setI] = useState(0), [pris, setPris] = useState<number[]>([]), [fin, setFin] = useState(''), [rendu, setRendu] = useState(false); useEffect(() => { if (!ouvert) onFin(); }, []);
  const [gens] = useState(() => (ouvert ? fileDuPret(p, .04) : [])), [etat] = useState(() => guichet(p, du ? gens.slice(0, Math.max(1, du.gens)) : gens, !!du)), l = taux === null ? gens : fileDuPret(p, taux);
  useEffect(() => { if (!rendu || i >= etat.gens.length) return; const t = setTimeout(() => setI(i + 1), animationsReduites() ? 0 : 420); return () => clearTimeout(t); }, [rendu, i]); if (!ouvert) return null;
  const x = l[i], total = pris.reduce((a, k) => a + (l[k]?.somme ?? 0), 0), repondre = (oui: boolean) => { const n = oui ? [...pris, i] : pris; setPris(n); vibrer(oui ? 'bon' : 'toc'); setI(i + 1); if (i + 1 >= l.length) { setFin(emprunterAuxSupporters(p, taux!, n).texte); vibrer('signature'); onChange(); } };
  const rendre = (k: 'rendre' | 'attendre') => { const r = rembourserSupporters(p, k); if (r.ok && k === 'rendre') { setRendu(true); setPris(etat.gens.map((_, j) => j)); } setFin(r.texte); vibrer(!r.ok ? 'rate' : k === 'rendre' ? 'victoire' : 'toc'); onChange(); };
  const corps = (
    <Cadre titre={du ? 'Le jour dit' : 'La boîte à biscuits'} sous={du ? `${du.gens} enveloppes, ${euros(duPret(du))}` : taux === null ? 'Nos supporters, nos banquiers' : `${euros(total)} dans la boîte`} sortie={taux === null ? 'Plus tard' : undefined} fin={fin} bouton={du ? 'Ranger la boîte' : 'Fermer la boîte'} onFin={onFin}>
      {du ? <><h3>{insecable('Ils sont tous là. À l’heure. Personne n’en parle, tout le monde y pense.')}</h3><div className="entree-choix deux"><button onClick={() => rendre('rendre')}><strong>Rendre à chacun</strong><small>{euros(duPret(du))}</small></button><button disabled={!!du.reporte} onClick={() => rendre('attendre')}><strong>Six mois de plus</strong><small>{du.reporte ? 'Déjà demandé une fois' : 'Et les regarder en face'}</small></button></div></>
        : taux === null ? <><h3>{insecable('Ils ont des économies, et une bizarre envie de vous les prêter. Que promettez-vous en retour ?')}</h3><div className="entree-choix trois">{TAUX_PRET.map((t) => <button key={t} onClick={() => { setTaux(t); vibrer('bon'); }}><strong>{t ? `${Math.round(t * 100)} % d’intérêts` : 'Un grand merci'}</strong><small>{t === 0 ? 'Ils donneront moins' : t > .05 ? 'Ils viendront avec plus' : 'Comme à la banque, en mieux'}</small></button>)}</div><p className="mots-note">{insecable('À rendre dans onze mois. En entier.')}</p></>
          : x ? <><h3 role="status">{insecable(x.dit)}</h3><p className="mots-note">{insecable(`${x.prenom}, ${x.age} ans. Dans l’enveloppe : ${euros(x.somme)}.`)}</p><div className="entree-choix deux"><button onClick={() => repondre(true)}><strong>Prendre l’enveloppe</strong><small>Et la compter ensemble</small></button><button onClick={() => repondre(false)}><strong>« Gardez-la »</strong><small>Vous en aurez besoin</small></button></div></> : null}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="L’argent des supporters">
      <Scene<MondeGuichet> famille="guichet" cle={JSON.stringify(etat)} creer={(u) => u.creerGuichet(etat)} regler={(w) => w.regler({ i, pris, fin: !!fin && (!du || rendu && i >= etat.gens.length) })} vif vue={(w) => w.vues.table!} cleVue="table" label="La file devant la boîte à biscuits" className="relief-plein" marge={marge(fin ? 190 : 240)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La télé ---------- */
const FILM = 24;
export function TeleEcran({ p, onChange, onFin }: Props) {
  const [menace] = useState(() => !!teleMenace(p)), [film] = useState(() => cameraPossible(p)), [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [m, setM] = useState({ s: FILM, k: 0, ici: false }), [fin, setFin] = useState(''), monde = useRef<MondeCadreur | null>(null); useEffect(() => { if (!menace && !film) onFin(); }, []);
  const [etat] = useState<EtatCadreur>(() => ({ graine: graineDe(p.date), couleurs: couleurs(p), eux: adverse(couleurs(p)) }));
  const clore = (k: number) => { const r = filmerMatch(p, k); setPh('fini'); setFin(r.texte); vibrer(k >= .5 ? 'victoire' : 'rate'); onChange(); };
  useEffect(() => { if (ph !== 'jeu') return; const t0 = performance.now(), h = setInterval(() => { const s = (performance.now() - t0) / 1000, k = monde.current?.part() ?? .5; setM({ s: Math.max(0, Math.ceil(FILM - s)), k, ici: monde.current?.dedans() ?? false }); if (s >= FILM) { clearInterval(h); clore(k); } }, 120); return () => clearInterval(h); }, [ph]); if (!menace && !film) return null;
  const choisir = (v: VoieTele) => { const r = deciderTele(p, v); setFin(r.texte); vibrer('signature'); onChange(); };
  const corps = (
    <Cadre titre={menace ? 'La télé ne paie plus' : 'Caméra du président'} sous={menace ? 'Un monsieur très bronzé' : ph === 'jeu' ? `${Math.round(m.k * 100)} % dans l’image · ${m.s} s` : 'Le toit de la tribune'} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={fin} bouton={menace ? 'Débrancher le poste' : 'Descendre du toit'} onFin={onFin}>
      {menace ? <><h3>{insecable('« Vos matchs nous coûtent trop cher. On a pensé à la pêche. » Il propose de payer moins, ou plus du tout.')}</h3><div className="entree-choix trois"><button onClick={() => choisir('tenir')}><strong>Lui tenir tête</strong><small>Plus un sou, et le juge dans deux mois</small></button><button onClick={() => choisir('baisse')}><strong>Baisser le prix</strong><small>12 % de moins jusqu’en juin</small></button><button onClick={() => choisir('banque')}><strong>Voir la banque</strong><small>{euros(avanceBanque(p))} tout de suite</small></button></div></>
        : ph === 'avant' ? <><h3>{insecable('Écran noir partout. Il reste une caméra, un toit, et vous. Gardez le ballon dans l’image, du bout du doigt.')}</h3><button className="v2-primary" onClick={() => { if (animationsReduites()) { clore(.8); return; } setPh('jeu'); vibrer('toc'); }}>On tourne</button></>
          : <><h3 role="status">{insecable(m.ici ? 'Ça tourne. Le ballon est là.' : 'On filme de l’herbe. De la belle herbe.')}</h3><div className="barre-tonte" role="meter" aria-label="Le ballon dans l’image" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(m.k * 100)}><i style={{ width: `${m.k * 100}%`, background: m.k >= .5 ? '#3f9a4a' : '#ffc72c' }} /></div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={menace ? 'La télé ne veut plus payer' : 'Filmer le match'}>
      <Scene<MondeCadreur> famille="cadreur" cle={JSON.stringify(etat)} creer={(u) => u.creerCadreur(etat)} regler={(w) => { monde.current = w; w.regler({ actif: ph === 'jeu' }); }} vif {...(ph === 'fini' || menace ? {} : { glisser: (w: MondeCadreur, x: number, z: number) => w.aller(x, z) })} vue={(w) => w.vues.toit!} cleVue="toit" label="Le match, dans le viseur de la caméra" className="relief-plein" marge={marge(ph === 'jeu' ? 150 : 220)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Dans Club › Argent › Caisse ---------- */
export function TresorCarte({ p }: { p: Partie }) {
  const t = p.tresor, d = t?.pret, lien = (quoi: 'facture' | 'pret' | 'tele', mot: string) => <button className="v2-ghost" onClick={() => allerA({ quoi })}>{mot}</button>, ouvert = pretPossible(p), rendre = pretARendre(p), tele = teleMenace(p); if (p.bacASable) return null;
  if (!d && !ouvert && !factureEnMain(p) && !t?.signatures && !t?.dejouees && !t?.perdu && !t?.tele && !t?.rendus) return null;
  return (
    <Card title="La boîte à biscuits">
      <ul className="v2-ecoles">
        {(d || ouvert) && <li><div><strong>L’argent des supporters</strong><small>{insecable(d ? `${euros(duPret(d))} à rendre avant le ${new Date(`${d.rend}T12:00:00Z`).toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Ils ont des économies, et confiance en vous')}</small></div>{(ouvert || rendre) && lien('pret', d ? 'Rendre' : 'Leur demander')}</li>}
        {factureEnMain(p) && <li><div><strong>Une facture étrange</strong><small>Le compte a changé depuis l’an dernier</small></div>{lien('facture', 'Regarder')}</li>}
        {t?.tele && <li><div><strong>La télé</strong><small>{insecable(tele ? 'Elle ne veut plus payer le même prix' : t.tele.etape === 'baisse' ? 'Elle paie 12 % de moins jusqu’en juin' : t.tele.voie === 'banque' ? 'Écran noir. La banque a avancé l’argent' : `Écran noir. ${euros(t.tele.retenu)} attendent le juge`)}</small></div>{(tele || cameraPossible(p)) && lien('tele', tele ? 'Répondre' : 'Filmer')}</li>}
        {t?.signatures && <li><div><strong>Deux signatures</strong><small>Plus aucune fausse facture ne passera</small></div></li>}
        {!t?.signatures && (t?.dejouees || t?.perdu) ? <li><div><strong>Les fausses factures</strong><small>{insecable([t.dejouees ? `${t.dejouees} démasquée${t.dejouees > 1 ? 's' : ''}` : '', t.perdu ? `${euros(t.perdu)} envolés` : ''].filter(Boolean).join(', '))}</small></div></li> : null}
      </ul>
    </Card>
  );
}
