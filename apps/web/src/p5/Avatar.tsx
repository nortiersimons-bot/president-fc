/**
 * Portraits illustrés (reprise 0.67, lot 2 ; choix de Simon du 30/11, qui remplace les silhouettes sans visage).
 * Le visage est généré par le moteur (`portraitOf`) à partir de l'identifiant, de l'âge et de la fonction, dans un
 * style unique : aplats, traits simples. Joueur : maillot aux couleurs du club. Dirigeant : costume et cravate aux
 * couleurs du club. Partenaire ou actionnaire : costume neutre. Responsable de supporters : blouson et écharpe aux
 * couleurs du club. Aucune personne réelle n'est représentée.
 */
import { ageAt, portraitOf, type Career, type Portrait } from '@president-fc/engine';

/** Identité visuelle d'une personne du monde (joueur ou membre du staff) : son identifiant et son âge. */
export function faceOf(career: Career, id: string | null | undefined): { seed?: string; age?: number } {
  if (!id) return {};
  const x = career.world.players[id] ?? career.world.staff[id];
  return x ? { seed: id, age: ageAt(x.birthDate, career.world.currentDate) } : { seed: id };
}

export type AvatarKind = 'player' | 'staff' | 'owner' | 'partner' | 'supporter';

function Hair({ p }: { p: Portrait }) {
  const c = p.hairColor;
  switch (p.hair) {
    case 'rase':
      return <path d="M15.9 18.2c0-5.6 3.6-9.2 8.1-9.2s8.1 3.6 8.1 9.2c-2.2-2.4-5-3.3-8.1-3.3s-5.9.9-8.1 3.3Z" fill={c} opacity="0.55" />;
    case 'court':
      return <path d="M15.6 18.6c-.4-6.4 3.5-10 8.4-10s8.8 3.6 8.4 10c-1.2-2.8-3.6-4.6-8.4-4.6s-7.2 1.8-8.4 4.6Z" fill={c} />;
    case 'plat':
      return <path d="M15.8 17.6c0-5.4 2.6-8.6 8.2-8.6s8.2 3.2 8.2 8.6l-1.3-.5c-1.4-2.3-3.7-3.3-6.9-3.3s-5.5 1-6.9 3.3Z M16.2 11.2h15.6v3.2H16.2Z" fill={c} />;
    case 'boucle':
      return (
        <g fill={c}>
          {[[17.4, 13.8, 3], [20.4, 11.4, 3.1], [24, 10.5, 3.2], [27.6, 11.4, 3.1], [30.6, 13.8, 3], [16.2, 17, 2.1], [31.8, 17, 2.1]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
        </g>
      );
    case 'long':
      return <path d="M15.2 27c-1.4-9.6 2.2-18.2 8.8-18.2s10.2 8.6 8.8 18.2l-1.8-.4c.5-4.4-.2-9.4-2.8-11.4-1.4 1.2-3.2 1.8-4.2 1.8s-2.8-.6-4.2-1.8c-2.6 2-3.3 7-2.8 11.4Z" fill={c} />;
    case 'chignon':
      return (
        <g fill={c}>
          <circle cx="24" cy="8.6" r="2.7" />
          <path d="M15.6 18.6c-.4-6.4 3.5-10 8.4-10s8.8 3.6 8.4 10c-1.2-2.8-3.6-4.6-8.4-4.6s-7.2 1.8-8.4 4.6Z" />
        </g>
      );
    case 'degarni':
      return (
        <g fill={c}>
          <path d="M15.8 20.2c-.4-2.8.2-4.8 1.6-6.2l1 3.6Z" />
          <path d="M32.2 20.2c.4-2.8-.2-4.8-1.6-6.2l-1 3.6Z" />
        </g>
      );
  }
}

function Beard({ p }: { p: Portrait }) {
  const jaw = 'M16.6 21.4c.8 5.2 3.8 7 7.4 7s6.6-1.8 7.4-7c-1.6 2.2-3.2 3-4.4 3.1-1-.9-2-1.2-3-1.2s-2 .3-3 1.2c-1.2-.1-2.8-.9-4.4-3.1Z';
  switch (p.beard) {
    case 'courte': return <path d={jaw} fill={p.hairColor} opacity="0.32" />;
    case 'pleine': return <path d={jaw} fill={p.hairColor} opacity="0.92" />;
    case 'moustache': return <path d="M21.4 23.3q2.6-1.5 5.2 0q-2.6.7-5.2 0Z" fill={p.hairColor} />;
    default: return null;
  }
}

export function Avatar({ kind, colors, label, size = 48, mood, seed, age, femme, portrait }: {
  /** Visage déjà choisi (le président) : il remplace celui tiré de l'identifiant. */
  portrait?: Portrait;
  kind: AvatarKind; colors: [string, string]; label?: string; size?: number; mood?: number;
  /** Identifiant de la personne (joueur, membre du staff) : le visage en découle. À défaut, le nom affiché. */
  seed?: string;
  age?: number;
  femme?: boolean;
}) {
  const [a, b] = colors;
  const ring = mood === undefined ? 'var(--line-strong)' : mood >= 65 ? 'var(--ok)' : mood >= 40 ? 'var(--warn)' : 'var(--danger)';
  const p = portrait ?? portraitOf(seed ?? label ?? `${kind}-${a}-${b}`, { kind, ...(femme ? { femme } : {}), ...(age !== undefined ? { age } : {}) });
  const id = `av-${(seed ?? label ?? kind).replace(/[^a-zA-Z0-9]/g, '')}-${a.replace('#', '')}${b.replace('#', '')}`;
  const mouth = mood === undefined || (mood >= 40 && mood < 65) ? 'M22.3 24.4h3.4' : mood >= 65 ? 'M22 24q2 1.6 4 0' : 'M22 24.9q2-1.3 4 0';
  return (
    <svg className="p5-avatar" width={size} height={size} viewBox="0 0 48 48" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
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
        ) : kind === 'supporter' ? (
          <>
            <path d="M6 48c0-10 6-16 12-17l6 3 6-3c6 1 12 7 12 17Z" fill="var(--p5-jacket, #2c3440)" />
            <path d="M17.5 30.5c3 2.6 10 2.6 13 0l1.4 2.6c-4 3.4-11.8 3.4-15.8 0Z" fill={a} />
            <path d="M25.5 33.2h3.2l1 11h-3.2Z" fill={a} />
            <path d="M25.9 36.4h3.1M26.2 39.6h3.1" stroke={b} strokeWidth="1.1" />
          </>
        ) : (
          <>
            <path d="M6 48c0-10 6-16 12-17l6 4 6-4c6 1 12 7 12 17Z" fill={kind === 'staff' ? 'var(--p5-suit, #1f2733)' : 'var(--p5-suit-2, #3a4350)'} />
            <path d="M19 31l5 4 5-4-5 17Z" fill="var(--p5-shirt, #e9eef3)" />
            {kind === 'staff' && <path d="M23 35h2l1.2 9-2.2 2.5-2.2-2.5Z" fill={a} />}
            {kind === 'owner' && <path d="M30 38h4v1.6h-4Z" fill={b === '#ffffff' || b === '#FFFFFF' ? a : b} />}
          </>
        )}
        <path d="M21.4 26.5h5.2v5h-5.2Z" fill={p.shade} />
        {p.hair === 'long' && <Hair p={p} />}
        <circle cx="15.9" cy="20" r="1.5" fill={p.shade} />
        <circle cx="32.1" cy="20" r="1.5" fill={p.shade} />
        <ellipse cx="24" cy="19.6" rx="8.1" ry="8.6" fill={p.skin} />
        {p.hair !== 'long' && <Hair p={p} />}
        {p.hair === 'long' && <path d="M16.3 15.6c1.8-3.6 4.6-5.2 7.7-5.2s5.9 1.6 7.7 5.2c-2.2-1.4-4.8-2-7.7-2s-5.5.6-7.7 2Z" fill={p.hairColor} />}
        <Beard p={p} />
        <path d="M19.6 17.4q1.4-.9 2.8 0M25.6 17.4q1.4-.9 2.8 0" stroke={p.hairColor === '#d3d7dc' ? '#9aa0a8' : p.hairColor} strokeWidth="0.8" fill="none" strokeLinecap="round" />
        <ellipse cx="21" cy="19.6" rx="0.85" ry="1.05" fill="#231f1d" />
        <ellipse cx="27" cy="19.6" rx="0.85" ry="1.05" fill="#231f1d" />
        <path d="M24.1 20.4l-.7 2.2h1.2" stroke={p.shade} strokeWidth="0.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={mouth} stroke="#7a3f33" strokeWidth="0.75" fill="none" strokeLinecap="round" />
        {p.glasses && (
          <g stroke="#2a2a2a" strokeWidth="0.6" fill="none">
            <rect x="18.8" y="17.9" width="4.4" height="3.4" rx="1.2" />
            <rect x="24.8" y="17.9" width="4.4" height="3.4" rx="1.2" />
            <path d="M23.2 19.3h1.6" />
          </g>
        )}
      </g>
    </svg>
  );
}
