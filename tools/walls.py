"""Wall textures from Poly Haven (CC0). Writes data/walls/<n>c.jpg (color relative to its mean) and <n>n.jpg (normal x, normal y, roughness)."""
import requests,io,os,concurrent.futures as cf
import numpy as np
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'data','walls');os.makedirs(OUT,exist_ok=True)
SETS=['brick_wall_09','brick_wall_006','brick_wall_003','beige_wall_001','concrete_wall_008']   # clean brick, old brick, light brick, stone, concrete
U='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{0}/{0}_{1}_1k.jpg'
def get(n,k):
    for kk in k:
        r=requests.get(U.format(n,kk),timeout=60)
        if r.ok:return Image.open(io.BytesIO(r.content)).convert('RGB').resize((1024,1024),Image.LANCZOS)
    raise SystemExit(f'{n} {k} {r.status_code}')
def one(a):
    i,n=a;c=(np.asarray(get(n,['diff','diffuse','col']),float)/255)**2.2;m=c.mean((0,1));lo=np.asarray(Image.fromarray(np.uint8(np.clip(c/m/2.5,0,1)*255)).resize((8,8),Image.BOX).resize((1024,1024),Image.BICUBIC),float)/255*2.5
    r=c/m/np.clip(lo,.5,2);r=r.mean(2,keepdims=True)*.45+r*.55     # flatten broad stains so tiling is hard to see
    Image.fromarray(np.uint8(np.clip((r*.4),0,1)**(1/2.2)*255)).save(f'{OUT}/{i}c.jpg',quality=84,optimize=True)
    nm=np.asarray(get(n,['nor_gl']),np.uint8);ro=np.asarray(get(n,['rough']),np.uint8)
    Image.fromarray(np.dstack([nm[...,0],nm[...,1],ro[...,0]])).save(f'{OUT}/{i}n.jpg',quality=86,subsampling=0,optimize=True)
    return n,m.round(3)
if __name__=='__main__':
    with cf.ThreadPoolExecutor(5) as p:[print(*r) for r in p.map(one,enumerate(SETS))]
    print(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT))/1e6,'MB')
