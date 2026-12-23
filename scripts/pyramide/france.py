"""Pyramide française 2026-27 : séries, clubs, positions et communes.

Usage : python3 -I scripts/pyramide/france.py FR.txt
FR.txt vient de https://download.geonames.org/export/dump/FR.zip (GeoNames, licence CC BY 4.0).
Un club est placé dans la commune que porte son nom. Sans commune trouvée, il reste sans position.
"""
import json, re, sys, unicodedata
from pathlib import Path

ICI = Path(__file__).resolve().parent
RACINE = ICI.parents[1]
MOTEUR = RACINE / 'packages/engine/src/pyramid/france2026.ts'
LIEUX = RACINE / 'apps/web/src/v2/relief/lieux2026fr.ts'
LIGUES = {'32': 'HDF', '84': 'ARA', '44': 'GES', '28': 'NOR', '53': 'BRE', '52': 'PDL', '24': 'CVL', '27': 'BFC', '75': 'NAQ', '76': 'OCC', '93': 'MED', '94': 'COR', '11': 'IDF'}
CODES = {v: k for k, v in LIGUES.items()}
REGIONS = {'HDF': 'Hauts-de-France', 'ARA': 'Auvergne-Rhône-Alpes'}
DISTRICTS = {'A': 'Escaut A', 'B': 'Escaut B', 'C': 'Artois A', 'D': 'Artois B', 'E': 'Côte d’Opale A', 'F': 'Côte d’Opale B', 'G': 'Côte d’Opale C', 'H': 'Flandres A', 'I': 'Flandres B',
             'J': 'Flandres C', 'K': 'Aisne', 'L': 'Somme', 'M': 'Oise A', 'N': 'Oise B'}
DEPS = {'A': ('59',), 'B': ('59',), 'C': ('62',), 'D': ('62',), 'E': ('62',), 'F': ('62',), 'G': ('62',), 'H': ('59',), 'I': ('59',), 'J': ('59',), 'K': ('02',), 'L': ('80',), 'M': ('60',), 'N': ('60',)}
# Clubs qui ne portent pas le nom exact de leur commune (commune, ou commune et département).
VILLES = {
    'Paris FC': 'Paris', 'Paris SG': 'Paris', 'Racing CFF': 'Colombes', 'Red Star': 'Saint-Ouen-sur-Seine', 'Paris 13 Atletico': 'Paris', 'Pays du Valois': 'Crépy-en-Valois', 'Goal FC': 'Chasselay',
    'Hauts Lyonnais': 'Pomeys', 'Feignies Aulnoye': 'Feignies', 'Chambly': 'Chambly', 'Furiani Agliani': 'Furiani', 'Biesheim': 'Biesheim', 'Aviron Bayonnais': 'Bayonne', 'Stade Briochin': 'Saint-Brieuc',
    'Lyon La Duchère': 'Lyon', 'Limonest': 'Limonest', 'Rumilly Vallières': 'Rumilly', 'Saint-Maur Lusitanos': 'Saint-Maur-des-Fossés', 'Quevilly-Rouen': 'Le Petit-Quevilly', 'Fleury': 'Fleury-Mérogis',
    'Le Puy': 'Le Puy-en-Velay', 'Aubagne': 'Aubagne', "Bassin d'Arcachon": 'Arcachon', 'Mérignac Arlac': 'Mérignac', 'Genêts Anglet': 'Anglet', 'Lège-Cap-Ferret': 'Lège-Cap-Ferret', 'Avoine Chinon': 'Avoine',
    'Saint-Philbert-de-Grand-Lieu': 'Saint-Philbert-de-Grand-Lieu', 'Les Sables': 'Les Sables-d’Olonne', 'Sablé': 'Sablé-sur-Sarthe', 'Fontenay': 'Fontenay-le-Comte', 'Virois': 'Vire', 'Chantilly': 'Chantilly',
    'Saint-Brieuc Ginglin Cesson': 'Saint-Brieuc', 'ASPTT Caen': 'Caen', 'Cesson': 'Cesson-Sévigné', 'Rennes TA': 'Rennes', 'Milizac': 'Milizac', 'Balagne': 'L’Île-Rousse', 'Croix': 'Croix|59', 'Vimy': 'Vimy',
    'Olympique Saint-Quentin': 'Saint-Quentin|02', 'Saint-Amand': 'Saint-Amand-les-Eaux', 'APM Metz': 'Metz', 'Ivry': 'Ivry-sur-Seine', 'Thaon': 'Thaon-les-Vosges', 'Torcy': 'Torcy|77', 'ASPTT Dijon': 'Dijon',
    'Jura Dolois': 'Dole', 'Racing Besançon': 'Besançon', 'Thonon Évian': 'Thonon-les-Bains', 'Chalon': 'Chalon-sur-Saône', 'Feurs': 'Feurs', 'Vesoul': 'Vesoul', 'Cannet-Rocheville': 'Le Cannet', 'Espaly': 'Espaly-Saint-Marcel',
    'Gallia Lucciana': 'Lucciana', 'Montpellier Atlas Paillade': 'Montpellier', 'Riviera FC': 'Cagnes-sur-Mer', 'Berre': 'Berre-l’Étang', 'Châteauroux Berrichonne': 'Châteauroux', 'Brétigny': 'Brétigny-sur-Orge',
    'Gazélec Ajaccio': 'Ajaccio', 'Sainte-Geneviève': 'Sainte-Geneviève-des-Bois|91', 'Union Touraine': 'Tours', 'Fos-sur-Mer': 'Fos-sur-Mer', 'Fréjus Saint-Raphaël': 'Fréjus', 'Bourg-Péronnas': 'Bourg-en-Bresse',
    'Villefranche': 'Villefranche-sur-Saône', 'Lorient': 'Lorient', 'Pontivy': 'Pontivy', 'Chauray': 'Chauray', 'Dinan Léhon': 'Dinan', 'Saint-Pryvé Saint-Hilaire': 'Saint-Pryvé-Saint-Mesmin',
    'Olympique Grande-Synthe': 'Grande-Synthe', 'Grande-Synthe Albeck': 'Grande-Synthe', 'Itancourt-Neuville': 'Itancourt', 'Liancourt-Clermont': 'Liancourt|60', 'Pays de Saint-Omer': 'Saint-Omer|62', 'Marcq': 'Marcq-en-Barœul',
    'Amiens Portugais': 'Amiens', 'AC Amiens': 'Amiens', 'Amiens RIF': 'Amiens', 'Olympique Amiens': 'Amiens', 'Amiens RC': 'Amiens', 'Le Touquet': 'Le Touquet-Paris-Plage', 'Calais Beau-Marais': 'Calais',
    'Dunkerque Malo': 'Malo-les-Bains', 'Dunkerque Sud': 'Dunkerque', 'Pays de Cassel': 'Cassel|59', 'Neuville': 'Neuville-en-Ferrain', 'Ferrain': 'Neuville-en-Ferrain', 'Olympique Cambrai-Amérique': 'Cambrai', 'Valenciennes Summer': 'Valenciennes',
    'Lusitanos Wattrelos': 'Wattrelos', 'Lille Carrel': 'Lille', 'Lille Sud': 'Lille', 'Lille Wazemmes': 'Lille', 'Lille Fives': 'Fives', 'Saint-André': 'Saint-André-lez-Lille', 'Marquette': 'Marquette-lez-Lille',
    'Nœux-les-Mines': 'Nœux-les-Mines', 'Olympique Lens': 'Lens', 'Artésien': 'Lens', 'Hénin Stade': 'Hénin-Beaumont', 'Béthune Liébaut': 'Béthune', 'Diana Liévin': 'Liévin', 'Calonne-Liévin': 'Liévin', 'Étaples': 'Étaples',
    'Étaples Haute Ville': 'Étaples', 'Boulogne': 'Boulogne-sur-Mer', 'Boulogne ESL': 'Boulogne-sur-Mer', 'Boulogne Conti': 'Boulogne-sur-Mer', 'Fort-Vert': 'Marck', 'Pays de la Lys': 'Thérouanne', 'Hordain': 'Hordain',
    'Villeneuve-d\'Ascq Flers': 'Villeneuve-d’Ascq', 'Ascq': 'Villeneuve-d’Ascq', 'Monts de Flandre': 'Méteren', 'Templeuve': 'Templeuve-en-Pévèle', 'Lomme Délivrance': 'Lomme', 'Hellemmes': 'Hellemmes-Lille', 'Beauvais FC': 'Beauvais', 'Beauvais USAP': 'Beauvais',
    'Saint-Quentin Portugais': 'Saint-Quentin|02', 'Harondel': 'Beaucamps-le-Vieux', 'Compiègne JSAR': 'Compiègne', 'Multien': 'Acy-en-Multien', 'Ruraville': 'Ansauvillers', 'Montreuil-sur-Mer': 'Montreuil|62', 'Buire-Hirson': 'Hirson',
    'Ribemont-Mézières': 'Ribemont|02', 'Jeumont-Marpent': 'Jeumont', 'Maubeuge': 'Maubeuge', 'Lecelles-Rosult': 'Lecelles', 'Saint-Leu-d\'Esserent': 'Saint-Leu-d’Esserent', 'Saint-Maximin': 'Saint-Maximin|60',
    'Escaudain-Denain': 'Denain', 'Saint-Martin-Boulogne': 'Saint-Martin-Boulogne', 'Cappelle-la-Grande': 'Cappelle-la-Grande', 'Annœullin': 'Annœullin', 'Marœuil': 'Marœuil', 'Mons-en-Barœul': 'Mons-en-Barœul',
    'Is-Selongey': 'Selongey', 'Ligny-Caullery': 'Ligny-en-Cambrésis', 'Lille Fives': 'Lille', 'Emblavez-Vorey': 'Vorey', 'Saint-Christo Marcenod': 'Saint-Christo-en-Jarez', 'Langogne': 'Langogne|48',
    'Trouville-Deauville': 'Trouville-sur-Mer', 'Saint-Just-Saint-Marcel': 'Saint-Marcel-d’Ardèche', 'Colombier-Satolas': 'Colombier-Saugnieu', 'Pontcharra Saint-Loup': 'Pontcharra-sur-Turdine',
    'Neuville ARA': 'Neuville|63', 'Moulins Yzeure': 'Yzeure', 'AS Moulins': 'Moulins|03', 'Firminy-Insersport': 'Firminy', 'Roannais': 'Roanne', 'Sucs et Lignon': 'Yssingeaux', 'Plastics Vallée': 'Oyonnax', 'Rhône Vallées': 'Portes-lès-Valence', 'Olympique Valence': 'Valence|26',
    'Chassieu-Décines': 'Décines-Charpieu', 'Chambéry Savoie': 'Chambéry', 'Foron': 'Reignier-Ésery', 'Crest Aouste': 'Crest', 'Nord Lozère': 'Saint-Chély-d’Apcher|48', 'Vallée de l\'Authre': 'Jussac', 'Sauveteurs Brivois': 'Brives-Charensac',
    'Ambert Livradois': 'Ambert', 'Rhône Crussol': 'Guilherand-Granges', 'Sud Ardèche': 'Aubenas', 'Allobroges Asafia': 'Échirolles', "L'Étrat La Tour": 'L’Étrat', 'Domtac': 'La Tour-de-Salvagny', 'Ain Sud': 'Saint-Maurice-de-Beynost', 'Revermont': 'Ceyzériat',
    'Salaise Rhodia': 'Salaise-sur-Sanne', 'Manival': 'Saint-Ismier', 'MOS3R': 'Saint-Romain-le-Puy', 'Lyon Sud': 'Pierre-Bénite', 'Montchat': 'Lyon', 'Cluses Scionzier': 'Cluses', 'FC Cluses': 'Cluses', 'La Tour-Saint-Clair': 'La Tour-du-Pin',
    'Ménival': 'Lyon', 'Sud Lyonnais': 'Communay', 'Tarentaise': 'Moûtiers|73', 'Châtaigneraie Cantal': 'Maurs', 'Pays de Rance': 'Le Rouget', 'Cheminots Saint-Germain': 'Saint-Germain-des-Fossés', 'Belbex': 'Aurillac', 'Espinat': 'Ytrac',
    'Clermont Saint-Jacques': 'Clermont-Ferrand', 'Puy de Mur': 'Vertaizon', 'Ouvoimoja': 'Orléat', 'Pays de Coise': 'Saint-Symphorien-sur-Coise', 'Haut Lignon': 'Le Chambon-sur-Lignon', 'Haute Brévenne': 'Sainte-Foy-l’Argentière', 'Plaine Tonique': 'Malafretaz',
    'Veyle Saône': 'Vonnas', 'Côte Chaude': 'Saint-Étienne|42', 'FC Lyon': 'Lyon', 'Bourg Sud': 'Bourg-en-Bresse', 'Varèze': 'Clonas-sur-Varèze', 'Village Olympique Grenoble': 'Grenoble', 'Gerland': 'Lyon', 'Méginand': 'Tassin-la-Demi-Lune',
    'Dombes Bresse': 'Châtillon-sur-Chalaronne', 'Rachais': 'Meylan', 'Villeneuve Grenoble': 'Grenoble', 'Côtière-Luenaz': 'Balan|01', 'Genas Azieu': 'Genas', 'Belleroche': 'Villefranche-sur-Saône', "Val d'Hyères": 'Cognin', 'Belle Étoile Mercury': 'Mercury',
    'Chambotte': 'Grésy-sur-Aix', 'Misérieux-Trévoux': 'Trévoux', 'Villars': 'Villars|42', 'Valserhône': 'Bellegarde-sur-Valserine',
}
FORCES = {'Paris SG': 16.6, 'Marseille': 14.2, 'Lyon': 14.3, 'Lille': 14.1, 'Monaco': 14.0, 'Lens': 14.2, 'Rennes': 13.6, 'Strasbourg': 13.5, 'Nice': 13.1, 'Paris FC': 12.9, 'Toulouse': 12.7, 'Brest': 12.5, 'Auxerre': 12.0,
          'Lorient': 12.1, 'Le Havre': 11.8, 'Angers': 11.7, 'Troyes': 11.6, 'Le Mans': 11.4,
          'Nantes': 11.2, 'Saint-Étienne': 11.0, 'Metz': 10.9, 'Reims': 10.7, 'Montpellier': 10.6, 'Nancy': 10.1, 'Red Star': 10.1, 'Dunkerque': 10.0, 'Guingamp': 10.0, 'Pau': 9.9, 'Annecy': 9.8, 'Dijon': 9.7, 'Rodez': 9.7, 'Grenoble': 9.6, 'Laval': 9.5,
          'Sochaux': 9.5, 'Boulogne': 9.4, 'Clermont': 9.4}
COULEURS = dict(re.findall(r"r\('([a-z-]+)'.*?(\['#[0-9A-Fa-f]{6}', '#[0-9A-Fa-f]{6}'\])", (RACINE / 'packages/engine/src/world/packs.ts').read_text(encoding='utf-8')))
COULEURS_PRO = {'Paris SG': 'psg'}


def norme(s):
    s = unicodedata.normalize('NFD', s.lower().replace('œ', 'oe'))
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return ' '.join(re.sub(r'[^a-z0-9]+', ' ', s).split())


def slug(s):
    return norme(s).replace(' ', '-')


index, communes = {}, []
for ligne in open(sys.argv[1], encoding='utf-8'):
    c = ligne.rstrip('\n').split('\t')
    if c[10] not in LIGUES or not (c[6] == 'P' or c[7] == 'ADM4'):
        continue
    l = {'nom': c[1], 'lat': round(float(c[4]), 4), 'lon': round(float(c[5]), 4), 'reg': c[10], 'dep': c[11], 'pop': int(c[14] or 0), 'code': c[7]}
    index.setdefault(norme(c[1]), []).append(l)
    if c[7].startswith('PPL') and c[7] not in ('PPLX', 'PPLH', 'PPLQ') and l['pop'] >= 900 and l['reg'] in ('32', '84'):
        communes.append(l)


def chercher(nom, reg=None, deps=None):
    if nom == 'Monaco':
        return {'nom': 'Monaco', 'lat': 43.7277, 'lon': 7.4156, 'reg': '93', 'dep': '06'}
    ville, dep = (VILLES.get(nom, nom).split('|') + [None])[:2]
    n = norme(ville)

    def bons(l):
        return (not reg or l['reg'] == reg or dep == '48') and (not dep or l['dep'] == dep)
    mots = n.split()
    for cle in [n] + [' '.join(mots[:k]) for k in range(len(mots) - 1, 0, -1)]:
        if len(cle) < 4 and cle != n:
            continue
        l = [x for x in index.get(cle, []) if bons(x)]
        if not l and cle == n:
            # « Le Portel », « Noyelles-sous-Lens » : la commune peut porter un nom plus long.
            l = [x for k, v in index.items() if k.startswith(n + ' ') for x in v if bons(x) and x['pop'] > 0]
        if l:
            return max(l, key=lambda x: ((x['dep'] in deps) if deps else 0, x['pop']))
    return None


series = []
for ligne in (ICI / 'sources/france.txt').read_text(encoding='utf-8').splitlines():
    if ligne.startswith('#') or '|' not in ligne:
        continue
    code, clubs = ligne.split(' | ')
    series.append((code.strip(), [c.strip() for c in clubs.split(',')]))

vus, positions, rates, blocs = {}, {}, [], []
for code, clubs in series:
    m = re.match(r'(?:(HDF|ARA)-)?(L1|L2|L3|N1|N2|R1|R2|R3|D1)([A-Z]?)$', code)
    ligue, div, lettre = m.groups()
    niveau = {'L1': 1, 'L2': 2, 'L3': 3, 'N1': 4, 'N2': 5, 'R1': 6, 'R2': 7, 'R3': 8, 'D1': 9}[div]
    nom = {'L1': 'Ligue 1', 'L2': 'Ligue 2', 'L3': 'Ligue 3', 'N1': f'National 1 {lettre}', 'N2': f'National 2 {lettre}'}.get(div) or (f'District 1 {DISTRICTS[lettre]}' if div == 'D1' else f'{div} {REGIONS[ligue]} {lettre}')
    out = []
    for brut in clubs:
        n, cap, long = (brut.split('=') + [None, None])[:3]
        r = re.match(r'(.*) \((\d)\)$', n)
        socle = r.group(1) if r else n
        # Deux clubs de ligues différentes peuvent porter le même nom.
        ident = 'fr-' + slug(socle) + (f'-{r.group(2)}' if r else '')
        if ident in vus:
            print('doublon', n, code, vus[ident])
            ident += '-' + slug(ligue or code)
        assert ident not in vus, (ident, code, vus.get(ident))
        vus[ident] = code
        lieu = chercher(f'{socle} {ligue}' if f'{socle} {ligue}' in VILLES else socle, CODES[ligue] if ligue else None, DEPS.get(lettre) if div == 'D1' else None)
        o = {'id': ident, 'n': (long or socle) + (f' {r.group(2)}' if r else ''), 's': n if not r else f'{socle} {r.group(2)}'}
        if r:
            o['b'] = 1
            o['parent'] = 'fr-' + slug(socle) + (f'-{int(r.group(2)) - 1}' if r.group(2) != '2' else '')
        if ligue:
            o['p'] = ligue
        elif lieu:
            o['p'] = LIGUES[lieu['reg']]
        else:
            rates.append(('LIGUE', code, n))
        if niveau <= 2:
            o['f'] = FORCES[n]
            k = COULEURS_PRO.get(n, slug(n))
            o['c'] = [x.strip("[]' ") for x in COULEURS[k].split(',')] if k in COULEURS else rates.append(('COULEUR', n)) or ['#1d3f8c', '#ffffff']
        if cap:
            o['cap'] = int(cap)
        if lieu:
            o['o'] = [round(lieu['lat'], 3), round(lieu['lon'], 3)]
            positions[ident] = (lieu['lat'], lieu['lon'], lieu['nom'], lieu['dep'])
        else:
            rates.append((code, n))
        out.append(o)
    blocs.append(f"  {{ id: 'FR-{code}', level: {niveau}, name: {json.dumps(nom, ensure_ascii=False)}, {f'''province: '{ligue}', ''' if ligue else ''}clubs: [\n" + '\n'.join('    ' + json.dumps(o, ensure_ascii=False) + ',' for o in out) + '\n  ] },')
parents = {o['parent'] for b in blocs for o in map(json.loads, re.findall(r'^    (\{.*\}),$', b, re.M)) if 'parent' in o}
assert parents <= set(vus), parents - set(vus)

MOTEUR.write_text("""/**
 * Pyramide française 2026-27 (fichier généré : scripts/pyramide/france.py, ne pas éditer à la main).
 *
 * Ligue 1 à National 2 dans tout le pays ; de la R1 à la R3 dans les Hauts-de-France et en Auvergne-Rhône-Alpes ; la
 * première division des districts dans les Hauts-de-France. Relevé du 23/12/2026 (fédération, ligues et districts).
 * Rien de ceci n'est affiché comme source dans le jeu.
 */
import type { ClubFrance } from './france.ts';

export interface SerieFrance { id: string; level: number; name: string; province?: 'HDF' | 'ARA'; clubs: ClubFrance[] }

export const SERIES_FRANCE: SerieFrance[] = [
""" + '\n'.join(blocs) + '\n];\n', encoding='utf-8')
deja, texte = set(), []
for l in sorted(communes, key=lambda l: l['nom']):
    cle = (l['nom'], round(l['lat'], 1), round(l['lon'], 1))
    if cle not in deja:
        deja.add(cle)
        texte.append(f"{l['nom']}|{l['lat']:.3f}|{l['lon']:.3f}|{l['pop']}")
LIEUX.write_text(f"""/**
 * Communes des deux ligues françaises jouées (fichier généré : scripts/pyramide/france.py, ne pas éditer à la main).
 * Données GeoNames (geonames.org), licence CC BY 4.0.
 */
/** Communes : nom|latitude|longitude|habitants, séparées par des points-virgules. */
export const VILLAGES_FRANCE = {json.dumps(';'.join(texte), ensure_ascii=False)};
""", encoding='utf-8')
print(len(series), 'séries', len(vus), 'clubs', len(positions), 'placés', len(texte), 'communes')
print('à revoir', rates)
if '-v' in sys.argv:
    print('; '.join(f'{k[3:]}={v[2]}/{v[3]}' for k, v in positions.items() if not re.search(r'-[23]$', k) and norme(v[2]) != k[3:].replace('-', ' ')))
