# Lay brand artwork out on one sheet for shop signs: 408x102 cells for the sign over the window, 160x160 cells for the hanging sign.
import json,os,re,sys
from PIL import Image,ImageDraw,ImageFont
import numpy as np
# usage: python3 build.py <work folder> <output folder> [font.ttf]   (after fetch.py and icons.mjs have filled the work folder)
HERE=os.path.dirname(os.path.abspath(__file__));WORK,OUT=os.path.abspath(sys.argv[1]),os.path.abspath(sys.argv[2]);FONT=sys.argv[3] if len(sys.argv)>3 else '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
J=json.load(open(HERE+'/brands.json'));B=J['brands'];G=J['alt'];os.chdir(WORK)
png=lambda f:Image.open('img/'+re.sub(r'[^A-Za-z0-9.]+','_',f)+'.png').convert('RGBA')
def si(n,col):return Image.open(f'icons/{n}_{col}.png').convert('RGBA') # drawn by icons.mjs
H=lambda h:tuple(int(h[i:i+2],16) for i in(0,2,4))
def art(src,tr,name):
    if src.startswith('si:'):im=si(src[3:].split('.')[0],tr if len(tr)==6 else 'ffffff');tr='k'
    elif src.startswith('g:'):im=png(G[src[2:].split('[')[0]])
    else:
        im=png(B[name][1])
    m=re.search(r'\[([\d.]+)-([\d.]+)\]',src)
    if m:im=im.crop((int(im.width*float(m[1])),0,int(im.width*float(m[2])),im.height))
    a=np.asarray(im).astype(float)
    if tr[0]=='u': # artwork on an opaque white ground: lift the ground off
        al=255-a[...,:3].min(2);al=np.where(al<10,0,al);f=np.maximum(al,1)[...,None]/255;a[...,:3]=np.clip((a[...,:3]-255*(1-f))/f,0,255);a[...,3]=al;tr=tr[1:] or 'k'
    if tr=='w':a[...,:3]=255
    elif tr=='d': # dark strokes turn white, brand colours stay
        mx=a[...,:3].max(2);mn=a[...,:3].min(2);a[(mx<110)&(mx-mn<70),:3]=255
    elif len(tr)==6:a[...,:3]=H(tr)
    if tr=='t': # opaque artwork with a wide plain margin: trim it
        q=np.abs(a[...,:3]-a[2,2,:3]).max(2)>40;ys,xs=np.where(q);a=a[ys.min():ys.max()+1,xs.min():xs.max()+1]
    im=Image.fromarray(a.astype(np.uint8));bb=im.getchannel('A').point(lambda v:255 if v>24 else 0).getbbox();return im.crop(bb) if bb else im
def fit(im,w,h):
    k=min(w/im.width,h/im.height);s=(max(1,round(im.width*k)),max(1,round(im.height*k)))
    # shrink with premultiplied colour, so edges do not pick up a halo
    a=np.asarray(im).astype(np.float32);a[...,:3]*=a[...,3:]/255;ch=[Image.fromarray(a[...,i]).resize(s,Image.LANCZOS) for i in range(4)];b=np.stack([np.asarray(c) for c in ch],2);al=np.clip(b[...,3:],0,255);b[...,:3]=np.where(al>0,b[...,:3]*255/np.maximum(al,1e-3),0);return Image.fromarray(np.clip(np.concatenate([b[...,:3],al],2),0,255).astype(np.uint8),'RGBA')
def put(cell,im,cx,cy):cell.alpha_composite(im,(round(cx-im.width/2),round(cy-im.height/2)))
def word(t,h,col):
    f=ImageFont.truetype(FONT,h);x0,y0,x1,y1=f.getbbox(t);im=Image.new('RGBA',(x1-x0+4,y1-y0+4));ImageDraw.Draw(im).text((2-x0,2-y0),t,font=f,fill=(*H(col),255));return im
# brand | sign colour | artwork, treatment | text beside it, colour || hanging sign: colour | artwork, treatment | r for round
T=[l.split('|') for l in open(HERE+'/table.txt').read().split('\n') if l.strip() and l[0]!='#']
CW,CH,IC=512,128,160;rows=[];icons=[]
for t in T:
    t=[x.strip() for x in t]+['']*6;name=t[0];names=B[name][0] if name in B else [];n=[x for x in t[6].split(';') if x];names=[x for x in names if '-'+x not in n]+[x for x in n if x[0]!='-']
    bg=t[1];cell=Image.new('RGBA',(CW,CH),(*H(bg),255));src,_,tr=t[2].rpartition(',')
    try:
        if t[2] and t[3]:
            tx,_,col=t[3].rpartition(',');im=fit(art(src,tr,name),190,100);w=word(tx,96,col);w=fit(w,CW-24-im.width-22,62);W=im.width+22+w.width;x=(CW-W)/2;put(cell,im,x+im.width/2,64);put(cell,w,x+im.width+22+w.width/2,64)
        elif t[2]:put(cell,fit(art(src,tr,name),CW-28,96),CW/2,CH/2)
        else:
            tx,_,col=t[3].rpartition(',');put(cell,fit(word(tx,96,col),CW-40,74),CW/2,CH/2)
        ic=-1;rd=0
        if t[4]:
            ib,_,rest=t[4].partition(' ');s2,_,tr2=rest.rpartition(',');c=Image.new('RGBA',(IC,IC),(*H(ib),255));rd=1 if t[5]=='r' else 0;put(c,fit(art(s2,tr2,name),*((IC*.7,)*2 if rd else (IC*.84,)*2)),IC/2,IC/2);ic=len(icons);icons.append(c)
    except Exception as e:print('!!',name,repr(e)[:120]);continue
    rows.append((name,names,cell,ic,rd,bg,t[2].split(',')[0]))
SW,SH,PER=408,102,10;IPR=25;NR=-(-len(rows)//PER);IR=-(-len(icons)//IPR);W=4096;HT=NR*SH+IR*IC;HT+=-HT%4;sh=Image.new('RGB',(W,HT),(20,20,20))
for i,r in enumerate(rows):sh.paste(r[2].convert('RGB').resize((SW,SH),Image.LANCZOS),(i%PER*SW,i//PER*SH))
for i,c in enumerate(icons):sh.paste(c.convert('RGB'),(i%IPR*IC,NR*SH+i//IPR*IC))
sh.save(OUT+'/logos.webp',quality=86,method=6);json.dump(dict(size=[W,HT],cell=[SW,SH,PER],icon=[IC,IPR],top=NR*SH,brands=[[r[1],r[5],r[3],r[4]] for r in rows]),open(OUT+'/logos.json','w'),ensure_ascii=False,separators=(',',':'))
print('brands',len(rows),'hanging signs',len(icons),'sheet',W,HT,os.path.getsize(OUT+'/logos.webp'))
seen={}
for r in rows:
    for n in r[1]:
        if n in seen:print('twice',n,seen[n],r[0])
        seen[n]=r[0]
