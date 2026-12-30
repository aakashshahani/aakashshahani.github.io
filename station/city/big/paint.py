"""paint.py near|far <cx,cz>...: one square of the city: its shapes unfolded, coloured from the scan, windows measured. Out: baked/<n|f><cx>_<cz>.raw/.png"""
import sys,os,glob,json,time,numpy as np,numba as nb; from PIL import Image
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree; from scipy import ndimage as nd
sys.path.insert(0,'../hk'); from bake import shelf
import scan
X0,Z0=-3500,-3100
SIZE={'near':250.,'far':500.}
def regions(P,I,N,A,cos):
    """triangles that hang together and look roughly the same way"""
    n=len(I); e=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]); e.sort(1); k=e[:,0]*(len(P)+1)+e[:,1]; o=np.argsort(k,kind='stable'); g=np.cumsum(np.r_[0,k[o][1:]!=k[o][:-1]]); of=np.empty(len(k),np.int64); of[o]=g; first=np.r_[np.flatnonzero(np.r_[True,g[1:]!=g[:-1]]),len(k)]
    return grow(of.reshape(3,n),first,(o%n).astype(np.int64),N,np.argsort(-A),cos)
@nb.njit(cache=True)
def grow(of,first,tri,N,order,cos):
    n=len(order); lab=np.full(n,-1,np.int64); c=0; st=np.zeros(n+8,np.int64)
    for s in order:
        if lab[s]>=0: continue
        lab[s]=c; q=0; m=1; st[0]=s
        while q<m:
            t=st[q]; q+=1
            for k in range(3):
                e=of[k,t]
                for i in range(first[e],first[e+1]):
                    r=tri[i]
                    if lab[r]<0 and N[r,0]*N[s,0]+N[r,1]*N[s,1]+N[r,2]*N[s,2]>cos: lab[r]=c; st[m]=r; m+=1
        c+=1
    return lab,c
@nb.njit(cache=True)
def texels(tri,uv,P,N,W,H,pos,nor,hit):
    """places in the world of the dots of one unfolded piece. uv in dots"""
    for t in range(len(tri)):
        a,b,c=uv[tri[t,0]],uv[tri[t,1]],uv[tri[t,2]]; d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(d)<1e-7: continue
        for y in range(max(0,int(np.floor(min(a[1],b[1],c[1])-.5))),min(H-1,int(np.ceil(max(a[1],b[1],c[1])-.5)))+1):
            for x in range(max(0,int(np.floor(min(a[0],b[0],c[0])-.5))),min(W-1,int(np.ceil(max(a[0],b[0],c[0])-.5)))+1):
                u=((x+.5-a[0])*(c[1]-a[1])-(y+.5-a[1])*(c[0]-a[0]))/d; v=((b[0]-a[0])*(y+.5-a[1])-(b[1]-a[1])*(x+.5-a[0]))/d
                if min(u,v,1-u-v)<-.03: 
                    if min(u,v,1-u-v)<-.6 or hit[y,x]: continue
                    hit[y,x]=1
                else: hit[y,x]=2
                for k in range(3): pos[y,x,k]=P[tri[t,0],k]*(1-u-v)+P[tri[t,1],k]*u+P[tri[t,2],k]*v; nor[y,x,k]=N[t,k]
def period(r,lo,hi,step):
    """the step at which a wavy line repeats, how surely, and where its darkest place is"""
    n=len(r); r=r-nd.uniform_filter1d(r,max(3,int(9/step))); e=(r*r).mean()
    if n*step<hi*1.6 or e<1e-9: return 0,0,0
    f=np.fft.rfft(r*np.hanning(n),4*n); a=np.fft.irfft(np.abs(f)**2)[:n]; a/=a[0]+1e-12; w=np.maximum(1-np.arange(n)/n,.15); a=a/w; P=np.arange(lo,hi,.02); s=np.zeros(len(P)); m=0
    for k in (1,2,3,4,6,8):
        x=P*k/step; ok=x<n*.72
        if ok.all(): s+=np.interp(x,np.arange(n),a); m+=1
    if not m: return 0,0,0
    s/=m; i=int(np.argmax(s)); p=P[i]; x=(np.arange(n)+.5)*step; c=(r*np.exp(2j*np.pi*x/p)).sum(); return p,float(s[i]),float(((np.angle(c)+np.pi)/(2*np.pi)*p)%p) # where it is darkest
def cell(kind,cx,cz,shapes,land,verbose=False):
    t0=time.time(); S=SIZE[kind]; near=kind=='near'; G,elev=land; C=[]; V=[]; Tr=[]; nv=0
    for P,I,k,name in shapes:
        if k==2: # the road on the ground is painted on the ground
            m=P[I].mean(1); i=np.clip((m[:,0]-X0).astype(int),0,G.shape[1]-1); j=np.clip((m[:,2]-Z0).astype(int),0,G.shape[0]-1); I=I[m[:,1]-G[j,i]>1.2]
        if not len(I): continue
        n=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); a=np.linalg.norm(n,axis=1)/2; I=I[a>1e-3]; n=n[a>1e-3]; a=a[a>1e-3]
        if not len(I): continue
        # crumbs: loose bits and whatever is smaller than a door
        g=coo_matrix((np.ones(len(I)*2,np.int8),(np.r_[I[:,0],I[:,1]],np.r_[I[:,1],I[:,2]])),(len(P),len(P))); _,l=connected_components(g,False); l=l[I[:,0]]; big=np.bincount(l,a); keep=big[l]>(9 if near else 40); I,n,a=I[keep],n[keep],a[keep]
        if not len(I): continue
        n/=a[:,None]*2; lab,c=regions(P,I,n,a,.86 if near else .80); dice=int(sum(ord(x)*(i+3) for i,x in enumerate(name))%251)
        for q in range(c):
            s=np.flatnonzero(lab==q); T=I[s]; N=n[s]; w=a[s]; m=(N*w[:,None]).sum(0); m/=np.linalg.norm(m)+1e-9; u=np.unique(T); p=P[u]; area=w.sum(); up=abs(m[1])>.72
            if up: # laid along its longest edge
                e=np.concatenate([P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,1]]])[:,[0,2]]; e=e[np.argmax((e**2).sum(1))]; e=e/(np.linalg.norm(e)+1e-9); A=np.array([e[0],0,e[1]]); B=np.array([-e[1],0,e[0]])
            else: h=np.array([m[0],0,m[2]]); h/=np.linalg.norm(h); A=np.array([h[2],0,-h[0]]); B=np.array([0,-1.,0]); m=m if abs(m[1])>.25 else h
            st=np.stack([p@A,p@B],1); lo=st.min(0); sz=st.max(0)-lo; tall=sz[1]>40 and not up
            d=(.8 if up else 1.25 if tall else 1.6) if near else (.45 if up else .6)
            if k==2: d*=.6
            small=area<(5 if near else 25); pw=[2,2] if small else [int(np.clip(np.ceil(v*d),1,2040)) for v in sz]
            mp=np.full(len(P),-1); mp[u]=np.arange(len(u)); C.append(dict(pw=pw,small=small,up=up,n=m,k=k,dice=dice,lo=lo,sz=np.maximum(sz,1e-3),T=mp[T],P=p,N=N,st=(st-lo),area=area,name=name)); V.append(p); Tr.append(mp[T]+nv); nv+=len(u)
    if not C: return None
    w=np.array([c['pw'][0] for c in C])+2; h=np.array([c['pw'][1] for c in C])+2; o=np.lexsort((-w,-h)); tot=int((w*h).sum()); PW=1024 if tot<1.6e6 and w.max()<=1024 else 2048
    x,y,q=shelf(w[o].astype(np.int64),h[o].astype(np.int64),PW)
    big=1<<14; x,y,q=stack(w[o].astype(np.int64),h[o].astype(np.int64),PW); X=np.empty_like(x); Y=np.empty_like(y); X[o]=x; Y[o]=y; PH=int(np.ceil((Y+h).max()/64)*64)
    pos=np.zeros((PH,PW,3)); nor=np.zeros((PH,PW,3)); hit=np.zeros((PH,PW),np.uint8); own=np.full((PH,PW),-1,np.int32)
    for i,c in enumerate(C):
        a,b=X[i]+1,Y[i]+1; W,H=c['pw']; uv=c['st']/c['sz']*np.array([W,H]); texels(c['T'].astype(np.int64),uv,c['P'],c['N'],W,H,pos[b:b+H,a:a+W],nor[b:b+H,a:a+W],hit[b:b+H,a:a+W]); own[b-1:b+H+1,a-1:a+W+1]=i
    x0,z0=cx*S,cz*S; lo=np.min([v.min(0) for v in V],0)-4; hi=np.max([v.max(0) for v in V],0)+4; lo=np.maximum(lo,[x0-260,-99,z0-260]); hi=np.minimum(hi,[x0+S+260,999,z0+S+260])
    if near: pts,col,nn=scan.points(lo[0],lo[2],hi[0],hi[2],7.)
    else: pts,col,nn=scan.points(lo[0],lo[2],hi[0],hi[2],1.6)
    m=hit>0; Q=pos[m]; QN=nor[m]; img=np.zeros((PH,PW,3),np.float32); got=np.zeros((PH,PW),bool)
    if len(pts):
        tree=cKDTree(pts,leafsize=24,balanced_tree=False,compact_nodes=False); d,j=tree.query(Q,k=8,eps=.4,distance_upper_bound=5. if near else 8.); bad=~np.isfinite(d); j[bad]=0
        dot=np.abs((nn[j]/127.*QN[:,None]).sum(2)); w=np.where(bad|(dot<.35),0,1/(d+ (.12 if near else .5))**(3 if near else 1.5)); s=w.sum(1); ok=s>0; c=(col[j]*w[...,None]).sum(1)/np.maximum(s,1e-9)[:,None]; img[m]=c; got[m]=ok
    # what the scan does not show takes the colour of the rest of that piece, or of the house
    lum=img@np.array([.3,.59,.11]); mean=np.zeros((len(C),3)); cnt=np.bincount(own[got],minlength=len(C)).astype(float)
    for k in range(3): mean[:,k]=np.bincount(own[got],img[...,k][got],minlength=len(C))/np.maximum(cnt,1)
    by={}; 
    for i,c in enumerate(C): v=by.setdefault(c['name'],[0,np.zeros(3)]); v[0]+=cnt[i]; v[1]=v[1]+mean[i]*cnt[i]
    for i,c in enumerate(C):
        if cnt[i]<1: v=by[c['name']]; mean[i]=v[1]/v[0] if v[0]>0 else [120,116,110]
    # the gaps in between: from the nearest dot of the same piece
    for i,c in enumerate(C):
        a,b=X[i],Y[i]; W,H=c['pw']; s=(slice(b,b+H+2),slice(a,a+W+2)); g=got[s]
        if g.all(): continue
        if not g.any(): img[s]=mean[i]; continue
        dd,ix=nd.distance_transform_edt(~g,return_indices=True); r=img[s][ix[0],ix[1]]; f=np.clip((dd-3)/12,0,1)[...,None]; img[s]=r*(1-f)+mean[i]*f
    # windows
    grid=np.zeros((len(C),8)) # floor pitch, floor phase, bay pitch, bay phase, how sure
    if near:
        L=img@np.array([.3,.59,.11])/255; houses={}
        for i,c in enumerate(C):
            if not c['up'] and c['k']==0 and c['area']>60 and c['sz'][1]>9: houses.setdefault(c['name'],[]).append(i)
        for name,ids in houses.items():
            ids.sort(key=lambda i:-C[i]['area']); best=(0,0,0); votes=[]
            for i in ids[:6]:
                c=C[i]; a,b=X[i]+1,Y[i]+1; W,H=c['pw']; g=L[b:b+H,a:a+W]; step=c['sz'][1]/H; g=g[:,:max(4,W)]; p,s,f=period(g.mean(1),2.5,5.2,step)
                if p: votes.append((s*np.sqrt(c['area']),p,s,(c['lo'][1]+f))) # f downwards from the top: B is down
            votes.sort(reverse=True); fl=votes[0] if votes and votes[0][2]>.12 else None
            for i in ids:
                c=C[i]; a,b=X[i]+1,Y[i]+1; W,H=c['pw']; g=L[b:b+H,a:a+W]; step=c['sz'][0]/W; p,s,f=period(g.mean(0),1.8,7.5,step)
                if fl: grid[i,0]=fl[1]; grid[i,1]=fl[3]; grid[i,4]=min(1,fl[2])
                if p and s>.12: grid[i,2]=p; grid[i,3]=f; grid[i,5]=min(1,s)
    out=f'baked/{kind[0]}{cx}_{cz}'; os.makedirs('baked',exist_ok=True); Image.fromarray(np.clip(img,0,255).astype(np.uint8)).save(out+'.png',compress_level=1)
    np.savez(out+'.npz',V=np.concatenate(V).astype(np.float32),vn=np.array([len(v) for v in V]),T=np.concatenate(Tr).astype(np.uint32),tn=np.array([len(t) for t in Tr]),X=X,Y=Y,pw=np.array([c['pw'] for c in C]),st=np.concatenate([c['st'] for c in C]),sz=np.array([c['sz'] for c in C]),lo=np.array([c['lo'] for c in C]),n=np.array([c['n'] for c in C]),up=np.array([c['up'] for c in C]),k=np.array([c['k'] for c in C]),dice=np.array([c['dice'] for c in C]),grid=grid,name=np.array([c['name'] for c in C]),small=np.array([c['small'] for c in C]),page=[PW,PH],mean=mean)
    return f'{kind} {cx},{cz}: {len(shapes)} shapes {len(C)} pieces {sum(len(t) for t in Tr)} triangles, {PW}x{PH} full {tot/PW/PH:.2f}, scan {len(pts)}, seen {got[m].mean():.2f}, floors known {(grid[:,4]>0).sum()} bays {(grid[:,5]>0).sum()}, {time.time()-t0:.0f}s'
@nb.njit(cache=True)
def stack(w,h,page):
    n=len(w); X=np.zeros(n,np.int32); Y=np.zeros(n,np.int32); t=np.zeros(page//2,np.int32)
    for i in range(n):
        cw=(w[i]+1)//2; best=1<<30; bx=0; x=0; lim=len(t)-cw
        while x<=lim:
            m=0; k=0
            for j in range(x,x+cw):
                if t[j]>m: m=t[j]; k=j
            if m<best: best=m; bx=x
            x=max(x+1,k+1) if m>=best else x+1
        t[bx:bx+cw]=best+h[i]; X[i]=bx*2; Y[i]=best
    return X,Y,np.zeros(n,np.int32)
SKIP={'11-SW-4D','11-SW-5C'}
def gather(kind,only=None,files=None):
    """every shape by the square its middle lies in"""
    L=0 if kind=='near' else 1; S=SIZE[kind]; out={}
    for f in files or sorted(glob.glob('shape/*.npz')):
        s=os.path.basename(f)[:-4]
        if s in SKIP: continue
        d=np.load(f); pn=np.cumsum(np.r_[0,d['pn']]); nn=np.cumsum(np.r_[0,d[f'n{L}']]); P,I,c,k,name=d['P'],d[f'I{L}'],d['c'],d['kind'],d['name']
        for q in range(len(k)):
            p=P[pn[q]:pn[q+1]].astype(np.float64)+c[q]; i=I[nn[q]:nn[q+1]].astype(np.int64)
            if not len(i): continue
            u_,i=np.unique(i,return_inverse=True); p=p[u_]; i=i.reshape(-1,3)
            if k[q]==2: # one long road: cut into squares
                m=p[i].mean(1); key=np.stack([np.floor(m[:,0]/S),np.floor(m[:,2]/S)],1).astype(int)
                for u in np.unique(key,axis=0):
                    if only is None or tuple(u) in only: out.setdefault(tuple(int(v) for v in u),[]).append((p,i[(key==u).all(1)],2,str(name[q])))
            else:
                b=(p.min(0)+p.max(0))/2; u=(int(np.floor(b[0]/S)),int(np.floor(b[2]/S)))
                if only is None or u in only: out.setdefault(u,[]).append((p,i,int(k[q]),str(name[q])))
    return out
def ground(): return np.load('land/ground.npy',mmap_mode='r'),None
if __name__=='__main__':
    kind=sys.argv[1]; want=[tuple(int(v) for v in a.split(',')) for a in sys.argv[2:]]; g=ground(); A=gather(kind,want)
    for c in want: print(cell(kind,*c,A.get(c,[]),g),flush=True)
