/** Fabrique des éléments de React, avec les mots du pays où l'on joue (voir v2/pays.ts). */
import { Fragment, jsx as creer, jsxs as creerPlusieurs } from 'react/jsx-runtime';
import type { ElementType, Key } from 'react';
import { traduire } from '../v2/pays.ts';

const ATTRIBUTS = ['aria-label', 'title', 'placeholder', 'alt', 'aria-description'] as const;
const enfants = (x: unknown): unknown => (typeof x === 'string' ? traduire(x) : Array.isArray(x) && x.some((y) => typeof y === 'string') ? x.map((y) => (typeof y === 'string' ? traduire(y) : y)) : x);

/** Seuls les éléments de la page sont relus : un composant reçoit ses textes tels quels. */
export function mots(type: unknown, props: Record<string, unknown>): Record<string, unknown> {
  if (typeof type !== 'string' && type !== Fragment) return props;
  let p = props; const mettre = (k: string, v: unknown) => { if (v !== p[k]) { if (p === props) p = { ...props }; p[k] = v; } };
  if (p.children !== undefined) mettre('children', enfants(p.children));
  for (const a of ATTRIBUTS) if (typeof p[a] === 'string') mettre(a, traduire(p[a] as string));
  return p;
}
export { Fragment };
export const jsx = (type: ElementType, props: Record<string, unknown>, key?: Key) => creer(type, mots(type, props), key);
export const jsxs = (type: ElementType, props: Record<string, unknown>, key?: Key) => creerPlusieurs(type, mots(type, props), key);
