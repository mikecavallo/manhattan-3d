"""Repairs to walls, made in place on data/b. Running it twice changes nothing.

1. Landmark reports list "steel" among the materials of early towers, meaning the frame inside. Those were drawn as blue glass.
   Nothing built in Manhattan before 1945 has a glass skin, so they go back to stone, brick or terra cotta. The best known ones
   are matched by hand, the rest get a usual tone for their size and use.
2. A few OpenStreetMap wall colors are pink or magenta. They become red-brown brick."""
import json,glob,colorsys,collections,hashlib
from common import REPO
RED=[0x9c5b47,0x8f4e3d,0xa5654f,0x94604c];TAN=[0xc2a583,0xb89b7a,0xccb596,0xa98a6b];LIME=[0xd6cbb5,0xcdc3ae,0xddd4c1,0xc6bba5]
HAND={'1 Wall Street Building':(2,0xd8cfbd),'Chanin Building':(0,0xb99a74),'Bank of New York Building':(2,0xd2c8b4),'Verizon Building':(0,0x9a6a4e),'New York Life Building':(2,0xe3d9c4),
'32 Avenue of the Americas':(0,0x94634a),'Bush Tower':(0,0xc4ab85),'Fred F. French Building':(0,0xb98a5e),'The Liberty Tower':(2,0xe0d8c6),'60 Hudson Street':(0,0x9b5f43),'One Trinity Centre':(2,0xcfc5b0),
'60 Walker Street':(0,0xa58260),'Beekman Tower':(0,0xa9764f),'Bayard-Condict Building':(2,0xe2dac8),'United States Rubber Company Building':(2,0xdcd3c2),'West 59th Street Generating Station':(0,0xb07a56),
"Y.M.C.A. (Young Men's Christian Association)":(0,0xa07a58),'Beaux Arts':(0,0xcbb692),'The St. Urban':(2,0xcfc4ae),'Old New York Evening Post Building':(2,0xd4cab7),'St. James Building':(0,0xb07358),
'212 5th Avenue':(2,0xd9cfbc),'Goelet Building':(2,0xd5d0c4),'737 Park Avenue':(2,0xd3c9b5),'Prince George Hotel Annex':(0,0xa86a52),'2 Washington Street':(0,0xa56a4c)}
# 3. Glass towers with no color on record all came out one of five blues. New York glass follows the decade far more than that,
#    so the pick now does too: bronze, black and gray-green before 1985, mixed after, clear and neutral since 2000. Still a guess, a better one.
AGE=[(1985,[0x4a4238,0x38393b,0x5d6a66,0x676e70,0x54503f]),(2001,[0x5f7a7c,0x6b8494,0x767f83,0x5d6e66,0x857c72]),(9999,[0x8a979d,0x9ba4a6,0x7d8a90,0xa5afb0,0x708490,0x87928d,0x7b93a2])]
# 4. Well-known buildings whose skin the records get wrong, by city building number: style, color (styles are listed in pack.py)
KNOWN={1038909:(5,0x4a3f34),1085969:(5,0x2a2d31),1035071:(5,0x2e2b28),1035481:(5,0x43382c),1071414:(5,0x26282b),1087769:(5,0x55524b),1016749:(5,0x2f2c29),1038577:(5,0x2b2d30),1014387:(5,0x3d3f42),1035462:(5,0x4b4036),
1038758:(5,0x7f9fa0),1038757:(5,0x7f9fa0),1036505:(5,0x93a6ae),1076193:(5,0x7f97a0),1087119:(5,0x86a09c),1090617:(5,0x86a09c),1000874:(5,0x7d9898),1083869:(5,0x5d7b76),1076844:(5,0x557884),1086135:(5,0x737f86),1076205:(5,0x97a3a9),
1088565:(5,0x6f8fab),1090832:(6,0x8fa5b0),1035383:(5,0x8a9499),1076203:(4,0xb98e6e),1084455:(4,0xb47c4e),1023157:(4,0xc9a892),1077862:(2,0xd9cdb4),1089428:(2,0xd8cfbc),1090526:(2,0xdcd2bd),1087510:(2,0xdfd6c2),1087839:(2,0xdfd6c2),
1030358:(2,0xd4cab8),1091575:(2,0x55504b),1040809:(0,0xd9ccb2),1028618:(0,0xcdb48f),1076225:(0,0xc9a67c),1031607:(0,0xcbb592),1031141:(0,0xc8ab86),1028242:(0,0xb9a78c),1023449:(9,0xad7a52),1024903:(2,0x7d5f4a),1079000:(2,0xcbc3b2),
1041666:(2,0x5b5c5e),1084456:(7,0x5a3a2a),1008626:(7,0xa8583c),1086510:(5,0x8396a8),1084820:(2,0xc9c4b6),1042714:(2,0xa4604a),1000005:(4,0x9d978c),1089237:(4,0x8a5a42),1090718:(4,0x8a5a42)}
KNOWN[1087537]=(4,0x8a4a38)
PIECES={'262 5th Avenue':(6,0x8fa3ac),'3 Park Avenue':(4,0x8a4a38)}   # parts of a tower that carry no number of their own
GL=[0x7f9db0,0x6b8aa0,0x8fb0bd,0x5f7f93,0x93a9b3]
def _h(s):return hashlib.md5(str(s).encode()).digest()
def pick(l,b):return l[int(hashlib.md5(('p'+str(b)).encode()).hexdigest(),16)%len(l)]
def jit(c,b,a=.07):   # the same pick and jitter pack.py uses
    h=_h(b);k=1+(h[0]/255-.5)*2*a;d=(h[1]/255-.5)*10;f=lambda v:max(0,min(255,int(v)));return f((c>>16)*k+d)<<16|f((c>>8&255)*k)<<8|f((c&255)*k-d)
hx=lambda c:colorsys.rgb_to_hsv((c>>16)/255,(c>>8&255)/255,(c&255)/255)
n=collections.Counter()
for f in glob.glob(REPO+'/data/b/*.json'):
    d=json.loads(open(f).read());hit=0
    for k,t in d.items():
        for i,r in enumerate(t.get('b',[])):
            w=KNOWN.get(r[0]) or (not r[0] and r[7]>600 and PIECES.get(r[2]))
            if w:
                if (r[9],r[10])!=w:r[9],r[10]=w;n['known']+=1;hit+=1
                continue
            c=r[10];num=isinstance(c,int) and c>0;q=(r[0] or i*7919)*2654435761%2**32
            if r[9] in(5,6) and 0<r[4]<1945:
                h,s,v=hx(c) if num else (0,0,1)
                if r[1] in HAND:r[9],r[10]=HAND[r[1]]
                else:
                    tall=r[7]>250;r[9]=2 if tall and r[3][:1] in 'OHR' and q%5<3 else 0
                    if not num or .42<h<.75:r[10]=(LIME if r[9]==2 else TAN+RED+LIME[:1])[q//7%(4 if r[9]==2 else 9)]   # keep a color that is not glass blue
                n['old glass']+=1;hit+=1;continue
            if not num:continue
            if r[9]==5 and r[0] and c==jit(pick(GL,r[0]),r[0]):r[10]=jit(pick(next(p for y,p in AGE if (r[4] or 2005)<y),r[0]),r[0]);n['glass by decade']+=1;hit+=1;continue
            h,s,v=hx(c)
            if h*360>318 and s>.2:r[10]=int('%02x%02x%02x'%tuple(round(z*255) for z in colorsys.hsv_to_rgb(11/360,min(s,.44),min(v,.60))),16);n['pink']+=1;hit+=1
    if hit:open(f,'w').write(json.dumps(d,separators=(',',':'),ensure_ascii=False))
print(dict(n))
