"""land.py: the whole ground as pictures of one metre to a dot, from the ground, the road surfaces, the water and what stands on them. Out: land/<name>.npy, read piece by piece from the disk"""
import sys,os,glob,numpy as np,numba as nb
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,'../hk')
X0,Z0,X1,Z1=-3500,-3100,3500,3000; R=float(os.environ.get('R','1')); W,D=int((X1-X0)*R),int((Z1-Z0)*R)
@nb.njit(cache=True)
def fill(P,I,H,top,x0,z0,r,flat):
    D,W=H.shape
    for t in range(len(I)):
        a,b,c=P[I[t,0]],P[I[t,1]],P[I[t,2]]
        ax,az,bx,bz,cx,cz=(a[0]-x0)*r,(a[2]-z0)*r,(b[0]-x0)*r,(b[2]-z0)*r,(c[0]-x0)*r,(c[2]-z0)*r
        d=(bx-ax)*(cz-az)-(bz-az)*(cx-ax)
        if abs(d)<1e-9: continue
        if flat>0:
            e1=b-a; e2=c-a; nx=e1[1]*e2[2]-e1[2]*e2[1]; ny=e1[2]*e2[0]-e1[0]*e2[2]; nz=e1[0]*e2[1]-e1[1]*e2[0]
            if abs(ny)<flat*(nx*nx+ny*ny+nz*nz)**.5: continue
        for j in range(max(0,int(np.floor(min(az,bz,cz)-.5))),min(D-1,int(np.ceil(max(az,bz,cz)-.5)))+1):
            for i in range(max(0,int(np.floor(min(ax,bx,cx)-.5))),min(W-1,int(np.ceil(max(ax,bx,cx)-.5)))+1):
                u=((i+.5-ax)*(cz-az)-(j+.5-az)*(cx-ax))/d; v=((bx-ax)*(j+.5-az)-(bz-az)*(i+.5-ax))/d
                if u<-1e-4 or v<-1e-4 or u+v>1.0001: continue
                y=a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v
                if top>0:
                    if y>H[j,i]: H[j,i]=y
                elif y<H[j,i]: H[j,i]=y
def sheet(s):
    from gl import load; from plan import corner; x,z=corner(s); m=60; x0,z0=x-m,z-m; w,d=int((750+2*m)*R),int((600+2*m)*R); out={}
    for k,n,flat in (('TERRAIN(TB)','land',0),('INFRASTRUCTURE(TB)','road',.7),('INFRASTRUCTURE','deck',.7),('BUILDING','roof',.5),('WATERBODY','pool',.7)):
        H=np.full((d,w),-99.,np.float32); L=np.full((d,w),999.,np.float32)
        for f in glob.glob(glob.escape(f'raw/{s}.gltf/{k}')+'/*/*.gltf'):
            if not os.path.exists(f[:-4]+'bin'): continue
            try: parts=load(f)
            except Exception: continue
            for P,U,I,im,c,al in parts: fill(P,I,H,1,x0,z0,R,float(flat)); fill(P,I,L,0,x0,z0,R,float(flat))
        out[n]=H; out[n+'_low']=L
    return x0,z0,out
KEEP=('land','road','deck','roof','pool','roof_low')
if __name__=='__main__':
    os.makedirs('land',exist_ok=True); S=sys.argv[1:]; A={n:np.lib.format.open_memmap(f'land/{n}.npy','w+',np.float32,(D,W)) for n in KEEP}
    for n in KEEP: A[n][:]=999. if n.endswith('_low') else -99.
    with ProcessPoolExecutor(3) as ex:
        for x0,z0,o in ex.map(sheet,S):
            i,j=int((x0-X0)*R),int((z0-Z0)*R)
            for n in KEEP:
                h=o[n]; B=A[n]; d,w=h.shape; a,b,c,e=max(0,j),min(D,j+d),max(0,i),min(W,i+w)
                if a<b and c<e: q=h[a-j:b-j,c-i:e-i]; B[a:b,c:e]=(np.minimum if n.endswith('_low') else np.maximum)(B[a:b,c:e],q)
    # the ground people stand on: a road that lies on the land is the ground there
    g=np.lib.format.open_memmap('land/ground.npy','w+',np.float32,(D,W))
    for r in range(0,D,500):
        L,Q=np.array(A['land'][r:r+500]),np.array(A['road'][r:r+500]); G=np.where((Q>-90)&(Q-L<2.4)&(L>-90),np.maximum(Q,L),L); g[r:r+500]=np.where(G<-90,-5,G)
    for n in ('land','road','deck','roof','pool'): print(n,round(float(np.mean([(A[n][r:r+500]>-90).mean() for r in range(0,D,500)])),3))
