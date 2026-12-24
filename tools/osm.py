import osmium,pickle
B=(-74.055,40.675,-73.895,40.885)
f=osmium.geom.WKBFactory()
R=dict(bld=[],part=[],poi=[],area=[],line=[],node=[])
AK=('leisure','landuse','natural','water','amenity','tourism','man_made','area:highway','highway','railway','historic','place','bridge','aeroway','playground','sport')
def inb(o):return B[0]<o.lon<B[2] and B[1]<o.lat<B[3]
class H(osmium.SimpleHandler):
    def node(s,n):
        if not n.tags or not inb(n.location):return
        t=dict(n.tags)
        loc=(n.location.lon,n.location.lat)
        if any(k in t for k in('shop','amenity','tourism','office','craft','leisure','historic','natural','highway','railway','man_made','entrance','artwork_type','healthcare','emergency')):R['node'].append((loc,t))
    def way(s,w):
        t=w.tags
        if not any(k in t for k in('highway','railway','man_made','barrier','natural','waterway','route')):return
        try:
            if not any(inb(n) for n in w.nodes):return
            R['line'].append(([(n.lon,n.lat) for n in w.nodes],dict(t)))
        except osmium.InvalidLocationError:pass
    def area(s,a):
        t=a.tags
        b='building' in t;p='building:part' in t
        k=any(x in t for x in AK)
        if not(b or p or k or 'shop' in t):return
        try:
            for o in a.outer_rings():
                n=o[0]
                if not inb(n):return
                break
            g=f.create_multipolygon(a)
        except Exception:return
        d=dict(t)
        if p:R['part'].append((g,d,a.orig_id()))
        elif b:R['bld'].append((g,d,a.orig_id()))
        if k and not b and not p:R['area'].append((g,d))
H().apply_file('osm/ny.osm.pbf',locations=True,idx='sparse_file_array,osm/idx')
for k in R:print(k,len(R[k]))
pickle.dump(R,open('osm/r.pkl','wb'))
