"""beds.py <public/city>: the scan has no ground in the mouth of the underpass and in a few sunken corners, and those came
out as sea. They become planted beds at the height of their rims. Run once, after kerbs.py; a second run finds nothing."""
import sys,gzip,json,numpy as np
from matplotlib.path import Path
from scipy import ndimage as nd
d=sys.argv[1]+'/'; quay=json.load(open(d+'quay.json')); holes=[np.array(q) for q in quay[1:]]
if not holes: sys.exit('nothing to fill')
read=lambda f,s: np.frombuffer(gzip.decompress(open(d+f,'rb').read()),np.uint8).reshape(s)
write=lambda f,b: open(d+f,'wb').write(gzip.compress(b,9))
def field(f,W,D): b=read(f,(2,D,W)).astype(np.uint16); return np.cumsum(b[0]|(b[1]<<8),axis=1,dtype=np.uint16)
def pack(a): q=np.diff(a.astype(np.int32),axis=1,prepend=0).astype(np.int16).astype(np.uint16); return np.stack([q&255,q>>8]).astype(np.uint8).tobytes()
def within(x0,z0,W,D,k):
    X,Z=np.meshgrid(x0+(np.arange(W)+.5)/k,z0+(np.arange(D)+.5)/k); p=np.c_[X.ravel(),Z.ravel()]; m=np.zeros(W*D,bool)
    for h in holes:
        a,b=h.min(0),h.max(0); i=np.flatnonzero((p[:,0]>a[0])&(p[:,0]<b[0])&(p[:,1]>a[1])&(p[:,1]<b[1])); m[i]|=Path(h).contains_points(p[i])
    return m.reshape(D,W)
def span(y,miss):
    """heights from the rim, pulled smooth across"""
    i=nd.distance_transform_edt(miss,return_distances=False,return_indices=True); o=y[i[0],i[1]].copy(); lab,n=nd.label(miss)
    for s in nd.find_objects(lab):
        s=tuple(slice(max(0,q.start-3),q.stop+3) for q in s); a=o[s]; m=miss[s]
        for _ in range(3000): a[m]=nd.uniform_filter(a,3)[m]
    return o
for f,W,D,k in (('ground.gz',1536,1152,1),('walk.gz',3072,2304,2)):
    a=field(f,W,D); y=(a&0x7fff)/200-5 if k==2 else a/200-5; near=nd.binary_dilation(within(-560,-760,W,D,k),iterations=2*k); miss=near&(y<1.5); y=span(y,miss)
    v=np.round((y+5)*200).astype(np.uint16); a=np.where(miss,v,a).astype(np.uint16); write(f,pack(a)); print(f,int(miss.sum()/k/k),'m2, heights',y[miss].min().round(2),'to',y[miss].max().round(2))
W,D=4608,1504; m=np.cumsum(read('mask.gz',(3,D,W)).astype(np.uint32),axis=2).astype(np.uint8); h=within(-560,-160,W,D,4)
m[1][nd.binary_dilation(h,iterations=22)]=255; e=nd.distance_transform_edt(h)*.25; deep=np.clip(e/4*127,0,127); m[0]=np.where(h,np.minimum(m[0],128-deep),m[0]).astype(np.uint8); m[2]=np.where(h,np.maximum(m[2],128+np.clip((e-.35)/4*127,-20,127)),m[2]).astype(np.uint8)
write('mask.gz',np.diff(m.astype(np.int16),axis=2,prepend=0).astype(np.uint8).tobytes())
# a line of trees down the long bed
t=json.load(open(d+'trees.json')); G=field('ground.gz',1536,1152)/200-5
for i in range(8):
    x=263+i*9.4; z=-31.6-(x-263)*.262; t.append([round(x,1),round(z,1),round(float(G[int(z+760),int(x+560)]),2),round(5.6+(i*.618%1)*2,1),round(2.3+(i*.38%1)*.6,1)])
json.dump(t,open(d+'trees.json','w'),separators=(',',':')); json.dump(quay[:1],open(d+'quay.json','w'),separators=(',',':'))
