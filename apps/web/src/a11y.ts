/**
 * Reprise 0.67 · lot 6 : accessibilité des fenêtres (feuilles) au clavier, pour tout le jeu.
 *
 * - Échap ferme la feuille du dessus (même effet qu'un toucher sur le fond).
 * - À l'ouverture, le focus va au premier élément actionnable de la feuille ; à la fermeture, il revient à
 *   l'élément qui l'a ouverte.
 * - Tab et Maj+Tab restent dans la feuille ouverte.
 * - Une feuille sans rôle reçoit role="dialog" et aria-modal.
 */
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function topSheet(): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>('.sheet-backdrop .sheet, .sheet[role="dialog"]');
  return all.length ? all[all.length - 1]! : null;
}

export function initA11y(): void {
  if (typeof document === 'undefined') return;
  const openers: HTMLElement[] = [];
  let known = new Set<HTMLElement>();

  const sync = () => {
    const now = new Set(Array.from(document.querySelectorAll<HTMLElement>('.sheet-backdrop .sheet')));
    for (const s of now) {
      if (known.has(s)) continue;
      if (!s.getAttribute('role')) s.setAttribute('role', 'dialog');
      s.setAttribute('aria-modal', 'true');
      const prev = document.activeElement;
      openers.push(prev instanceof HTMLElement ? prev : document.body);
      if (!s.contains(document.activeElement)) {
        const first = s.querySelector<HTMLElement>(FOCUSABLE);
        if (first) first.focus({ preventScroll: true });
        else { s.tabIndex = -1; s.focus({ preventScroll: true }); }
      }
    }
    let closed = 0;
    for (const s of known) if (!now.has(s)) closed++;
    for (let i = 0; i < closed; i++) {
      const back = openers.pop();
      if (back && document.contains(back)) back.focus({ preventScroll: true });
    }
    known = now;
  };
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true });

  document.addEventListener('keydown', (e) => {
    const sheet = topSheet();
    if (!sheet) return;
    if (e.key === 'Escape') {
      const backdrop = sheet.closest<HTMLElement>('.sheet-backdrop');
      if (backdrop) { e.preventDefault(); backdrop.click(); }
      return;
    }
    if (e.key !== 'Tab') return;
    const items = Array.from(sheet.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((x) => x.offsetParent !== null);
    if (!items.length) return;
    const first = items[0]!, last = items[items.length - 1]!;
    if (e.shiftKey && (document.activeElement === first || !sheet.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !sheet.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  });
}
