"""maps.py <outdir> <sheet>...: pictures of the whole district from above, for walking, shadows and lamplight."""
import sys,glob,os,numpy as np,numba as nb,gzip,json,time
from scipy import ndimage as nd
from gl import load
from bake import KIND
X0,Z0,W,D=-560,-760,1536,1152; S=2 # half a metre to a dot
@nb.njit(cache=True)
def sample(P,I,mode,G,out,step):
    """mode 0: highest point. 1: a floor a step above what is there. 2: whatever stands between knee and head. 3: the lowest deck over the sea"""
    H,Wd=G.shape
    for t in range(len(I)):
        a=P[I[t,0]]; b=P[I[t,1]]; c=P[I[t,2]]; e=b-a; f=c-a; nx=e[1]*f[2]-e[2]*f[1]; ny=e[2]*f[0]-e[0]*f[2]; nz=e[0]*f[1]-e[1]*f[0]; l=(nx*nx+ny*ny+nz*nz)**.5
        if l<1e-9: continue
        up=abs(ny)/l
        if (mode==1 or mode==3) and up<0.72: continue
        n=int(max((e*e).sum()**.5,(f*f).sum()**.5,((c-b)**2).sum()**.5)/step)+1
        if n>4000: n=4000
        for i in range(n+1):
            for j in range(n+1-i):
                u=i/n; v=j/n; x=int((a[0]+e[0]*u+f[0]*v-X0)*S); z=int((a[2]+e[2]*u+f[2]*v-Z0)*S)
                if x<0 or z<0 or x>=Wd or z>=H: continue
                y=a[1]+e[1]*u+f[1]*v
                if mode==0:
                    if y>out[z,x]: out[z,x]=y
                elif mode==1:
                    if y>G[z,x]-0.3 and y<G[z,x]+0.55 and y>out[z,x]: out[z,x]=y
                elif mode==3:
                    if G[z,x]<1.6 and y>2.0 and y<9.0 and (out[z,x]<1.6 or y<out[z,x]): out[z,x]=y
                else:
                    if y>G[z,x]+0.55 and y<G[z,x]+1.75: out[z,x]=1
if __name__=='__main__':
    out=sys.argv[1]; t=time.time(); by={k:[] for k in range(6)}; posts=[]
    for s in sys.argv[2:]:
        for f in sorted(glob.glob(f'raw/{s}.gltf/*/*/*.gltf')):
            k=KIND[f.replace('\\','/').split('/')[2]]
            if os.path.exists(f[:-4]+'bin'): by[k]+=[(p[0],p[2],f) for p in load(f)]
    shape=(D*S,W*S); run=lambda k,mode,G,o,st=0.3:[sample(P,I,mode,G,o,st) for P,I,f in by[k] if 'INFRASTRUCTURE(TB)' not in f]
    G=np.load('H.npy').astype(np.float64); o=G.copy(); [run(k,3,G,o) for k in (1,0)]; G=o
    for _ in range(5): o=G.copy(); [run(k,1,G,o) for k in (1,0)]; G=o
    B=np.zeros(shape,np.uint8); [run(k,2,G,B,0.22) for k in (0,1)]; bld=np.zeros(shape,np.uint8); run(0,2,G,bld,0.22)
    B=nd.binary_dilation(B,iterations=1); # specks smaller than a post do not stop anybody
    lab,n=nd.label(B); size=np.bincount(lab.ravel()); B&=size[lab]>=9; B|=G<1.7
    for x,z,y,h,r in json.load(open(f'{out}/trees.json')):
        if y>0: q=1 if h<9 else 1.4; B[int((z-q/3-Z0)*2):int((z+q/3-Z0)*2)+1,int((x-q/3-X0)*2):int((x+q/3-X0)*2)+1]=True
    # steps too high to climb
    A=G.copy(); [run(k,0,A,A) for k in (0,1)]
    # the viewing deck over the waterfront: he walks on top of it, and up its stairs, not underneath
    zs,xs=slice(int((112-Z0)*2),int((192-Z0)*2)),slice(int((-212-X0)*2),int((-40-X0)*2)); Y=np.load('all_y.npy',mmap_mode='r')[zs.start*2:zs.stop*2,xs.start*2:xs.stop*2].astype(np.float32); q=Y.reshape(Y.shape[0]//2,2,-1,2); lo,hi=q.min((1,3)),q.max((1,3)); mid=q.mean((1,3))
    ok=hi-lo<.62; R=np.zeros(ok.shape,bool); todo=[(int((180-112)*2),int((-160+212)*2))]; R[todo[0]]=True
    while todo:
        z,x=todo.pop()
        for i,j in((0,1),(1,0),(0,-1),(-1,0)):
            u,v=z+i,x+j
            if 0<=u<R.shape[0] and 0<=v<R.shape[1] and ok[u,v] and not R[u,v] and abs(mid[u,v]-mid[z,x])<.5 and mid[u,v]>4.38 and mid[u,v]<10.2: R[u,v]=True; todo.append((u,v))
    pools=nd.binary_opening((mid>4.38)&(mid<5.6),iterations=4); R&=~nd.binary_dilation(pools,iterations=4)
    drop=np.zeros(R.shape,bool)
    for i,j in((0,1),(1,0),(0,-1),(-1,0)): drop|=R&(mid-np.roll(mid,(i,j),(0,1))>.55)
    # what was open underneath is closed now
    g,b=G[zs,xs],B[zs,xs]; b[(mid>6.5)&~R]=True; g[R]=mid[R]; b[R]=False; b[R&drop]=True; G[zs,xs]=g; B[zs,xs]=b; print('deck',int(R.sum())//4,'square metres',round(float(mid[R].max()),2))
    lab,n=nd.label(~B); home=lab[int((146-Z0)*2),int((-168-X0)*2)]; print('reached',round(float((lab==home).mean()*W*D)),'square metres; also',sorted(((int(v)//4) for v in np.bincount(lab.ravel())[1:]),reverse=True)[1:7]); B=lab!=home; bld|=(B&(A-G>2.5)).astype(np.uint8)
    H=A.reshape(D,S,W,S).max((1,3)).astype(np.float32)
    top=np.maximum(H,0); os.makedirs(out,exist_ok=True)
    walk=(np.clip(np.round((G+5)*200),0,32767).astype(np.uint16)|(B.astype(np.uint16)<<15)); d=np.diff(walk.astype(np.int32),axis=1,prepend=0).astype(np.int16).astype(np.uint16); by_=np.stack([d&255,d>>8]).astype(np.uint8)
    open(f'{out}/walk.gz','wb').write(gzip.compress(by_.tobytes(),9)); h=np.round(top*50).astype(np.uint16); d=np.diff(h.astype(np.int32),axis=1,prepend=0).astype(np.int16).astype(np.uint16); open(f'{out}/tall.gz','wb').write(gzip.compress(np.stack([d&255,d>>8]).astype(np.uint8).tobytes(),9))
    # light in the streets: shop fronts along the foot of the buildings, and lamps
    solid=bld.reshape(D,S,W,S).max((1,3))>0; solid=nd.binary_closing(solid,iterations=2); lab,n=nd.label(solid); g1=G.reshape(D,S,W,S).mean((1,3)); land=g1>1.8
    rng=np.random.default_rng(5); hue=np.array([[1,.55,.25],[1,.72,.45],[.95,.9,.85],[.6,.85,1],[1,.35,.4],[.55,1,.8]]); zz,xx=np.mgrid[0:D,0:W]; seg=(xx//9*7919+zz//9*104729+lab*31)%4093; pick=rng.choice(6,4093,p=[.34,.26,.16,.1,.08,.06]); amp=rng.uniform(.0,1.,4093)**1.5; edge=solid&~nd.binary_erosion(solid); L=np.zeros((D,W,3))
    src=(edge*amp[seg])[...,None]*hue[pick[seg]]
    dist=nd.distance_transform_edt(~solid); half=lambda m:m.reshape(D,4,W,4).mean((1,3))>.5; road=half(np.load('road.npy')); inland=half(np.load('land.npy')); up=lambda m:nd.distance_transform_edt(m); rd=up(~road); ld=up(land); ongreen=np.zeros((D,W),bool)
    B1=B.reshape(D,S,W,S).max((1,3)); clear=up(~B1)
    far=[]; grid={}
    def put(mask,gap,kind,room):
        cand=np.argwhere(mask&land&(clear>1.0)); rng.shuffle(cand)
        # along an edge the first one leads and the rest follow at even steps
        cand=cand[np.argsort(cand[:,1]+rng.uniform(0,2,len(cand)))]
        for z,x in cand:
            q=(z//30,x//30); near=[p for i in(-1,0,1) for j in(-1,0,1) for p in grid.get((q[0]+i,q[1]+j),[])]
            if any((z-c[0])**2+(x-c[1])**2<(gap if c[2]==kind else room)**2 for c in near): continue
            grid.setdefault(q,[]).append((z,x,kind)); far.append((int(x)+X0+.5,round(float(g1[z,x]),2),int(z)+Z0+.5,kind))
    zz_=(np.mgrid[0:D,0:W][0]+Z0); use=(zz_>-100)&(zz_<210)
    put((rd>.9)&(rd<2.1)&(dist>1.5)&use,25,0,10)              # road lamps on the kerb
    put((ld>1.2)&(ld<2.6)&(dist>4)&(rd>9)&use,15,1,9)          # along the water
    put((dist>7)&(rd>7)&(ld>7)&use,17,1,12)                    # over the squares
    lam=np.zeros((D,W)); 
    for x,y,z,k in far: lam[int(z-Z0),int(x-X0)]=1.9 if k==0 else 1.15
    free=(~nd.binary_erosion(solid,iterations=2)).astype(float)
    for sg,k in ((1.6,5.),(4.,12.),(10.,20.)): L+=np.stack([nd.gaussian_filter(src[...,i],sg) for i in range(3)],-1)*k*.55; L+=(nd.gaussian_filter(lam,sg)*k*7.)[...,None]*np.array([1,.68,.36])
    L*=free[...,None]; px=np.dstack([np.clip(np.sqrt(L/3.2),0,1)*255,np.clip(g1/64,0,1)*255]).astype(np.uint8); open(f'{out}/lamp.gz','wb').write(gzip.compress(px.tobytes(),9)); json.dump(far,open(f'{out}/lamps.json','w'),separators=(',',':'))
    from PIL import Image
    Image.fromarray(np.dstack([np.clip(G*12,0,255),B*255,np.clip(A*2,0,255)]).astype(np.uint8)).resize((W,D)).save('maps.png'); Image.fromarray(px[...,:3]).save('lampmap.png')
    print('maps',round(time.time()-t),'s',{f:os.path.getsize(f'{out}/{f}')//1000 for f in os.listdir(out) if f.endswith(('gz','json'))},len(far),'lamps')
