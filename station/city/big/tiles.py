"""tiles.py <x0> <z0> <x1> <z1> <out>: the ground one walks and drives on, everywhere, in squares of 256 metres (the numbers count squares; the whole map is -14 -13 14 12).
Every square is cut from one field worked out for the whole box, so neighbours fit to the last dot. Run in the folder with raw/, shape/, land/, pic.npy
and plan.npz, `python -I` with this folder on the path. What a file holds is told in src/station/city/land-tile.ts, which reads it."""
import sys,os,glob,zlib,gzip,json,struct,time,numpy as np; from scipy import ndimage as nd
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.getcwd()]
from gl import load; from land import fill; from paint import gather; import maps; from maps import X0,Z0; from plan import corner
N=256; S=2; M=64; RIM=24; CH=512 # a square's side, dots to a metre, what is worked out beyond each chunk, dots of its neighbours each square brings along
FRONT=(-560,-99,592,260) # here the harbour front has a ground of its own
SHEETS=sorted(os.path.basename(p)[:-5] for p in glob.glob('raw/*.gltf'))
near_=lambda X,Z,W,D:[s for s in SHEETS if (lambda c:c[0]<X+W+30 and c[0]+780>X and c[1]<Z+D+30 and c[1]+630>Z)(corner(s))]
def cut(a,X,Z,W,D,k=1,none=0):
    """a piece of a map of everything; past its edge there is `none`"""
    o=np.full((D*k,W*k)+a.shape[2:],none,a.dtype); x,z=(X-X0)*k,(Z-Z0)*k; a0,b0,a1,b1=max(0,z),max(0,x),min(a.shape[0],z+D*k),min(a.shape[1],x+W*k)
    if a0<a1 and b0<b1: o[a0-z:a1-z,b0-x:b1-x]=a[a0:a1,b0:b1]
    return o
twice=lambda a:np.repeat(np.repeat(a,2,0),2,1); one=lambda a:a.reshape(a.shape[0]//2,2,a.shape[1]//2,2)
def shapes(kind,flat,X,Z,W,D,sheets,low=False):
    H=np.full((D*S,W*S),999. if low else -99.,np.float32)
    for s in sheets:
        for f in glob.glob(glob.escape(f'raw/{s}.gltf/{kind}')+'/*/*.gltf'):
            if not os.path.exists(f[:-4]+'bin'): continue
            for q in load(f):
                P,I=q[0],q[2]
                if P[:,0].max()<X or P[:,0].min()>X+W or P[:,2].max()<Z or P[:,2].min()>Z+D: continue
                fill(P,I,H,0 if low else 1,float(X),float(Z),float(S),float(flat))
    return H
def front(X,Z,W,D):
    """the harbour front's own heights, where it has them"""
    b=np.frombuffer(gzip.open(os.path.join(HERE,'../../../public/city/walk.gz')).read(),np.uint8); w,d=3072,2304; a=np.cumsum((b[:w*d].astype(np.uint16)|(b[w*d:].astype(np.uint16)<<8)).reshape(d,w),1,dtype=np.uint16)&0x7fff
    F=np.full((D*S,W*S),np.nan,np.float32); x,z=(X+560)*2,(Z+760)*2; a0,b0,a1,b1=max(0,z),max(0,x),min(d,z+D*S),min(w,x+W*S)
    if a0<a1 and b0<b1: F[a0-z:a1-z,b0-x:b1-x]=a[a0:a1,b0:b1]/200.-5
    zz,xx=np.ogrid[0:D*S,0:W*S]; xx=xx/S+X; zz=zz/S+Z; F[~((xx>FRONT[0])&(xx<FRONT[2])&(zz>FRONT[1])&(zz<FRONT[3])&(F>1.8))]=np.nan; return F
def network(X,Z,W,D,wide=6.5,only=None):
    """where the Transport Department has a road above the ground or on it: the map itself draws the middle of a flyover as a bridge, not as a road"""
    from PIL import Image,ImageDraw
    im=Image.new('1',(W*S,D*S)); g=ImageDraw.Draw(im)
    for _,_,up,_,p in ROADS:
        if (up>=0 if only is None else up==only) and max(q[0] for q in p)>X and min(q[0] for q in p)<X+W and max(q[1] for q in p)>Z and min(q[1] for q in p)<Z+D: g.line([((x-X)*S,(z-Z)*S) for x,z in p],fill=1,width=int(wide*2*S)); [g.ellipse([(x-X-wide)*S,(z-Z-wide)*S,(x-X+wide)*S,(z-Z+wide)*S],fill=1) for x,z in p]
    return np.array(im)
def beneath():
    """Streets under a bridge over which the map lays its ground as if the bridge were a hill: how high they are, from where they come out on either side.
    Every metre of every street is a knot on a string; those under a bridge hang between those in the open."""
    from scipy.sparse import coo_matrix,identity; from scipy.sparse.linalg import splu; from scipy.sparse.csgraph import connected_components
    high=np.zeros(GROUND.shape,bool); P=[]; E=[]; n=0; ends=[]
    def every(p):
        p=np.array(p,float); l=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; k=np.r_[True,np.diff(l)>1e-6]; p,l=p[k],l[k]; s=np.linspace(0,l[-1],max(2,int(l[-1])+1)); return np.c_[np.interp(s,l,p[:,0]),np.interp(s,l,p[:,1])]
    at=lambda q:(np.clip((q[:,1]-Z0).astype(int),0,GROUND.shape[0]-1),np.clip((q[:,0]-X0).astype(int),0,GROUND.shape[1]-1))
    for _,_,up,_,p in ROADS:
        if up>=1: high[at(every(p))]=True
        elif up==0: q=every(p); P.append(q); E.append(np.c_[np.arange(n,n+len(q)-1),np.arange(n+1,n+len(q))]); ends+=[n,n+len(q)-1]; n+=len(q)
    high=nd.distance_transform_edt(~high)<9; P=np.concatenate(P); E=np.concatenate(E); from scipy.spatial import cKDTree; ends=np.array(ends); E=np.r_[E,ends[cKDTree(P[ends]).query_pairs(1.,output_type='ndarray')]]
    h=np.array(nd.median_filter(np.array(GROUND),3)[at(P)],float); h[(P[:,0]<X0)|(P[:,1]<Z0)|(P[:,0]>=X0+GROUND.shape[1])|(P[:,1]>=Z0+GROUND.shape[0])]=5; hid=high[at(P)]; A=coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(len(P),)*2).tocsr(); A=A+A.T; u=np.nonzero(hid)[0]; o=np.nonzero(~hid)[0]; a=A[u]; free=np.asarray(a.sum(1)).ravel()
    m=splu((coo_matrix((free+1e-6,(np.arange(len(u)),)*2),shape=(len(u),)*2).tocsc()-a[:,u].tocsc())).solve(a[:,o]@h[o]+1e-6*h[u]); part=connected_components(a[:,u])[1]; most=np.full(part.max()+1,-99.); np.maximum.at(most,part,h[u]-m); low=most[part]>2.2; return np.c_[P[u][low],m[low]].astype(np.float32),high
def kept(a):
    """a chunk's numbers go to a file: the whole map takes a quarter of an hour, and a run that breaks off need not begin again"""
    f=f'chunks/{a[0]}_{a[1]}.npz'
    if not os.path.exists(f): r=chunk(a); np.savez(f+'.tmp.npz',**({f'a{k}':v for k,v in enumerate(r[1:])} if r else {})); os.replace(f+'.tmp.npz',f)
    return a
def chunk(a):
    X,Z,W,D=a[0]-M,a[1]-M,CH+2*M,CH+2*M; sheets=near_(X,Z,W,D); plan=np.load('plan.npz',mmap_mode='r'); sea=cut(PLAN['sea'],X,Z,W,D,1,True)
    if sea[M:-M,M:-M].all(): return None
    wood=cut(PLAN['wood'],X,Z,W,D); can=cut(PLAN['can'],X,Z,W,D)/np.float32(8)
    box=(X,Z,W,D,sheets); L,R=shapes('TERRAIN(TB)',0,*box),shapes('INFRASTRUCTURE(TB)',.7,*box); roof,low=shapes('BUILDING',.5,*box),shapes('BUILDING',.5,*box,True); deck=shapes('INFRASTRUCTURE',.7,*box)
    R=np.where((R<-90)&(deck>-90)&network(X,Z,W,D),deck,R); hole=L<-90; wet=twice(sea)
    if hole.all(): L[:]=-5
    else: L=L[tuple(nd.distance_transform_edt(hole,return_distances=False,return_indices=True))]
    q=UNDER[(UNDER[:,0]>X)&(UNDER[:,0]<X+W)&(UNDER[:,1]>Z)&(UNDER[:,1]<Z+D)]; low_=np.zeros(L.shape,bool)
    if len(q):
        seed=np.full(L.shape,np.nan,np.float32); seed[((q[:,1]-Z)*S).astype(int),((q[:,0]-X)*S).astype(int)]=q[:,2]; far,i=nd.distance_transform_edt(np.isnan(seed),return_indices=True); low_=(far<11*S)&twice(cut(HIGH,X,Z,W,D)); h=nd.gaussian_filter(seed[tuple(i)],3.); low_&=L>h+1.2; R=np.where(low_,np.maximum(R,L),R); L=np.where(low_,h,L)
    G=np.where((R>-90)&(R-L<2.4),np.maximum(R,L),L); G=np.where(wet,-3,G)
    # the scan's own surfaces step by centimetres where two of them meet: evened out, but never across a wall's foot
    m=nd.median_filter(G,5); G=np.where(np.abs(m-G)<.6,m,G); s=nd.gaussian_filter(G,1.6); G=np.where(np.abs(s-G)<.25,s,G).astype(np.float32)
    # humps on a road, where the map lays the skin of a ramp or a stair over it: a road's own slope is as wide as the road
    flat=nd.grey_opening(nd.gaussian_filter(G,1.),(61,61)); flat=nd.gaussian_filter(flat,6.); hump=(G-flat>.3)&(G-flat<3.2)&~wet&(nd.gaussian_filter(np.where(wet,flat,G),20.)<40); hump=nd.gaussian_filter(nd.binary_dilation(hump,iterations=3).astype(np.float32),2.); w=np.clip(hump*2,0,1); G=(G*(1-w)+np.minimum(G,flat)*w).astype(np.float32)
    F=front(X,Z,W,D); has=~np.isnan(F)
    if has.any():
        far,i=nd.distance_transform_edt(~has,return_indices=True); off=np.where(has,np.clip(F-G,-1,1),0); off=nd.gaussian_filter(off,4.)/np.maximum(nd.gaussian_filter(has.astype(np.float32),4.),.05); k=np.clip(1-far/60.,0,1); k=k*k*(3-2*k); G=np.where(has,F,np.where(wet,G,G+off[tuple(i)]*k)).astype(np.float32)
    # slits between two sheets of road, a metre deep: filled
    c=nd.grey_closing(G,(9,9)); G=np.where((c-G>.2)&(c-G<1.8)&(R>-90),c,G).astype(np.float32); s=nd.gaussian_filter(G,1.2); G=np.where(np.abs(s-G)<.25,s,G).astype(np.float32); street=(R>-90)&(R-G<1.)&(low-G>3.6)
    # walls as they are drawn from close by
    bits=np.zeros((D*S,W*S),np.uint8); big=cut(GROUND,X,Z,W,D,1,-5.); m=one(low_).any((1,3)); big[m]=one(G).mean((1,3))[m]
    for s in sheets:
        if not os.path.exists(f'shape/{s}.npz'): continue
        for v in gather('near',files=[f'shape/{s}.npz']).values():
            for P,I,k,name in v:
                if P[:,0].max()+0<X or P[:,0].min()>X+W or P[:,2].max()<Z or P[:,2].min()>Z+D: continue
                P=P.copy(); P[:,0]+=X0-X; P[:,2]+=Z0-Z; maps.walls(P,I,big,bits,2.)
    B=bits>0; house=(roof>-90)&(low-G<2.2); B|=house|(G<1.7)|wet; lab,n=nd.label(B); size=np.bincount(lab.ravel()); B&=size[lab]>=6
    # closed woods on a slope, as the big map draws them: the tops of the trees, and nobody walks there
    gy,gx=np.gradient(nd.gaussian_filter(one(G).mean((1,3)),4.)); hill=nd.gaussian_filter((np.hypot(gx,gy)>.22).astype(np.float32),12.)>.4; wood&=hill; wood=nd.binary_opening(wood,iterations=2); inside=np.clip(nd.distance_transform_edt(wood)/8,0,1); up=nd.gaussian_filter(np.where(can>0,can,6.),2.)*inside
    B|=twice(wood)
    road=(R>-90)&(R-G<1.)&~house&~wet; road=nd.binary_opening(nd.binary_closing(road,iterations=2),iterations=2); lab,n=nd.label(~road); size=np.bincount(lab.ravel()); road|=size[lab]<40
    road|=network(X,Z,W,D,4.5,0)&(R-G>2.5)&~house&~wet # the street under a bridge: nothing says how wide it is
    # the upper floor: roads on bridges. From where the ramp stands clear of the land up to the other end, a little into both
    over=(R>-90)&(R-G>1.)&~(roof>R+.5)&~wet|((R>-90)&(R>4)&wet); over=nd.binary_opening(nd.binary_closing(over,iterations=2),iterations=3); lab,n=nd.label(over); size=np.bincount(lab.ravel()); size[0]=0; over=size[lab]>240
    # a piece of the bridge that the map gives as ground, between two that it does not: the ground is what lies around, and it a bridge
    e=np.pad(over,24); e=(nd.distance_transform_edt(~e)<24); e=(nd.distance_transform_edt(e)>=24)[24:-24,24:-24]; gap=e&~over&twice(cut(HIGH,X,Z,W,D))&(R>-90)&(np.abs(R-G)<1.1); gap=nd.binary_opening(gap,iterations=2); gap=nd.binary_dilation(gap,iterations=3)&~over&(R>-90)&(np.abs(R-G)<1.1)
    if gap.any(): i=nd.distance_transform_edt(nd.binary_dilation(gap,iterations=2),return_distances=False,return_indices=True); g=G[tuple(i)]; gap&=R-g>1.6; G=np.where(gap,g,G); over|=gap; road&=~gap
    # down each ramp to where it leaves the ground: a bridge that began a metre up could not be driven on to
    over|=nd.binary_dilation(over,iterations=120,mask=nd.binary_opening((R>-90)&(R-G>.15)&~(roof>R+.5)&~wet,iterations=2)|over)
    reach=nd.binary_dilation(over,iterations=8)&(R>-90)&(np.abs(R-G)<1.1); U=np.where(over|reach,np.where(R>-90,R,nd.grey_closing(R,(5,5))),-99); U=np.where(U>-90,U,-99)
    # the foot of a ramp's side: a step nobody takes. Stairs are not as steep
    step=nd.maximum_filter(G,3)-nd.minimum_filter(G,3)>1.1; B|=step&~wet
    under=roof-G>2.2; B2=under&~street; top=np.maximum(np.maximum(roof,np.where(deck-G>2.5,deck,-99)),G); H=one(top).max((1,3)); g1=one(G).mean((1,3))+up
    c=slice(M*S,-M*S); q=slice(M,-M); pic=cut(PIC,X,Z,W,D,2).astype(np.float32); green=np.clip((pic[...,1]/np.maximum(np.maximum(pic[...,0],pic[...,2]*1.06),1)-1.02)*9,0,1)*(~road)*(~house); green=nd.gaussian_filter(nd.median_filter(green,5),2.)>.5
    v=one(U); n=(v>-90).sum((1,3)); u1=np.where(n>=2,np.where(v>-90,v,0).sum((1,3))/np.maximum(n,1),-99)
    flags=B*1+B2*2+road*4+green*8+twice(wood)*16+(deck-G>2.5)*32
    return a,flags[c,c].astype(np.uint8),np.round((g1[q,q]+5)*100).clip(0,65535).astype(np.uint16),np.round((H-g1)[q,q].clip(0)*4).clip(0,65535).astype(np.uint16),np.where(u1>-90,np.round((u1+5)*100),0)[q,q].clip(0,65535).astype(np.uint16),can[q,q].astype(np.float32)
PLAN={}; PIC=GROUND=ROADS=UNDER=HIGH=None
def begin():
    global PIC,GROUND,ROADS,UNDER,HIGH
    ROADS=json.load(open('network.json'))['roads']
    d=np.load('plan.npz'); PLAN.update({k:d[k] for k in ('sea','wood','can')}); PIC=np.load('pic.npy',mmap_mode='r'); GROUND=np.load('land/ground.npy',mmap_mode='r'); UNDER,HIGH=(np.load(f'beneath{k}.npy',mmap_mode='r') for k in '01')
def med(a):
    """what is left when each dot is guessed from the three before it"""
    a=a.astype(np.int32); l=np.pad(a,((0,0),(1,0)))[:,:-1]; u=np.pad(a,((1,0),(0,0)))[:-1]; c=np.pad(a,((1,0),(1,0)))[:-1,:-1]; return a-np.where(c>=np.maximum(l,u),np.minimum(l,u),np.where(c<=np.minimum(l,u),np.maximum(l,u),l+u-c))
def pieces(shape,rim,size=1024):
    """over a map in pieces: what to read, with a rim, where the answer is in that, and where it goes"""
    for j in range(0,shape[0],size):
        for i in range(0,shape[1],size): a,b=max(0,j-rim),max(0,i-rim); yield np.s_[a:j+size+rim,b:i+size+rim],np.s_[j-a:j-a+size,i-b:i-b+size],np.s_[j:j+size,i:i+size]
def near(m,most):
    """how far to the nearest dot that is not, up to `most`"""
    o=np.empty(m.shape,np.float16)
    for a,b,c in pieces(m.shape,most+1): o[c]=np.minimum(nd.distance_transform_edt(m[a]),most)[b] if m[a].any() and not m[a].all() else most*m[c]
    return o
def much(lab,n):
    s=np.zeros(n+1,np.int64)
    for j in range(0,len(lab),512): s+=np.bincount(lab[j:j+512].ravel(),minlength=n+1)
    return s
def deep(a): r=((med(a)+32768)&65535)-32768; r=np.where(r<0,-2*r-1,2*r).astype(np.uint32); assert r.max()<65536; return (r&255).astype(np.uint8).tobytes()+(r>>8).astype(np.uint8).tobytes()
def bits(b): p=np.packbits(b,axis=1,bitorder='little'); p[1:]^=p[:-1].copy(); return p.tobytes()
def main(tx0,tz0,tx1,tz1,out):
    global ROADS,GROUND
    ROADS=json.load(open('network.json'))['roads']; GROUND=np.load('land/ground.npy',mmap_mode='r')
    for k,a in enumerate(beneath()): np.save(f'beneath{k}.npy',a) # once, for everybody
    del a
    from concurrent.futures import ProcessPoolExecutor; os.makedirs('chunks',exist_ok=True)
    t=time.time(); X,Z,W,D=tx0*N,tz0*N,(tx1-tx0)*N,(tz1-tz0)*N; begin(); os.makedirs(out,exist_ok=True); say=lambda *a:print(*a,round(time.time()-t),'s',flush=True)
    F=np.ones((D*S,W*S),np.uint8); G=np.full((D,W),200,np.uint16); H=np.zeros((D,W),np.uint16); U=np.zeros((D,W),np.uint16); can=np.zeros((D,W),np.float32); spots=[(x,z) for z in range(Z,Z+D,CH) for x in range(X,X+W,CH)]
    with ProcessPoolExecutor(3,initializer=begin) as ex:
        for (x,z) in ex.map(kept,spots):
            q=np.load(f'chunks/{x}_{z}.npz')
            if not q.files: continue
            f,g,h,u,c=[q[f'a{k}'] for k in range(5)]; i,j=x-X,z-Z; p,q=min(CH,D-j),min(CH,W-i); F[j*S:(j+p)*S,i*S:(i+q)*S]=f[:p*S,:q*S]
            for A,a in ((G,g),(H,h),(U,u),(can,c)): A[j:j+p,i:i+q]=a[:p,:q]
    say('worked out')
    # rooms behind an open door: under a roof, and out of reach for somebody two metres wide
    B=(F&1)>0; lab,n=nd.label(~nd.binary_dilation(B,iterations=2)); size=much(lab,n); size[0]=0; out_=(size>20000)[lab]; del lab; out_=nd.binary_dilation(out_,iterations=3)&~B; r=(F&2)>0; B|=r&(~out_|(near(r,10)>9)); del out_,r
    # whatever is cut off from every street is shut, but not a square or a yard of some size
    lab,n=nd.label(~B); size=much(lab,n); size[0]=0; B=(size<4*400)[lab]; print('open:',[int(v)//4 for v in sorted(size,reverse=True)[:8]],'square metres'); del lab; say('reached')
    land=G>680
    # light in the streets: shop windows along the foot of the houses, and lamps
    four=lambda m:(m[::2,::2],m[1::2,::2],m[::2,1::2],m[1::2,1::2]); half=lambda bit:sum(((q&bit)>0).astype(np.uint8) for q in four(F))>2; some=lambda m:np.logical_or.reduce(four(m)); wood1=half(16); solid=some(B)&(H>10)&~wood1; solid=nd.binary_closing(solid,iterations=2); road1=half(4); rng=np.random.default_rng(5)
    rd=near(~road1,40); ld=near(land,40); dist=near(~solid,40); clear=near(~some(B),9); over=some((F&32)>0); lamps=[]; grid={}
    def put(mask,gap,kind,room):
        cand=np.argwhere(mask&land&(clear>1.)&~over); cand=cand[np.argsort((cand[:,1]+cand[:,0])+rng.uniform(0,2,len(cand)),kind='stable')]
        for z,x in cand.tolist():
            q=(z//30,x//30); near_=[p for i in(-1,0,1) for j in(-1,0,1) for p in grid.get((q[0]+i,q[1]+j),())]
            if any((z-c[0])**2+(x-c[1])**2<(gap if c[2]==kind else room)**2 for c in near_): continue
            grid.setdefault(q,[]).append((z,x,kind)); lamps.append((x,z,kind))
    put((rd>.9)&(rd<2.1)&(dist>1.),25,0,10); put((ld>1.2)&(ld<2.6)&(dist>4)&(rd>9),22,1,14); put((dist>7)&(rd>7)&(ld>7)&~wood1,30,1,20); say(len(lamps),'lamps')
    hue=np.array([[1,.55,.25],[1,.72,.45],[.95,.9,.85],[.6,.85,1],[1,.35,.4],[.55,1,.8]]); pick=rng.choice(6,4093,p=[.34,.26,.16,.1,.08,.06]); amp=rng.uniform(.0,1.,4093)**1.5; lam=np.zeros((D,W),np.float32); light=np.zeros((D//2,W//2,3),np.uint8)
    for x,z,k in lamps: lam[z,x]=1.9 if k==0 else 1.15
    for j in range(0,D,CH):
        for i in range(0,W,CH):
            a,b=max(0,j-M),max(0,i-M); s=np.s_[a:min(D,j+CH+M),b:min(W,i+CH+M)]; so=solid[s]; zz,xx=np.mgrid[s]; seg=(((xx+X+7168)//9)*7919+((zz+Z+7168)//9)*104729)%4093; edge=so&~nd.binary_erosion(so,border_value=1); src=(edge*amp[seg]*np.where(rd[s]<9,1.,.35))[...,None]*hue[pick[seg]]; l=np.zeros(so.shape+(3,))
            for sg,k in ((1.6,5.),(4.,12.),(10.,20.)): l+=np.stack([nd.gaussian_filter(src[...,c],sg) for c in range(3)],-1)*k*.55; l+=(nd.gaussian_filter(lam[s],sg)*k*7.)[...,None]*np.array([1,.68,.36])
            l*=(~nd.binary_erosion(so,iterations=2)).astype(float)[...,None]; q=l.reshape(l.shape[0]//2,2,l.shape[1]//2,2,3).mean((1,3)); q=np.round(np.clip(np.sqrt(q/3.2),0,1)*63).astype(np.uint8); p,o=(j-a)//2,(i-b)//2; r=light[j//2:(j+CH)//2,i//2:(i+CH)//2]; r[:]=q[p:p+r.shape[0],o:o+r.shape[1]]
    say('lit')
    # trees that stand by themselves
    c=nd.gaussian_filter(can,1.2); pk=(c==nd.maximum_filter(c,7))&(c>2.6)&land&~nd.binary_erosion(road1,iterations=2)&~solid&~wood1; T=[]; grid={}
    for z,x in sorted(np.argwhere(pk).tolist(),key=lambda a:-c[a[0],a[1]]):
        h=float(can[max(0,z-1):z+2,max(0,x-1):x+2].max()); r=min(5.,max(1.6,h*.42)); q=(z//12,x//12)
        if any((x-a)**2+(z-b)**2<(1.1*(r+e)*.72)**2 for i in(-1,0,1) for j in(-1,0,1) for a,b,e in grid.get((q[0]+i,q[1]+j),())): continue
        grid.setdefault(q,[]).append((x,z,r)); T.append((x,z,h,r))
    say(len(T),'trees'); of=lambda l:[[p for p in l if p[0]//N==i and p[1]//N==j] for j in range(D//N) for i in range(W//N)]; lamps,T=of(sorted(lamps,key=lambda a:(a[1],a[0]))),of(sorted(T,key=lambda a:(a[1],a[0])))
    del rd,ld,dist,clear,over,lam,can,c,pk; names=[]; total=0; R_=np.arange(-RIM,N*S+RIM)
    for j in range(D//N):
        for i in range(W//N):
            s=np.s_[j*N:j*N+N,i*N:i*N+N]
            if not land[s].any(): continue
            f=F[np.clip(R_+j*N*S,0,D*S-1)][:,np.clip(R_+i*N*S,0,W*S-1)]; road,lawn,wood=[(f&q)>0 for q in (4,8,16)]; l,t_=lamps[j*(W//N)+i],T[j*(W//N)+i]; u=U[s]; k=(1 if u.any() else 0)|(2 if wood.any() else 0)
            b=struct.pack('<4sHHB3x',b'HKT1',len(l),len(t_),k)+deep(G[s])+deep(H[s])+bits(B[j*N*S:(j*N+N)*S,i*N*S:(i*N+N)*S])+bits(road)+bits(lawn)+b''.join((med(light[j*N//2:(j*N+N)//2,i*N//2:(i*N+N)//2,c])&255).astype(np.uint8).tobytes() for c in range(3))
            if k&1: b+=deep(u)
            if k&2: b+=bits(wood)
            b+=np.array([(x%N,z%N,q) for x,z,q in l],np.uint8).tobytes()+np.array([(x%N,z%N,min(255,round(h*8)),round(e*40)) for x,z,h,e in t_],np.uint8).tobytes(); y=gzip.compress(b,9,mtime=0); n=f'{tx0+i}_{tz0+j}'; open(f'{out}/{n}.gz','wb').write(y); names.append(n); total+=len(y)
    json.dump(names,open(f'{out}/index.json','w'),separators=(',',':')); say(len(names),'squares',round(total/1e6,2),'MB, the largest',max(os.path.getsize(f'{out}/{n}.gz') for n in names)//1000,'KB')
    from PIL import Image
    f=F[::2,::2]; v=np.dstack([np.clip(G*.09-5,0,255).astype(np.uint8),np.where(B[::2,::2],200,60).astype(np.uint8),(f&4)*63]); v[(f&8)>0]=(60,140,60); v[U>0]=(255,120,255); v[(f&16)>0]=(20,70,20); Image.fromarray(v).save(out.rstrip('/')+'_look.png'); Image.fromarray(light*4).save(out.rstrip('/')+'_light.png')
if __name__=='__main__': main(*map(int,sys.argv[1:5]),sys.argv[5])
