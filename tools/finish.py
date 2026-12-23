import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
from bld import terr,num,osmh
import collections,os,math
from scipy.spatial import cKDTree
OUT=REPO+'/data/';BK=3
rc,rb=pickle.load(open(D+'work/roof.pkl','rb'));ix=json.load(open(D+'work/index.json'))
B=collections.defaultdict(dict);os.makedirs(OUT+'b',exist_ok=True)
for i,j,*_ in ix['tiles']:
    o=json.load(open(D+f'work/t/{i}_{j}.json'))
    for n,b in enumerate(o.get('b',[])):b[11]=rc.get((i,j,n),0x8a8782)
    B[i//BK,j//BK][f'{i}_{j}']=o
sz=[]
for (a,b),o in B.items():
    p=OUT+f'b/{a}_{b}.json'
    open(p,'w').write('{'+',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':'),ensure_ascii=False) for k,v in o.items())+'}');sz.append(os.path.getsize(p))
json.dump(dict(ix,bk=BK,roofs=[list(b) for b in rb],bytes={f'{a}_{b}':s for (a,b),s in zip(B,sz)}),open(OUT+'index.json','w'),separators=(',',':'))
print(len(sz),'blocks',sum(sz)/1e6,'max',max(sz)/1e6)
# bridges
br,_=pickle.load(open(D+'work/br.pkl','rb'));dp=np.load(D+'work/deckpts.npz');kt=cKDTree(dp['xy'])
land=pickle.load(open(D+'work/land.pkl','rb'))[0]
ends=collections.Counter()
for l,t in br:
    for c in(l.coords[0],l.coords[-1]):ends[(round(c[0]),round(c[1]))]+=1
raw=[]
for l,t in br:
    if t.get('railway')=='platform' or t.get('highway')=='platform':continue
    if t.get('railway') in('disused','abandoned','razed') and not t.get('highway'):continue
    n=max(1,int(l.length//8));P=np.array([l.interpolate(k/n,normalized=True).coords[0][:2] for k in range(n+1)])
    d,i=kt.query(P,k=5,distance_upper_bound=14);z=np.full(len(P),np.nan);G=terr(P[:,0],P[:,1])
    for a in range(len(P)):
        q=dp['z'][i[a][np.isfinite(d[a])]];q=q[q>G[a]+2.2]
        if len(q):z[a]=np.median(q)
    raw.append([l,t,P,z,G])
mids=shapely.STRtree([r[0] for r in raw]);out=[]
S=np.array([[*r[2][k],r[3][k],int(num(r[1].get('layer'),1))] for r in raw for k in range(len(r[2])) if np.isfinite(r[3][k])]);sk=cKDTree(S[:,:2])
Z={}
for r in raw:
    l,t,P,z,G=r;la=int(num(t.get('layer'),1));ok=np.isfinite(z)
    s=np.linspace(0,l.length,len(P))
    fe=[ends[(round(c[0]),round(c[1]))]==1 for c in(P[0],P[-1])]
    base=np.where(np.isfinite(z),z,np.nan)
    # neighbours for missing
    for a in np.flatnonzero(~ok):
        d,i=sk.query(P[a],distance_upper_bound=26)
        if np.isfinite(d):base[a]=S[i,2]
    ok=np.isfinite(base);dflt=G+5.2*max(1,min(la,2))
    if ok.sum()>=1:base=np.interp(s,s[ok],base[ok])
    else:base=dflt.copy()
    base=np.maximum(base,G+.3)
    if t.get('highway') in('motorway','motorway_link','primary','trunk','secondary','primary_link','trunk_link','tertiary','residential') or t.get('railway'):
        for e,ss in((fe[0],s),(fe[1],l.length-s)):
            if e and land.intersects(shapely.Point(P[0] if ss is s else P[-1])):base=np.minimum(base,G+.15+ss*.07)
    # lower decks
    c=l.interpolate(.5,normalized=True);mx=la
    for i in mids.query(c,'dwithin',5):
        o=raw[i][1]
        if o is not t:mx=max(mx,int(num(o.get('layer'),1)))
    if mx>la and l.length>60:base=np.maximum(base-6.2*(mx-la),G+.3)
    k=np.ones(3)/3
    if len(base)>4:base[1:-1]=np.convolve(base,k,'valid')
    Z[id(l)]=base
    hw=t.get('highway');rw=t.get('railway');lanes=num(t.get('lanes'),0)
    ty=2 if rw else 1 if hw in('footway','path','steps','cycleway','pedestrian','bridleway','corridor') else 0
    w=osmh(t.get('width'),0) or (4.4 if ty==2 else 3.4 if ty==1 else max(1,lanes or(1 if 'link' in hw else 2))*3.4+1.2)
    nm=t.get('bridge:name') or t.get('name') or ''
    out.append([ty,int(w*10),nm,*np.round(np.column_stack([P,base])*10).astype(int).ravel().tolist()])
json.dump(out,open(OUT+'bridges.json','w'),separators=(',',':'),ensure_ascii=False);print('bridges',len(out),os.path.getsize(OUT+'bridges.json')/1e6)
for n in('Brooklyn Bridge','George Washington','High Line','Queensboro','FDR'):
    q=[o for o in out if n in o[2]];
    if q:print(n,len(q),'z',max(max(o[5::3]) for o in q)/10)

# road graph for traffic / cruise
W=pickle.load(open(D+'work/land.pkl','rb'))[1];shapely.prepare(W)
_,LI=pickle.load(open(D+'work/br.pkl','rb'));ro=[]
for l,t in LI:
    if t.get('highway') in('primary','secondary','tertiary','residential','unclassified','trunk','living_street','motorway','motorway_link','primary_link','secondary_link') and t.get('bridge') in(None,'no') and W.intersects(l):
        c=np.array(l.coords)[:,:2]
        if t.get('oneway')=='-1':c=c[::-1]
        a=np.round(c*10).astype(int);d=np.vstack([a[:1],np.diff(a,axis=0)])
        ro.append([1 if t.get('oneway') in('yes','-1') or t.get('junction') else 0,int(num(t.get('lanes'),0)) or (3 if t['highway'] in('primary','secondary') else 1),t.get('name','')]+d.ravel().tolist())
json.dump(ro,open(OUT+'roads.json','w'),separators=(',',':'),ensure_ascii=False);print('roads',len(ro),os.path.getsize(OUT+'roads.json')/1e6)
S=json.load(open(OUT+'search.json'))
LM=['Empire State Building','Chrysler Building','One World Trade Center','Flatiron Building','Woolworth Building','One Vanderbilt','432 Park Avenue','Central Park Tower','30 Hudson Yards','Grand Central Terminal','Metropolitan Museum of Art','American Museum of Natural History','Guggenheim Museum','Madison Square Garden','Stephen A. Schwarzman Building','Cathedral of Saint John the Divine','Apollo Theater','Vessel','Whitney Museum of American Art','Citigroup Center','Riverside Church','The Dakota','Statue of Liberty','United Nations Secretariat Building','Steinway Hall','30 Rockefeller Plaza','MetLife Building','Jacob K. Javits Convention Center','The Cloisters','Low Memorial Library','Radio City Music Hall']
import difflib
nm=[(b[0] or '') for b in S['b']];ou=[]
for n in LM:
    q=[i for i,x in enumerate(nm) if x and x.lower()==n.lower()] or [i for i,x in enumerate(nm) if x and n.lower() in x.lower()]
    if q:
        b=S['b'][max(q,key=lambda i:S['b'][i][4])];ou.append([{'Stephen A. Schwarzman Building':'New York Public Library','Steinway Hall':'111 West 57th Street'}.get(n,n),b[2],b[3],b[4],0])
    else:print('no label',n,difflib.get_close_matches(n,nm,3))
for n,lo,la in [('Financial District',-74.0095,40.7075),('Tribeca',-74.0086,40.7185),('Chinatown',-73.9973,40.7158),('SoHo',-74.0005,40.7236),('Lower East Side',-73.9855,40.7165),('Greenwich Village',-74.0000,40.7335),('East Village',-73.9830,40.7275),('Chelsea',-74.0010,40.7465),('Hudson Yards',-74.0005,40.7545),('Midtown',-73.9800,40.7560),('Times Square',-73.9855,40.7580),("Hell's Kitchen",-73.9925,40.7640),('Murray Hill',-73.9780,40.7480),('Upper West Side',-73.9755,40.7860),('Upper East Side',-73.9590,40.7735),('Central Park',-73.9660,40.7820),('Harlem',-73.9460,40.8115),('East Harlem',-73.9390,40.7955),('Morningside Heights',-73.9625,40.8090),('Hamilton Heights',-73.9485,40.8250),('Washington Heights',-73.9390,40.8430),('Inwood',-73.9215,40.8675),('Roosevelt Island',-73.9500,40.7620),('Governors Island',-74.0165,40.6895),('Union Square',-73.9903,40.7359),('Battery Park City',-74.0165,40.7120)]:
    x,y=ll(np.array([[lo,la]]))[0];ou.append([n,int(x),int(y),0,1])
json.dump(ou,open(OUT+'labels.json','w'),separators=(',',':'));print('labels',len(ou))
P=lambda lo,la:[round(float(v),1) for v in ll(np.array([[lo,la]]))[0]]
big=[dict(n='Brooklyn Bridge',a=P(-73.99833,40.70727),b=P(-73.99435,40.70410),h=84,w=12,deck=40,side=284,cables=[-12,-4,4,12],kind='stone',col='#b8a88e'),
 dict(n='Manhattan Bridge',a=P(-73.99149,40.70881),b=P(-73.98944,40.70512),h=102,w=18,deck=42,side=221,cables=[-18,-6,6,18],kind='steel',col='#6f8fa8'),
 dict(n='Williamsburg Bridge',a=P(-73.97482,40.71439),b=P(-73.96946,40.71276),h=102,w=18,deck=42,side=182,cables=[-18,-6,6,18],kind='steel',col='#8c8f90'),
 dict(n='George Washington Bridge',a=[2700,8890],b=[1667,9158],h=184,w=18,deck=70,side=186,cables=[-18,-15,15,18],kind='steel',col='#9aa3a8'),
 dict(n='Queensboro Bridge',a=P(-73.95913,40.75888),b=P(-73.95542,40.75727),h=107,w=14,deck=43,side=143,cables=[-14,14],kind='truss',col='#a59a86'),
 dict(n='Queensboro Bridge',a=P(-73.95345,40.75641),b=P(-73.95036,40.75507),h=107,w=14,deck=43,side=140,cables=[-14,14],kind='truss',col='#a59a86'),
 dict(n='RFK Bridge',a=P(-73.92795,40.78131),b=P(-73.92544,40.77803),h=96,w=16,deck=45,side=215,cables=[-16,16],kind='steel',col='#8b999c')]
json.dump(big,open(OUT+'big.json','w'),separators=(',',':'))
