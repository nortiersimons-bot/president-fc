/**
 * Import d'un fichier privé de vrais effectifs (CSV), choisi par le joueur sur son téléphone.
 * Le fichier n'est jamais dans le dépôt public : il ne vit que dans la partie du joueur.
 *
 * Format (séparateur « ; » ou « , », première ligne d'en-tête) :
 *   club;prenom;nom;poste;naissance;note;potentiel
 * - club : identifiant du jeu (ex. standard) ou nom du club ;
 * - poste : GK, CB, FB, DM, CM, AM, W, ST ou G, DC, DL, MD, MC, MO, AI, BU ;
 * - naissance : AAAA-MM-JJ ou JJ/MM/AAAA ;
 * - note et potentiel (facultatifs) : sur 20 ou sur 100.
 * Chaque ligne remplace un joueur généré du même club (contrat et salaire gardés), dans l'ordre.
 */
import { Rng, deriveSeed } from '../rng.ts';
import { generateAttributes } from './generate.ts';
import { abilityAt } from './positions.ts';
import type { Position, World } from './types.ts';

const POS: Record<string, Position> = {
  GK: 'GK', CB: 'CB', FB: 'FB', DM: 'DM', CM: 'CM', AM: 'AM', W: 'W', ST: 'ST',
  G: 'GK', DC: 'CB', DL: 'FB', MD: 'DM', MC: 'CM', MO: 'AM', AI: 'W', BU: 'ST',
};

export interface SquadImportReport {
  players: number;
  clubs: string[];
  errors: string[];
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

function parseDate(s: string): string | null {
  const t = s.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  return m ? `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}` : null;
}

function level(s: string | undefined): number | null {
  if (!s || !s.trim()) return null;
  const v = Number(s.trim().replace(',', '.'));
  if (!Number.isFinite(v) || v <= 0) return null;
  return Math.min(20, Math.max(1, v > 20 ? v / 5 : v));
}

export function importSquads(world: World, text: string): SquadImportReport {
  const report: SquadImportReport = { players: 0, clubs: [], errors: [] };
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) { report.errors.push('Fichier vide ou sans ligne de joueur.'); return report; }
  const sep = lines[0]!.includes(';') ? ';' : ',';
  const header = lines[0]!.split(sep).map(norm);
  const col = (name: string) => header.indexOf(name);
  const idx = { club: col('club'), first: col('prenom'), last: col('nom'), pos: col('poste'), birth: col('naissance'), note: col('note'), pot: col('potentiel') };
  if (idx.club < 0 || idx.last < 0 || idx.pos < 0) { report.errors.push('En-tête attendu : club;prenom;nom;poste;naissance;note;potentiel'); return report; }
  const byName = new Map(Object.values(world.clubs).map((c) => [norm(c.name), c.id] as const));
  const used = new Map<string, number>();
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'import'));
  lines.slice(1).forEach((line, i) => {
    const f = line.split(sep).map((x) => x.trim());
    const n = i + 2;
    const rawClub = f[idx.club] ?? '';
    const clubId = world.clubs[rawClub] ? rawClub : byName.get(norm(rawClub));
    const club = clubId ? world.clubs[clubId] : undefined;
    if (!club) { report.errors.push(`Ligne ${n} : club inconnu « ${rawClub} »`); return; }
    const pos = POS[(f[idx.pos] ?? '').toUpperCase()];
    if (!pos) { report.errors.push(`Ligne ${n} : poste inconnu « ${f[idx.pos] ?? ''} »`); return; }
    const k = used.get(club.id) ?? 0;
    const pid = club.playerIds[k];
    if (!pid) { report.errors.push(`Ligne ${n} : effectif de ${club.name} déjà complet (${club.playerIds.length} joueurs)`); return; }
    used.set(club.id, k + 1);
    const p = world.players[pid]!;
    p.firstName = idx.first >= 0 ? f[idx.first] ?? '' : '';
    p.lastName = f[idx.last] ?? p.lastName;
    if (pos !== p.position) { p.position = pos; p.secondaryPositions = p.secondaryPositions.filter((x) => x !== pos); }
    const birth = idx.birth >= 0 ? parseDate(f[idx.birth] ?? '') : null;
    if (birth) p.birthDate = birth;
    const lv = level(idx.note >= 0 ? f[idx.note] : undefined) ?? abilityAt(p.attributes, pos);
    p.attributes = generateAttributes(rng, pos, lv);
    const ab = abilityAt(p.attributes, pos);
    const pot = level(idx.pot >= 0 ? f[idx.pot] : undefined);
    p.potential = Math.round(Math.max(ab, pot ?? Math.max(p.potential, ab)) * 10) / 10;
    report.players++;
    if (!report.clubs.includes(club.id)) report.clubs.push(club.id);
  });
  return report;
}
