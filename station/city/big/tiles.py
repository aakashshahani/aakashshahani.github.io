"""streets.py <area> <out>: a piece of the map that can be walked, `isle` across the harbour or `nathan` from the harbour front to the north: heights and walls (half a metre), roofs (a metre), kerbs, lawns, lamplight, lamps. Run in the folder with raw/, shape/, pic.npy and plan.npz; `python -I` with this folder on the path"""
import sys,os,glob,gzip,json,numpy as np; from scipy import ndimage as nd
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.getcwd()]
from gl import load; from land import fill; from paint import gather; from maps import walls,X0,Z0
# corner and size, the sheets it lies on, and a spot out on its main street: whatever cannot be reached from there is closed
AREAS={'isle':((-1760,880,800,740),('11-SW-8B','11-SW-8D','11-SW-9A','11-SW-9C'),(-1450,1320)),
       'nathan':((-360,-1200,600,1120),('11-NW-24D','11-SW-4B','11-SW-4D'),(84,-300))}
(X,Z,W,D),SHEETS,SEED=AREAS[sys.argv[1]]; S=2; JOIN=-99. if sys.argv[1]=='nathan' else None # south of this the harbour front has its own ground
def front(f,w,d,wide=2): # a map of the harbour front, as it is in public/city
    b=np.frombuffer(gzip.open(os.path.join(HERE,'../../../public/city',f)).read(),np.uint8); return np.cumsum((b[:w*d].astype(np.uint16)|(b[w*d:].astype(np.uint16)<<8)).reshape(d,w),1,dtype=np.uint16)
def joined(G): # the same height as there where the two meet
    w=front('walk.gz',3072,2304)&0x7fff; F=np.full_like(G,np.nan); x0,z0=(X+560)*2,(Z+760)*2; F[max(0,-z0):]=(w[max(0,z0):z0+D*S,x0:x0+W*S]/200.-5)
    j=int((JOIN+1-Z)*S); i=np.arange(D*S)[:,None]; edge=F[j:j+4].mean(0); off=np.where(edge>1.8,edge-G[j],0); off=nd.gaussian_filter1d(np.clip(off,-1,1),6); print('at the join',round(float(np.abs(off).max()),2),'m apart at most')
    k=np.clip(1-(j-i)/60.,0,1); k=k*k*(3-2*k); return np.where(i>=j,np.where(F>1.8,F,G),G+off[None]*k).astype(np.float32)
def zipped(out,name,b): z=gzip.compress(b,9); open(f'{out}/{name}','wb').write(z); print(name,round(len(z)/1e6,3),'MB',flush=True)
def deep(a): d=np.diff(a.astype(np.int32),axis=1,prepend=0).astype(np.int16).astype(np.uint16); return np.stack([d&255,d>>8]).astype(np.uint8).tobytes()
def thin(a): return np.diff(a.astype(np.int16),axis=1,prepend=0).astype(np.uint8).tobytes()
def shapes(kind,flat,low=False):
    H=np.full((D*S,W*S),999. if low else -99.,np.float32)
    for s in SHEETS:
        for f in glob.glob(glob.escape(f'raw/{s}.gltf/{kind}')+'/*/*.gltf'):
            if not os.path.exists(f[:-4]+'bin'): continue
            for q in load(f):
                P,I=q[0],q[2]
                if P[:,0].max()<X or P[:,0].min()>X+W or P[:,2].max()<Z or P[:,2].min()>Z+D: continue
                fill(P,I,H,0 if low else 1,float(X),float(Z),float(S),float(flat))
    return H
def main(out):
    os.makedirs(out,exist_ok=True); cut=lambda a,k=1:np.array(a[(Z-Z0)*k:(Z-Z0+D)*k,(X-X0)*k:(X-X0+W)*k]); twice=lambda a:np.repeat(np.repeat(a,2,0),2,1)
    plan=np.load('plan.npz'); sea,can=cut(plan['sea']),cut(plan['can'])/8.
    L,R=shapes('TERRAIN(TB)',0),shapes('INFRASTRUCTURE(TB)',.7); roof,low=shapes('BUILDING',.5),shapes('BUILDING',.5,True); deck=shapes('INFRASTRUCTURE',.7)
    hole=L<-90; i=nd.distance_transform_edt(hole,return_distances=False,return_indices=True); L=L[tuple(i)]
    G=np.where((R>-90)&(R-L<2.4),np.maximum(R,L),L); wet=twice(sea); G=np.where(wet,-3,G)
    # the scan's own surfaces step by centimetres where two of them meet: evened out, but never across a wall's foot
    m=nd.median_filter(G,5); G=np.where(np.abs(m-G)<.6,m,G); s=nd.gaussian_filter(G,1.6); G=np.where(np.abs(s-G)<.25,s,G).astype(np.float32)
    # humps on a road, where the map lays the skin of a ramp or a stair over it: a road's own slope is as wide as the road
    flat=nd.grey_opening(nd.gaussian_filter(G,1.),(61,61)); flat=nd.gaussian_filter(flat,6.); hump=(G-flat>.3)&(G-flat<3.2)&~wet; print('humps',int(hump.sum())//4,'square metres'); hump=nd.gaussian_filter(nd.binary_dilation(hump,iterations=3).astype(np.float32),2.); w=np.clip(hump*2,0,1); G=(G*(1-w)+np.minimum(G,flat)*w).astype(np.float32)
    if JOIN: G=joined(G)
    # slits between two sheets of road, a metre deep: filled
    c=nd.grey_closing(G,(9,9)); G=np.where((c-G>.2)&(c-G<1.8)&(R>-90),c,G).astype(np.float32); s=nd.gaussian_filter(G,1.2); G=np.where(np.abs(s-G)<.25,s,G).astype(np.float32); street=(R>-90)&(R-G<1.)&(low-G>3.6)
    # walls as they are drawn from close by
    big=np.load('land/ground.npy',mmap_mode='r'); bits=np.zeros(((D+40)*S,(W+40)*S),np.uint8); import maps; near=np.array(big[Z-20-Z0:Z+D+20-Z0,X-20-X0:X+W+20-X0]); maps_x,maps_z=X-20,Z-20
    for s in SHEETS:
        if not os.path.exists(f'shape/{s}.npz'): print('no shapes for',s); continue
        for v in gather('near',files=[f'shape/{s}.npz']).values():
            for P,I,k,name in v:
                P=P.copy(); P[:,0]+=X0-maps_x; P[:,2]+=Z0-maps_z; walls(P,I,near,bits,2.)
    B=bits[20*S:-20*S,20*S:-20*S]>0; house=(roof>-90)&(low-G<2.2); B|=house|(G<1.7)|wet
    lab,n=nd.label(B); size=np.bincount(lab.ravel()); B&=size[lab]>=6
    # rooms behind an open door: under a roof, and out of reach for somebody two metres wide
    wide=~nd.binary_dilation(B,iterations=2); lab,n=nd.label(wide); out_=nd.binary_dilation(lab==lab[int((SEED[1]-Z)*S),int((SEED[0]-X)*S)],iterations=3)&~B; under=roof-G>2.2; B|=under&~street&(~out_|(nd.distance_transform_edt(under)>9))
    lab,n=nd.label(~B); home=lab[int((SEED[1]-Z)*S),int((SEED[0]-X)*S)]; print('reached',int((lab==home).sum())//4,'square metres; also',sorted((int(v)//4 for v in np.bincount(lab.ravel())[1:]),reverse=True)[1:8]); B=lab!=home
    top=np.maximum(np.maximum(roof,np.where(deck-G>2.5,deck,-99)),G); H=np.maximum(top.reshape(D,S,W,S).max((1,3)),0)
    zipped(out,'walk.gz',deep(np.clip(np.round((G+5)*200),0,32767).astype(np.uint16)|(B.astype(np.uint16)<<15))); zipped(out,'tall.gz',deep(np.round(H*50).clip(0,65535).astype(np.uint16)))
    # the kerb as a distance, 24 to a metre, and what is grass
    road=(R>-90)&(R-G<1.)&~house&~wet; # a road under a bridge between two houses is a road
    road=nd.binary_opening(nd.binary_closing(road,iterations=2),iterations=2); lab,n=nd.label(~road); size=np.bincount(lab.ravel()); road|=size[lab]<40
    k=nd.distance_transform_edt(road)-nd.distance_transform_edt(~road); k=nd.gaussian_filter(np.clip(k,-16,16),2.8); kerb=np.clip(np.round(k/2*24+128),0,255).astype(np.uint8)
    pic=np.load('pic.npy',mmap_mode='r'); c=cut(pic,2).astype(np.float32); green=np.clip((c[...,1]/np.maximum(np.maximum(c[...,0],c[...,2]*1.06),1)-1.02)*9,0,1)*(~road)*(~B); green=nd.gaussian_filter(nd.median_filter(green,5),2.); lawn=np.clip(green*255,0,255).astype(np.uint8)
    zipped(out,'kerb.gz',thin(kerb)+thin(lawn))
    # light in the streets: shop windows along the foot of the houses, and lamps
    solid=(B&(top-G>2.5)).reshape(D,S,W,S).max((1,3)); solid=nd.binary_closing(solid,iterations=2); lab,n=nd.label(solid); g1=G.reshape(D,S,W,S).mean((1,3)); land=~sea&(g1>1.8); rng=np.random.default_rng(5)
    hue=np.array([[1,.55,.25],[1,.72,.45],[.95,.9,.85],[.6,.85,1],[1,.35,.4],[.55,1,.8]]); zz,xx=np.mgrid[0:D,0:W]; seg=(xx//9*7919+zz//9*104729+lab*31)%4093; pick=rng.choice(6,4093,p=[.34,.26,.16,.1,.08,.06]); amp=rng.uniform(.0,1.,4093)**1.5
    half=lambda m:m.reshape(D,S,W,S).mean((1,3))>.5; road1=half(road); rd=nd.distance_transform_edt(~road1); ld=nd.distance_transform_edt(land); edge=solid&~nd.binary_erosion(solid); src=(edge*amp[seg]*np.where(rd<9,1.,.35))[...,None]*hue[pick[seg]]
    dist=nd.distance_transform_edt(~solid); clear=nd.distance_transform_edt(~B.reshape(D,S,W,S).max((1,3))); over=(deck-G>2.5).reshape(D,S,W,S).max((1,3)); far=[]; grid={}
    def put(mask,gap,kind,room):
        cand=np.argwhere(mask&land&(clear>1.)&~over); rng.shuffle(cand); cand=cand[np.argsort(cand[:,1]+cand[:,0]+rng.uniform(0,2,len(cand)))]
        for z,x in cand:
            q=(z//30,x//30); near_=[p for i in(-1,0,1) for j in(-1,0,1) for p in grid.get((q[0]+i,q[1]+j),[])]
            if any((z-c[0])**2+(x-c[1])**2<(gap if c[2]==kind else room)**2 for c in near_): continue
            grid.setdefault(q,[]).append((z,x,kind)); far.append((int(x)+X+.5,round(float(g1[z,x]),2),int(z)+Z+.5,kind))
    put((rd>.9)&(rd<2.1)&(dist>1.),25,0,10); put((ld>1.2)&(ld<2.6)&(dist>4)&(rd>9),22,1,14); put((dist>7)&(rd>7)&(ld>7),30,1,20)
    lam=np.zeros((D,W)); light=np.zeros((D,W,3))
    for x,y,z,k in far: lam[int(z-Z),int(x-X)]=1.9 if k==0 else 1.15
    free=(~nd.binary_erosion(solid,iterations=2)).astype(float)
    for sg,k in ((1.6,5.),(4.,12.),(10.,20.)): light+=np.stack([nd.gaussian_filter(src[...,i],sg) for i in range(3)],-1)*k*.55; light+=(nd.gaussian_filter(lam,sg)*k*7.)[...,None]*np.array([1,.68,.36])
    light*=free[...,None]; px=np.dstack([np.clip(np.sqrt(light/3.2),0,1)*255,np.clip(g1/64,0,1)*255]).astype(np.uint8); zipped(out,'lamp.gz',b''.join(thin(px[...,i]) for i in range(4))); json.dump(far,open(f'{out}/lamps.json','w'),separators=(',',':'))
    # trees that stand by themselves
    c=nd.gaussian_filter(can,1.2); pk=(c==nd.maximum_filter(c,7))&(c>2.6)&land&~nd.binary_erosion(road1,iterations=2)&~solid; T=[]
    for z,x in sorted(np.argwhere(pk),key=lambda a:-c[a[0],a[1]]):
        h=float(can[max(0,z-1):z+2,max(0,x-1):x+2].max()); r=min(5.,max(1.6,h*.42))
        if any((x-a)**2+(z-b)**2<(1.1*(r+e)*.72)**2 for a,b,_,_,e in T): continue
        T.append((int(x),int(z),0,h,r))
    json.dump([[x+X+.5,z+Z+.5,round(float(g1[z,x]),2),round(h,1),round(r,1)] for x,z,_,h,r in T],open(f'{out}/trees.json','w'),separators=(',',':')); print(len(far),'lamps',len(T),'trees')
    from PIL import Image
    v=np.dstack([np.clip(G*9+40,0,255),np.where(B,200,60),np.where(road,255,0)]).astype(np.uint8); v[lawn>128]=(60,140,60); n=sys.argv[1]; Image.fromarray(v[::2,::2]).save(n+'_look.png'); Image.fromarray(px[...,:3]).save(n+'_lamp.png'); np.savez_compressed(n+'.npz',G=G,B=B,road=road,H=H)
if __name__=='__main__': main(sys.argv[2])
