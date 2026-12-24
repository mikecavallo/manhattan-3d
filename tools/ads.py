"""Photos behind the Times Square ads: Lorem Picsum (Unsplash license), cropped to 16:9. Writes data/ads/*.jpg."""
import requests,io,os,concurrent.futures as cf
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'data','ads');os.makedirs(OUT,exist_ok=True)
IDS=[63,1080,824,158,1069,1074,593,21,846,828,903,645,995,818,953,56,352,401,881]
def g(i):
    r=requests.get(f'https://picsum.photos/id/{i}/1600/900',timeout=60);r.raise_for_status()
    Image.open(io.BytesIO(r.content)).convert('RGB').resize((1024,576),Image.LANCZOS).save(f'{OUT}/{i}.jpg',quality=82,optimize=True,progressive=True)
with cf.ThreadPoolExecutor(5) as p:list(p.map(g,IDS))
print(len(IDS),sum(os.path.getsize(f'{OUT}/{i}.jpg') for i in IDS)/1e6,'MB')
