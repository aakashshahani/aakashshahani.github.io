"""shape.py <sheet>...: the buildings and bridges of a sheet, welded and made simpler. Out: shape/<sheet>.npz: P (points), I0, I1 (triangles near and far), start of each shape in them, kind, name"""
import sys,os,glob,struct,subprocess,json,numpy as np
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,'../hk'); from gl import load
KIND={'BUILDING':0,'INFRASTRUCTURE':1,'INFRASTRUCTURE(TB)':2}
def one(a):
    f,k=a
    try: parts=[(P,I) for P,U,I,im,c,al in load(f)]
    except Exception as e: return None
    if not parts: return None
    off=np.cumsum([0]+[len(p[0]) for p in parts]); P=np.concatenate([p[0] for p in parts]); I=np.concatenate([p[1]+off[i] for i,p in enumerate(parts)]); c=np.r_[np.round(P.mean(0)[:1]),0,np.round(P.mean(0)[2:])]; q=P-c
    r=np.round(q/.02).astype(np.int64); _,first,inv=np.unique(r,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); I=inv[I]; q=q[first]; I=I[(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2])]
    s=np.sort(I,1); _,u=np.unique(s,axis=0,return_index=True); I=I[np.sort(u)]
    return os.path.basename(f)[:-5],k,c,q.astype(np.float32),I.astype(np.uint32)
def sheet(s):
    jobs=[(f,KIND[d]) for d in KIND for f in sorted(glob.glob(glob.escape(f'raw/{s}.gltf/{d}')+'/*/*.gltf')) if os.path.exists(f[:-4]+'bin')]
    R=[r for r in map(one,jobs) if r is not None and len(r[4])]
    if not R: print(s,'nothing'); return
    a,b=f'shape/{s}.in',f'shape/{s}.out'
    with open(a,'wb') as g:
        g.write(struct.pack('<I',len(R)))
        for _,_,_,P,I in R: g.write(struct.pack('<II',len(P),len(I))+P.tobytes()+I.tobytes())
    subprocess.run(['node','simp.mjs',a,b,os.environ.get('NEAR','0.9'),'-2.5'],check=True); d=np.fromfile(b,np.uint32); o=0; T=[[],[]]; N=[[],[]]
    for r in R:
        for L in (0,1): n=int(d[o]); T[L].append(d[o+1:o+1+n*3].reshape(-1,3)); N[L].append(n); o+=1+n*3
    os.remove(a); os.remove(b)
    np.savez(f'shape/{s}.npz',P=np.concatenate([r[3] for r in R]),pn=np.array([len(r[3]) for r in R]),c=np.array([r[2] for r in R]),kind=np.array([r[1] for r in R]),name=np.array([r[0] for r in R]),I0=np.concatenate(T[0]),n0=np.array(N[0]),I1=np.concatenate(T[1]),n1=np.array(N[1]))
    k=np.array([r[1] for r in R]); raw=np.array([len(r[4]) for r in R]); print(s,len(R),'shapes; triangles raw/near/far',*[f'{j}: {raw[k==j].sum()}/{np.array(N[0])[k==j].sum()}/{np.array(N[1])[k==j].sum()}' for j in (0,1,2)],flush=True)
if __name__=='__main__':
    os.makedirs('shape',exist_ok=True)
    with ProcessPoolExecutor(3) as x: list(x.map(sheet,sys.argv[1:]))
