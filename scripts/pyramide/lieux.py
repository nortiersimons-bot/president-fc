"""Positions des villages belges et des clubs provinciaux.

Usage : python3 -I scripts/pyramide/lieux.py BE.txt
BE.txt vient de https://download.geonames.org/export/dump/BE.zip (GeoNames, licence CC BY 4.0).
Un club provincial est placé dans le village que porte son nom, cherché dans sa province. Un club dont le nom ne
contient aucun village reste sans position : le jeu ne lui invente pas de distance.
"""
import json, re, subprocess, sys, unicodedata
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
SORTIE = RACINE / 'apps/web/src/v2/relief/lieux2026.ts'
ZONES = {'HT': ('WHT',), 'LG': ('WLG',), 'NA': ('WNA',), 'LX': ('WLX',), 'BW': ('WBR', 'BRU'), 'ANT': ('VAN',), 'LIM': ('VLI',), 'OVL': ('VOV',), 'WVL': ('VWV',), 'VBR': ('VBR', 'BRU')}
# Mots de noms de clubs qui sont aussi des lieux-dits.
VIDES = {'union', 'entente', 'royal', 'etoile', 'racing', 'sporting', 'jeunesse', 'alliance', 'espoir', 'star', 'france', 'patro', 'avenir', 'celtic', 'elan', 'club', 'football', 'star', 'olympic', 'standard'}

# Clubs qui portent le nom des habitants plutôt que celui du village.
HABITANTS = {
    'dalhemoise': 'dalhem', 'xhorisien': 'xhoris', 'flemalloise': 'flemalle', 'fizoise': 'fize fontaine', 'hutoise': 'huy', 'waremmien': 'waremme',
    'jehaytois': 'jehay', 'burdinnois': 'burdinne', 'lensois': 'lens saint remy', 'blegnytoise': 'blegny', 'houtain': 'houtain saint simeon',
    'franchimontois': 'theux', 'vervietois': 'verviers', 'stavelotain': 'stavelot', 'vith': 'saint vith', 'honsfelder': 'honsfeld', 'elsautoise': 'elsaute',
    'anthisnois': 'anthisnes', 'clavinoise': 'clavier', 'momalloise': 'momalle', 'hognouloise': 'hognoul', 'olnoise': 'olne', 'cheneenne': 'chenee',
    'haccourtoise': 'haccourt', 'hermalienne': 'hermalle sous argenteau', 'bollandois': 'bolland', 'jalhaytois': 'jalhay', 'emmels': 'nieder emmels',
    'horion': 'horion hozemont', 'tilffois': 'tilff', 'fouron': 'fouron le comte', 'glontoise': 'glons', 'magnetoise': 'magnee', 'aubeloise': 'aubel',
    'houssoise': 'housse', 'stembertoise': 'stembert', 'luingnois': 'luingne', 'houdeng': 'houdeng goegnies', 'meslin': 'meslin l eveque',
    'forchies': 'forchies la marche', 'fontainoise': 'fontaine l eveque', 'mominoise': 'momignies', 'risquons': 'mouscron', 'mouscronnois': 'mouscron',
    'mouscronnoise': 'mouscron', 'honnelloise': 'honnelles', 'chapelloise': 'chapelle lez herlaimont', 'carolo': 'charleroi', 'gouy': 'gouy lez pieton',
    'thudinienne': 'thuin', 'baulet': 'wanfercee baulet', 'marbaisien': 'marbaix la tour', 'monceau': 'monceau sur sambre',
    'montignies': 'montignies sur sambre', 'borset': 'vaux et borset', 'weywertz': 'weywertz',
}

# Provinces de décembre 2026 : clubs qui ne portent pas le nom complet de leur village.
VILLAGES = {
    'Condrusien': 'hamois', 'Union Dinantaise': 'dinant', 'Étoile Taminoise': 'tamines', 'Waret': 'waret la chaussee', 'ES Sommenoise': 'somme leuze',
    'La Roche': 'la roche en ardenne', 'Salm': 'vielsalm', 'Molenbeek': 'molenbeek saint jean', 'Jeunesse Molenbeek': 'molenbeek saint jean',
    'White Star Woluwe': 'woluwe saint lambert', 'Renaissance Forestoise': 'forest', 'RC Forestois': 'forest', 'Saint-Michel': 'etterbeek',
    'Saint-Josse': 'saint josse ten noode', 'ES Braine': 'braine l alleud', 'Braine': 'braine l alleud', 'Stéphanois': 'court saint etienne', 'Léopold': 'uccle',
    'Boitsfort': 'watermael boitsfort', 'Anneessens 25': 'bruxelles', 'Zwarte Leeuw': 'rijkevorsel', 'Antonia': 'zoersel', 'Ternesse': 'wommelgem',
    'Wavria': 'onze lieve vrouw waver', 'Groen Rood Katelijne': 'sint katelijne waver', 'Katelijne-Waver': 'sint katelijne waver', 'Nielse SV': 'niel',
    'Sint-Job': 'sint job in t goor', 'Sint-Dimpna': 'geel', 'Heist': 'heist op den berg', 'RBW Molse SK': 'mol', 'Schorvoort Zevendonk': 'turnhout',
    'Komen-Waasten': 'comines', 'Winkel Sport': 'sint eloois winkel', 'Wiemesmeer': 'zutendaal', 'Kolderbos': 'genk', 'Hades': 'hasselt',
    'Flandria Termolen': 'zonhoven', 'Latem': 'sint martens latem', 'Houtem': 'sint lievens houtem', 'Robur': 'sint niklaas', 'Eizer': 'overijse',
    'Leerne': 'sint martens leerne', 'Windeke': 'scheldewindeke', 'Hoger Op Veltem': 'veltem', 'Sint-Goriks': 'sint goriks oudenhove', 'As VV': 'as',
    'Sint-Denijs': 'sint denijs westrem', 'Kapelle': 'kapelle op den bos', 'Borgstraat Kapelle': 'kapelle op den bos', 'Korbeek': 'korbeek lo',
}


def norme(s):
    s = unicodedata.normalize('NFD', s.lower().replace('œ', 'oe'))
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return ' '.join(re.sub(r"[^a-z0-9]+", ' ', s).split())


lieux = []
for ligne in open(sys.argv[1], encoding='utf-8'):
    c = ligne.rstrip('\n').split('\t')
    if not (c[6] == 'P' or c[7] == 'ADM4'):
        continue
    noms = {norme(c[1])} | {norme(a) for a in c[3].split(',') if a}
    lieux.append({'nom': c[1], 'noms': {n for n in noms if len(n) >= 3 and n not in VIDES}, 'lat': round(float(c[4]), 4), 'lon': round(float(c[5]), 4),
                  'zone': c[11], 'pop': int(c[14] or 0), 'code': c[7]})

js = "import { SERIES_2026 } from './packages/engine/src/pyramid/data2026.ts'; import { SERIES_PROVINCES } from './packages/engine/src/pyramid/provinces2026.ts'; console.log(JSON.stringify([...SERIES_2026, ...SERIES_PROVINCES]));"
series = json.loads(subprocess.run(['node', '--experimental-strip-types', '--no-warnings', '--input-type=module', '-e', js], cwd=RACINE, capture_output=True, text=True, check=True).stdout)

positions, rates = {}, []
for s in series:
    zone = ZONES.get(s.get('province'))
    if not zone:
        continue
    index = {}
    for l in lieux:
        if l['zone'] in zone:
            for n in l['noms']:
                if n not in index or l['pop'] > index[n]['pop']:
                    index[n] = l
    for club in s['clubs']:
        if club.get('lat') is not None:
            continue
        trouve = None
        for mot in norme(club['n']).split():
            if mot in HABITANTS and HABITANTS[mot] in index:
                trouve = (9, index[HABITANTS[mot]])
        village = VILLAGES.get(re.sub(r' B$', '', club['n']))
        if village and village in index:
            trouve = (9, index[village])
        for nom in () if trouve else (club['s'], club['n']):
            mots = norme(nom).split()
            for taille in range(min(5, len(mots)), 0, -1):
                for i in range(len(mots) - taille + 1):
                    l = index.get(' '.join(mots[i:i + taille]))
                    if l and (trouve is None or taille > trouve[0]):
                        trouve = (taille, l)
            if trouve:
                break
        if trouve:
            positions[club['id']] = [trouve[1]['lat'], trouve[1]['lon'], trouve[1]['nom']]
        else:
            rates.append(club['n'])

villages = sorted((l for l in lieux if l['code'].startswith('PPL') and l['code'] != 'PPLX' and l['pop'] >= 250), key=lambda l: l['nom'])
vus, texte = set(), []
for l in villages:
    cle = (l['nom'], round(l['lat'], 1), round(l['lon'], 1))
    if cle not in vus:
        vus.add(cle)
        texte.append(f"{l['nom']}|{l['lat']:.3f}|{l['lon']:.3f}|{l['pop']}")
corps = '\n'.join(f"  {json.dumps(k, ensure_ascii=False)}: [{v[0]}, {v[1]}]," for k, v in sorted(positions.items()))
SORTIE.write_text(f"""/**
 * Positions des clubs provinciaux et des villages (fichier généré : scripts/pyramide/lieux.py, ne pas éditer à la main).
 * Données GeoNames (geonames.org), licence CC BY 4.0.
 */
/** Club provincial → position du village qu'il porte dans son nom. */
export const POSITIONS_CLUBS: Record<string, [number, number]> = {{
{corps}
}};

/** Villages et villes : nom|latitude|longitude|habitants, séparés par des points-virgules. */
export const VILLAGES_BE = {json.dumps(';'.join(texte), ensure_ascii=False)};
""", encoding='utf-8')
print(len(positions), 'clubs placés,', len(rates), 'sans position,', len(texte), 'villages')
if '-v' in sys.argv:
    print('; '.join(rates))
    print('; '.join(f'{k}={v[2]}' for k, v in positions.items()))
