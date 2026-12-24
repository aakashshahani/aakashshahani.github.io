"""quaylamps.py <public/city>: lamps along the eastern promenade, which maps.py left dark because the scan's rail is wide there.
Adds the posts and their light. Run once, after maps.py; a second run finds them standing."""
import sys,gzip,json,numpy as np
from scipy import ndimage as nd
d=sys.argv[1]+'/'; W,D,X0,Z0=1536,1152,-560,-760; posts=json.load(open(d+'lamps.json'))
b=np.frombuffer(gzip.decompress(open(d+'walk.gz','rb').read()),np.uint8).reshape(2,D*2,W*2).astype(np.uint16); w=np.cumsum(b[0]|(b[1]<<8),axis=1,dtype=np.uint16); shut=(w>>15)>0; y=(w&0x7fff)/200-5
px=np.frombuffer(gzip.decompress(open(d+'lamp.gz','rb').read()),np.uint8).reshape(D,W,4).copy(); lam=np.zeros((D,W)); new=[]
for x in range(196,345,14):
    i=(x-X0)*2; free=[j for j in range((165-Z0)*2,(192-Z0)*2) if not shut[j,i-1:i+2].any() and 4<y[j,i]<6.5]
    if not free: continue
    j=max(free)-1; z=j/2+Z0
    if any((x-p[0])**2+(z-p[2])**2<64 for p in posts): continue
    new.append([x+.5,round(float(y[j,i]),2),z,1]); lam[int(z-Z0),x-X0]=1.15
L=(px[...,:3]/255.)**2*3.2
for sg,k in ((1.6,5.),(4.,12.),(10.,20.)): L+=(nd.gaussian_filter(lam,sg)*k*7.)[...,None]*np.array([1,.68,.36])
touched=nd.maximum_filter(lam,85)>0; out=np.clip(np.sqrt(L/3.2),0,1)*255; px[...,:3]=np.where(touched[...,None],out,px[...,:3]).astype(np.uint8)
if new: open(d+'lamp.gz','wb').write(gzip.compress(px.tobytes(),9)); json.dump(posts+new,open(d+'lamps.json','w'),separators=(',',':'))
print(len(new),'lamps',new)
