import re,html,json,sys,glob
out={}
for f in sorted(glob.glob(sys.argv[1])):
    t=open(f,encoding='utf8',errors='ignore').read()
    title=re.search(r'<title>([^<]*)',t).group(1)
    names=[];hrefs=[]
    for m in re.finditer(r'<a[^>]*href="(/sports/resultats/equipes/[^"]*)"[^>]*>(.*?)</a>',t,re.S):
        n=html.unescape(re.sub(r'<[^>]+>','',m.group(2))).strip()
        if not n or n=='Équipes': continue
        if n in names: break
        names.append(n); hrefs.append(m.group(1))
    out[f.split('_')[-1].split('.')[0]]=dict(title=html.unescape(title),teams=names,hrefs=hrefs)
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,indent=1)
for k,v in out.items(): print(k,v['title'][:40],len(v['teams']),'|',', '.join(v['teams']))
