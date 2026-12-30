"""ways.py <out>: the middle lines of the roads, on the ground and on bridges, with widths and which way one drives. Needs plan.npz, land.npz"""
import sys,gzip,json,struct,numpy as np,numba as nb; from scipy import ndimage as nd; from scipy.spatial import cKDTree
X0,Z0=-3500,-3100
@nb.njit(cache=True)
def thin(m):
    H,W=m.shape; on=[(j,i) for j in range(1,H-1) for i in range(1,W-1) if m[j,i]]; go=True
    while go:
        go=False
        for step in (0,1):
            dele=[]
            for j,i in on:
                if not m[j,i]: continue
                p=(m[j-1,i],m[j-1,i+1],m[j,i+1],m[j+1,i+1],m[j+1,i],m[j+1,i-1],m[j,i-1],m[j-1,i-1]); b=0; a=0
                for k in range(8):
                    b+=p[k]; a+=(p[k]==0 and p[(k+1)%8]==1)
                if b<2 or b>6 or a!=1: continue
                if step==0 and (p[0]*p[2]*p[4] or p[2]*p[4]*p[6]): continue
                if step==1 and (p[0]*p[2]*p[6] or p[0]*p[4]*p[6]): continue
                dele.append((j,i))
            for j,i in dele: m[j,i]=0; go=True
        on=[q for q in on if m[q[0],q[1]]]
    return m
N8=[(-1,0),(0,1),(1,0),(0,-1),(-1,-1),(-1,1),(1,1),(1,-1)]
def graph(mask):
    """thin lines to edges between crossings"""
    sk=thin(mask.astype(np.uint8).copy())>0; pts=set(map(tuple,np.argwhere(sk))); nb_={p:[(p[0]+a,p[1]+b) for a,b in N8 if (p[0]+a,p[1]+b) in pts] for p in pts}
    # a corner step is no crossing: drop the slanting neighbour where two straight ones lead there
    for p,l in nb_.items(): nb_[p]=[q for q in l if not (q[0]!=p[0] and q[1]!=p[1] and ((q[0],p[1]) in pts or (p[0],q[1]) in pts))]
    node={p for p,l in nb_.items() if len(l)!=2}; E=[]; done=set()
    for p in node:
        for q in nb_[p]:
            if (p,q) in done: continue
            path=[p,q]; a,b=p,q
            while b not in node:
                n=[r for r in nb_[b] if r!=a]
                if not n: break
                a,b=b,n[0]; path.append(b)
            done.add((path[0],path[1])); done.add((path[-1],path[-2])); E.append(path)
    return E
def smooth(p,k=5):
    q=p.astype(float).copy()
    for _ in range(k): q[1:-1]=(q[:-2]+2*q[1:-1]+q[2:])/4
    return q
def rdp(p,e):
    if len(p)<3: return [0,len(p)-1]
    a,b=p[0],p[-1]; d=b-a; l=np.hypot(*d[:2]); v=p-a; h=np.abs(v[:,0]*d[1]-v[:,1]*d[0])/l if l>1e-6 else np.hypot(v[:,0],v[:,1]); i=int(h.argmax())
    if h[i]<e: return [0,len(p)-1]
    return rdp(p[:i+1],e)[:-1]+[i+j for j in rdp(p[i:],e)]
if __name__=='__main__':
    out=sys.argv[1]; d=np.load('plan.npz'); L={n:np.load(f'land/{n}.npy') for n in ('road','roof')}; G,road,sea=d['G'],d['road'],d['sea']; R=L['road']; up=(R>-90)&(R-G>=1.0)&~((L['roof']>R+1)); up=nd.binary_opening(nd.binary_closing(up,iterations=2),iterations=1); E=[]
    for kind,m in ((0,road),(1,up)):
        lab,n=nd.label(m); size=np.bincount(lab.ravel()); size[0]=0; m=size[lab]>400; wide=nd.distance_transform_edt(m); c=m[::2,::2]; hy=np.where(m,R if kind else np.where(R>-90,R,G),np.nan)
        for path in graph(c):
            p=np.array(path)*2.+.5; j,i=p[:,0].astype(int),p[:,1].astype(int); w=wide[j,i]; l=len(p)*2
            if l<18: 
                if l<6: pass
            y=hy[j,i]; ok=~np.isnan(y); y=np.interp(np.arange(len(y)),np.flatnonzero(ok),y[ok]) if ok.any() else G[j,i]; q=smooth(np.stack([p[:,1]+X0,p[:,0]+Z0,nd.uniform_filter1d(y,7),w],1)); E.append((kind,q))
    print(len(E),'raw edges'); ends=[]; 
    # crossings closer than ten metres are one
    P=np.array([e[1][k,:3] for e in E for k in (0,-1)]); T=cKDTree(P*[1,1,3]); par=list(range(len(P)))
    def find(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for a,b in T.query_pairs(10.): par[find(a)]=find(b)
    root=np.array([find(a) for a in range(len(P))]); ids,inv=np.unique(root,return_inverse=True); C=np.stack([np.bincount(inv,P[:,k])/np.bincount(inv) for k in range(3)],1)
    # edges: short dead ends go, then again
    A=[(inv[2*k],inv[2*k+1],E[k]) for k in range(len(E))]; A=[(a,b,e) for a,b,e in A if a!=b or len(e[1])>25]
    for _ in range(3):
        deg=np.bincount([x for a,b,_e in A for x in (a,b)],minlength=len(C)); A=[(a,b,e) for a,b,e in A if not ((deg[a]==1 or deg[b]==1) and len(e[1])*2<34)]
    any_=road|up; O=[]; km=0
    for a,b,(kind,q) in A:
        q=q.copy(); q[0,:3]=C[a]; q[-1,:3]=C[b]; q=q[rdp(q,.7)]
        t=np.diff(q[:,:2],axis=0); ln=np.hypot(t[:,0],t[:,1]); s=np.r_[0,np.cumsum(ln)]; km+=s[-1]/1000
        if s[-1]<4: continue
        # another carriageway beside it, and on which side
        k=np.linspace(0,s[-1],max(3,int(s[-1]/6))); x=np.interp(k,s,q[:,0]); z=np.interp(k,s,q[:,1]); w=np.interp(k,s,q[:,3]); dx,dz=np.gradient(x),np.gradient(z); l=np.hypot(dx,dz)+1e-9; dx/=l; dz/=l; side=[]
        for sg in (1,-1):
            hit=np.zeros(len(k),bool)
            for o in (2.5,4,6,8,10): i=np.clip((x-dz*sg*(w+o)-X0).astype(int),0,6999); j=np.clip((z+dx*sg*(w+o)-Z0).astype(int),0,6099); hit|=any_[j,i]
            side.append(hit.mean())
        hw=float(np.median(w)); way=0 # both ways
        if max(side)>.6 and abs(side[0]-side[1])>.3: way=1 if side[0]>side[1] else 2 # the others on the right hand: x east, z south, right of (dx,dz) is (-dz,dx)
        elif hw<3.1: way=1 if (a*7+b)%2 else 2
        O.append((int(a),int(b),way,kind,min(255,int(hw*10)),q))
    used=np.unique([x for e in O for x in e[:2]]); re={int(u):n for n,u in enumerate(used)}; pts=[(re[e[0]],re[e[1]]) for e in O]; b=struct.pack('<III',len(used),len(O),sum(len(e[5]) for e in O)); b+=b''.join(struct.pack('<HHBBBB',re[e[0]],re[e[1]],e[2],e[3],e[4],len(e[5])) for e in O if len(e[5])<256); assert all(len(e[5])<256 for e in O)
    V=np.concatenate([e[5] for e in O]); v=np.stack([(V[:,0]-X0)*8,(V[:,1]-Z0)*8,(V[:,2]+10)*50]).round().clip(0,65535).astype(np.int32); dlt=np.diff(v,axis=1,prepend=0).astype(np.uint16); b+=np.stack([dlt&255,dlt>>8]).astype(np.uint8).tobytes(); z=gzip.compress(b,9); open(f'{out}/ways.gz','wb').write(z); print(len(used),'crossings',len(O),'edges',len(V),'points',round(km),'km',round(len(z)/1e6,3),'MB'); print('ways',np.bincount([e[2] for e in O]),'bridges',sum(e[3] for e in O))
    from PIL import Image,ImageDraw
    im=Image.fromarray((road[::2,::2]*70+up[::2,::2]*110).astype(np.uint8)).convert('RGB'); g=ImageDraw.Draw(im)
    for e in O: g.line([((x-X0)/2,(z_-Z0)/2) for x,z_ in e[5][:,:2]],fill=[(255,220,0),(0,255,120),(255,80,255)][e[2]],width=1)
    im.save('ways.png')
