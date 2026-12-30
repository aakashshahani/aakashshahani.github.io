"""The scan as coloured points: scan.points(x0,z0,x1,z1) gives place, colour and direction of the surface about every 0.35 m. The list of which file lies where is kept in scan/<sheet>.json"""
import sys,os,glob,io,json,numpy as np,numba as nb; from PIL import Image
sys.path.insert(0,'../hk'); import sky,types
sky.json=types.SimpleNamespace(loads=json.loads,load=lambda f:json.loads(open(f.name,encoding='utf-8-sig').read())) # some lists begin with a mark
from plan import corner
LEVEL={}
def files(s):
    for h in ('.','../hk'):
        for L in (17,16):
            f=glob.glob(f'{h}/raw/{s}.tiles/*/*_L{L}_*.b3dm')+glob.glob(f'{h}/raw/{s}.tiles/*/*_L{L}.b3dm')
            if f: return sorted(f)
    return []
def index(s):
    p=f'scan/{s}.json'
    if os.path.exists(p): return json.load(open(p))
    out=[]
    for f in files(s):
        try: r=[q for q in sky.one(f) if len(q[2]) and np.isfinite(q[0]).all()]
        except Exception as e: print('broken',f,repr(e)[:60]); continue
        if r: lo=np.min([q[0].min(0) for q in r],0); hi=np.max([q[0].max(0) for q in r],0); out.append([f,*[float(v) for v in np.r_[lo,hi].round(1)]])
    os.makedirs('scan',exist_ok=True); json.dump(out,open(p,'w')); return out
@nb.njit(cache=True)
def spread(P,U,I,im,lo,hi,per,seed):
    np.random.seed(seed); H,W=im.shape[:2]; n=0; A=np.zeros(len(I)); N=np.zeros((len(I),3))
    for t in range(len(I)):
        a,b,c=P[I[t,0]],P[I[t,1]],P[I[t,2]]; m=(a+b+c)/3
        if m[0]<lo[0] or m[0]>hi[0] or m[2]<lo[1] or m[2]>hi[1]: continue
        e=b-a; g=c-a; x=e[1]*g[2]-e[2]*g[1]; y=e[2]*g[0]-e[0]*g[2]; z=e[0]*g[1]-e[1]*g[0]; l=(x*x+y*y+z*z)**.5
        if l<1e-6: continue
        N[t]=np.array([x/l,y/l,z/l]); A[t]=l/2*per; n+=int(A[t])+1
    out=np.zeros((n,3),np.float32); col=np.zeros((n,3),np.uint8); nor=np.zeros((n,3),np.int8); k=0
    for t in range(len(I)):
        if A[t]==0: continue
        q=int(A[t])+(1 if np.random.random()<A[t]-int(A[t]) else 0)
        for _ in range(q):
            u=np.random.random(); v=np.random.random()
            if u+v>1: u=1-u; v=1-v
            w=1-u-v; i,j,l=I[t]
            for c in range(3): out[k,c]=P[i,c]*w+P[j,c]*u+P[l,c]*v; nor[k,c]=int(N[t,c]*127)
            x=(U[i,0]*w+U[j,0]*u+U[l,0]*v)*W-.5; y=(U[i,1]*w+U[j,1]*u+U[l,1]*v)*H-.5; X=int(np.floor(x)); Y=int(np.floor(y)); fx=x-X; fy=y-Y
            for c in range(3): col[k,c]=int((im[Y%H,X%W,c]*(1-fx)+im[Y%H,(X+1)%W,c]*fx)*(1-fy)+(im[(Y+1)%H,X%W,c]*(1-fx)+im[(Y+1)%H,(X+1)%W,c]*fx)*fy+.5)
            k+=1
    return out[:k],col[:k],nor[:k]
def each(x0,z0,x1,z1,per=8.):
    """the same, one piece of the scan after the other, so that no more than one is held"""
    S=[s for s in (json.load(open('docs/sheets.json'))) if (lambda a:a[0]-40<x1 and a[0]+790>x0 and a[1]-40<z1 and a[1]+640>z0)(corner(s))]
    for s in S:
        for f,a,_,b,c,_,d in index(s):
            if a<x1 and c>x0 and b<z1 and d>z0:
                try: q=sky.one(f)
                except Exception: continue
                for i,(P,U,I,im) in enumerate(q):
                    if len(I) and np.isfinite(P).all() and np.isfinite(U).all(): yield spread(P,U,I,np.asarray(Image.open(io.BytesIO(im)).convert('RGB')),np.array([x0,z0],float),np.array([x1,z1],float),per,i+7)
def points(x0,z0,x1,z1,per=8.):
    R=list(each(x0,z0,x1,z1,per))
    if not R: return np.zeros((0,3),np.float32),np.zeros((0,3),np.uint8),np.zeros((0,3),np.int8)
    return tuple(np.concatenate([r[i] for r in R]) for i in range(3))
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(3) as x:
        for s,r in zip(sys.argv[1:],x.map(index,sys.argv[1:])): print(s,len(r),flush=True)
