import urllib.parse
def write(M,F,here):
    o=['# Logo credits','','Every logo is a trademark of its owner. They appear here only on the real storefronts they belong to. This project is not affiliated with, or endorsed by, any of these companies.','','Artwork comes from Wikimedia Commons (files below, resized and in places recoloured to match a sign) and from [Simple Icons](https://simpleicons.org) (CC0).','','| Brand | File | License | Author |','| --- | --- | --- | --- |']
    for f in sorted(F,key=lambda f:F[f].lower()):
        l,a=M.get(f.replace('_',' '),M.get(f,['see file page','']));o.append(f"| {F[f]} | [{f}](https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(f.replace(' ','_'))}) | {l} | {' '.join(a.split()).replace('|','/')} |")
    open(here+'/CREDITS.md','w').write('\n'.join(o)+'\n')
