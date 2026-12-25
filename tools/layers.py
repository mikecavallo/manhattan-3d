"""data/layers.json: one short column per map layer, in the same building order as data/b, plus the names of owners with more than one building."""
import json,glob,collections
from common import REPO
import re
D=REPO+'/data/';F={}
for f in glob.glob(D+'f/*.json'): F.update(json.load(open(f)))
LEGAL=re.compile(r'\b(llc|l\.?l\.?c|llp|lp|l\.?p|inc|corp|corporation|co|company|ltd|the)\b\.?',re.I)
PUB=re.compile(r'^(NYC|New York City|City of New York|New York State|State of New York|Governors Island|United States|U\.?S\.? |Port Authority|Metropolitan Transportation|MTA|Battery Park City Auth|Hudson River Park|Empire State Development|Dormitory Authority|Roosevelt Island Op|Fire Department|Triborough|Economic Development|Nys |Hudson Yards Inf|Central Park Cons|The City of|Parks|Public)|\b(Transit Auth|Department of|Dept|Authority|Public Library)\b',re.I)
def nk(o): return ' '.join(re.sub(r'[^a-z0-9 ]',' ',LEGAL.sub(' ',o.lower())).split())
cnt=collections.Counter();name={}
for r in F.values():
    o=r.get('o')
    if not o or o.startswith('A private') or o.startswith('Many owners'): continue
    k=nk(o)
    if k: cnt[k]+=1;name.setdefault(k,collections.Counter())[o]+=1
own=[k for k,n in cnt.most_common() if n>1];oi={k:i+1 for i,k in enumerate(own)}
out={}
for f in sorted(glob.glob(D+'b/*.json')):
    for k,t in json.load(open(f)).items():
        if not t.get('b'): continue
        c={n:[] for n in ('e','q','hz','al','sy','sp','es','fl','ow')}
        for b in t['b']:
            r=F.get(str(b[0]),{});h=r.get('h');z=r.get('z');s=r.get('s')
            c['e'].append(round((r.get('e') or 0)/10));c['hz'].append(h[0]+h[1] if h else -1);c['q'].append(h[2] if h and len(h)>2 and h[2] is not None else 0)
            left=(z[3]*z[1]-z[2]) if z else 0;c['al'].append(round(left/100) if z and left>z[3]*z[1]*.04 else 0)
            c['sy'].append(int(s[0][:4])-1900 if s else 0);c['sp'].append(round(s[1]/1000) if s else 0);c['es'].append(r.get('es') or 0)
            c['fl'].append((1 if r.get('r') else 0)|(2 if r.get('k')=='rental' else 0)|(4 if r.get('k')=='condo' else 0)|(8 if r.get('k')=='coop' else 0)|(16 if r.get('w') else 0)|(32 if z and z[4:] and z[4] else 0)|(64 if r.get('nb') else 0)|(128 if PUB.search(r.get('o') or '') else 0))
            c['ow'].append(oi.get(nk(r['o']),0) if r.get('o') else 0)
        out[k]=c
json.dump({'own':[name[k].most_common(1)[0][0] for k in own],'t':out},open(D+'layers.json','w'),separators=(',',':'))
print(len(own),'owners with more than one building;',sum(len(c['e']) for c in out.values()),'buildings')
for n in ('e','q','hz','al','sy','sp','es'):
    v=sorted(x for c in out.values() for x in c[n] if x>0);print(n,len(v),[v[int(len(v)*p)] for p in (.02,.1,.5,.9,.98)])
