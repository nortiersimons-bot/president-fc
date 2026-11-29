/**
 * Générateur pseudo-aléatoire reproductible (sfc32).
 *
 * Pourquoi pas Math.random : il n'est ni réinitialisable ni identique d'un
 * appareil à l'autre. Ici, une même graine donne exactement la même suite de
 * nombres partout, ce qui garantit qu'un match déjà joué ne change jamais
 * après rechargement (exigence 8.2 du cahier).
 *
 * L'état complet tient dans 4 entiers 32 bits et peut être sauvegardé.
 */

export type RngState = readonly [number, number, number, number];

/** Hachage d'une chaîne en 4 entiers 32 bits (cyrb128). */
export function hashSeed(seed: string): RngState {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < seed.length; i++) {
    const k = seed.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

export class Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  private constructor(state: RngState) {
    [this.a, this.b, this.c, this.d] = state;
    // Quelques tours à vide pour bien mélanger l'état initial.
    for (let i = 0; i < 12; i++) this.nextUint32();
  }

  /** Crée un générateur à partir d'une graine textuelle. */
  static fromSeed(seed: string): Rng {
    return new Rng(hashSeed(seed));
  }

  /** Reprend un générateur exactement là où il s'était arrêté. */
  static fromState(state: RngState): Rng {
    const rng = Object.create(Rng.prototype) as Rng;
    [rng.a, rng.b, rng.c, rng.d] = state;
    return rng;
  }

  /** État courant, à enregistrer dans la sauvegarde. */
  getState(): RngState {
    return [this.a, this.b, this.c, this.d];
  }

  /** Entier non signé 32 bits. */
  nextUint32(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return t >>> 0;
  }

  /** Réel uniforme dans [0, 1). */
  next(): number {
    return this.nextUint32() / 4294967296;
  }

  /** Entier uniforme dans [min, max], bornes incluses. */
  int(min: number, max: number): number {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError(`Bornes invalides : [${min}, ${max}]`);
    }
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Vrai avec la probabilité p. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Élément uniforme d'un tableau non vide. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('Tableau vide');
    return items[this.int(0, items.length - 1)] as T;
  }

  /** Élément tiré selon des poids positifs. */
  weighted<T>(items: readonly T[], weights: readonly number[]): T {
    if (items.length === 0 || items.length !== weights.length) {
      throw new RangeError('Éléments et poids incohérents');
    }
    let total = 0;
    for (const w of weights) {
      if (!(w >= 0)) throw new RangeError(`Poids invalide : ${w}`);
      total += w;
    }
    if (total <= 0) throw new RangeError('Somme des poids nulle');
    let r = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i] as number;
      if (r < 0) return items[i] as T;
    }
    return items[items.length - 1] as T;
  }

  /** Loi normale (Box-Muller). */
  normal(mean = 0, sd = 1): number {
    let u = 0;
    while (u === 0) u = this.next();
    const v = this.next();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /** Loi de Poisson (méthode de Knuth, adaptée aux petits lambdas d'un match). */
  poisson(lambda: number): number {
    if (!(lambda >= 0)) throw new RangeError(`Lambda invalide : ${lambda}`);
    if (lambda > 30) throw new RangeError('Lambda trop grand pour cette méthode');
    const limit = Math.exp(-lambda);
    let k = 0;
    let p = this.next();
    while (p > limit) {
      k++;
      p *= this.next();
    }
    return k;
  }

  /** Mélange de Fisher-Yates, renvoie une copie. */
  shuffle<T>(items: readonly T[]): T[] {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      const tmp = out[i] as T;
      out[i] = out[j] as T;
      out[j] = tmp;
    }
    return out;
  }
}

/**
 * Graine dérivée : chaque sous-système (un match, la génération d'un club…)
 * reçoit sa propre graine, calculée à partir de la graine de la carrière et
 * d'un libellé stable. Ainsi, ajouter un tirage dans un système ne décale pas
 * les tirages des autres.
 */
export function deriveSeed(parentSeed: string, ...labels: readonly (string | number)[]): string {
  return [parentSeed, ...labels].join('/');
}
