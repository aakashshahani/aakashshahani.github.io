"""under.py <out.png> <sheets:level>...: how high the ground lies under the city (metres, red) and where the scan has anything at all (green), 10 m to a dot"""
import sys,glob,numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy import ndimage as nd
from PIL import Image
from sky import one
X0,Z0,W,H,S=-2760,-1360,470,372,10
def low(f):
    g=np.full((H,W),1e9,np.float32)
    for P,U,I,im in one(f):
        if not np.isfinite(P).all(): continue
        i=np.floor((P[:,0]-X0)/S).astype(int); j=np.floor((P[:,2]-Z0)/S).astype(int); k=(i>=0)&(j>=0)&(i<W)&(j<H)&(P[:,1]>2.4); np.minimum.at(g,(j[k],i[k]),P[k,1].astype(np.float32))
        # what lies flat is ground at its middle too
        c=P[I].mean(1); i=np.floor((c[:,0]-X0)/S).astype(int); j=np.floor((c[:,2]-Z0)/S).astype(int); k=(i>=0)&(j>=0)&(i<W)&(j<H)&(c[:,1]>2.4); np.minimum.at(g,(j[k],i[k]),c[k,1].astype(np.float32))
    return g
if __name__=='__main__':
    fs=[]
    for a in sys.argv[2:]: s,L=a.split(':'); fs+=glob.glob(f'raw/{s}.tiles/*/*_L{L}_*.b3dm')+glob.glob(f'raw/{s}.tiles/*/*_L{L}.b3dm')
    g=np.full((H,W),1e9,np.float32)
    with ProcessPoolExecutor(4) as ex:
        for q in ex.map(low,fs,chunksize=16): np.minimum(g,q,out=g)
    has=g<1e8; idx=nd.distance_transform_edt(~has,return_distances=False,return_indices=True); g=g[tuple(idx)]
    m=nd.minimum_filter(g,5); m=nd.gaussian_filter(nd.maximum_filter(m,3),1.6) # lows of a street carried under its houses
    cover=nd.binary_closing(np.pad(has,6),iterations=5)[6:-6,6:-6]
    zz,xx=np.mgrid[0:H,0:W]; cover&=np.hypot(X0+(xx+.5)*S+2386,Z0+(zz+.5)*S-2040)>240 # close to the terrace the made-up slope lies under the real one
    im=np.zeros((H,W,3),np.uint8); im[...,0]=np.clip(m,0,255); im[...,1]=nd.gaussian_filter(cover.astype(np.float32),0.8)*255; Image.fromarray(im).save(sys.argv[1],optimize=True); print(has.mean(),m.max())
