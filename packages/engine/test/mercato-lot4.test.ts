import { describe, expect, it } from 'vitest';
import {
  accorderBonus, addDays, assurerAffaires, assurerMarche, assurerMercato, assurerVie, bilanRecrues, commencerSoir, confianceDe, continuer, createPyramid, deadlineDuJour, decrocher, echangeables, emprunter, enchereEnCours, encherePossible,
  fenetreOuverte, HEURES_SOIR, heureSoir, inviterAmical, jouerEnchere, leverOption, mettreEnVente, montantBonus, niveau, nouvellePartie, offresListe, optionsOuvertes, ouvrirEnchere, prochainAmical, proposer, proposerEchange, prospecter, rassurer,
  repondreOffreListe, repondreSoir, retirerVente, soirPossible, soulteEchange, valeurAffaire, chancesAccord, playerAbility, basculerBonus, type Partie,
} from '../src/index.ts';

const partie = (niv: number, seed = 'merc'): Partie => {
  const pyramid = createPyramid(seed), s = Object.values(pyramid.series).find((x) => x.level === niv)!, p = nouvellePartie({ seed, presidentNom: 'Test', titre: 'Président', bacASable: false, mode: 'president', pyramid, clubId: s.clubIds.find((x) => !pyramid.clubs[x]!.reserveOf && !pyramid.clubs[x]!.u23)! });
  assurerVie(p).caisse = Math.max(assurerVie(p).caisse, 60_000); return p;
};
const jusqua = (p: Partie, ok: () => boolean, max = 420) => { for (let i = 0; i < max * 2 && !ok(); i++) continuer(p, 1); return ok(); };
const sousClub = (p: Partie) => { for (let i = 0; i < 6; i++) { delete assurerMercato(p).prospections; delete assurerMercato(p).dernierePropection; prospecter(p); } return assurerMercato(p).candidats.filter((c) => c.origine); };

describe('échanger et vendre', () => {
  it('un échange fait venir l’un et partir l’autre, avec le bon compte', () => {
    let faits = 0;
    for (let g = 0; g < 6 && faits < 2; g++) {
      const p = partie(6, `ech${g}`); expect(fenetreOuverte(p)).toBe(true);
      for (const c of sousClub(p)) for (const j of echangeables(p, c.playerId).slice(0, 3)) {
        const n = p.squads[p.clubId]!.length, s = soulteEchange(p, c.playerId, j.id), avant = assurerVie(p).caisse, r = proposerEchange(p, c.playerId, j.id);
        if (!r.ok) { expect(p.squads[p.clubId]).toHaveLength(n); expect(p.squads[p.clubId]).toContain(j.id); if (assurerAffaires(p).essais[`${c.playerId}:${j.id}`]) expect(proposerEchange(p, c.playerId, j.id).texte).toBe(r.texte); continue; }
        faits++; expect(p.squads[p.clubId]).toHaveLength(n); expect(p.squads[p.clubId]).toContain(c.playerId); expect(p.squads[p.clubId]).not.toContain(j.id); expect(Math.abs(avant - assurerVie(p).caisse - s)).toBeLessThan(60); break;
      }
    }
    expect(faits).toBeGreaterThan(0);
  }, 60_000);
  it('un joueur en vente se vexe, un prix juste attire, un prix fou non', () => {
    let juste = 0, fou = 0;
    for (let g = 0; g < 4; g++) for (const k of [1, 4]) {
      const p = partie(6, `vente${g}`), ids = p.squads[p.clubId]!.slice(0, 4), m = p.players[ids[0]!]!.morale; for (const id of ids) mettreEnVente(p, id, valeurAffaire(p, id) * k); expect(p.players[ids[0]!]!.morale).toBeLessThan(m);
      const vus = new Set<string>(); for (let i = 0; i < 28; i++) { continuer(p, 1); offresListe(p).forEach((o) => vus.add(o.id)); } if (k === 1) juste += vus.size; else fou += vus.size;
      const o = offresListe(p)[0]; if (o && k === 1) { const c = assurerVie(p).caisse; const r = repondreOffreListe(p, o.id, 'accepter'); expect(r.ok).toBe(true); expect(assurerVie(p).caisse).toBe(c + o.montant); expect(p.squads[p.clubId]).not.toContain(o.playerId); }
    }
    expect(juste).toBeGreaterThan(5); expect(fou).toBeLessThan(juste / 3); const p = partie(6), id = p.squads[p.clubId]![0]!; mettreEnVente(p, id, 500); expect(retirerVente(p, id).ok).toBe(true); expect(retirerVente(p, id).ok).toBe(false);
  }, 120_000);
});

describe('prêts, bonus, recalés', () => {
  it('l’option d’achat se lève au printemps, pas avant', () => {
    const p = partie(6, 'opt'); let id = ''; for (const c of sousClub(p)) if (emprunter(p, c.playerId, true).ok) { id = c.playerId; break; } expect(id).not.toBe(''); expect(assurerMarche(p).empruntes[0]!.option).toBeGreaterThan(0);
    expect(leverOption(p, id).ok).toBe(false); expect(jusqua(p, () => optionsOuvertes(p).length > 0)).toBe(true); p.players[id]!.morale = 70; assurerVie(p).caisse = 60_000; expect(leverOption(p, id).ok).toBe(true); expect(assurerMarche(p).empruntes.some((x) => x.playerId === id)).toBe(false); expect(p.squads[p.clubId]).toContain(id);
  }, 120_000);
  it('les bonus décident un joueur et se paient au match', () => {
    const p = partie(6, 'bonus'), c = sousClub(p)[0] ?? assurerMercato(p).candidats[0]!, a = chancesAccord(p, c.playerId, 'rotation'); basculerBonus(c, 'but'); expect(chancesAccord(p, c.playerId, 'rotation')).toBeGreaterThanOrEqual(a);
    if (proposer(p, c.playerId, 'rotation', true).ok) expect(assurerAffaires(p).bonus[c.playerId]!.but).toBeGreaterThan(0);
    for (const id of p.squads[p.clubId]!) { accorderBonus(p, id, 'but'); accorderBonus(p, id, 'matchs'); } expect(accorderBonus(p, p.squads[p.clubId]![0]!, 'but').ok).toBe(false); expect(montantBonus(p, p.squads[p.clubId]![0]!, 'but')).toBeGreaterThan(0);
    expect(jusqua(p, () => p.nouvelles.some((n) => n.texte.startsWith('Bonus du match')), 200)).toBe(true); expect(Object.values(assurerAffaires(p).bonus).some((b) => b.verse > 0)).toBe(true);
  }, 120_000);
  it('un recalé arrive sans confiance et la retrouve', () => {
    const p = partie(6, 'recale'); expect(jusqua(p, () => assurerMercato(p).candidats.some((c) => c.recale), 420)).toBe(true); const c = assurerMercato(p).candidats.find((x) => x.recale)!; expect(assurerMercato(p).candidats.filter((x) => x.recale)).toHaveLength(4);
    if (p.squads[p.clubId]!.length >= 30) p.squads[p.clubId]!.pop(); expect(proposer(p, c.playerId, 'rotation', true).ok).toBe(true); const j = p.players[c.playerId]!, a = playerAbility(j); expect(confianceDe(p, j.id)!.v).toBe(25); expect(rassurer(p, j.id).ok).toBe(true); expect(rassurer(p, j.id).ok).toBe(false);
    confianceDe(p, j.id)!.v = 48; j.morale = 90; jusqua(p, () => (confianceDe(p, j.id)?.v ?? 99) >= 50, 60); expect(playerAbility(j)).toBeGreaterThan(a - 0.3);
  }, 180_000);
});

describe('à la même table', () => {
  it('on gagne en payant, on perd en laissant, et l’autre a une limite', () => {
    const fins: string[] = [];
    for (let g = 0; g < 10; g++) {
      const p = partie(6, `enc${g}`); prospecter(p); const c = assurerMercato(p).candidats[0]!; c.convoite = Object.values(p.pyramid.series).find((s) => s.level === 6)!.clubIds.find((x) => x !== p.clubId)!; if (!encherePossible(p, c.playerId)) continue; const id = c.playerId, avant = assurerVie(p).caisse;
      expect(ouvrirEnchere(p, id).ok).toBe(true); if (g % 3 === 2) { jouerEnchere(p, 'laisser'); expect(p.players[id]).toBeUndefined(); fins.push('laisse'); continue; }
      jouerEnchere(p, 'projet'); expect(jouerEnchere(p, 'projet').ok).toBe(false); for (let i = 0; i < 14 && !enchereEnCours(p)!.sorti; i++) jouerEnchere(p, 'monter'); expect(enchereEnCours(p)!.sorti).toBe(true); const m = enchereEnCours(p)!.moi; jouerEnchere(p, 'trancher');
      const e = assurerAffaires(p).enchere!; fins.push(e.fin!); if (e.fin === 'gagne') { expect(p.squads[p.clubId]).toContain(id); expect(avant - assurerVie(p).caisse).toBeGreaterThanOrEqual(m); expect(assurerAffaires(p).recrues.find((x) => x.id === id)!.cout).toBeGreaterThanOrEqual(m); }
    }
    expect(fins).toContain('gagne'); expect(fins).toContain('laisse');
  }, 60_000);
  it('un invité joue l’amical et se dévoile', () => {
    const p = partie(6, 'amical'); (p.coupes ??= { liste: [], amicaux: [] } as never); if (!prochainAmical(p)) p.coupes!.amicaux.push({ date: addDays(p.date, 5), adversaire: Object.values(p.pyramid.series).find((s) => s.level === 6)!.clubIds.find((x) => x !== p.clubId)!, domicile: true } as never);
    prospecter(p); const id = assurerMercato(p).candidats[0]!.playerId; expect(inviterAmical(p, id).ok).toBe(true); expect(inviterAmical(p, id).ok).toBe(false); const d = prochainAmical(p)!.date; jusqua(p, () => p.date > d, 40); const c = assurerMercato(p).candidats.find((x) => x.playerId === id); if (c) { expect(c.vuAmical).toBe(true); expect(c.essai).toBeDefined(); } expect(p.nouvelles.some((n) => /à l’essai, a joué/.test(n.texte))).toBe(true);
  }, 60_000);
  it('en juin, les recrues passent devant tout le monde et l’œil du club bouge', () => {
    const p = partie(6, 'bil'); prospecter(p); const c = assurerMercato(p).candidats.find((x) => !x.origine) ?? assurerMercato(p).candidats[0]!; expect(proposer(p, c.playerId, 'titulaire', true).ok).toBe(true); expect(jusqua(p, () => !!p.affaires?.bilan, 420)).toBe(true); const b = p.affaires!.bilan!; expect(b.lignes.some((l) => l.id === c.playerId)).toBe(true); expect(b.apres).not.toBe(b.avant); expect(p.affaires!.bonus).toEqual({}); bilanRecrues(p);
  }, 180_000);
});

describe('le dernier soir', () => {
  it('sept heures, deux téléphones, et minuit ferme tout', () => {
    let ventes = 0, arrivees = 0, rappels = 0;
    for (let g = 0; g < 3; g++) for (const niv of [6, 2]) {
      const p = partie(niv, `soir${g}`); expect(jusqua(p, () => !!deadlineDuJour(p), 200)).toBe(true); expect(soirPossible(p)).toBe(true); assurerVie(p).caisse = 9_000_000; const s = commencerSoir(p)!, date = p.date, ids = new Set(Object.keys(p.players));
      for (let h = 0; h < HEURES_SOIR.length; h++) {
        expect(s.heure).toBe(h); rappels += +!!s.fixe.rappel + +!!s.mobile.rappel; const a = decrocher(p, h % 2 ? 'fixe' : 'mobile')!; expect(decrocher(p, 'fixe')).toBeNull(); const n = p.squads[p.clubId]!.length;
        if (a.nature !== 'rien') { expect(repondreSoir(p, h % 3 === 0 && h < 6 ? 'attendre' : 'oui').ok || n >= 30 || n <= 16).toBe(true); const x = p.squads[p.clubId]!.length - n; if (x < 0) ventes++; if (x > 0) arrivees++; } heureSoir(p);
      }
      expect(s.fini).toBe(true); expect(soirPossible(p)).toBe(false); expect(p.date).toBe(date); expect(deadlineDuJour(p)!.fini).toBe(true); expect(deadlineDuJour(p)!.heures).toHaveLength(16);
      const nouveaux = Object.keys(p.players).filter((x) => !ids.has(x)); expect(nouveaux.every((x) => p.squads[p.clubId]!.includes(x))).toBe(true); for (const x of p.squads[p.clubId]!) expect(p.players[x]).toBeDefined(); continuer(p, 3); expect(niveau(p)).toBe(niv);
    }
    expect(ventes).toBeGreaterThan(0); expect(arrivees).toBeGreaterThan(0); expect(rappels).toBeGreaterThan(0);
  }, 180_000);
});
