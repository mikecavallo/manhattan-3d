import os, numpy as np, json, shapely, pickle
from shapely.geometry import shape
from pyproj import Transformer
D=os.environ.get('MANHATTAN_WORK',os.getcwd()).rstrip('/')+'/'   # downloads and scratch
REPO=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # the manhattan/ folder
FT=0.3048006096
X0,Y0=990000.0,220000.0   # EPSG:2263 ft origin (near Central Park South)
T=Transformer.from_crs(4326,2263,always_xy=True)
def ll(a):
    x,y=T.transform(a[:,0],a[:,1]);return np.column_stack([(np.asarray(x)-X0)*FT,(np.asarray(y)-Y0)*FT])
def g_ll(gs): return shapely.transform(gs,ll)
def load(n): return json.load(open(D+f'soda/{n}.json'))
def geoms(fs): return g_ll(shapely.make_valid(np.array([shape(f['geometry']) if f.get('geometry') else None for f in fs],dtype=object)))
