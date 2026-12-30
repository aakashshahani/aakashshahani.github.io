# tsee.py out.png ex,ey,ez,tx,ty,tz fov n|f cells... : painted squares seen from a spot
import sys,numpy as np,numba as nb; from PIL import Image
@nb.njit(cache=True)
def draw(S,Z,UV,T,im,out,zb):
    H,W=zb.shape; h,w=im.shape[:2]
    for t in range(len(T)):
        i,j,k=T[t]; 
        if Z[i]<.5 or Z[j]<.5 or Z[k]<.5: continue
        a,b,c=S[i],S[j],S[k]; D=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(D)<1e-9: continue
        for y in range(max(0,int(min(a[1],b[1],c[1]))),min(H-1,int(max(a[1],b[1],c[1]))+1)+1):
            for x in range(max(0,int(min(a[0],b[0],c[0]))),min(W-1,int(max(a[0],b[0],c[0]))+1)+1):
                u=((x+.5-a[0])*(c[1]-a[1])-(y+.5-a[1])*(c[0]-a[0]))/D; v=((b[0]-a[0])*(y+.5-a[1])-(b[1]-a[1])*(x+.5-a[0]))/D
                if u<0 or v<0 or u+v>1: continue
                iz=(1-u-v)/Z[i]+u/Z[j]+v/Z[k]; z=1/iz
                if z<zb[y,x]:
                    zb[y,x]=z; p=((1-u-v)*UV[i,0]/Z[i]+u*UV[j,0]/Z[j]+v*UV[k,0]/Z[k])*z; q=((1-u-v)*UV[i,1]/Z[i]+u*UV[j,1]/Z[j]+v*UV[k,1]/Z[k])*z; r=im[min(h-1,max(0,int(q))),min(w-1,max(0,int(p)))]
                    out[y,x,0]=r[0]; out[y,x,1]=r[1]; out[y,x,2]=r[2]
def uvof(d):
    vn=np.repeat(np.arange(len(d['vn'])),d['vn']); return (d['st']/d['sz'][vn])*d['pw'][vn]+np.stack([d['X'],d['Y']],1)[vn]+1
if __name__=='__main__':
    e=[float(v) for v in sys.argv[2].split(',')]; W,H=1500,900; eye=np.array(e[:3]); f=np.array(e[3:])-eye; f/=np.linalg.norm(f); r=np.cross(f,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,f); k=H/2/np.tan(np.radians(float(sys.argv[3])/2)); out=np.full((H,W,3),200,np.uint8); zb=np.full((H,W),1e9)
    for c in sys.argv[4:]:
        d=np.load(f'baked/{c}.npz'); im=np.asarray(Image.open(f'baked/{c}.png')); p=d['V']-eye; z=p@f; m=np.maximum(z,.1); draw(np.stack([W/2+p@r/m*k,H/2-p@u/m*k],1),z,uvof(d),d['T'].astype(np.int64),im,out,zb)
    Image.fromarray(out).save(sys.argv[1])
