# Download the brand artwork named in brands.json from Wikimedia Commons as 500 px PNGs, and write CREDITS.md.
# usage: python3 fetch.py <work folder>
import json,os,re,sys,time,urllib.error,urllib.parse,urllib.request
HERE=os.path.dirname(os.path.abspath(__file__));J=json.load(open(HERE+'/brands.json'));T=open(HERE+'/table.txt').read();UA={'User-Agent':'logo-sheet-builder/1.0'}
F={};rows=[l.split('|') for l in T.split('\n') if l.strip() and l[0]!='#']
for t in rows:
    for a in re.findall(r'(?:^|[ |])(a|g:\w+)(?:\[[^\]]+\])?,',' '+'|'.join(t[2:])):
        f=J['brands'].get(t[0],[0,None])[1] if a=='a' else J['alt'][a[2:]]
        if f:F.setdefault(f,t[0])
def get(u):
    for i in range(8):
        try:return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30).read()
        except urllib.error.HTTPError as e:
            if e.code in(400,404):return None
        except Exception:pass
        time.sleep(2+4*i)
os.makedirs(sys.argv[1]+'/img',exist_ok=True)
for f in F:
    p=sys.argv[1]+'/img/'+re.sub(r'[^A-Za-z0-9.]+','_',f)+'.png'
    if os.path.exists(p):continue
    d=get('https://commons.wikimedia.org/w/index.php?title='+urllib.parse.quote('Special:Redirect/file/'+f)+'&width=500')
    if d:open(p,'wb').write(d)
    else:print('missing',f)
A='https://commons.wikimedia.org/w/api.php?format=json&action=query&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=LicenseShortName|Artist&titles=';M={};fs=sorted(F)
for i in range(0,len(fs),20):
    for k in range(6):
        j=json.loads(get(A+urllib.parse.quote('|'.join('File:'+f for f in fs[i:i+20]))) or b'{}')
        if 'query' in j:break
        time.sleep(5+5*k)
    for p in j.get('query',{}).get('pages',{}).values():
        e=(p.get('imageinfo') or [{}])[0].get('extmetadata',{});M[p['title'][5:]]=[e.get('LicenseShortName',{}).get('value') or 'see file page',re.sub('<[^>]+>','',e.get('Artist',{}).get('value','')).strip()[:80]]
    time.sleep(3)
json.dump(M,open(sys.argv[1]+'/licenses.json','w'),ensure_ascii=False)
import credits_md;credits_md.write(M,F,HERE)
