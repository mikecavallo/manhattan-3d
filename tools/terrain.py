import sys;sys.path.insert(0,'..')
from common import *
from scipy.interpolate import griddata,LinearNDInterpolator
from scipy.ndimage import median_filter,gaussian_filter
from scipy.spatial import cKDTree
# region & grid
GX0,GY0,GX1,GY1=-7680,-12800,8192,13312
S=8
e=[f for f in load('elev') if f['properties']['feat_code']=='3000'];xy=ll(np.array([f['geometry']['coordinates'][:2] for f in e]));z=np.array([float(f['properties']['elevation']) for f in e])*FT
ts=geoms(load('transtruct'));R=pickle.load(open(D+'osm/r.pkl','rb'))
bl=[l for l,t in R['line'] if t.get('bridge') not in(None,'no') and len(l)>1]
bg=shapely.buffer(g_ll(np.array([shapely.LineString(l) for l in bl],dtype=object)),7)
tt=shapely.STRtree(np.concatenate([shapely.buffer(ts,1),bg]))
on=np.zeros(len(xy),bool);on[tt.query(shapely.points(xy),'within')[0]]=True
np.savez(D+'work/deckpts.npz',xy=xy[on],z=z[on]);print('deck pts',on.sum());xy=xy[~on];z=z[~on]
fs=load('buildings')
g=shapely.centroid(geoms(fs));bz=np.array([float(f['properties'].get('ground_elevation') or 'nan') for f in fs])*FT
ok=~np.isnan(bz)
hy=load('hydro');w=shapely.union_all(geoms(hy))
pts=np.vstack([xy,np.column_stack([shapely.get_x(g),shapely.get_y(g)])[ok]]);zz=np.concatenate([z,bz[ok]])
m=(pts[:,0]>GX0-300)&(pts[:,0]<GX1+300)&(pts[:,1]>GY0-300)&(pts[:,1]<GY1+300);pts=pts[m];zz=zz[m]
# robust: remove outliers vs neighbours median (bridge decks etc.)
t=cKDTree(pts);d,i=t.query(pts,k=16,workers=4);med=np.median(zz[i],axis=1)
keep=abs(zz-med)<4.5;print('pts',len(pts),'dropped',(~keep).sum());pts=pts[keep];zz=zz[keep]
xs=np.arange(GX0,GX1+1,S);ys=np.arange(GY0,GY1+1,S)
X,Y=np.meshgrid(xs,ys);Z=LinearNDInterpolator(pts,zz)(X,Y);Z=np.nan_to_num(Z,nan=1.0)
Z=median_filter(Z,3);Z=gaussian_filter(Z,.8);Z=np.maximum(Z,.6)
np.savez(D+'work/terrain.npz',Z=Z.astype('f4'),x0=GX0,y0=GY0,s=S);pickle.dump(w,open(D+'work/water.pkl','wb'))
print(Z.shape,Z.max())
from PIL import Image
gx,gy=np.gradient(Z);h=np.clip(140+gx*120-gy*120,0,255).astype('u1')
Image.fromarray(h[::-1]).save(D+'work/hill.png')
