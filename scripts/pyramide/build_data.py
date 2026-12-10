import json,re,unicodedata,sys
nat=json.load(open('/tmp/fd/national.json'))
liege=json.load(open('/tmp/fd/prov/liege.json'))
def slug(s):
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+','-',s).strip('-')
LOWER={'de','du','des','la','le','les','et','a','s/m','d','sur'}
KEEP_UP={'FC','RFC','RCS','JSN','CFC','UCE','SK','VV','KV','KVK','KFC','SV','RC','JS','AS','ES','EH','CS','AC','US','TW','MS','UN','SG','GD','ENT','RSC','RES','RUS','RJS','FCE','USFC','ESFC','KSV','KSK','VC','KVC','HSV','RAF','RRC','ALL','AUBEL','GH'}
def pretty(n):
    if n!=n.upper(): return n
    out=[]
    for i,w in enumerate(n.split(' ')):
        core=w.replace('.','').replace('/','')
        if '.' in w or (core.upper() in KEEP_UP and len(core)<=4): out.append(w); continue
        if re.fullmatch(r'\d+',w) or w in ('B',): out.append(w); continue
        lw=w.lower()
        if i>0 and lw in LOWER: out.append(lw); continue
        out.append('-'.join(p[:1].upper()+p[1:] for p in lw.split('-')))
    s=' '.join(out)
    s=s.replace("D'o","d'O")
    return s
PREFIX=re.compile(r"^((R|K|F|S|C|E|J|U|A|T|M|G|H)\.?\s?)+$")
def short(n):
    words=[w for w in pretty(n).split(' ')]
    b = words[-1]=='B'
    if b: words=words[:-1]
    drop={'R.','K.','F.C.','R.F.C.','K.F.C.','R.S.C.','R.C.S.','J.S.','E.S.','C.S.','A.S.','A.C.','U.S.','E.H.','FC','RFC','RCS','Royal','Royale','Football','Club','Sporting','Union','Entente','Ent.','Jeunesse','Sportive','R.U.S.','R.J.S.','R.E.S.','R.R.C.','R.A.F.','F.C.E.','T.W.','U.S.F.C.','E.S.F.C.','St.','Sp.','Sports','Sport','Racing','Alliance','All.','Un.','Royal','S.C.','SC','Athletique','R.F.C.','JSN','CFC','MS','UCE','U.C.E.','R.','de','du','des','Groupe','Cité','Patro','Daring','Etoile','Espoir','Stade','Jeunesses','Royaume','Celtic','Skill','Rapide','Illyrian','Gold','Star','K.','KÖNIGLICHER','Königlicher','S.V.','S.G.','Rapid','Olympia','Grün-Weiß','Ouf','Elan','Avenir'}
    drop={'Royal','Royale','Football','Club','Sporting','Union','Entente','Jeunesse','Jeunesses','Sportive','Sports','Sport','Alliance','Racing','Athletique','Cité','Groupe','Königlicher','Patro','Etoile','Espoir','Stade','de','du','des','Elan','Avenir','Rapid','FC','RFC','RCS','JSN','CFC','MS','UCE','SC','Olympia'}
    core=[w for w in words if w not in drop and not w.endswith('.')]
    core=[w.title() if w.isupper() and len(w)>3 and not re.search(r'\d',w) else w for w in core]
    s=' '.join(core) if core else ' '.join(words)
    return s+(' B' if b else '')
series=[]
def add(id,level,name,wing,province,clubs,src):
    series.append(dict(id=id,level=level,name=name,wing=wing,province=province,clubs=clubs,source=src))
for title,cl in nat['Belgian_Division_1'].items():
    w='VV' if 'VV' in title else 'FFA'
    add(f'D1{w}',3,f'Division 1 {w}',w,None,cl,'wiki')
for title,cl in nat['Belgian_Division_2'].items():
    m=re.search(r'(VV|FFA)\s*([AB])?',title); w=m.group(1); s=m.group(2) or ''
    add(f'D2{w}{s}',4,f'Division 2 {w}'+(f' {s}' if s else ''),w,None,cl,'wiki')
for title,cl in nat['Belgian_Division_3'].items():
    m=re.search(r'(VV|FFA)\s*([AB])?',title); w=m.group(1); s=m.group(2) or ''
    add(f'D3{w}{s}',5,f'Division 3 {w}'+(f' {s}' if s else ''),w,None,cl,'wiki')
for k,v in liege.items():
    lvl=int(k[1]); s=k[2:] 
    add(f'LG-P{lvl}{s}',5+lvl,f'P{lvl} Liège'+(f' {s}' if s else ''),'FFA','LG',[{'name':n} for n in v],'avenir')
for se in json.load(open('/tmp/fd/prov/hainaut.json')):
    add(se['id'],se['level'],se['name'],'FFA','HT',[{'name':c['name']} for c in se['clubs']],'avenir-ht')
ids={}
out=[]
for se in series:
    cl=[]
    for c in se['clubs']:
        if 'article' in c:
            disp=c['name']; full=c['article']
            full=re.sub(r'\s*\(.*\)$','',full)
            b = 'U23' in disp or disp.startswith('Jong ')
            rec=dict(n=full,s=disp)
            if c.get('lat'): rec['lat']=round(c['lat'],4); rec['lon']=round(c['lon'],4)
            if b: rec['u23']=1
        else:
            full=pretty(c['name']); rec=dict(n=full,s=short(c['name']))
            if full.endswith(' B'): rec['b']=1
        base=slug(rec['n'])
        i=base;k=2
        while i in ids: i=f'{base}-{k}';k+=1
        ids[i]=1; rec['id']=i
        cl.append(rec)
    out.append(dict(id=se['id'],level=se['level'],name=se['name'],wing=se['wing'],province=se['province'],clubs=cl))
json.dump(out,open(sys.argv[1],'w'),ensure_ascii=False)
for s in out: print(s['id'],s['name'],len(s['clubs']), '|', ', '.join(c['s'] for c in s['clubs'][:6]))

# --- corrections d'affichage et liens équipes B -> club parent ---
FIX={'Liege':'Liège','Fleron':'Fléron','Ougree':'Ougrée','Stree':'Strée','Grivegnee':'Grivegnée','Fragnee':'Fragnée','Reunies':'Réunies','Crisnee':'Crisnée','Flemalloise':'Flémalloise','Ferrieres':'Ferrières','Frontieres':'Frontières','Warzee':'Warzée','GRÜN-WEIß AMEL':'Grün-Weiß Amel','GRÜN-WEIß Amel':'Grün-Weiß Amel','Montegnée':'Montegnée','Cheneenne':'Chênéenne','Hognouloise':'Hognoulloise' if False else 'Hognouloise','Elsautoise':'Elsautoise'}
SHORT={'R. SOUGNE-REMOUCH. SP.':'Sougné-Remouchamps','Queue Bois':'Queue-du-Bois','les Oranges Liège':'Les Oranges','d\'Ocquier':'Ocquier','Thier a Liège':'Thier-à-Liège','Thier a Liège B':'Thier-à-Liège B','Liège':'UCE Liège','Liège B':'UCE Liège B','Wanze/bas-Oha':'Wanze/Bas-Oha','Wanze/bas-Oha B':'Wanze/Bas-Oha B','la Calamine B':'La Calamine B','Stockay Saint-Georges s/m B':'Stockay B','1924 St-Vith':'St-Vith','Malmundaria 1904 B':'Malmundaria B','1912 Raeren-Eynatten':'Raeren-Eynatten','1912 Raeren-Eynatten B':'Raeren-Eynatten B','1947 Emmels':'Emmels','Eupen 1963':'KFC Eupen','Eupen 1963 B':'KFC Eupen B','Oleyennes Réunies':'Oleye','Oleyennes Réunies B':'Oleye B','Fexhe et Slins - Fragnée':'Fexhe-Slins','Fexhe et Slins - Fragnée B':'Fexhe-Slins B','Montegnée Saint-Nicolas Tilleur':'Montegnée Tilleur','Montegnée Saint-Nicolas Tilleur B':'Montegnée Tilleur B','Daring Cointe-Liège':'Daring Cointe','Daring Cointe-Liège B':'Daring Cointe B'}
def fix(s):
    for a,b in FIX.items(): s=re.sub(r'\b'+re.escape(a)+r'\b',b,s)
    return s
for se in out:
    for c in se['clubs']:
        c['n']=fix(c['n']); c['s']=fix(c['s']); c['s']=SHORT.get(c['s'],c['s'])
        if c['n']=='R. SOUGNE-REMOUCH. SP.': c['n']='R. Sougné-Remouchamps Sp.'
byname={c['n']:c['id'] for se in out for c in se['clubs']}
for se in out:
    for c in se['clubs']:
        if c.get('b'):
            p=byname.get(c['n'][:-2])
            if p: c['parent']=p
json.dump(out,open(sys.argv[1],'w'),ensure_ascii=False)
print('B sans parent:',[c['n'] for se in out for c in se['clubs'] if c.get('b') and 'parent' not in c])
PARENT={'Royale Union Hutoise B':'union-hutoise','R.C.S. Verlaine B':'r-f-c-verlaine','Royal Sprimont Banneux B':'royal-football-comblain-banneux-sprimont','RFC UN. la Calamine B':'r-f-c-union-de-la-calamine','F.C. United Richelle B':'rfc-richelle-united','Stade Vervietois B':'stade-vervietois','ET. Elsautoise B':'etoile-elsautoise','Royal Stockay Saint-Georges s/m B':'royal-stockay-saint-georges-sur-meuse','R. Union Momalloise B':'r-f-c-momalle','E.S.F.C. du Geer B':'e-s-f-c-du-geer','F.C. Ans B':'r-f-c-ans',
 'R. Stade Waremmien F.C. B':'r-stade-waremmien-f-c','R. Aywaille F.C. B':'r-aywaille-f-c','R. Aubel F.C. B':'r-aubel-f-c','R.S.C. Tilffois B':'r-s-c-tilffois','R.F.C. Malmundaria 1904 B':'r-f-c-malmundaria-1904'}
PARENT.update({'Entente Acren-Lessines B':'royale-entente-acren-lessines','Pays Vert Ostiches-Ath B':'cs-pays-vert-ostiches-ath','Tertre-Hautrage B':'union-saint-ghislain-tertre-hautrage','Mons B':'raec-mons','Néchin B':'sc-de-nechin','Molenbaix B':'r-f-c-molenbaix','Stade Mouscronnois B':'r-stade-mouscronnois','Flénu B':'fc-flenu','Pont-à-Celles-Buzet B':'f-c-pac-buzet','RAS Monceau B':'r-a-s-monceau','USC Jemappes B':'usc-jemappes','Gosselies B':'royal-gosselies-sport','Naast B':'sc-naast'})
PRO_PARENT={'k-a-s-eupen':'eupen','standard-liege':'standard','royale-union-saint-gilloise':'union-sg','royal-charleroi-sc':'charleroi','union-rochefortoise-2':'union-rochefortoise','rsc-habay-la-neuve-2':'rsc-habay-la-neuve'}
for se in out:
    for c in se['clubs']:
        raw=None
        if c.get('b'):
            for k,v in PARENT.items():
                if fix(pretty(k))==c['n'] or k==c['n']: c['parent']=v
        if c['id'] in PRO_PARENT: c['parent']=PRO_PARENT[c['id']]; c['u23']=1
        if c.get('u23') and 'parent' not in c:
            # Jong X / X U23 : parent pro (identifiant du jeu actuel), relié plus tard
            c['parentName']=c['s']
json.dump(out,open(sys.argv[1],'w'),ensure_ascii=False)
print('B sans parent 2:',[c['n'] for se in out for c in se['clubs'] if c.get('b') and 'parent' not in c])
print('U23:',[(c['id'],c.get('parent')) for se in out for c in se['clubs'] if c.get('u23')])
U23P={'cercle-brugge-ksv':'cercle-brugge','oud-heverlee-leuven':'oh-leuven','sv-zulte-waregem':'zulte-waregem','kv-mechelen':'mechelen','sint-truidense-vv':'sint-truiden','royal-antwerp-fc':'antwerp','lommel-sk':'lommel','k-a-s-eupen':'eupen','standard-liege':'standard','royale-union-saint-gilloise':'union-sg','royal-charleroi-sc':'charleroi','union-rochefortoise-2':'rochefort','rsc-habay-la-neuve-2':'rsc-habay-la-neuve'}
ALIAS={'raec-mons':'mons','rwdm-brussels':'rwdm','olympic-charleroi':'olympic-charleroi','rfc-meux':'meux','royale-union-tubize-braine':'tubize-braine','union-rochefortoise':'rochefort','sk-roeselare':'roeselare','royal-fc-mandel-united':'mandel-united','kfc-houtvenne':'houtvenne','kvv-thes-sport-tessenderlo':'tessenderlo','hoogstraten-vv':'hoogstraten','kfc-dessel-sport':'dessel'}
for se in out:
    for c in se['clubs']:
        if c['id'] in U23P:
            c['parent']=U23P[c['id']]; c['u23']=1; c['id']=U23P[c['id']]+'-u23'; c.pop('parentName',None)
        elif c['id'] in ALIAS: c['id']=ALIAS[c['id']]
    for c in se['clubs']:
        if c.get('parent') in ALIAS: c['parent']=ALIAS[c['parent']]
allids=[c['id'] for se in out for c in se['clubs']]
assert len(allids)==len(set(allids)), 'doublons'
import datetime
lines=['/**',' * Pyramide belge réelle 2026-27, niveaux 3 à 9 (fichier généré : scripts/pyramide, ne pas éditer à la main).',' *',' * Sources (relevé du 10/12/2026) :',' * - Niveaux 3 à 5 : Wikipedia, « 2026–27 Belgian Division 1 », « … Division 2 », « … Division 3 » (listes et coordonnées).',' * - Province de Liège, P1 à P4 : L\'Avenir, « Voici les séries définitives pour la saison de football en province de Liège de la P1 à la P4 en 2026-2027 » (15/06/2026).',' * Les noms abrégés et l\'orthographe des accents sont des corrections du jeu. Rien de ceci n\'est affiché comme source dans le jeu.',' */',"import type { SeriesSeed } from './types.ts';",'',
'export const SERIES_2026: SeriesSeed[] = [']
for se in out:
    cl=[]
    for c in se['clubs']:
        o={'id':c['id'],'n':c['n'],'s':c['s']}
        for k in ('lat','lon','b','u23','parent'):
            if k in c: o[k]=c[k]
        cl.append(json.dumps(o,ensure_ascii=False))
    prov=f", province: '{se['province']}'" if se['province'] else ''
    lines.append(f"  {{ id: '{se['id']}', level: {se['level']}, name: '{se['name']}', wing: '{se['wing']}'{prov}, clubs: [")
    for x in cl: lines.append('    '+x+',')
    lines.append('  ] },')
lines.append('];')
open(sys.argv[2],'w').write('\n'.join(lines)+'\n')
print('écrit',len(allids),'clubs')
