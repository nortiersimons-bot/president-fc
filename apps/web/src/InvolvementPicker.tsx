import { INVOLVEMENT_LABEL, type Involvement } from '@president-fc/engine';

const LEVELS: Involvement[] = ['quotidien', 'seuils', 'stratege'];

/** Choix du niveau d'implication : trois façons de présider, chacune expliquée. */
export function InvolvementPicker({ value, onChange }: { value: Involvement; onChange: (v: Involvement) => void }) {
  return (
    <div role="radiogroup" aria-label="Niveau d’implication">
      {LEVELS.map((l) => (
        <button key={l} role="radio" aria-checked={value === l} className={`option ${value === l ? 'on' : ''}`} onClick={() => onChange(l)}>
          <strong>{value === l ? '● ' : '○ '}{INVOLVEMENT_LABEL[l].label}</strong>
          <span className="small">{INVOLVEMENT_LABEL[l].detail}</span>
        </button>
      ))}
    </div>
  );
}
