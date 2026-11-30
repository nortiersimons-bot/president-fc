import { useState } from 'react';
import { reactionFixture, reactionOptions, type Career, type Fixture, type PostMatchOption } from '@president-fc/engine';

/** Réaction du président après le match : un choix, une conséquence visible. */
export function PostMatchReaction({ career, fixture, onReact }: {
  career: Career;
  fixture?: Fixture;
  onReact: (fixtureId: string, optionId: PostMatchOption['id']) => string | undefined;
}) {
  const [done, setDone] = useState<string | null>(null);
  const f = fixture ?? reactionFixture(career);
  if (done) return <div className="impact" role="status"><span className="impact-k">Après le match</span><span>{done}</span></div>;
  if (!f || reactionFixture(career)?.id !== f.id) return null;
  const r = f.result!;
  const home = f.homeId === career.clubId;
  const us = home ? r.homeGoals : r.awayGoals, them = home ? r.awayGoals : r.homeGoals;
  const opp = career.world.clubs[home ? f.awayId : f.homeId]!.name;
  const verdict = us > them ? 'Victoire' : us === them ? 'Match nul' : 'Défaite';
  return (
    <article className="dilemma postmatch" data-testid="postmatch">
      <div className="dilemma-top"><span className={`todo-tag ${us >= them ? '' : 'hot'}`}>Après le match</span></div>
      <h3>{verdict} {us}-{them} contre {opp}</h3>
      <p className="small">Les journalistes attendent à la sortie de la tribune, le vestiaire aussi. Quelle est votre réaction ?</p>
      <div className="choices">
        {reactionOptions(career, f).map((o) => (
          <button key={o.id} className={`choice ${o.id === 'arbitre' ? 'risky' : ''}`} onClick={() => { const t = onReact(f.id, o.id); if (t) setDone(t); }}>
            <strong>{o.label}</strong>
            <span className="small">{o.effect}</span>
          </button>
        ))}
      </div>
    </article>
  );
}
