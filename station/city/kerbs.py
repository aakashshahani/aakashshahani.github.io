"""kerbs.py <mask.gz>: straighten the edge between road and pavement in place. The scan's edge zigzags by half a metre;
a kerb does not. The distance to it is averaged along its length, and the line put back where that distance is nought."""
import sys,gzip,numpy as np
from scipy import ndimage as nd
f=sys.argv[1]; W,D=4608,1504; k=np.frombuffer(gzip.decompress(open(f,'rb').read()),np.uint8).reshape(3,D,W); m=np.cumsum(k.astype(np.uint32),axis=2).astype(np.uint8)
d=(m[0].astype(np.float32)-128)/127*4; was=d>0
road=nd.median_filter(was.astype(np.uint8),size=11)>0                      # single teeth and nicks
for s in (6,5,4): road=nd.gaussian_filter(road.astype(np.float32),s)>.5     # then the wave along it
s=nd.gaussian_filter(road.astype(np.float32),2.2); e=(nd.distance_transform_edt(road)-nd.distance_transform_edt(~road))*.25; e=nd.gaussian_filter(e,2.6)
# narrow islands and lanes the averaging would lose stay as they were
lost=nd.binary_dilation(nd.binary_opening(was!=(e>0),iterations=3),iterations=6); e=np.where(lost,d,e)
print('moved from road to pavement or back: %.2f %% of the ground, kept as it was: %.2f %%'%(100*((e>0)!=was).mean(),100*lost.mean()))
out=m.copy(); out[0]=np.clip(e/4*127+128,0,255).astype(np.uint8); q=np.diff(out.astype(np.int16),axis=2,prepend=0).astype(np.uint8)
if len(sys.argv)>2:
    from PIL import Image
    x0,z0=(-60+560)*4,(-60+160)*4; a=np.concatenate([(m[0]>128)[z0:z0+400,x0:x0+800],(out[0]>128)[z0:z0+400,x0:x0+800]]); Image.fromarray((a*255).astype(np.uint8)).save(sys.argv[2])
open(f,'wb').write(gzip.compress(q.tobytes(),9))
