"""ground.py <outdir>: the ground of the harbour front on its own. Colour in tiles of 125 m (2048 dots), with the shadows
of the day of the scan lifted out; its height without lamp posts, bins and people; and what is road, land and grass.
After `maps`, run kerbs.py on mask.gz, then beds.py on the folder."""
import os,sys,time,gzip,json,subprocess,numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
from scipy import ndimage as nd
SH=['11-SW-4C','11-SW-4D','11-SW-5C']; X0,Z0,X1,Z1=-560,-160,592,216
def layers(box,kinds):
    os.environ['BOX']=','.join(map(str,box)); import importlib,ortho2; importlib.reload(ortho2); return ortho2.run(kinds,SH,True)
def tile(a):
    cx,cz,out=a; m=12; S=2048/125; w=125+2*m
    # whole dots per metre are needed, so it is drawn at 16 and stretched
    Yt,Ct=layers((cx*125-m,cz*125-m,w,w,16),['TERRAIN(TB)']); Yr,Cr=layers((cx*125-m,cz*125-m,w,w,16),['INFRASTRUCTURE(TB)']); Yg,Cg=layers((cx*125-m,cz*125-m,w,w,16),['GENERIC'])
    flat=(np.abs(np.diff(Cg.astype(np.int16),axis=1,prepend=0)).sum(-1)==0)&(Cg[...,0]==Cg[...,1]); flat=nd.binary_opening(flat[::4,::4],iterations=3).repeat(4,0).repeat(4,1)[:Cg.shape[0],:Cg.shape[1]]; road=Yr>1.5; pave=(Yg>2.7)&~road&~flat; C=Ct.copy(); C[pave]=Cg[pave]; C[road]=Cr[road]; have=(Yt>2.7)|road|pave
    if have.mean()<0.02: return None
    L=C.astype(np.float32)/255; L=L**2.2; good=have&(C.sum(-1)>12); out_=L.copy()
    k=5; sm=lambda f,s:nd.zoom(nd.gaussian_filter(f[::k,::k].astype(np.float32),s/k),k,order=1)[:f.shape[0],:f.shape[1]]
    for q,cls in ((road&good,1),(~road&good,0)):
        ref=np.array([.150,.138,.128]) if cls else np.array([.235,.215,.195]); r=float(ref@[.3,.59,.11]); t=0.66*r if cls else 0.50*r
        for sg in (14,6,2.6): # shade first, then the dark rims it leaves
            src=out_; small=sg<5; w_=sm(q,sg)+1e-4; low=np.stack([sm(src[...,i]*q,sg)/w_ for i in range(3)],-1); lum=low@np.array([.3,.59,.11],np.float32); tt=t*(0.72 if small else 1)
            s=np.clip((tt-lum)/(tt*0.55),0,1)[...,None]; gain=np.clip((ref*(0.92 if cls else 0.85)*(0.8 if small else 1))/np.maximum(low,0.004),0.5,14); f=src*(1-s)+src*gain*s; out_=np.where(q[...,None],f,src)
    # a green or a flower bed in shade stays green
    bad=~good; i=nd.distance_transform_edt(bad[::4,::4],return_distances=False,return_indices=True); fill=out_[::4,::4][i[0],i[1]]; fill=nd.zoom(nd.gaussian_filter(fill,(3,3,0)),(4,4,1),order=1)[:C.shape[0],:C.shape[1]]; out_[bad]=fill[bad]
    im=Image.fromarray((np.clip(out_,0,1)**(1/2.2)*255).astype(np.uint8)); im=im.resize((2048,2048),Image.LANCZOS,box=(m*16,m*16,(m+125)*16,(m+125)*16)); im.save(f'baked/ground/{cx}_{cz}.png',compress_level=1); return (cx,cz)
def sdf(m,cell,far): d=(nd.distance_transform_edt(m)-nd.distance_transform_edt(~m))*cell; return np.clip(d/far*127+128,0,255).astype(np.uint8)
def pack(a): d=np.diff(a.astype(np.int32),axis=1,prepend=0).astype(np.int16).astype(np.uint16); return np.stack([d&255,d>>8]).astype(np.uint8).tobytes()
def maps(out):
    W,D=1536,1152; big=lambda k,S:layers((-560,-760,W,D,S),k)
    Yt,Ct=big(['TERRAIN(TB)'],4); Yr,_=big(['INFRASTRUCTURE(TB)'],4); os.environ['BOX']='-560,-760,1536,1152,4'
    import importlib,ortho2; importlib.reload(ortho2); Yg,_=ortho2.run(['GENERIC'],SH); Yv,_=ortho2.run(['VEGETATION(TB)'],SH); Yb,_=ortho2.run(['BUILDING'],SH)
    road=Yr>1.5; road=nd.gaussian_filter(nd.binary_closing(road,iterations=3).astype(np.float32),3)>.5; Y=np.where(Yr>1.5,Yr,np.where(Yg>2.7,Yg,-9)); known=Y>2.7
    zz,xx=np.mgrid[0:D*4,0:W*4]; xx=xx/4-560; zz=zz/4-760; foot=(Yt>2.7)&~known&~((xx<-205)&(zz>40))&(xx>-300); reach=nd.binary_closing(known,iterations=30); land=known|foot; land=nd.binary_opening(nd.binary_closing(land,iterations=4),iterations=6); lab,n=nd.label(land); size=np.bincount(lab.ravel()); land=(size[lab]>40000)&land; hol=nd.binary_fill_holes(land)&~land; hol&=nd.uniform_filter((Yt>2.7).astype(np.float32),9)>.5; land|=hol
    small=lambda a,f:f(a.reshape(D*2,2,W*2,2),(1,3)); y=np.where(known,Y,99.); y=small(y,np.min); k=y<50
    i=nd.distance_transform_edt(~k,return_distances=False,return_indices=True); y=y[i[0],i[1]]; y=nd.grey_opening(y,9); y=nd.median_filter(y,5); y=nd.gaussian_filter(y,1.2); L=small(land,np.max); y=np.where(L,np.maximum(y,2.2),-4)
    np.save('H.npy',y.astype(np.float32)); np.save('land.npy',land); np.save('road.npy',road)
    C=Ct.astype(np.float32); g=C[...,1]-np.maximum(C[...,0],C[...,2]); green=nd.gaussian_filter((g>6).astype(np.float32),2)>.55; green=nd.binary_opening(green,iterations=3)&land&~road&~nd.binary_dilation(Yb>3,iterations=2)
    z0,z1,x1=2400,3904,4608; m=np.dstack([sdf(road,.25,4),sdf(land,.25,4),sdf(green,.25,4)])[z0:z1,:x1]; Image.fromarray(m).save(f'baked/ground/mask.png'); print(m.shape)
    open(f'{out}/ground.gz','wb').write(gzip.compress(pack(np.clip(np.round((y[::1,::1].reshape(D,2,W,2).mean((1,3))+5)*200),0,65535)),9)); mm=m.astype(np.int16); mm=np.diff(mm,axis=1,prepend=0).astype(np.uint8); open(f'{out}/mask.gz','wb').write(gzip.compress(np.moveaxis(mm,2,0).tobytes(),9))
    import contourpy; L2=nd.gaussian_filter(land.astype(np.float32),3); walls=[]
    for l in contourpy.contour_generator(np.arange(W*4)/4-560+.125,np.arange(D*4)/4-760+.125,L2).lines(.5):
        if len(l)<60: continue
        keep=[0]; 
        def rdp(a,b):
            if b<=a+1: return
            p=l[a+1:b]; d=l[b]-l[a]; n=np.hypot(*d) or 1; e=np.abs((p[:,0]-l[a,0])*d[1]-(p[:,1]-l[a,1])*d[0])/n if n>.01 else np.hypot(*(p-l[a]).T); i=int(e.argmax())
            if e[i]>.22: rdp(a,a+1+i); keep.append(a+1+i); rdp(a+1+i,b)
        sys.setrecursionlimit(20000); h=len(l)//2; rdp(0,h); keep.append(h); rdp(h,len(l)-1); keep.append(len(l)-1); q=l[sorted(set(keep))]; q=q[(q[:,1]>-101)]
        walls.append([[round(float(v),2) for v in p] for p in q])
    json.dump(walls,open(f'{out}/quay.json','w'),separators=(',',':')); print('quay',len(walls),sum(map(len,walls)))
    # trees: the tops of the scan's crowns
    H=y.repeat(2,0).repeat(2,1); c=np.where(Yv>1.7,Yv-H,0); s=nd.gaussian_filter(c,3); trees=[]; order=np.argwhere((s==nd.maximum_filter(s,15))&(s>1.6)); order=order[np.argsort(-s[order[:,0],order[:,1]])]
    r=nd.distance_transform_edt(c>1.2)*.25
    for a,b in order:
        h=float(np.percentile(c[max(0,a-4):a+5,max(0,b-4):b+5],90)); x,z=b/4-560,a/4-760; R=float(r[max(0,a-6):a+7,max(0,b-6):b+7].max())
        if any((x-t[0])**2+(z-t[1])**2<(0.55*(t[4]+R)+.8)**2 for t in trees): continue
        q=Ct[a,b]; trees.append([round(float(x),1),round(float(z),1),round(float(H[a,b]),2),round(h,1),round(max(R,.8),1)])
    json.dump(trees,open(f'{out}/trees.json','w'),separators=(',',':')); print(len(trees),'trees',trees[:4],trees[-3:])
if __name__=='__main__':
    out=sys.argv[1]; os.makedirs('baked/ground',exist_ok=True); t=time.time()
    if 'maps' not in sys.argv:
        jobs=[(x,z,out) for z in range(-1,2) for x in range(-5,5)]
        with ProcessPoolExecutor(6) as ex: ok=[r for r in ex.map(tile,[j for j in jobs if j[0]<4 or j[1]<1]) if r]
        print(len(ok),'tiles',round(time.time()-t),'s')
    else: maps(out); print(round(time.time()-t),'s')
