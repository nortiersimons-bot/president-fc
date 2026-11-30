import type { Career, Surprise } from '@president-fc/engine';

/** Imprévu : fenêtre à trancher tout de suite (pas de bouton fermer). */
export function SurpriseSheet({ surprise, onAnswer }: { career: Career; surprise: Surprise; onAnswer: (optionId: string) => void }) {
  return (
    <div className="sheet-backdrop surprise-backdrop">
      <div className="sheet surprise" role="alertdialog" aria-label="Imprévu" data-testid="surprise">
        <span className="todo-tag hot">Imprévu</span>
        <span className="small muted-c">{surprise.who}</span>
        <h2>{surprise.title}</h2>
        <p className="surprise-text">{surprise.text}</p>
        <div className="choices">
          {surprise.options.map((o) => (
            <button key={o.id} className="choice" onClick={() => onAnswer(o.id)}>
              <strong>{o.label}</strong>
              <span className="small">{o.effect}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
