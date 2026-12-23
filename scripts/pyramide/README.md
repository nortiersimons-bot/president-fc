# Pyramide belge 2026-27

Génère `packages/engine/src/pyramid/data2026.ts` à partir des listes de clubs relevées.

- `parse_wiki.py` : niveaux 3 à 5 (pages Wikipédia « 2026–27 Belgian Division 1/2/3 »).
- `parse_avenir.py` : Liège P1 à P4 (L'Avenir, 15/06/2026).
- `parse_lavenir_comp.py`, `hainaut.py` : Hainaut P1 à P4 (pages de résultats de L'Avenir).
- `build_data.py` : assemble `pyramid.json` et écrit le fichier TypeScript :
  `python3 -I build_data.py pyramid.json ../../packages/engine/src/pyramid/data2026.ts`

Sources relevées dans `sources/`. P4 E à G du Hainaut : classements RBFA (competition-finder, CHP_131271, CHP_131272, CHP_131403), sources/rbfa. Trois équipes sans équipe première connue (Thudinienne, Frasnoise, Roux) y jouent comme des clubs, corrigé à la main.

`provinces.py` : les huit autres provinces, de `sources/provinces.txt` vers `provinces2026.ts` (relevé du 23/12/2026, les trois
dernières séries de P4 sur vbal4.be). Relancer ensuite `lieux.py` pour placer les clubs.

`france.py` : la pyramide française, de `sources/france.txt` vers `france2026.ts`, avec la position des clubs et les communes (`FR.txt` de GeoNames en
argument). Ligue 1 à National 2 et R1 à R3 : tout le pays, sauf le bas de la ligue corse. D1 de district : Hauts-de-France.
Sources de la R1 à la R3 : sites des ligues (Grand Est, Centre-Val de Loire, Nouvelle-Aquitaine, Paris), Ouest-France, statfootballclubfrance.fr,
pleinair.net et parionsamateur.fr. Une partie ne garde que le bas de la pyramide de sa ligue (`garderLigues`).
