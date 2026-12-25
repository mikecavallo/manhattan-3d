"""Two repairs to walls, made in place on data/b. Running it twice changes nothing.

1. Landmark reports list "steel" among the materials of early towers, meaning the frame inside. Those were drawn as blue glass.
   Nothing built in Manhattan before 1945 has a glass skin, so they go back to stone, brick or terra cotta. The best known ones
   are matched by hand, the rest get a usual tone for their size and use.
2. A few OpenStreetMap wall colors are pink or magenta. They become red-brown brick."""
import json,glob,colorsys,collections
from common import REPO
RED=[0x9c5b47,0x8f4e3d,0xa5654f,0x94604c];TAN=[0xc2a583,0xb89b7a,0xccb596,0xa98a6b];LIME=[0xd6cbb5,0xcdc3ae,0xddd4c1,0xc6bba5]
HAND={'1 Wall Street Building':(2,0xd8cfbd),'Chanin Building':(0,0xb99a74),'Bank of New York Building':(2,0xd2c8b4),'Verizon Building':(0,0x9a6a4e),'New York Life Building':(2,0xe3d9c4),
'32 Avenue of the Americas':(0,0x94634a),'Bush Tower':(0,0xc4ab85),'Fred F. French Building':(0,0xb98a5e),'The Liberty Tower':(2,0xe0d8c6),'60 Hudson Street':(0,0x9b5f43),'One Trinity Centre':(2,0xcfc5b0),
'60 Walker Street':(0,0xa58260),'Beekman Tower':(0,0xa9764f),'Bayard-Condict Building':(2,0xe2dac8),'United States Rubber Company Building':(2,0xdcd3c2),'West 59th Street Generating Station':(0,0xb07a56),
"Y.M.C.A. (Young Men's Christian Association)":(0,0xa07a58),'Beaux Arts':(0,0xcbb692),'The St. Urban':(2,0xcfc4ae),'Old New York Evening Post Building':(2,0xd4cab7),'St. James Building':(0,0xb07358),
'212 5th Avenue':(2,0xd9cfbc),'Goelet Building':(2,0xd5d0c4),'737 Park Avenue':(2,0xd3c9b5),'Prince George Hotel Annex':(0,0xa86a52),'2 Washington Street':(0,0xa56a4c)}
hx=lambda c:colorsys.rgb_to_hsv((c>>16)/255,(c>>8&255)/255,(c&255)/255)
n=collections.Counter()
for f in glob.glob(REPO+'/data/b/*.json'):
    d=json.loads(open(f).read());hit=0
    for k,t in d.items():
        for i,r in enumerate(t.get('b',[])):
            c=r[10];num=isinstance(c,int) and c>0;q=(r[0] or i*7919)*2654435761%2**32
            if r[9] in(5,6) and 0<r[4]<1945:
                h,s,v=hx(c) if num else (0,0,1)
                if r[1] in HAND:r[9],r[10]=HAND[r[1]]
                else:
                    tall=r[7]>250;r[9]=2 if tall and r[3][:1] in 'OHR' and q%5<3 else 0
                    if not num or .42<h<.75:r[10]=(LIME if r[9]==2 else TAN+RED+LIME[:1])[q//7%(4 if r[9]==2 else 9)]   # keep a color that is not glass blue
                n['old glass']+=1;hit+=1;continue
            if not num:continue
            h,s,v=hx(c)
            if h*360>318 and s>.2:r[10]=int('%02x%02x%02x'%tuple(round(z*255) for z in colorsys.hsv_to_rgb(11/360,min(s,.44),min(v,.60))),16);n['pink']+=1;hit+=1
    if hit:open(f,'w').write(json.dumps(d,separators=(',',':'),ensure_ascii=False))
print(dict(n))
