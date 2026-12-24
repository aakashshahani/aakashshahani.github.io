"""panels.py <out.json>: where lit panels stand on the far shore: the harbour side of tall roofs near the water, read off the baked far city. x, y, z, wide, high, hue, kind"""
import sys,glob,json,struct,numpy as np
from scipy import ndimage as nd
P=[]
for f in glob.glob('baked/'+sys.argv[2]+'/*.raw'):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); P.append(np.frombuffer(b,np.float32,h['nv']*3,4+n).reshape(-1,3))
P=np.concatenate(P); X0,Z0,S=-2700,480,8; W,H=560,240; g=np.zeros((H,W),np.float32); i=((P[:,0]-X0)/S).astype(int); j=((P[:,2]-Z0)/S).astype(int); k=(i>=0)&(j>=0)&(i<W)&(j<H); np.maximum.at(g,(j[k],i[k]),P[k,1])
shore=np.array([next((r for r in range(H) if g[r,c]>3),H) for c in range(W)]); shore=nd.minimum_filter1d(shore,25)
top=nd.maximum_filter(g,7); fam=[(-1026,1708),(-1238,1033),(236,1617),(-1711,1108),(-1115,1669)]
c=[(g[r,q],r,q) for r in range(H) for q in range(W) if g[r,q]==top[r,q] and 48<g[r,q]<230 and r-shore[q]<62]; rng=np.random.default_rng(7); rng.shuffle(c); c.sort(key=lambda a:(a[1]-shore[a[2]])*8-a[0]*1.5); out=[]
for y,r,q in c:
    x=X0+(q+.5)*S; z=Z0+(r+.5)*S
    if any((x-a)**2+(z-b)**2<70**2 for a,b in fam) or any(abs(x-o[0])<float(sys.argv[3]) for o in out) or (abs(x+995)<45 and z<1060): continue # (that is the big wheel)
    near=P[(abs(P[:,0]-x)<13)&(abs(P[:,2]-z)<30)&(P[:,1]>y-16)]
    if len(near)<3: continue
    kind=int(rng.random()<.35); out.append([round(float(v),1) for v in (x,y+1.5 if kind==0 else y-3,near[:,2].min()-1.2,rng.uniform(18,30) if kind==0 else 2.2,rng.uniform(7,11) if kind==0 else rng.uniform(45,75),rng.choice([.0,.02,.55,.6,.62,.13,.86,.45]),kind)])
    if len(out)>=int(sys.argv[4]): break
json.dump(out,open(sys.argv[1],'w')); print(len(out),out[:4],min(o[0] for o in out),max(o[0] for o in out))
