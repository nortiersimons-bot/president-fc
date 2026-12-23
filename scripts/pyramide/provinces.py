"""Provinces relevées en décembre 2026 : sources/provinces.txt → packages/engine/src/pyramid/provinces2026.ts.

Usage : python3 -I scripts/pyramide/provinces.py (à la racine du dépôt)
"""
import json, re, unicodedata
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
DEJA = (RACINE / 'packages/engine/src/pyramid/data2026.ts').read_text(encoding='utf-8')
SORTIE = RACINE / 'packages/engine/src/pyramid/provinces2026.ts'
NOMS = {'NA': 'Namur', 'LX': 'Luxembourg', 'BW': 'Brabant', 'ANT': 'Anvers', 'LIM': 'Limbourg', 'OVL': 'Flandre orientale', 'WVL': 'Flandre occidentale', 'VBR': 'Brabant flamand'}
AILE = {'NA': 'FFA', 'LX': 'FFA', 'BW': 'FFA'}
# Équipes B dont l'équipe première joue plus haut que la province.
PARENTS = {
    'Meux B': 'meux', 'Biesme B': 'r-u-s-biesme', 'Ciney B': 'r-u-wallonne-ciney', 'Arquet Namur B': 'r-arquet-f-c', 'Onhaye B': 'cs-onhaye',
    'Andenne-Evelette B': 'r-c-s-evelette-jallet', 'Virton B': 'virton', 'Messancy B': 'r-c-s-messancy', 'Meix-devant-Virton B': 'r-o-c-meix-dt-virton',
    'Libramont B': 'r-c-s-libramontois', 'Mormont B': 'rrc-mormont', 'Longlier B': 'r-r-c-longlier', 'Jette B': 'rsd-jette',
    'Crossing Schaerbeek B': 'crossing-schaerbeek', 'Saint-Michel B': 'r-f-c-saint-michel', 'Tubize B': 'tubize-braine', 'Léopold B': 'royal-leopold-football-club',
    'Braine B': 'r-c-s-brainois', 'Sporting Bruxelles B': 'sporting-bruxelles', 'Wezel Sport B': 'k-v-v-wezel-sport', 'Berchem Sport B': 'k-berchem-sport',
    'Rupel Boom B': 'rupel-boom-fc', 'Dessel Sport B': 'dessel', 'Lille United B': 'lille-united', 'De Kempen B': 'kfc-de-kempen', 'Houtvenne B': 'houtvenne',
    'City Pirates Antwerpen B': 'k-s-c-city-pirates', 'Wilrijk B': 'kvc-wilrijk', 'Cappellen B': 'royal-cappellen-fc', 'Nieuwmoer B': 'k-f-c-nieuwmoer',
    'Sint-Lenaarts B': 'k-f-c-sint-lenaarts', 'Nijlen B': 'kfc-nijlen', 'Heist B': 'ksk-heist', 'Bocholt B': 'bocholt-vv', 'Hades B': 'rc-hades', 'Achel B': 'k-achel-v-v',
    'Bree-Beek B': 'k-s-k-bree-beek', 'Zepperen-Brustem B': 'k-v-v-zepperen-brustem', 'Ninove B': 'kvk-ninove', 'Hoger Op Kalken B': 'kfc-hoger-op-kalken',
    'Appelterre B': 'kfc-voorde-appelterre', 'Lede B': 'eendracht-aalst-lede', 'Drongen B': 'k-v-e-drongen', 'Oostkamp B': 'ksv-oostkamp', 'Blankenberge B': 'k-s-c-blankenberge',
    'White Star Lauwe B': 'k-w-s-c-lauwe', 'Huldenberg B': 'o-h-r-huldenberg', 'Elewijt B': 's-c-elewijt', 'Betekom B': 'kac-betekom', 'Linden B': 'vk-linden',
    'Rotselaar B': 'sportief-rotselaar', 'Wambeek B': 'k-f-c-wambeek-ternat',
}


def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


# Un même nom de village existe dans plusieurs provinces : l'identifiant porte toujours la sienne.
def ident(prov, nom):
    return f'{prov.lower()}-{slug(nom)}'


series = []
for ligne in (Path(__file__).parent / 'sources/provinces.txt').read_text(encoding='utf-8').splitlines():
    if ligne.startswith('#') or '|' not in ligne:
        continue
    code, clubs = ligne.split('|')
    series.append((code.strip(), [c.strip() for c in clubs.split(',')]))
connus = {ident(c.split('-')[0], n) for c, l in series for n in l}
assert len(connus) == sum(len(l) for _, l in series), 'doublons'
pro = set(re.findall(r"id: '([a-z0-9-]+)'", (RACINE / 'packages/engine/src/world/belgium.ts').read_text(encoding='utf-8')))
nationaux = set(re.findall(r'"id": "([^"]+)"', DEJA)) | pro
lignes = []
for code, clubs in series:
    prov, div = code.split('-')
    niveau, lettre = int(div[1]), div[2:]
    lignes.append(f"  {{ id: '{code}', level: {5 + niveau}, name: 'P{niveau} {NOMS[prov]}{' ' + lettre if lettre else ''}', wing: '{AILE.get(prov, 'VV')}', province: '{prov}', clubs: [")
    for n in clubs:
        o = {'id': ident(prov, n), 'n': n, 's': n}
        if n.endswith(' B'):
            o['b'] = 1
            parent = PARENTS.get(n) or ident(prov, n[:-2])
            assert parent in nationaux or parent in connus, (code, n, parent)
            o['parent'] = parent
        assert o['id'] not in nationaux, n
        lignes.append('    ' + json.dumps(o, ensure_ascii=False) + ',')
    lignes.append('  ] },')
SORTIE.write_text("""/**
 * Séries provinciales 2026-27 des huit autres provinces (fichier généré : scripts/pyramide/provinces.py, ne pas éditer à la main).
 *
 * Sources (relevé du 23/12/2026) :
 * - Namur, Luxembourg, Brabant wallon et Bruxelles : L'Avenir (séries du 2, 4 et 15/06/2026, classements en ligne).
 * - Anvers : Voetbalexpress (reeksindelingen du 10/06/2026).
 * - Limbourg, Flandre orientale et occidentale, Brabant flamand : classements en ligne de L'Avenir et de La DH.
 * Il manque trois séries de P4 (Limbourg E, Flandre orientale F, Flandre occidentale E) : elles n'ont pas pu être lues.
 * Les noms abrégés ont été rétablis par le jeu. Rien de ceci n'est affiché comme source dans le jeu.
 */
import type { SeriesSeed } from './types.ts';

export const SERIES_PROVINCES: SeriesSeed[] = [
""" + '\n'.join(lignes) + '\n];\n', encoding='utf-8')
print(len(series), 'séries,', len(connus), 'clubs')
