/**
 * Transformation immersive · prototype Phaser (docs/transformation/adr-scene.md).
 *
 * Même campus, mêmes dessins (les chaînes SVG de art.ts deviennent des textures), mêmes gestes : toucher un bâtiment
 * ou une personne appelle les mêmes fenêtres React, qui exécutent les mêmes commandes du moteur. Chargé à la demande
 * (import dynamique) et seulement avec ?scene=phaser : il sert à mesurer, pas à jouer.
 */
import { useEffect, useRef } from 'react';
import type * as PhaserNS from 'phaser';
import { sceneView, type BuildingId, type Career, type StaffRole } from '@president-fc/engine';
import {
  CAMPUS_VIEWBOX, buildingAnchor, buildingFrame, buildingSvg, campusGround, depthOf, figureSvg, iso, LOTS, moodOf, skyOf, svgDoc,
} from './art.ts';

const dataUrl = (svg: string) => `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;

export default function PhaserCampus({ career, onBuilding, onPerson }: {
  career: Career; onBuilding: (id: BuildingId) => void; onPerson: (role: StaffRole) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const game = useRef<PhaserNS.Game | null>(null);
  const view = sceneView(career);
  const sig = JSON.stringify([view.light, view.buildings.map((b) => [b.level, b.state, b.works?.kind, b.alert]), view.people.map((p) => [p.id, p.mood, p.waiting])]);
  const cb = useRef({ onBuilding, onPerson });
  cb.current = { onBuilding, onPerson };

  useEffect(() => {
    let dead = false;
    const t0 = performance.now();
    void import('phaser').then((mod) => {
      if (dead || !host.current) return;
      const Phaser = (mod as unknown as { default?: typeof PhaserNS }).default ?? (mod as unknown as typeof PhaserNS);
      const el = host.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = el.clientWidth, height = Math.round(Math.min(width * (CAMPUS_VIEWBOX.h / CAMPUS_VIEWBOX.w), window.innerHeight * 0.68));
      // Échelle : la scène remplit la largeur, avec un minimum pour rester lisible sur téléphone (comme la version SVG).
      const k = Math.max(width, 620) / CAMPUS_VIEWBOX.w;
      const v = sceneView(career);
      const [s1] = skyOf(v.light);
      const toScreen = (x: number, y: number): [number, number] => [(x - CAMPUS_VIEWBOX.x) * k, (y - CAMPUS_VIEWBOX.y) * k];

      class Campus extends Phaser.Scene {
        preload() {
          const tex = dpr * k;
          this.load.svg('ground', dataUrl(svgDoc(campusGround(v.light), CAMPUS_VIEWBOX)), { scale: tex });
          for (const b of v.buildings) {
            const f = buildingFrame(b.id);
            this.load.svg(`b-${b.id}`, dataUrl(svgDoc(buildingSvg({ id: b.id, level: b.level, state: b.state, works: b.works }, v.colors, v.light), f)), { scale: tex });
          }
          for (const p of v.people) this.load.svg(`p-${p.id}`, dataUrl(svgDoc(figureSvg(p.id, p.age, p.role, moodOf(p.mood), v.colors), { x: 0, y: 0, w: 32, h: 72 })), { scale: tex * 0.42 });
        }
        create() {
          const inv = 1 / dpr;
          this.cameras.main.setBackgroundColor(s1);
          this.add.image(0, 0, 'ground').setOrigin(0).setScale(inv);
          for (const b of [...v.buildings].sort((a, c) => depthOf(a.id) - depthOf(c.id))) {
            const f = buildingFrame(b.id);
            const [x, y] = toScreen(f.x, f.y);
            const img = this.add.image(x, y, `b-${b.id}`).setOrigin(0).setScale(inv);
            // Zone tactile : l'emprise au sol en losange, prolongée vers le toit.
            const L = LOTS[b.id];
            const pts = [iso(L.x, L.y), iso(L.x + L.w, L.y), iso(L.x + L.w, L.y + L.d), iso(L.x, L.y + L.d)].map(([px, py]) => toScreen(px, py - 20));
            const zone = this.add.zone(0, 0, 1, 1);
            zone.setInteractive(new Phaser.Geom.Polygon(pts.flat()), Phaser.Geom.Polygon.Contains);
            zone.on('pointerup', () => { if (!dragged) cb.current.onBuilding(b.id); });
            void img;
            if (b.alert || b.works) {
              const [ax, ay] = toScreen(...buildingAnchor(b.id).top);
              const g = this.add.graphics();
              g.fillStyle(b.alert === 'dossier' ? 0xd64545 : b.alert === 'usure' ? 0xd08b2c : 0x2b2f36, 1).fillCircle(ax, ay - 12 * k, 6 * k);
              this.add.text(ax, ay - 12 * k, b.alert === 'dossier' ? '!' : b.works ? `${Math.round(b.works.progress * 100)}%` : '⚒', { fontFamily: 'system-ui', fontSize: `${Math.round(7 * k)}px`, color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
            }
          }
          const byPost = new Map<BuildingId, number>();
          for (const p of v.people) {
            const n = v.people.filter((q) => q.at === p.at).length, i = byPost.get(p.at) ?? 0;
            byPost.set(p.at, i + 1);
            const L = LOTS[p.at];
            const [wx, wy] = iso(L.x + L.w * 0.55 + (i - (n - 1) / 2) * 22, L.y + L.d + 8);
            const [x, y] = toScreen(wx, wy);
            const img = this.add.image(x, y, `p-${p.id}`).setOrigin(0.5, 1).setScale(inv).setInteractive({ useHandCursor: true });
            img.on('pointerup', () => { if (!dragged) cb.current.onPerson(p.role); });
            if (p.waiting) {
              const bubble = this.add.text(x, y - 34 * k, '…', { fontFamily: 'system-ui', fontSize: `${Math.round(8 * k)}px`, color: '#d64545', backgroundColor: '#ffffff', padding: { x: 3, y: 0 } }).setOrigin(0.5);
              this.tweens.add({ targets: bubble, alpha: 0.5, duration: 1200, yoyo: true, repeat: -1 });
            }
          }
          // Glisser pour se déplacer dans le campus.
          const cam = this.cameras.main;
          const worldW = CAMPUS_VIEWBOX.w * k, worldH = CAMPUS_VIEWBOX.h * k;
          cam.setBounds(0, 0, worldW, worldH);
          cam.scrollX = Math.max(0, (worldW - width) * 0.52);
          let dragged = false, sx = 0, sy = 0;
          this.input.on('pointerdown', (p: PhaserNS.Input.Pointer) => { dragged = false; sx = p.x; sy = p.y; });
          this.input.on('pointermove', (p: PhaserNS.Input.Pointer) => {
            if (!p.isDown) return;
            if (Math.abs(p.x - sx) + Math.abs(p.y - sy) > 6) dragged = true;
            cam.scrollX -= (p.x - p.prevPosition.x); cam.scrollY -= (p.y - p.prevPosition.y);
          });
          el.dataset.ready = String(Math.round(performance.now() - t0));
        }
      }
      game.current = new Phaser.Game({ type: Phaser.AUTO, parent: el, width, height, backgroundColor: s1, scene: Campus, resolution: dpr, banner: false, audio: { noAudio: true } } as PhaserNS.Types.Core.GameConfig);
    });
    return () => { dead = true; game.current?.destroy(true); game.current = null; };
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="cs" data-testid="campus-scene" aria-label="Campus (prototype Phaser)">
      <header className="cs-head"><h2>Le campus <small>· prototype Phaser</small></h2></header>
      <div ref={host} className="cs-phaser" data-testid="phaser-host" style={{ minHeight: 200 }} />
    </section>
  );
}
