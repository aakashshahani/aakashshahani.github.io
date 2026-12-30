"""maps.py <out>: what the page has to know about the ground everywhere: heights (4 m), roofs (4 m), roads and shore as distances (2 m), walls (half a metre, one bit), trees, the ground's picture. Needs land.npz, shape/, orth/"""
import sys,os,glob,gzip,json,struct,subprocess,numpy as np,numba as nb; from scipy import ndimage as nd; from PIL import Image
from paint import ground,gather,X0,Z0,SKIP
W,D=7000,6100
def put(out,name,a):
    """rows kept as steps from one dot to the next, low bytes first"""
    a=np.asarray(a)
    if a.dtype==np.uint16: d=np.diff(a.astype(np.int32),axis=1,prepend=0).astype(np.int16).astype(np.uint16); b=np.stack([d&255,d>>8]).astype(np.uint8).tobytes()
    else: b=np.diff(a.astype(np.int16),axis=-1,prepend=0).astype(np.uint8).tobytes()
    z=gzip.compress(b,9); open(f'{out}/{name}','wb').write(z); print(name,a.shape,round(len(z)/1e6,2),'MB',flush=True)
@nb.njit(cache=True)
def walls(P,I,G,bits,R):
    H,Wd=bits.shape
    for t in range(len(I)):
        a,b,c=P[I[t,0]],P[I[t,1]],P[I[t,2]]; y0=min(a[1],b[1],c[1]); y1=max(a[1],b[1],c[1]); mx=(a[0]+b[0]+c[0])/3; mz=(a[2]+b[2]+c[2])/3; i=int(mx-X0); j=int(mz-Z0)
        if i<0 or j<0 or i>=G.shape[1] or j>=G.shape[0]: continue
        if y0>G[j,i]+12: continue
        l=max(((b-a)**2).sum()**.5,((c-a)**2).sum()**.5,((c-b)**2).sum()**.5); n=int(l/.24)+1
        # rows of dots over the triangle, a quarter of a metre apart
        for u in range(n+1):
            p=a+(b-a)*(u/n); q=a+(c-a)*(u/n); m=int((((q-p)**2).sum())**.5/.24)+1; v0=0; v1=m; up=G[j,i]+(10. if l<60 else 60.); dy=q[1]-p[1]
            # only the lowest metres count: the rest of a tall wall is passed over
            if abs(dy)<1e-6:
                if p[1]>up: continue
            elif dy>0: v1=min(m,int((up-p[1])/dy*m)+1)
            else: v0=max(0,int((up-p[1])/dy*m))
            ax,ay,az=p[0],p[1],p[2]; ex,ey,ez=(q[0]-ax)/m,dy/m,(q[2]-az)/m
            for v in range(v0,v1+1):
                rx=ax+ex*v; ry=ay+ey*v; rz=az+ez*v; x=int((rx-X0)*R); z=int((rz-Z0)*R)
                if x<0 or z<0 or x>=Wd or z>=H: continue
                g=G[min(G.shape[0]-1,int(rz-Z0)),min(G.shape[1]-1,int(rx-X0))]
                if ry>g+.35 and ry<g+2.0: bits[z,x]=1
squares=lambda:[f for f in sorted(glob.glob('orth/*.npz')) if 'near' in np.load(f).files]
T=lambda n:np.load(f'land/{n}.npy',mmap_mode='r')
def far(m,k,most):
    """how far each dot is from the edge of m, inside more than nothing, strip by strip"""
    o=np.zeros((D//2,W//2),np.uint8); H=most+4
    for r in range(0,D,500):
        a,b=max(0,r-H),min(D,r+500+H); q=m[a:b]; e=np.clip((nd.distance_transform_edt(q)-nd.distance_transform_edt(~q))*k+128,0,255)[r-a:r-a+500]; o[r//2:r//2+e.shape[0]//2]=e.reshape(-1,2,W//2,2).mean((1,3)).round()
    return o
def heights(out):
    G=np.array(T('ground')); L,R,roof,deck=T('land'),np.array(T('road')),np.array(T('roof')),T('deck'); sea=G<1.7
    sea=nd.binary_opening(sea,iterations=2); lab,n=nd.label(sea); size=np.bincount(lab.ravel()); size[0]=0; sea=size[lab]>20000; del lab # the harbour, not a pond
    can=np.zeros((D,W),np.uint8)
    for f in squares():
        cx,cz=map(int,os.path.basename(f)[:-4].split('_')); x,z=cx*500-X0,cz*500-Z0; a,b,c,e=max(0,z),min(D,z+500),max(0,x),min(W,x+500)
        if a<b and c<e: can[a:b,c:e]=np.load(f)['can'][a-z:b-z,c-x:e-x]
    deck=np.array(deck); house=np.maximum(roof,np.where(deck-G>2.5,deck,np.float32(-99))); del deck,roof; built=(house>-90)&(house-G>1.5); road=(R>-90)&(R-G<1.0)&~built; road=nd.binary_opening(nd.binary_closing(road,iterations=1),iterations=1); road&=~sea
    # closed woods: the hill as one sees it is their tops; nobody walks there. Where the scan has nothing, a hill nobody has built on is a wood
    seen=np.zeros((D,W),bool)
    for f in squares():
        cx,cz=map(int,os.path.basename(f)[:-4].split('_')); x,z=cx*500-X0,cz*500-Z0; a,b,c,e=max(0,z),min(D,z+500),max(0,x),min(W,x+500)
        if a<b and c<e: q=np.load(f)['near']; seen[a:b,c:e]=nd.zoom(q,500/512,order=0)[a-z:b-z,c-x:e-x]
    wild=~seen&~sea&(G>20); np.save('seen.npy',seen); np.save('wild.npy',wild); can[wild&(can==0)]=int(6.5*8); del seen
    wood=nd.uniform_filter((can>20).astype(np.float32),25)>.72; wood&=~nd.binary_dilation(road,iterations=5)&~nd.binary_dilation(built,iterations=5); wood=nd.binary_opening(wood,iterations=4)
    inside=np.zeros((D,W),np.float32)
    for r in range(0,D,500): a,b=max(0,r-12),min(D,r+512); inside[r:r+500]=np.clip(nd.distance_transform_edt(wood[a:b])/8,0,1)[r-a:r-a+500]
    y=np.where(can>0,can/np.float32(8),np.float32(6)); y=nd.gaussian_filter(y,2.)*inside; del inside; y+=np.where(sea,np.float32(-3),G); f=y.reshape(D//4,4,W//4,4); s=(~sea).reshape(D//4,4,W//4,4)
    # a dot on the shore belongs to the land
    h=np.where(s.any((1,3)),(np.where(s,f,0).sum((1,3))/np.maximum(s.sum((1,3)),1)),-3); put(out,'high.gz',np.round((h+10)*50).clip(0,65535).astype(np.uint16)); del y,f
    top=np.where(built,house,np.float32(-99)); top=np.maximum(top,np.where((R>-90)&(R-G>2),R,np.float32(-99))).reshape(D//4,4,W//4,4).max((1,3)); put(out,'roof.gz',np.round(np.where(top>-90,top+10,0)*4).clip(0,65535).astype(np.uint16)); del house,R
    # metres to the kerb (inside is more than nothing), metres to the shore
    put(out,'road.gz',far(road,12.,12)); put(out,'shore.gz',far(~sea,8.,18)); np.savez_compressed('plan.npz',road=road,sea=sea,built=built,wood=wood,G=G,can=can)
def fences(out):
    # walls, half a metre
    d=np.load('plan.npz'); G=T('ground'); GG=np.array(G); bits=np.zeros((D*2,W*2),np.uint8)
    for f in sorted(glob.glob('shape/*.npz')):
        for v in gather('near',files=[f]).values():
            for P,I,k,name in v: walls(P,I,GG,bits,2.)
    roof,low=T('roof'),T('roof_low'); shut=d['wood']|d['sea']
    for r in range(0,D,500): q=((roof[r:r+500]>-90)&(low[r:r+500]-GG[r:r+500]<2.2))|shut[r:r+500]; bits[r*2:r*2+1000]|=np.repeat(np.repeat(q,2,0),2,1).astype(np.uint8)
    b=np.packbits(bits,axis=1,bitorder='little'); del bits; b[1:]=b[1:]^b[:-1].copy(); z=gzip.compress(b.tobytes(),9); open(f'{out}/wall.gz','wb').write(z); print('wall.gz',round(len(z)/1e6,2),'MB',flush=True)
def trees(out):
    # trees that stand by themselves, along streets and in parks
    d=np.load('plan.npz'); can=d['can']/np.float32(8); c=nd.gaussian_filter(can,1.2); pk=(c==nd.maximum_filter(c,7))&(c>2.6)&~d['wood']&~d['built']&~d['sea']&~nd.binary_erosion(d['road'],iterations=2)&np.load('seen.npy'); j,i=np.nonzero(pk); o=np.argsort(-c[j,i]); T_=[]; grid={}
    for q in o:
        x,z,t=int(i[q]),int(j[q]),float(can[max(0,j[q]-1):j[q]+2,max(0,i[q]-1):i[q]+2].max()); r=min(6,max(1.6,t*.42)); key=(z//6,x//6)
        if any((x-a)**2+(z-b)**2<(1.15*(r+e)*.72)**2 for u in (-1,0,1) for w in (-1,0,1) for a,b,e in grid.get((key[0]+u,key[1]+w),())): continue
        grid.setdefault(key,[]).append((x,z,r)); T_.append((x,z,t))
    T_.sort(key=lambda a:(a[1]//250,a[0]//250,a[1],a[0])); a=np.array(T_); b=np.array([a[:,0],a[:,1],np.round(a[:,2]*100)]).astype(np.uint16); q=np.diff(b.astype(np.int32),axis=1,prepend=0).astype(np.uint16); z=gzip.compress(struct.pack('<I',b.shape[1])+np.stack([q&255,q>>8]).astype(np.uint8).tobytes(),9); open(f'{out}/tree.gz','wb').write(z); print(len(T_),'trees',round(len(z)/1e6,2),'MB',flush=True)
def picture():
    # the ground from high above, one picture
    pic=np.lib.format.open_memmap('pic.npy','w+',np.uint8,(D*2,W*2,3)); pic[:]=(58,66,44)
    for f in squares():
        cx,cz=map(int,os.path.basename(f)[:-4].split('_')); q=np.load(f); x,z=cx*500-X0,cz*500-Z0; im=np.asarray(Image.fromarray(q['im']).resize((1000,1000),Image.BILINEAR)); a,b,c,e=max(0,z),min(D,z+500),max(0,x),min(W,x+500)
        if a<b and c<e: pic[a*2:b*2,c*2:e*2]=im[(a-z)*2:(b-z)*2,(c-x)*2:(e-x)*2]
    wild,seen,d=np.load('wild.npy',mmap_mode='r'),np.load('seen.npy',mmap_mode='r'),np.load('plan.npz'); road,sea=d['road'],d['sea']; d_={k:d[k] for k in ('G','built')}; r_=np.random.default_rng(3)
    for r in range(0,D,500):
        a=max(0,r-20); w=nd.gaussian_filter(wild[a:r+520].astype(np.float32),6)[r-a:r-a+500]; w=np.where(wild[r:r+500],np.maximum(w,.5),w); w=np.repeat(np.repeat(w,2,0),2,1)[...,None]; n=nd.gaussian_filter(r_.random(w.shape[:2],np.float32),5)[...,None]; n=(n-n.mean())/n.std(); g=np.array([50,62,34],np.float32)*(1+.16*n); p=pic[r*2:r*2+1000]*(1-w)+g*w
        # slopes where nobody builds are overgrown, also where the scan's own colours are too dark to say so
        G=np.asarray(d_['G'][a:r+520]); gy,gx=np.gradient(nd.gaussian_filter(G,2.)); st=nd.gaussian_filter(((np.hypot(gx,gy)>.3)&~d_['built'][a:r+520]&~road[a:r+520]&~sea[a:r+520]).astype(np.float32),4)[r-a:r-a+500]; st=np.repeat(np.repeat(np.clip(st*1.6-.3,0,1),2,0),2,1)[...,None]; dull=np.clip((1.12-p[...,1:2]/np.maximum(p[...,0:1],1))*8,0,1); p=p*(1-.85*st*dull)+g*1.15*.85*st*dull
        bare=~seen[r:r+500]&~wild[r:r+500]&~sea[r:r+500]; bare=np.repeat(np.repeat(bare,2,0),2,1)[...,None]; p=np.where(bare,.35*p+.65*np.array([104,101,96]),p); pic[r*2:r*2+1000]=p.clip(0,255)
    out=np.zeros((3584,4096,3),np.uint8); im=Image.fromarray(np.asarray(pic[::2,::2])//4+np.asarray(pic[1::2,::2])//4+np.asarray(pic[::2,1::2])//4+np.asarray(pic[1::2,1::2])//4); im.resize((4096,3584),Image.LANCZOS).save('ground_far.png',compress_level=1)
if __name__=='__main__':
    out=sys.argv[1]; os.makedirs(out,exist_ok=True); [f() for f in ((picture,) if sys.argv[2:]==['picture'] else (lambda:heights(out),lambda:fences(out),lambda:trees(out),picture))]
