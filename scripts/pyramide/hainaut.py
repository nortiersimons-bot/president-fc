import json,re,sys
raw=json.load(open('/tmp/fd/prov/hainaut_raw.json'))
code={'1214':'P1','1215':'P2A','1216':'P2B','1217':'P2C','1218':'P3A','1219':'P3B','1220':'P3C','1241':'P3D','1222':'P4A','1223':'P4B','1224':'P4C','1225':'P4D'}
EXP={'St-Symph.':'Saint-Symphorien','Montkain.':'Montkain','Bracq. Sp.':'Bracquegnies Sports','Tertre-Haut.':'Tertre-Hautrage','Risq.-Tt':'Risquons-Tout','FC Bruneh.':'FC Brunehaut','Rumes La G.':'Rumes-La Glanerie','Pommer.':'Pommerœul','FC Harchies-Ber.':'FC Harchies-Bernissart','Genly.Quévy':'Genly-Quévy','FC ST-Od. Elouges':'FC Saint-Od. Elouges','Ecaussinn.':'Écaussinnes','Ecaussinnes':'Écaussinnes','Froidchap.':'Froidchapelle','Mt-s-March.':'Mont-sur-Marchienne','Solre-St-G.':'Solre-Saint-Géry','Solre-sur-Sb.':'Solre-sur-Sambre','Ath. Haine Saint-Pierre':'Athletic Haine-Saint-Pierre','Ent. Acren Lessines':'Entente Acren-Lessines','Ent. Mons Nord':'Entente Mons Nord','RSA FORCHIES':'RSA Forchies','CDF ESPANOLA':'CDF Española','E.S.C. HORRUES':'E.S.C. Horrues','Roux Sp.':'Roux Sports','St jean Tournai':'Saint-Jean Tournai','Stade Mouscronnois SG':'Stade Mouscronnois','R.F.C. Hérinnes':'R.F.C. Hérinnes'}
def expand(n):
    b=''
    m=re.match(r'^(.*?)\s+([AB])$',n)
    if m: n,b=m.group(1),m.group(2)
    for k,v in sorted(EXP.items(),key=lambda x:-len(x[0])):
        if n.startswith(k): n=v+n[len(k):]
    return n,b
out=[]
for c,sid in code.items():
    teams=raw[c]['teams']
    cl=[]
    for t in teams:
        n,b=expand(t)
        rec={'name': n+(' B' if b=='B' else '')}
        cl.append(rec)
    lvl=int(sid[1]); s=sid[2:]
    out.append({'id':f'HT-{sid}','level':5+lvl,'name':f'P{lvl} Hainaut'+(f' {s}' if s else ''),'wing':'FFA','province':'HT','clubs':cl})
json.dump(out,open('/tmp/fd/prov/hainaut.json','w'),ensure_ascii=False,indent=0)
for s in out: print(s['id'],len(s['clubs']),', '.join(c['name'] for c in s['clubs']))
