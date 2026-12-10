import json,re,sys,glob
out={}
for f in sorted(glob.glob('/tmp/fd/wiki/2026*.json')):
    t=json.load(open(f))['parse']['wikitext']
    name=f.split('/')[-1].replace('2026%E2%80%9327_','').replace('.json','')
    secs=re.split(r'\n==([^=].*?)==\n',t)
    res={}
    for i in range(1,len(secs),2):
        title=secs[i].strip(); body=secs[i+1]
        clubs=[]
        for m in re.finditer(r'location map~\|Belgium\|lat=\s*([\d.]+)\s*\|long=\s*([\d.]+).*?label=(.*?)\|position',body):
            lab=m.group(3)
            lk=re.search(r'\[\[([^|\]]+)(?:\|([^\]]+))?\]\]',lab)
            if lk: clubs.append({'article':lk.group(1),'name':(lk.group(2) or lk.group(1)),'lat':float(m.group(1)),'lon':float(m.group(2))})
        if clubs: res[title]=clubs
    out[name]=res
json.dump(out,open('/tmp/fd/national.json','w'),ensure_ascii=False,indent=1)
for k,v in out.items():
    print(k); [print('  ',s,len(c)) for s,c in v.items()]
