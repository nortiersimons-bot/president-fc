import re,html,json,sys
src,start_marker,out=sys.argv[1],sys.argv[2],sys.argv[3]
t=open(src,encoding='utf8',errors='ignore').read()
i=t.find(start_marker); t=t[i:]
paras=re.findall(r'<(p|h2)[^>]*>(.*?)</\1>',t,re.S)
series={};cur=None
for tag,p in paras:
    raw=p; txt=html.unescape(re.sub(r'<[^>]+>','',p)).strip()
    if not txt: continue
    if tag=='h2' and cur: break
    m=re.match(r'^(Provinciale|P)\s*([1-4])\s*([A-Z]?)\s*$',txt)
    if '<b>' in raw and m:
        cur=f'P{m.group(2)}{m.group(3)}'; series[cur]=[]; continue
    if '<b>' in raw and cur: break
    if cur and len(txt)<70: series[cur].append(txt)
    elif cur: break
json.dump(series,open(out,'w'),ensure_ascii=False,indent=1)
for k,v in series.items(): print(k,len(v))
