/**
 * Avatars stylisés sans visage (choix de Simon, 30/11) : une silhouette originale, vêtue aux couleurs du club.
 * Joueur : maillot, avec le poste sur la poitrine. Dirigeant : costume et cravate aux couleurs du club.
 * Partenaire ou actionnaire : costume neutre. Aucun trait de visage, aucune ressemblance recherchée.
 */
export type AvatarKind = 'player' | 'staff' | 'owner' | 'partner';

export function Avatar({ kind, colors, label, size = 48, mood }: { kind: AvatarKind; colors: [string, string]; label?: string; size?: number; mood?: number }) {
  const [a, b] = colors;
  const ring = mood === undefined ? 'var(--line-strong)' : mood >= 65 ? 'var(--ok)' : mood >= 40 ? 'var(--warn)' : 'var(--danger)';
  const id = `av-${kind}-${a.replace('#', '')}-${b.replace('#', '')}`;
  return (
    <svg className="p5-avatar" width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={label ?? ''}>
      <defs>
        <clipPath id={`${id}-c`}><circle cx="24" cy="24" r="22" /></clipPath>
      </defs>
      <circle cx="24" cy="24" r="23" fill="var(--surface-3)" stroke={ring} strokeWidth="2" />
      <g clipPath={`url(#${id}-c)`}>
        {kind === 'player' ? (
          <>
            <path d="M6 48c0-10 6-16 12-17l6 3 6-3c6 1 12 7 12 17Z" fill={a} />
            <path d="M18 31l6 3 6-3 2 2-8 4-8-4Z" fill={b} />
            <path d="M21 34h6v14h-6Z" fill={b} opacity="0.55" />
          </>
        ) : (
          <>
            <path d="M6 48c0-10 6-16 12-17l6 4 6-4c6 1 12 7 12 17Z" fill={kind === 'staff' ? 'var(--p5-suit, #1f2733)' : 'var(--p5-suit-2, #3a4350)'} />
            <path d="M19 31l5 4 5-4-5 17Z" fill="var(--p5-shirt, #e9eef3)" />
            {kind === 'staff' && <path d="M23 35h2l1.2 9-2.2 2.5-2.2-2.5Z" fill={a} />}
            {kind === 'owner' && <path d="M30 38h4v1.6h-4Z" fill={b === '#ffffff' || b === '#FFFFFF' ? a : b} />}
          </>
        )}
        <circle cx="24" cy="19" r="8.2" fill="var(--p5-head, #8f9aa8)" />
        <path d="M21.5 27h5v4.5h-5Z" fill="var(--p5-head, #8f9aa8)" />
      </g>
    </svg>
  );
}
