import subprocess,sys,pickle
i=sys.argv[1]
p=subprocess.Popen(['unzip','-p','gml/DA_WISE_GML.zip',f'DA_WISE_GMLs/DA{i}_3D_Buildings_Merged.gml'],stdout=subprocess.PIPE,bufsize=1<<22)
out={};cur=None;kind=None;want=False;inner=False;name=None;polys=None;n=0
for l in p.stdout:
    c=l[:18]
    if l.startswith(b'<gml:posList'):
        if kind and keep:
            s=l[l.index(b'>')+1:l.rindex(b'<')]
            v=[round(float(x),2) for x in s.split()]
            if inner: polys[-1][1].append(v)
            else: polys.append((kind,[v]))
    elif l.startswith(b'<bldg:RoofSurface'):kind='R'
    elif l.startswith(b'<bldg:GroundSurf'):kind='G'
    elif l.startswith(b'<bldg:WallSurface'):kind=None
    elif l.startswith(b'<gml:interior'):inner=True
    elif l.startswith(b'<gml:exterior'):inner=False
    elif l.startswith(b'<bldg:Building '):
        if polys and keep: out.setdefault(bin_,[]).append((did,polys))
        polys=[];kind=None;bin_=None;did=None;keep=True;name=None
    elif bin_ is None or did is None if polys is not None else False:
        if l.startswith(b'<gen:stringAttr'):name=l[27:-3]
        elif l.startswith(b'<gen:value>') and name:
            v=l[11:l.rindex(b'<')]
            if b'BIN' in name and bin_ is None:
                bin_=v.decode();keep=bin_[:1]=='1'
            elif b'DOITT' in name and did is None:did=v.decode()
if polys and keep: out.setdefault(bin_,[]).append((did,polys))
pickle.dump(out,open(f'gml/p{i}.pkl','wb'));print(i,len(out),flush=True)
