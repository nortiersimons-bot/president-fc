/**
 * Le match en relief : les joueurs et le ballon rejouent les vraies actions du résultat (tireur, minute, issue).
 * Le direct tient le chrono ; il attend que le ballon soit au fond avant d'annoncer un but.
 */
import { vibrer } from '../vibration.ts';
import { clamp, goTo, lerp, People, T, type V3 } from './kit.ts';

export interface ActionMatch { m: number; camp: 0 | 1; issue: 'but' | 'arret' | 'poteau' | 'dehors' | 'annule'; tireur: number; passeur?: number }
export interface JoueurMatch { nom: string; peau: string; cheveux: string }
export interface PlanMatch {
  actions: ActionMatch[];
  /** Positions de départ (m, équipe qui attaque vers x positif). */
  places: [[number, number][], [number, number][]];
  tenues: [[string, string], [string, string]];
  joueurs: [JoueurMatch[], JoueurMatch[]];
  /** Part de domination de l'équipe à domicile, par tranche de 5 minutes. */
  pression: number[];
  sorties: { m: number; i: number }[];
}
export interface MatchRelief {
  actif: boolean;
  /** 0 à 1 : le public saute. */
  ambiance: number;
  ballon: { x: number; y: number; z: number };
  lancer: (p: PlanMatch, minute?: number) => void;
  arreter: () => void;
  /** Fait avancer le chrono (minutes) en laissant les actions se jouer. */
  avancer: (minute: number, pas: number, vitesse: number) => number;
  /** Le direct s'est arrêté (pause, mi-temps, fin). */
  figer: (v: boolean) => void;
  porteur: () => { nom: string; at: V3; camp: 0 | 1 } | null;
  /** Dernier but fêté : camp et côté. */
  fete: { camp: 0 | 1; cote: number } | null;
  chanter: () => void;
  update: (dt: number, t: number) => void;
}

const L = 50;
export function creerMatch(scene: T.Scene, r: () => number): MatchRelief {
  const gens = new People(23, r), P = gens.a, arbitre = P[22]!;
  gens.g.visible = false; scene.add(gens.g);
  const balle = new T.Mesh(new T.IcosahedronGeometry(.62, 2), new T.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: .25 }));
  balle.castShadow = true; balle.visible = false; scene.add(balle);

  let plan: (ActionMatch & { fait: boolean })[] = [], src: PlanMatch | null = null;
  let min = 0, vit = 1, fige = false, camp: 0 | 1 = 0, tenant = 9, etat: 'jeu' | 'but' | 'reprise' = 'jeu', reste = 0, souffle = 0, retard = 0, chant = 0, frisson = 0, annule = false;
  let vol: { a: { x: number; y: number; z: number }; b: { x: number; y: number; z: number }; k: number; d: number; arc: number; puis: () => void } | null = null;
  /** Minute atteinte par une action qui vient de se terminer. */
  let minuteFaite = 0;
  const b = { x: 0, y: .6, z: 0 };
  const cote = (c: number) => (c ? -1 : 1) * (min >= 45 && min < 90 ? -1 : min >= 105 ? -1 : 1);
  const place = (i: number): [number, number] => { const q = src!.places[i < 11 ? 0 : 1][i % 11] ?? [0, 0]; return q; };
  const pres = (c: number, gk = true) => { let k = c * 11 + 9, d = 1e9; for (let i = c * 11 + (gk ? 0 : 1); i < c * 11 + 11; i++) { if (!P[i]!.on) continue; const q = Math.hypot(P[i]!.x - b.x, P[i]!.z - b.z); if (q < d) { d = q; k = i; } } return k; };
  const envoyer = (to: { x: number; y: number; z: number }, d: number, arc: number, puis: () => void) => { vol = { a: { ...b }, b: to, k: 0, d, arc, puis }; };
  const ranger = () => { for (let i = 0; i < 22; i++) { const c = i < 11 ? 0 : 1, f = place(i), s = cote(c), p = P[i]!; p.x = f[0] * s * (i % 11 ? .8 : 1); p.z = f[1] * s; p.up = 0; p.dive = 0; } };

  const tirer = (e: (typeof plan)[number]) => {
    const s = cote(e.camp), z = { but: 2.9, arret: 1.6, poteau: 4.6, dehors: 8, annule: -2.7 }[e.issue] * (Math.round(e.m * 7) % 2 ? 1 : -1), h = P[tenant]!;
    h.h = Math.atan2(s * L - h.x, z - h.z);
    e.fait = true;
    const gk = P[e.camp ? 0 : 11]!; const dedans = e.issue === 'but' || e.issue === 'annule'; gk.dive = z * (dedans ? -.6 : .95);
    envoyer({ x: s * (dedans ? L + 2 : e.issue === 'arret' ? L - 2 : e.issue === 'poteau' ? L : L + 7), y: e.issue === 'arret' ? 1.2 : 2, z }, .7, 1.6, () => {
      gk.dive = 0; minuteFaite = Math.max(minuteFaite, e.m); retard = 0;
      if (dedans) { annule = e.issue === 'annule'; etat = 'but'; reste = 4.6; api.fete = { camp: e.camp, cote: s }; }
      else if (e.issue === 'poteau') { frisson = 1.3; vibrer('poteau'); envoyer({ x: s * (L - 20), y: .6, z: -z * 3 }, .8, 3, () => { camp = (1 - e.camp) as 0 | 1; tenant = pres(camp, false); souffle = .5; }); }
      else { frisson = 1; camp = (1 - e.camp) as 0 | 1; tenant = e.camp ? 0 : 11; b.x = s * (L - 3); b.y = .6; b.z = 0; souffle = 1; }
    });
  };

  const jouer = (dt: number) => {
    if (etat === 'but') { // célébration vers le poteau de corner
      reste -= dt;
      const f = api.fete!;
      P.forEach((p, i) => { if (i > 21) return; const mien = (i < 11 ? 0 : 1) === f.camp; p.up = 0; if (mien && i % 11) { if (goTo(p, f.cote * (40 + (i % 3) * 2), 26 + (i % 4) * 1.9 - 3, 9, dt)) { p.up = 1; p.h = 0; } } else p.v = 0; });
      // But annulé : le gardien relance, comme si de rien n'était.
      if (reste <= 0 && annule) { annule = false; etat = 'jeu'; for (const p of P) p.up = 0; camp = (1 - f.camp) as 0 | 1; tenant = camp * 11; b.x = f.cote * (L - 5); b.y = .6; b.z = 0; souffle = 1.4; api.fete = null; return; }
      if (reste <= 0) { etat = 'reprise'; reste = 2; b.x = 0; b.y = .6; b.z = 0; for (const p of P) p.up = 0; }
      return;
    }
    if (etat === 'reprise') {
      reste -= dt;
      for (let i = 0; i < 22; i++) { const c = i < 11 ? 0 : 1, f = place(i), s = cote(c); goTo(P[i]!, Math.min(-2, f[0] * .8 - 4) * s, f[1] * s, 17, dt); }
      if (reste <= 0) { etat = 'jeu'; camp = (1 - (api.fete?.camp ?? 1)) as 0 | 1; tenant = camp * 11 + 9; if (!P[tenant]!.on) tenant = pres(camp, false); const h = P[tenant]!; h.x = 0; h.z = 0; souffle = .4; api.fete = null; }
      return;
    }
    const e = plan.find((q) => !q.fait && q.m <= min + 2.6), due = !!e && e.m <= min + .9;
    if (e && !vol && camp !== e.camp) { camp = e.camp; tenant = pres(camp, false); }
    const s = cote(camp), H = P[tenant]!, chasseur = pres(1 - camp, false);
    for (let i = 0; i < 22; i++) {
      const p = P[i]!; if (!p.on) continue;
      const c = i < 11 ? 0 : 1, d = cote(c), f = place(i), att = c === camp;
      if (i === tenant && !vol) { goTo(p, clamp(p.x + s * 9, -45, 45), clamp(p.z * .97, -29, 29), due ? 10 : 5.2, dt); continue; }
      if (i % 11 === 0) { goTo(p, f[0] * d, p.dive || clamp(b.z * .16, -3, 3), p.dive ? 11 : 4, dt); continue; }
      let x = f[0] * d + b.x * .5 + (att ? 9 : -3) * d + Math.sin(min * 1.3 + i * 2) * 3, z = f[1] * d * (att ? 1.12 : .82) + b.z * .22 + Math.cos(min * 1.1 + i) * 3;
      if (due && att && i === e!.tireur) { x = s * 38; z = clamp(p.z, -11, 11); }
      if (!att && i === chasseur) { x = b.x - d * 1.8; z = b.z; }
      goTo(p, clamp(x, -47, 47), clamp(z, -30, 30), due && i === e!.tireur ? 11 : att ? 8.5 : 8, dt);
    }
    goTo(arbitre, b.x * .8 - 6, b.z * .6 + 8, 7, dt);
    if (vol) return;
    b.x = H.x + s * 1.1; b.z = H.z; b.y = .6;
    if (due) retard += dt;
    if ((souffle -= dt) > 0) return;
    if (e && due) {
      const w = P[e.tireur]!.on ? e.tireur : tenant, W = P[w]!, force = retard > 2.2;
      if (tenant !== w) {
        // La vraie passe décisive d'abord, quand on la connaît.
        if (e.passeur !== undefined && tenant !== e.passeur && !force && P[e.passeur]!.on && retard < 1) { const a = P[e.passeur]!; tenant = e.passeur; envoyer({ x: a.x, y: .6, z: a.z }, .4, .5, () => { souffle = .12; }); return; }
        if (W.x * s > 22 || force) { if (force && W.x * s < 22) { W.x = s * 30; } tenant = w; envoyer({ x: W.x + s, y: .6, z: W.z }, .45, 1, () => { souffle = .1; }); }
        return;
      }
      if (H.x * s > 26 || force) { if (H.x * s < 12) H.x = s * 28; tirer(e); }
      return;
    }
    const opts: [number, number, number][] = [];
    for (let i = camp * 11 + 1; i < camp * 11 + 11; i++) {
      if (i === tenant || !P[i]!.on) continue;
      const p = P[i]!, dx = (p.x - H.x) * s, di = Math.hypot(p.x - H.x, p.z - H.z);
      if (di > 7 && di < 42) opts.push([dx * (e ? 1.5 : .5) - Math.abs(di - 17) * .4 + r() * 14, i, di]);
    }
    opts.sort((x, y) => y[0] - x[0]);
    const o = opts[0] ?? [0, tenant, 5], q = P[o[1]]!, di = o[2];
    const dom = src!.pression[Math.min(src!.pression.length - 1, Math.floor(min / 5))] ?? .5;
    const perdu = !e && r() < .42 * (camp === 0 ? 1 - dom : dom);
    if (!perdu) tenant = o[1];
    envoyer({ x: q.x + q.v * .3 * s, y: .6, z: q.z }, .35 + di / 42, di > 26 ? 5 : .5, () => { if (perdu) { camp = (1 - camp) as 0 | 1; tenant = pres(camp, false); } souffle = .3 + r() * .6; });
  };

  const api: MatchRelief = {
    actif: false, ambiance: 0, ballon: b, fete: null,
    lancer(p, minute = 0) {
      src = p; api.actif = true; gens.g.visible = true; balle.visible = true;
      plan = p.actions.map((x) => ({ ...x, fait: x.m <= minute }));
      min = minute; minuteFaite = 0;
      for (let i = 0; i < 22; i++) {
        const c = i < 11 ? 0 : 1, t = p.tenues[c], j = p.joueurs[c][i % 11];
        gens.dress(i, { ...(i % 11 ? { shirt: t[0], shorts: t[1], socks: t[0] } : { shirt: c ? '#e6b62e' : '#3fa968', shorts: '#222' }), ...(j ? { skin: j.peau, hair: j.cheveux } : {}) });
        P[i]!.on = i % 11 < p.places[c].length;
      }
      gens.dress(22, { shirt: '#16181a', shorts: '#16181a' }); arbitre.on = true; arbitre.x = 4; arbitre.z = 6;
      camp = 0; tenant = 9; vol = null; souffle = .8; etat = 'jeu'; retard = 0; api.fete = null; b.x = b.z = 0; b.y = .6;
      ranger();
    },
    arreter() { api.actif = false; gens.g.visible = false; balle.visible = false; api.ambiance = 0; },
    figer(v) { fige = v; },
    avancer(m, pas, vitesse) {
      vit = vitesse;
      if (Math.abs(m - min) > 1.2 || m < min - .3) { // saut dans le match (temps forts, aller au résultat)
        const recule = m < min; min = m; minuteFaite = 0; vol = null; etat = 'jeu'; retard = 0; api.fete = null;
        for (const e of plan) e.fait = e.m <= m;
        for (const p of P) p.up = 0;
        if (recule) { ranger(); tenant = camp * 11 + 9; b.x = 0; b.z = 0; }
      }
      if (minuteFaite > m) { min = minuteFaite; minuteFaite = 0; return min; }
      if (etat !== 'jeu') return m;
      const e = plan.find((q) => !q.fait || (vol && q.fait && q.m > m));
      const lim = e ? Math.max(m, e.m - .02) : Infinity;
      const avant = min; min = Math.min(m + pas, lim);
      if ((avant < 45 && min >= 45) || (avant < 90 && min >= 90)) { ranger(); vol = null; camp = 1; tenant = 20; b.x = b.z = 0; }
      return min;
    },
    porteur() { if (!api.actif || !src || vol || etat !== 'jeu') return null; const p = P[tenant]!, j = src.joueurs[tenant < 11 ? 0 : 1][tenant % 11]; return j ? { nom: j.nom, at: [p.x, 5.4, p.z], camp: tenant < 11 ? 0 : 1 } : null; },
    chanter() { chant = 1; },
    update(dt0, t) {
      const dt = Math.min(.05, dt0) * Math.min(2.6, .7 + vit * .45);
      if (src) for (const x of src.sorties) P[x.i]!.on = min < x.m;
      if (!P[tenant]!.on) tenant = pres(camp, false);
      if (fige) for (const p of P) p.v = 0; else jouer(dt);
      if (vol && !fige) {
        const f = vol; f.k = Math.min(1, f.k + dt / f.d);
        b.x = lerp(f.a.x, f.b.x, f.k); b.z = lerp(f.a.z, f.b.z, f.k); b.y = lerp(f.a.y, f.b.y, f.k) + Math.sin(f.k * Math.PI) * f.arc;
        if (f.k >= 1) { vol = null; f.puis(); }
      }
      balle.position.set(b.x, b.y, b.z);
      frisson = Math.max(0, frisson - dt0); chant = Math.max(0, chant - dt0 / 9);
      api.ambiance = etat === 'but' && api.fete ? (api.fete.camp === 0 ? 1 : .12) : Math.max(frisson > 0 ? .35 : 0, chant * .45);
      gens.update(t);
    },
  };
  return api;
}
