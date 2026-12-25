"""Settle the year built where two city files disagree, and floor counts that cannot be right. Rewrites data/b in place.

The footprint file and the property file (PLUTO) each go stale: one keeps the year of a building that was torn down,
the other the year of a renovation. Rules, for lots with one building where both files agree on the size:
- a tall building with an old footprint year and a much newer property year is a new tower on an old lot: use the newer
- a footprint year of 2000 or later on a much older property is a survey or renovation date: use the older,
  unless the building is too tall for its time
- a landmark record that matches one of the two settles it
Also writes numbered streets the way people do: 501 West 30 Street becomes 501 West 30th Street.
"""
import json,glob,re,sys
from common import REPO,D
HAND={1028714:(1930,'Emery Roth','Renaissance Revival'),       # San Remo: every city file describes the hotel it replaced
      1036505:(2022,'Foster + Partners',0),1083718:(2018,0,0),1086559:(2023,0,0),1023728:(2021,'SHoP Architects',0)}   # rebuilt on old lots
KEEP={1027072}                                                # 555 West 57th Street: the footprint year is right
KEEPF=set()
num=lambda v:float(v) if v not in(None,'') else 0
def th(a):
    f=lambda m:m[1]+m[2]+('th' if 10<int(m[2])%100<14 else {1:'st',2:'nd',3:'rd'}.get(int(m[2])%10,'th'))+m[3]
    return re.sub(r'(\S )(\d+)( (?:Street|Avenue|Drive|Place)\b)',f,a,count=1) if a else a
def best(yr,p,lp,h,fl,floors,bn):
    if bn in KEEP or not p:return yr
    py=int(num(p.get('yearbuilt')))
    if not yr or not py or abs(yr-py)<20 or num(p.get('numbldgs'))!=1 or abs(num(p.get('numfloors'))-floors)>2:return yr
    ld=[int(x) for x in re.findall(r'1[6-9]\d\d|20\d\d',str((lp or {}).get('date_combo') or ''))]
    if ld:
        a,b=min(abs(yr-x) for x in ld),min(abs(py-x) for x in ld)
        if min(a,b)<8:return yr if a<=b else py
    if py>yr:return py
    return yr if floors>34 and py<1928 or floors>20 and py<1900 or yr<2000 else py
if __name__=='__main__':
    S=D+'soda/';lpc={r['bin']:r for r in json.load(open(S+'lpc.json'))};pl={r['bbl'].split('.')[0]:r for r in json.load(open(S+'pluto.json'))}
    fs=json.load(open(S+'buildings.json'));fs=fs.get('features',fs) if isinstance(fs,dict) else fs;fb={str(f['properties'].get('bin')):f['properties'] for f in fs}
    ny=nf=na=0;show=[]
    for fn in glob.glob(REPO+'/data/b/*.json'):
        d=json.load(open(fn));ch=0
        for t in d.values():
            for b in t.get('b',[]):
                a=th(b[2])
                if a!=b[2]:b[2]=a;ch=1;na+=1
                q=fb.get(str(b[0]))
                if not q:continue
                p=pl.get((q.get('mappluto_bbl') or '').split('.')[0]) or pl.get((q.get('base_bbl') or '').split('.')[0]);h=b[7]/10
                if b[0] in HAND:y,b[13],b[14]=HAND[b[0]]
                else:y=best(b[4],p,lpc.get(str(b[0])),h,0,b[5],b[0])
                if y!=b[4]:ny+=1;ch=1;show.append((b[5],b[1] or b[2],b[4],y));b[4]=y
                n=max(1,round(max(h,b[19]/10)/(b[12]/100)))
                r=num((p or {}).get('numbldgs'))
                if b[5]>3 and max(h,b[19]/10)/b[5]<(2.1 if r>1 else 1.6) and not b[0] in KEEPF:nf+=1;ch=1;show.append((b[5],b[1] or b[2],'floors ->',n,'height',max(h,b[19]/10)));b[5]=n
        if ch:json.dump(d,open(fn,'w'),separators=(',',':'),ensure_ascii=False)
    sr=json.load(open(REPO+'/data/search.json'))
    for b in sr['b']:b[1]=th(b[1])
    json.dump(sr,open(REPO+'/data/search.json','w'),separators=(',',':'),ensure_ascii=False)
    show.sort(key=lambda s:-s[0]);print(ny,'years and',nf,'floor counts changed,',na,'addresses')
    for s in show[:int(sys.argv[1]) if len(sys.argv)>1 else 30]:print(*s)
