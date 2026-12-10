# Pyramide belge 2026-27

Génère `packages/engine/src/pyramid/data2026.ts` à partir des listes de clubs relevées.

- `parse_wiki.py` : niveaux 3 à 5 (pages Wikipédia « 2026–27 Belgian Division 1/2/3 »).
- `parse_avenir.py` : Liège P1 à P4 (L'Avenir, 15/06/2026).
- `parse_lavenir_comp.py`, `hainaut.py` : Hainaut P1 à P4 (pages de résultats de L'Avenir).
- `build_data.py` : assemble `pyramid.json` et écrit le fichier TypeScript :
  `python3 -I build_data.py pyramid.json ../../packages/engine/src/pyramid/data2026.ts`

Sources relevées dans `sources/`. P4 E à G du Hainaut : classements RBFA (competition-finder, CHP_131271, CHP_131272, CHP_131403), sources/rbfa. Manque : les provinces non relevées.
