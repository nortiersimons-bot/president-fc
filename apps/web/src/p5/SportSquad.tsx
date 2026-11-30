/**
 * Phase 5 · Lieu « Sport » : l'effectif vu par le président, en cartes par ligne. Rôle réel de chaque joueur (minutes des
 * cinq derniers matchs), niveau estimé par le staff, moral, contrat, et les points d'attention du vestiaire.
 * La composition reste l'affaire de l'entraîneur : le président agit par les contrats, le mercato et le staff.
 */
import { useMemo, useState } from 'react';
import { agentViews, myFixtures, perceivedAbility, staffOf, type Career, type Player, type Position, type AgentKind } from '@president-fc/engine';
import { POSITION_LABEL, POSITION_SHORT, shortDate } from '../format.ts';
import { compactEuros } from '../ui.tsx';
import { Avatar } from './Avatar.tsx';

type Line = 'G' | 'D' | 'M' | 'A';
const LINE_OF: Record<Position, Line> = { GK: 'G', CB: 'D', FB: 'D', DM: 'M', CM: 'M', AM: 'M', W: 'A', ST: 'A' };
const LINE_LABEL: Record<Line, string> = { G: 'Gardiens', D: 'Défense', M: 'Milieu', A: 'Attaque' };
const ORDER: Position[] = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];
type Role = 'titulaire' | 'rotation' | 'remplaçant' | 'absent';
const ROLE_LABEL: Record<Role, string> = { titulaire: 'Titulaire', rotation: 'Rotation', remplaçant: 'Remplaçant', absent: 'Indisponible' };
const AGENT_TAG: Partial<Record<AgentKind, string>> = { star: 'Star', veteran: 'Cadre', prospect: 'Pépite' };

const age = (p: Player, today: string) => {
  const b = new Date(`${p.birthDate}T12:00:00Z`), t = new Date(`${today}T12:00:00Z`);
  return t.getUTCFullYear() - b.getUTCFullYear() - (t.getUTCMonth() < b.getUTCMonth() || (t.getUTCMonth() === b.getUTCMonth() && t.getUTCDate() < b.getUTCDate()) ? 1 : 0);
};

interface Row { p: Player; level: number; minutes: number; possible: number; role: Role; age: number; tag?: string }

export function SportSquad({ career, onOpenPlayer }: { career: Career; onOpenPlayer: (id: string) => void }) {
  const { world, clubId } = career;
  const today = world.currentDate;
  const club = world.clubs[clubId]!;
  const colors = club.colors;
  const [filter, setFilter] = useState<'all' | 'watch'>('all');
  const rows = useMemo<Row[]>(() => {
    const last = myFixtures(career).filter((f) => f.result).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    const possible = last.reduce((s, f) => s + (f.result!.extraTime ? 120 : 90), 0);
    const tags = new Map(agentViews(career).filter((a) => a.kind === 'player' && a.refId).map((a) => [a.refId!, AGENT_TAG[a.id]!]));
    const list = club.playerIds.map((id) => world.players[id]!).filter(Boolean).map((p) => {
      const minutes = last.reduce((s, f) => s + (f.result!.players.find((l) => l.playerId === p.id)?.minutes ?? 0), 0);
      return { p, level: perceivedAbility(career, p), minutes, possible, age: age(p, today), role: 'remplaçant' as Role, ...(tags.get(p.id) ? { tag: tags.get(p.id)! } : {}) };
    });
    // Rôle : minutes réelles des cinq derniers matchs ; avant la première journée, rang au poste selon le staff.
    for (const r of list) {
      if (r.p.injuryDays > 0 || r.p.suspensionMatches > 0) { r.role = 'absent'; continue; }
      if (possible > 0) { const share = r.minutes / possible; r.role = share >= 0.6 ? 'titulaire' : share >= 0.2 ? 'rotation' : 'remplaçant'; continue; }
      const rank = list.filter((x) => x.p.position === r.p.position && x.level > r.level).length;
      r.role = rank === 0 ? 'titulaire' : rank === 1 ? 'rotation' : 'remplaçant';
    }
    return list.sort((a, b) => ORDER.indexOf(a.p.position) - ORDER.indexOf(b.p.position) || b.level - a.level);
  }, [career, today]);

  const seasonEnd = `${career.season.year + 1}-06-30`;
  const watch = (r: Row) => r.p.morale < 40 || (r.p.contract && r.p.contract.end <= seasonEnd) || r.role === 'absent' || (r.tag === 'Pépite' && r.role === 'remplaçant') || r.p.transferListed;
  const alerts = {
    ending: rows.filter((r) => r.p.contract && r.p.contract.end <= seasonEnd).length,
    unhappy: rows.filter((r) => r.p.morale < 40).length,
    out: rows.filter((r) => r.role === 'absent').length,
  };
  const morale = rows.length ? Math.round(rows.reduce((s, r) => s + r.p.morale, 0) / rows.length) : 0;
  const coach = staffOf(career, 'COACH');
  const lines = (['G', 'D', 'M', 'A'] as Line[]).map((l) => {
    const rs = rows.filter((r) => LINE_OF[r.p.position] === l);
    const top = [...rs].sort((a, b) => b.level - a.level).slice(0, l === 'G' ? 1 : l === 'D' ? 4 : 3);
    return { l, rs, avg: top.length ? top.reduce((s, r) => s + r.level, 0) / top.length : 0 };
  });
  const best = Math.max(...lines.map((x) => x.avg));
  const weakest = lines.filter((x) => x.rs.length).sort((a, b) => a.avg - b.avg)[0];

  return (
    <section className="sq" data-testid="sport-squad">
      <div className="sq-head">
        <div className="sq-room">
          <span>Vestiaire</span><strong>{morale}</strong><small>moral moyen</small>
        </div>
        <ul className="sq-alerts">
          <li className={alerts.out ? 'hot' : ''}><b>{alerts.out}</b> indisponible{alerts.out > 1 ? 's' : ''}</li>
          <li className={alerts.unhappy ? 'hot' : ''}><b>{alerts.unhappy}</b> mécontent{alerts.unhappy > 1 ? 's' : ''}</li>
          <li className={alerts.ending ? 'warn' : ''}><b>{alerts.ending}</b> fin{alerts.ending > 1 ? 's' : ''} de contrat en juin</li>
        </ul>
        {coach && <p className="sq-coach">Composition : {coach.firstName} {coach.lastName}, entraîneur. Le président agit par les contrats, le mercato et le staff.</p>}
      </div>

      <div className="sq-lines" aria-label="Niveau des lignes selon le staff">
        {lines.map((x) => (
          <div key={x.l} className={`sq-line ${x === weakest ? 'weak' : ''}`}>
            <span>{LINE_LABEL[x.l]}</span>
            <strong>{x.avg ? (x.avg * 5).toFixed(0) : '–'}</strong>
            <i><b style={{ width: `${best ? (x.avg / best) * 100 : 0}%` }} /></i>
            <small>{x.rs.length} joueur{x.rs.length > 1 ? 's' : ''}{x === weakest ? ' · ligne la plus faible' : ''}</small>
          </div>
        ))}
      </div>

      <div className="segmented sq-filter" role="radiogroup" aria-label="Filtre">
        <button role="radio" aria-checked={filter === 'all'} className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>Tout l’effectif</button>
        <button role="radio" aria-checked={filter === 'watch'} className={filter === 'watch' ? 'on' : ''} onClick={() => setFilter('watch')}>À surveiller ({rows.filter(watch).length})</button>
      </div>

      {lines.map((x) => {
        const shown = x.rs.filter((r) => filter === 'all' || watch(r));
        if (!shown.length) return null;
        return (
          <div key={x.l} className="sq-group">
            <h3>{LINE_LABEL[x.l]}</h3>
            <div className="sq-cards">
              {shown.map((r) => (
                <button key={r.p.id} className={`sq-card role-${r.role}`} onClick={() => onOpenPlayer(r.p.id)} data-testid="sq-card" aria-label={`${r.p.firstName} ${r.p.lastName}, ${POSITION_LABEL[r.p.position]}, ${ROLE_LABEL[r.role]}`}>
                  <Avatar kind="player" colors={colors} size={40} mood={r.p.morale} />
                  <span className="sq-id">
                    <b>{r.p.firstName.charAt(0)}. {r.p.lastName}</b>
                    <small><span className={`pos-chip pos-${r.p.position}`}>{POSITION_SHORT[r.p.position]}</span> {r.age} ans{r.tag ? <em className="sq-tag">{r.tag}</em> : null}</small>
                  </span>
                  <span className="sq-level"><strong>{Math.round(r.level * 5)}</strong><small>niveau</small></span>
                  <span className="sq-meta">
                    <span className={`sq-role ${r.role}`}>{ROLE_LABEL[r.role]}</span>
                    {r.possible > 0 && <span>{r.minutes}′ sur {r.possible}′</span>}
                    {r.p.injuryDays > 0 && <span className="bad">Blessé {r.p.injuryDays} j</span>}
                    {r.p.suspensionMatches > 0 && <span className="bad">Suspendu {r.p.suspensionMatches} m.</span>}
                    {r.p.morale < 40 && <span className="bad">Moral {Math.round(r.p.morale)}</span>}
                    {r.p.contract && r.p.contract.end <= seasonEnd && <span className="warn">Fin {shortDate(r.p.contract.end)}</span>}
                    {r.p.transferListed && <span className="warn">Sur la liste</span>}
                    {r.p.contract && <span className="muted">{compactEuros(r.p.contract.wageMonthly / 100)}/mois</span>}
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
