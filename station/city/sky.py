"""sky.py <name> <dots per metre at 1 km> <cell> <sheet:level>... : the far city. Only what can be seen from the harbour front, the water and
the air above them is kept; its pictures are packed as sharp as they will ever be looked at."""
import sys,os,re,glob,json,struct,io,time,numpy as np,numba as nb
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
from bake import shelf,charts
E0,N0=835700.,817300.
# --- satellite coordinates to the Hong Kong 1980 grid
def geo(X):
    a,f=6378137.,1/298.257223563; e2=f*(2-f); x,y,z=X.T; p=np.hypot(x,y); lat=np.arctan2(z,p*(1-e2))
    for _ in range(6): n=a/np.sqrt(1-e2*np.sin(lat)**2); h=p/np.cos(lat)-n; lat=np.arctan2(z,p*(1-e2*n/(n+h)))
    return lat,np.arctan2(y,x),h
def hk80(lat,lon):
    lat=lat+np.radians(5.5/3600); lon=lon-np.radians(8.8/3600); a,f=6378388.,1/297.; e2=f*(2-f); A0,A2,A4=1-e2/4-3*e2*e2/64,.375*(e2+e2*e2/4),15/256*e2*e2; M=lambda q:a*(A0*q-A2*np.sin(2*q)+A4*np.sin(4*q))
    p0=np.radians(22+18/60+43.68/3600); l0=np.radians(114+10/60+42.80/3600); d=(lon-l0); s,c=np.sin(lat),np.cos(lat); nu=a/np.sqrt(1-e2*s*s); rho=a*(1-e2)/(1-e2*s*s)**1.5; psi=nu/rho; t=s/c
    N=819069.80+M(lat)-M(p0)+nu*s*c*d*d/2; E=836694.05+nu*d*c+nu*d**3/6*c**3*(psi-t*t); return E,N
def b3dm(f):
    b=open(f,'rb').read(); fj,fb,bj,bb=struct.unpack('<4I',b[12:28]); g=b[28+fj+fb+bj+bb:]; n=struct.unpack('<I',g[12:16])[0]; j=json.loads(g[20:20+n]); B=g[20+n+8:]; out=[]
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; T={5126:np.float32,5123:np.uint16,5125:np.uint32}[a['componentType']]; w={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; return np.frombuffer(B,T,a['count']*w,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,w)
    for m in j['meshes']:
        for p in m['primitives']:
            if 'baseColorTexture' not in j['materials'][p['material']].get('pbrMetallicRoughness',{}): continue
            v=j['bufferViews'][j['images'][j['textures'][j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]; o=v.get('byteOffset',0)
            out.append((acc(p['attributes']['POSITION']).astype(np.float64),acc(p['attributes']['TEXCOORD_0']).astype(np.float64),acc(p['indices']).reshape(-1,3).astype(np.int64),B[o:o+v['byteLength']]))
    return out
def one(f):
    if os.path.exists(f[:-5]+'.geo'): # see undraco.mjs
        b=open(f[:-5]+'.geo','rb').read(); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); o=4+n; r=[]
        for k,q in enumerate(h['prims']):
            P=np.frombuffer(b,np.float32,q['nv']*3,o).reshape(-1,3).astype(np.float64); o+=q['nv']*12; U=np.frombuffer(b,np.float32,q['nv']*2,o).reshape(-1,2).astype(np.float64); o+=q['nv']*8; I=np.frombuffer(b,np.uint32,q['nt']*3,o).reshape(-1,3).astype(np.int64); o+=q['nt']*12
            la,lo,y=geo(P+np.array(h['c'])); E,N=hk80(la,lo); r.append((np.stack([E-E0,y-H0,N0-N],1),U,I,open(f'{f[:-5]}_{k}.png','rb').read()))
        return r
    T=json.load(open(os.path.dirname(f)+'/tileset.json'))['root']['transform']; r=[]
    for P,U,I,im in b3dm(f):
        la,lo,h=geo(P+np.array(T[12:15])); E,N=hk80(la,lo); r.append((np.stack([E-E0,h-H0,N0-N],1),U,I,im))
    return r
DOT=float(os.environ.get('DOT','1')); CELL=float(os.environ.get('CELL','500'))
H0=float(os.environ.get('H0','0'))
@nb.njit(cache=True,parallel=True)
def seen(P,I,eyes,az,n,vis,F):
    """which triangles are the nearest along any line of sight. Each eye turns right round: az dots, equal steps up"""
    for e in nb.prange(len(eyes)):
        ex,ey,ez=eyes[e]; W=az; H=n; Z=np.full((H,W),1e9,np.float32); K=np.full((H,W),-1,np.int32); k=W/6.283185307
        for t in range(len(I)):
            u=np.zeros(3); v=np.zeros(3); d=np.zeros(3)
            for q in range(3):
                x=P[I[t,q],0]-ex; y=P[I[t,q],1]-ey; z=P[I[t,q],2]-ez; r=(x*x+z*z)**.5; u[q]=np.arctan2(x,-z)*k+W/2; v[q]=H*.42-y/max(r,1.)*k; d[q]=r
            if abs(u[0]-u[1])>W/2 or abs(u[0]-u[2])>W/2: continue
            if d.min()<F: continue
            D=(u[1]-u[0])*(v[2]-v[0])-(v[1]-v[0])*(u[2]-u[0]); x0=int(np.floor(u.min())); x1=int(np.ceil(u.max())); y0=int(np.floor(v.min())); y1=int(np.ceil(v.max()))
            for yy in range(max(0,y0),min(H-1,y1)+1):
                for xx in range(max(0,x0),min(W-1,x1)+1):
                    px=xx+.5;py=yy+.5
                    if abs(D)>1e-9:
                        a=((px-u[0])*(v[2]-v[0])-(py-v[0])*(u[2]-u[0]))/D; b=((u[1]-u[0])*(py-v[0])-(v[1]-v[0])*(px-u[0]))/D
                        if a<-.02 or b<-.02 or a+b>1.02: continue
                        z=d[0]+(d[1]-d[0])*a+(d[2]-d[0])*b
                    else: continue
                    if z<Z[yy,xx]: Z[yy,xx]=z; K[yy,xx]=t
        for yy in range(H):
            for xx in range(W):
                if K[yy,xx]>=0: vis[K[yy,xx]]=1
EYES=np.array([[-170,6.2,150],[-60,6,175],[90,6,160],[250,6,172],[380,6,140],[430,6,40],[-250,6,60],[-120,60,260],[200,90,330],[-100,14,500],[150,14,800],[-400,30,700],[600,30,500],[0,160,420],[-60,6,10],[130,6,-10],[300,6,-30],[-215,6,-60],[-68,6,-60],[88,6,-60],[-130,110,-20],[250,140,20]],float)
if os.environ.get('EYES'): EYES=np.array(json.loads(os.environ['EYES']),float)
def pack(a):
    key,R,name=a; t0=time.time(); PAGE=2048; C=[]; V=[]; UV=[]; T=[]; nv=0
    for P,U,I,im,near in R:
        s=Image.open(io.BytesIO(im)).convert('RGB'); sz=s.size; c=charts(P,U,I); o=np.argsort(c,kind='stable'); I=I[o]; c=c[o]; st=np.flatnonzero(np.r_[True,c[1:]!=c[:-1]]); en=np.r_[st[1:],len(I)]
        for a_,b_ in zip(st,en):
            t=I[a_:b_]; u=np.unique(t); w=U[u]; lo=np.clip(w.min(0),0,1); hi=np.clip(w.max(0),0,1); box=(hi-lo)*sz; e1=P[t[:,1]]-P[t[:,0]]; e2=P[t[:,2]]-P[t[:,0]]; ar=np.linalg.norm(np.cross(e1,e2),axis=1).sum()/2; f1=U[t[:,1]]-U[t[:,0]]; f2=U[t[:,2]]-U[t[:,0]]; tx=np.abs(f1[:,0]*f2[:,1]-f1[:,1]*f2[:,0]).sum()/2*sz[0]*sz[1]
            d=np.sqrt(tx/ar) if ar>0 and tx>0 else 1; dist=max(near[t].min(),120.); g=DOT*1000/dist; sc=min(1.,g/d); pw=[int(np.clip(np.ceil(q*sc),1,PAGE-4)) for q in box]
            m=np.full(len(P),-1); m[u]=np.arange(len(u))+nv; C.append((s,lo,hi,pw[0],pw[1])); V.append(P[u]); UV.append((w-lo)/np.maximum(hi-lo,1e-9)); T.append(m[t]); nv+=len(u)
    G=1; w=np.array([c[3] for c in C])+2; h=np.array([c[4] for c in C])+2; o=np.lexsort((-w,-h)); x,y,q=shelf(w[o].astype(np.int64),h[o].astype(np.int64),PAGE); X=np.empty_like(x);Y=np.empty_like(y);Q=np.empty_like(q);X[o]=x;Y[o]=y;Q[o]=q; n=Q.max()+1; pg=[np.zeros((PAGE,PAGE,3),np.uint8) for _ in range(n)]; top=np.zeros(n,int)
    for i,(s,lo,hi,pw,ph) in enumerate(C):
        W,H=s.size; bx=(lo[0]*W,lo[1]*H,max(hi[0]*W,lo[0]*W+.5),max(hi[1]*H,lo[1]*H+.5)); bx=(min(bx[0],W-.5),min(bx[1],H-.5),min(bx[2],W),min(bx[3],H)); r=np.asarray(s.resize((pw,ph),Image.BOX if bx[2]-bx[0]>pw*1.5 else Image.BILINEAR,box=bx)); r=np.pad(r,((1,1),(1,1),(0,0)),'edge'); pg[Q[i]][Y[i]:Y[i]+ph+2,X[i]:X[i]+pw+2]=r; top[Q[i]]=max(top[Q[i]],Y[i]+ph+2)
    Hs=np.array([next(v for v in(256,512,1024,2048) if v>=k) for k in top]); out=f'baked/{name}/{key[0]}_{key[1]}'
    for i,p in enumerate(pg): Image.fromarray(p[:Hs[i]]).save(f'{out}_{i}.png',compress_level=1)
    ch=np.concatenate([np.full(len(v),i) for i,v in enumerate(V)]); uv=np.concatenate(UV); uv=np.stack([(X[ch]+1+uv[:,0]*np.array([c[3] for c in C])[ch])/PAGE,(Y[ch]+1+uv[:,1]*np.array([c[4] for c in C])[ch])/Hs[Q[ch]]],1)
    pq=np.concatenate([np.full(len(t),Q[i]) for i,t in enumerate(T)]); T=np.concatenate(T); o=np.argsort(pq,kind='stable'); T=T[o]; pq=pq[o]; po=np.concatenate(V).astype(np.float32); kd=np.zeros((len(po),4),np.uint8); kd[:,0]=8; kd[:,1]=(np.floor(po[:,0]/40)*7+np.floor(po[:,2]/40)*13).astype(np.int64)&255
    head=dict(cx=key[0],cz=key[1],nv=len(po),nt=len(T),pages=[int((pq==i).sum()) for i in range(n)],h=[int(v) for v in Hs],cell=CELL)
    with open(f'{out}.raw','wb') as g: e=json.dumps(head).encode(); e+=b' '*(-len(e)%4); g.write(np.uint32(len(e)).tobytes()+e+po.tobytes()+uv.astype(np.float32).tobytes()+kd.tobytes()+T.astype(np.uint32).tobytes())
    return key,len(T),n
if __name__=='__main__':
    name=sys.argv[1]; t=time.time(); fs=[]
    for a in sys.argv[4:]: s,L=a.split(':'); fs+=glob.glob(f'raw/{s}.tiles/*/*_L{L}_*.b3dm')+glob.glob(f'raw/{s}.tiles/*/*_L{L}.b3dm')
    with ProcessPoolExecutor(6) as ex: R=[r for q in ex.map(one,fs,chunksize=16) for r in q]
    print(len(fs),'files',sum(len(r[2]) for r in R),'triangles',round(time.time()-t),'s',flush=True)
    if os.environ.get('CLIP'): # leave out what the streets already have
        zc=float(os.environ['CLIP']); R=[(P,U,I[P[I][:,:,2].mean(1)<zc],im) for P,U,I,im in R]; R=[r for r in R if len(r[2])]
    if os.environ.get('HOLE'): # the same, for a box: x0, z0, x1, z1
        x0,z0,x1,z1=map(float,os.environ['HOLE'].split(','))
        def off_(P,I): c=P[I].mean(1); return ~((c[:,0]>x0)&(c[:,0]<x1)&(c[:,2]>z0)&(c[:,2]<z1))
        R=[(P,U,I[off_(P,I)],im) for P,U,I,im in R]; R=[r for r in R if len(r[2])]
    if os.environ.get('OPEN'): # on the hill itself: what stands right under the terrace, and whatever would grow into its view, is left out
        o=np.mean(EYES,0); fall=float(os.environ['OPEN'])
        def clear(P,I): c=P[I].mean(1); t=P[I][:,:,1].max(1); d=np.hypot(c[:,0]-o[0],c[:,2]-o[2]); return (d>300)|((d>75)&(t<o[1]-d*fall))
        R=[(P,U,I[clear(P,I)],im) for P,U,I,im in R]; R=[r for r in R if len(r[2])]
    R=[(P,U,I[P[I][:,:,1].max(1)>2.6],im) for P,U,I,im in R]; R=[r for r in R if len(r[2])] # the scan's own sea
    k=len(R); R=[r for r in R if np.isfinite(r[0]).all() and np.isfinite(r[1]).all()]; print('left out as broken',k-len(R),flush=True)
    off=np.cumsum([0]+[len(r[0]) for r in R]); P=np.concatenate([r[0] for r in R]); I=np.concatenate([r[2]+off[i] for i,r in enumerate(R)]); lo,hi=P.min(0),P.max(0); print('box',lo.round(1),hi.round(1),flush=True)
    if len(sys.argv)>3 and sys.argv[2]=='box':
        y=P[:,1]; h,e=np.histogram(y,bins=np.arange(-20,30,.25)); k=np.argsort(-h)[:5]; print([(round(e[i],2),int(h[i])) for i in k]); sys.exit()
    DOT=float(sys.argv[2]); CELL=float(sys.argv[3])
    az,n=(7200,2300); vis=np.zeros(len(I),np.uint8); t=time.time(); nb.set_num_threads(8); eyes=EYES
    for i in range(0,len(eyes),8): seen(P,I,eyes[i:i+8],az,n,vis,float(os.environ.get('SKIP','0')))
    print('seen',int(vis.sum()),'of',len(vis),round(time.time()-t),'s',flush=True)
    os.makedirs(f'baked/{name}',exist_ok=True); [os.remove(f) for f in glob.glob(f'baked/{name}/*')]
    cells={}; s=0
    for r in R:
        v=vis[s:s+len(r[2])]>0; s+=len(r[2])
        if not v.any(): continue
        J=r[2][v]; c=r[0].mean(0); near=np.min([np.linalg.norm(r[0]-e,axis=1) for e in EYES],0); cells.setdefault((int(np.floor(c[0]/CELL)),int(np.floor(c[2]/CELL))),[]).append((r[0],r[1],J,r[3],near))
    os.environ['DOT']=str(DOT); os.environ['CELL']=str(CELL)
    with ProcessPoolExecutor(int(os.environ.get('HANDS','6'))) as ex: out=list(ex.map(pack,[(k,v,name) for k,v in cells.items()]))
    print(len(out),'cells',sum(o[1] for o in out),'triangles',sum(o[2] for o in out),'pages',round(time.time()-t),'s')
