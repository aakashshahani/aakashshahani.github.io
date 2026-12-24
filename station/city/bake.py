"""bake.py <sheet>: a sheet of the city as blocks of 125 m, each a mesh with its pictures packed into pages.
Out: baked/<sheet>/<cx>_<cz>.npz (geometry) and <cx>_<cz>_<page>.png"""
import sys,os,glob,numpy as np,numba as nb,time,functools
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from concurrent.futures import ProcessPoolExecutor
from gl import load
Image.MAX_IMAGE_PIXELS=None
CELL=125.; PAGE=2048
KIND={'BUILDING':0,'INFRASTRUCTURE':1,'INFRASTRUCTURE(TB)':1,'GENERIC':2,'TERRAIN(TB)':3,'VEGETATION(TB)':4,'WATERBODY':5}
@functools.lru_cache(3)
def picture(f):
    im=Image.open(f); return im.convert('RGBA' if im.mode in('RGBA','LA','P') else 'RGB')
@nb.njit(cache=True)
def shelf(w,h,page):
    """skyline packing, tallest first: x, y, page of each"""
    n=len(w); X=np.zeros(n,np.int32); Y=np.zeros(n,np.int32); Q=np.zeros(n,np.int32); top=[np.zeros(page//4,np.int32)]
    for i in range(n):
        cw=(w[i]+3)//4; done=False
        for q in range(len(top)):
            t=top[q]; best=1<<30; bx=-1; lim=len(t)-cw
            x=0
            while x<=lim:
                m=0; k=0
                for j in range(x,x+cw):
                    if t[j]>m: m=t[j]; k=j
                if m<best: best=m; bx=x
                if m==0: break
                x=max(x+1,k+1) if m>=best else x+1
            if bx>=0 and best+h[i]<=page:
                t[bx:bx+cw]=best+h[i]; X[i]=bx*4; Y[i]=best; Q[i]=q; done=True; break
        if not done:
            t=np.zeros(page//4,np.int32); t[:cw]=h[i]; top.append(t); Q[i]=len(top)-1
    return X,Y,Q
def target(kind,y0,y1,near):
    if kind==6: return near*1.6
    if kind in(0,7,9): return near*1.0 if y1-y0<30 and y0<22 else near*0.62 if y0<30 else near*0.42
    return near*{8:1,1:0.8,2:0.55,3:0.55,4:0.42,5:0.3}[kind]
def charts(P,U,I):
    """triangles that hang together in the picture"""
    key=np.concatenate([np.round(P*200),np.round(U*8192)],1).astype(np.int64); _,inv=np.unique(key,axis=0,return_inverse=True); J=inv.reshape(-1)[I]; n=inv.max()+1
    g=coo_matrix((np.ones(len(J)*2,np.int8),(np.r_[J[:,0],J[:,1]],np.r_[J[:,1],J[:,2]])),(n,n)); _,l=connected_components(g,False); _,c=np.unique(l[J[:,0]],return_inverse=True); return c.reshape(-1)
def rail(f,p,T):
    """the railings of the viewing deck, which the site draws itself"""
    if 'I354741711103063A0' not in f: return False
    lo,hi=p[:,1].min(),p[:,1].max(); n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); up=np.abs(n[:,1])/(np.linalg.norm(n,axis=1)+1e-9)
    if up.max()<.3: return 9.85<hi<10.35 and lo>8.3
    w=np.linalg.norm(np.ptp(p[:,[0,2]],axis=0)); return lo>9.85 and hi<10.35 and np.linalg.norm(n,axis=1).sum()/2/max(w,.1)<.5
def cell(a):
    sheet,(cx,cz),parts,near=a; t0=time.time(); R=[]; V=[]; UV=[]; K=[]; Tr=[]; nv=0
    for f,kind,sel in parts:
        rnd=(hash(os.path.basename(f))&0xffff)%251
        for q,(P,U,I,im,col,al) in enumerate(load(f)):
            if sel is not None:
                m=(P[I].mean(1)); k=(np.floor(m[:,0]/CELL)==cx)&(np.floor(m[:,2]/CELL)==cz); I=I[k]
            if kind==3: I=I[P[I][:,:,1].max(1)>1.0] # the sea bed
            if not len(I): continue
            A=np.linalg.norm(np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]),axis=1)/2; I=I[A>1e-4]
            if not len(I): continue
            if U is None or im is None or not os.path.exists(im): U=np.zeros((len(P),2)); im=None
            c=charts(P,U,I); o=np.argsort(c,kind='stable'); I=I[o]; c=c[o]; st=np.flatnonzero(np.r_[True,c[1:]!=c[:-1]]); en=np.r_[st[1:],len(I)]
            size=picture(im).size if im else (1,1)
            for s,e in zip(st,en):
                T=I[s:e]; u=np.unique(T); p=P[u]; w=U[u]; lo=w.min(0); hi=w.max(0); area=np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1).sum()/2
                a1=U[T[:,1]]-U[T[:,0]]; a2=U[T[:,2]]-U[T[:,0]]; tex=np.abs(a1[:,0]*a2[:,1]-a1[:,1]*a2[:,0]).sum()/2*size[0]*size[1]
                d=np.sqrt(tex/area) if tex>0 else 0; box=(hi-lo)*size; y0=p[:,1].min(); y1=p[:,1].max(); g=target(kind,y0,y1,near); sc=min(1.,g/d) if d>0 else 1.
                pw=[int(np.clip(np.ceil(b*sc),1,PAGE-8)) for b in box]
                m=np.full(P.shape[0],-1); m[u]=np.arange(len(u))+nv
                R.append((im,lo,hi,pw[0],pw[1],col)); V.append(p); UV.append((w-lo)/np.maximum(hi-lo,1e-9)); K.append(np.tile([10 if rail(f,p,P[T]) else kind,rnd,min(255,len(R)&255),0],(len(u),1))); Tr.append((m[T],len(R)-1)); nv+=len(u)
    if not R: return None
    G=2; w=np.array([r[3] for r in R])+2*G; h=np.array([r[4] for r in R])+2*G; o=np.lexsort((-w,-h)); x,y,q=shelf(w[o].astype(np.int64),h[o].astype(np.int64),PAGE); X=np.empty_like(x); Y=np.empty_like(y); Q=np.empty_like(q); X[o]=x; Y[o]=y; Q[o]=q; np_=Q.max()+1
    pages=[np.zeros((PAGE,PAGE,3),np.uint8) for _ in range(np_)]; full=[np.zeros((PAGE,PAGE),bool) for _ in range(np_)]
    for i in sorted(range(len(R)),key=lambda i:R[i][0] or ''):
        im,lo,hi,pw,ph,col=R[i]
        if im is None: b=np.tile((np.array(col[:3])**(1/2.2)*255).astype(np.uint8),(ph,pw,1))
        else:
            s=picture(im); W,H=s.size; bx=(lo[0]*W,lo[1]*H,hi[0]*W,hi[1]*H)
            if bx[0]>=-1.5 and bx[1]>=-1.5 and bx[2]<=W+1.5 and bx[3]<=H+1.5:
                bx=(np.clip(bx[0],0,W-1),np.clip(bx[1],0,H-1),max(np.clip(bx[2],0,W),np.clip(bx[0],0,W-1)+1),max(np.clip(bx[3],0,H),np.clip(bx[1],0,H-1)+1)); r=s.resize((pw,ph),Image.BOX if (bx[2]-bx[0])>pw*1.5 else Image.BILINEAR,box=tuple(map(float,bx)))
            else: # a small picture repeated over the wall
                k=max(1,int(max((bx[2]-bx[0])/pw,(bx[3]-bx[1])/ph))); s2=np.asarray(s.resize((max(1,W//k),max(1,H//k)),Image.BOX)); hh,ww=s2.shape[:2]; r=s2[np.floor((bx[1]+(np.arange(ph)+.5)/ph*(bx[3]-bx[1]))/H*hh).astype(int)%hh][:,np.floor((bx[0]+(np.arange(pw)+.5)/pw*(bx[2]-bx[0]))/W*ww).astype(int)%ww]
            b=np.asarray(r)[:,:,:3]
        b=np.pad(b,((G,G),(G,G),(0,0)),'edge'); pages[Q[i]][Y[i]:Y[i]+ph+2*G,X[i]:X[i]+pw+2*G]=b; full[Q[i]][Y[i]:Y[i]+ph+2*G,X[i]:X[i]+pw+2*G]=True
    out=f'baked/{sheet}/{cx}_{cz}'
    for i,p in enumerate(pages): p[~full[i]]=p[full[i]].mean(0).astype(np.uint8); used=int(np.flatnonzero(full[i].any(1)).max())+1; H=next(v for v in (256,512,1024,2048) if v>=used); pages[i]=p[:H]; Image.fromarray(p[:H]).save(f'{out}_{i}.png',compress_level=1)
    ch=np.concatenate([np.full(len(p),i) for i,p in enumerate(V)]); uv=np.concatenate(UV); Hs=np.array([p.shape[0] for p in pages])
    uv=np.stack([(X[ch]+G+uv[:,0]*np.array([r[3] for r in R])[ch])/PAGE,(Y[ch]+G+uv[:,1]*np.array([r[4] for r in R])[ch])/Hs[Q[ch]]],1)
    T=np.concatenate([t for t,_ in Tr]); pg=np.concatenate([np.full(len(t),Q[c]) for t,c in Tr])
    kd=np.concatenate(K).astype(np.uint8); po=np.concatenate(V).astype(np.float32); o=np.argsort(pg,kind='stable'); T=T[o]; pg=pg[o]
    import json
    head=dict(cx=cx,cz=cz,nv=len(po),nt=len(T),pages=[int((pg==i).sum()) for i in range(np_)],h=[int(v) for v in Hs])
    with open(f'{out}.raw','wb') as g: e=json.dumps(head).encode(); e+=b' '*(-len(e)%4); g.write(np.uint32(len(e)).tobytes()+e+po.tobytes()+uv.astype(np.float32).tobytes()+kd.tobytes()+T.astype(np.uint32).tobytes())
    return f'{cx}_{cz} charts {len(R)} tris {len(T)} pages {np_} fill {np.mean([f.mean() for f in full]):.2f} {time.time()-t0:.0f}s'
LIT={'B355151718701063A0':6,'B354261731201063A0':9,**{k:7 for k in ['B356061722201063A0', 'B356011726701063A0', 'B356441726001063A0', 'B356651719501063A0', 'B356701722402063A0', 'B356751722601063A0', 'B357271725101063A1', 'B357521725801063A1', 'B357631717201063A1', 'B357691717702063A1', 'B358161715701063A0', 'B358341727001063A0', 'B354191720501063A0', 'B354571717001063A0', 'B354641717801063A0']}}
def plan(sheet,box=None):
    cells={}
    for f in sorted(glob.glob(f'raw/{sheet}.gltf/*/*/*.gltf')):
        c=f.replace('\\','/').split('/'); k=LIT.get(c[3],KIND[c[2]])
        if c[2] not in ('BUILDING','INFRASTRUCTURE') or not os.path.exists(f[:-4]+'bin'): continue
        ps=[p[0] for p in load(f)]
        if not ps: continue
        P=np.concatenate(ps); lo=P.min(0); hi=P.max(0); small=k in(0,6,7,9) or max(hi[0]-lo[0],hi[2]-lo[2])<120
        if small: c=((lo+hi)/2/CELL); cells.setdefault((int(np.floor(c[0])),int(np.floor(c[2]))),[]).append((f,k,None))
        else:
            for x in range(int(np.floor(lo[0]/CELL)),int(np.floor(hi[0]/CELL))+1):
                for z in range(int(np.floor(lo[2]/CELL)),int(np.floor(hi[2]/CELL))+1): cells.setdefault((x,z),[]).append((f,k,1))
    return cells
if __name__=='__main__':
    sheet=sys.argv[1]; near=float(sys.argv[2]) if len(sys.argv)>2 else 22; only=[tuple(map(int,c.split(','))) for c in sys.argv[3:]]
    os.makedirs(f'baked/{sheet}',exist_ok=True); c=plan(sheet); jobs=[(sheet,k,v,near) for k,v in c.items() if not only or k in only]; print(len(jobs),'blocks',flush=True); t=time.time()
    with ProcessPoolExecutor(5) as ex:
        for r in ex.map(cell,jobs):
            if r: print(r,flush=True)
    print('BAKED',sheet,round(time.time()-t),'s')
