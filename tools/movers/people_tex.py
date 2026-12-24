# usage: ROCKETBOX=<clone of microsoft/Microsoft-Rocketbox> python3 people_tex.py <out dir>
# Packs each avatar's body, head and hair photos into one 1024x768 WebP: colour on top, tint/opacity mask below.
import json,glob,sys,os
import numpy as np
from PIL import Image,ImageFilter
from concurrent.futures import ProcessPoolExecutor
RB=os.environ['ROCKETBOX'].rstrip('/')+'/Assets/Avatars/';out=sys.argv[1]
def one(a):
    i,P=a;d=RB+P[0]+'/Textures/';g=lambda k:[p for p in glob.glob(d+'*_'+k+'_color.tga') if 'glasses' not in p]
    W,H=1024,512;C=Image.new('RGB',(W,H));M=Image.new('L',(W,H),0)
    body=Image.open(g('body')[0]).convert('RGB').resize((512,512),Image.LANCZOS);head=Image.open(g('head')[0]).convert('RGB').resize((512,320),Image.LANCZOS)
    C.paste(body,(0,0));C.paste(head,(512,0))
    y=np.asarray(head.convert('YCbCr'),float);f=y[int(320*.30):int(320*.46),int(512*.44):int(512*.56)].reshape(-1,3);sk=np.median(f,0)
    b=np.asarray(body.convert('YCbCr'),float);dist=np.hypot(b[...,1]-sk[1],b[...,2]-sk[2])+np.maximum(0,sk[0]*.35-b[...,0])*.3
    m=np.clip((dist-9)/9,0,1);M.paste(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.5)),(0,0))
    o=g('opacity') or g('helmet')
    if o:
        im=Image.open(o[0]);hel='helmet' in o[0];im=im.convert('RGBA');a=im.split()[3]
        rgb=im.convert('RGB');A=np.asarray(a.resize((512,192),Image.LANCZOS));
        # spread hair colour outwards so mipmaps do not pick up the background
        pre=np.asarray(rgb,float)*(np.asarray(a,float)[...,None]/255);s=Image.fromarray(np.clip(pre,0,255).astype('uint8')).resize((512,192),Image.BOX);w=a.resize((512,192),Image.BOX);acc=np.asarray(s,float);wa=np.asarray(w,float)/255
        for r in (2,5,12,40):
            bs=np.asarray(s.filter(ImageFilter.GaussianBlur(r)),float);bw=np.asarray(w.filter(ImageFilter.GaussianBlur(r)),float)/255;k=wa<.35;fill=bs/np.maximum(bw,.004)[...,None];ok=k&(bw>.01);acc[ok]=np.clip(fill[ok],0,255)*1;wa=np.where(ok,1,wa)
        acc=np.where((np.asarray(w)/255.)[...,None]>=.35,np.asarray(s,float)/np.maximum(np.asarray(w,float)/255,.01)[...,None],acc)
        C.paste(Image.fromarray(np.clip(acc,0,255).astype('uint8')),(512,320));M.paste(Image.new('L',(512,192),255) if hel else Image.fromarray(A),(512,320))
    O=Image.new('RGB',(W,H+256));O.paste(C,(0,0));O.paste(Image.merge('RGB',[M.resize((512,256),Image.BOX)]*3),(0,512));O.save(f'{out}/{i}.webp',quality=80,method=6);return i,os.path.getsize(f'{out}/{i}.webp')
if __name__=='__main__':
    L=json.load(open('people.json'))
    with ProcessPoolExecutor(4) as ex: r=list(ex.map(one,enumerate(L)));print(r,sum(x[1] for x in r)/1e6)
