import requests,sys,json,concurrent.futures as cf
S="https://data.cityofnewyork.us/resource/"
BOX="-74.055 40.675, -73.900 40.675, -73.900 40.885, -74.055 40.885, -74.055 40.675"
poly=f"POLYGON(({BOX}))"
def meta(i):
    m=requests.get(f"https://data.cityofnewyork.us/api/views/{i}.json").json()
    return [(c['fieldName'],c['dataTypeName']) for c in m['columns']]
def get(name,i,where,geo=True,order=':id',select=None):
    out=[];off=0;ext='geojson' if geo else 'json'
    while True:
        p={'$limit':50000,'$offset':off,'$order':order}
        if where:p['$where']=where
        if select:p['$select']=select
        for t in range(4):
            r=requests.get(S+i+'.'+ext,params=p,timeout=300)
            if r.ok:break
        if not r.ok:print(name,r.status_code,r.text[:300]);return
        j=r.json();j=j['features'] if geo else j
        out+=j;off+=len(j)
        if len(j)<50000:break
    json.dump(out,open(f'{sys.argv[1]}/{name}.json','w'));print(name,len(out),flush=True)
def geocol(i):
    for f,t in meta(i):
        if t in('multipolygon','polygon','point','line','multiline','multipoint','location'):return f
ix=lambda i:f"intersects({geocol(i)},'{poly}')"
J=[('buildings','5zhs-2jue',"bin between 1000000 and 1999999",True),
('pluto','64uk-42ks',"borough='MN'",False),
('roadbed','i36f-5ih7',None,True),('sidewalk','52n9-sdep',None,True),('elev','9uxf-ng6q',None,True),
('trees','hn5i-inap',None,True),('centerline','inkn-q76z',None,True),
('parks_open','y6ja-fw4f',None,True),('hydro','pjs3-c3z5',None,True),('hydrostruct','6hbv-tek4',None,True),
('parks','enfh-gkve',None,True),('transtruct','r9cu-9r7b',None,True),('plaza','k5k6-6jex',None,True),('pubplaza','ue2e-9jm2',None,True),
('restaurants','43nn-pn8j',"boro='Manhattan'",False),('hydrants','5bgh-vtsn',None,True),('shelters','t4f2-8md7',None,True)]
def run(j):
    try:
        w=j[2] or ix(j[1]);get(j[0],j[1],w,j[3])
    except Exception as e:print(j[0],'ERR',e,flush=True)
if __name__=='__main__':
    sel=sys.argv[2:]
    with cf.ThreadPoolExecutor(5) as ex:list(ex.map(run,[j for j in J if not sel or j[0] in sel]))
