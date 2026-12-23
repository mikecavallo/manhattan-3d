import sys;sys.path.insert(0,'..')
from common import *
import rasterio,math
from rasterio.windows import from_bounds
u='https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/032010110.tif'
with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIPLEX='YES'):
    s=rasterio.open('/vsicurl/'+u);print(s.crs,s.res,s.shape,s.dtypes)
    f=lambda lo,la:(lo*111319.49079,math.log(math.tan(math.pi/4+math.radians(la)/2))*6378137)
    a=f(-74.05,40.68);b=f(-73.905,40.882);w=from_bounds(*a,*b,s.transform);A=s.read(1,window=w);t=s.window_transform(w)
print(A.shape,A.max(),(A>3).mean());np.savez_compressed('work/chm.npz',A=A.astype('u1'),t=np.array(t)[:6])
from PIL import Image
x,y=f(-73.985,40.802);i=int((x-t.c)/t.a);j=int((y-t.f)/t.e);Image.fromarray(np.clip(A[j:j+5600,i:i+4600]*10,0,255).astype('u1')).resize((920,1120)).save('../r.png')
