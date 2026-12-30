"""orth.py <cx,cz>|all: the ground's colours from the scan, half a metre to a dot, and the trees. Square of 500 m. Out: orth/<cx>_<cz>.npz (ground 1024 dots, canopy height 1 m)"""
import sys,os,glob,time,numpy as np; from scipy import ndimage as nd
import scan; from paint import ground,X0,Z0
_L=None
def land():
    global _L
    if _L is None: _L=(ground()[0],*(np.load(f'land/{n}.npy',mmap_mode='r') for n in ('roof','deck','road')))
    return _L
def one(a):
    cx,cz=a; S=500; N=1024; x0,z0=cx*S,cz*S; G,roof,deck,road=land(); t=time.time(); k=N/S
    w=np.zeros(N*N,np.float32); im=np.zeros((N*N,3),np.float32); top=np.full(S*S,-99.,np.float32); tc=np.zeros((S*S,3),np.uint8); n=0
    for P,C,Q in scan.each(x0-4,z0-4,x0+S+4,z0+S+4,9.):
        m=(P[:,0]>=x0)&(P[:,0]<x0+S)&(P[:,2]>=z0)&(P[:,2]<z0+S); P,C,Q=P[m],C[m],Q[m]; n+=len(P)
        if not len(P): continue
        g=G[np.clip(P[:,2]-Z0,0,G.shape[0]-1).astype(np.int32),np.clip(P[:,0]-X0,0,G.shape[1]-1).astype(np.int32)]; up=P[:,1]-g
        # the ground itself
        lo=(np.abs(up)<.55)&(Q[:,1]>70); ij=np.minimum(((P[lo,2]-z0)*k).astype(np.int32),N-1)*N+np.minimum(((P[lo,0]-x0)*k).astype(np.int32),N-1); w+=np.bincount(ij,minlength=N*N)
        for c in range(3): im[:,c]+=np.bincount(ij,C[lo,c],minlength=N*N)
        # seen from above: the highest thing at each place, a metre to a dot
        ij=np.minimum((P[:,2]-z0).astype(np.int32),S-1)*S+np.minimum((P[:,0]-x0).astype(np.int32),S-1); o=np.argsort(P[:,1],kind='stable'); t_=np.full(S*S,-99.,np.float32); t_[ij[o]]=P[o,1]; c_=np.zeros((S*S,3),np.uint8); c_[ij[o]]=C[o]; m=t_>top; top[m]=t_[m]; tc[m]=c_[m]
    if n<1000: return a,0
    im=im.reshape(N,N,3)/np.maximum(w,1).reshape(N,N,1); w=w.reshape(N,N)>0; top=top.reshape(S,S); tc=tc.reshape(S,S,3)
    s=(slice(z0-Z0,z0-Z0+S),slice(x0-X0,x0-X0+S)); gg=np.full((S,S),-5.,np.float32); hh=np.full((S,S),-99.,np.float32); rr=hh.copy(); a_,b_=max(0,z0-Z0),max(0,x0-X0); r_=G[a_:z0-Z0+S,b_:x0-X0+S]; oy,ox=a_-(z0-Z0),b_-(x0-X0); gg[oy:oy+r_.shape[0],ox:ox+r_.shape[1]]=r_; q=np.maximum(roof,deck)[a_:z0-Z0+S,b_:x0-X0+S]; hh[oy:oy+r_.shape[0],ox:ox+r_.shape[1]]=q; q=road[a_:z0-Z0+S,b_:x0-X0+S]; rr[oy:oy+r_.shape[0],ox:ox+r_.shape[1]]=q
    f=tc.astype(np.float32); green=(f[...,1]>f[...,0]*.98)&(f[...,1]>f[...,2]*1.04); built=nd.binary_dilation((hh>-90)&(hh-gg>2),iterations=1)|((rr>-90)&(rr-gg>1.5)); can=np.where((top>-90)&~built,top-gg,0); can=np.where((can>1.8)&(can<30),can,0); soft=nd.uniform_filter((green&(can>0)).astype(np.float32),5); can=np.where(soft>.45,nd.median_filter(can,3),0)
    under=np.repeat(np.repeat(((hh>-90)&(hh-gg>2))|(gg<1.5),2,0),2,1); under=np.pad(under,((0,N-under.shape[0]),(0,N-under.shape[1])),'edge'); w[under]=False; im[~w]=0
    # no ground to be seen: under trees their own colour, elsewhere whatever lies nearest
    leaf=np.repeat(np.repeat(can>0,2,0),2,1); big=np.zeros((N,N,3),np.float32); lz=np.clip((np.arange(N)/k).astype(int),0,S-1); up_=can[lz][:,lz]>0; big=f[lz][:,lz]; far=nd.distance_transform_edt(~w)>7; use=~w&up_&far&~under; im[use]=big[use]; w=w|use; near=nd.distance_transform_edt(~w[::2,::2])<25
    lv=[(im*w[...,None],w.astype(np.float32))]
    while lv[-1][0].shape[0]>1:
        c,v=lv[-1]; c=c.reshape(c.shape[0]//2,2,-1,2,3).sum((1,3)); v=v.reshape(v.shape[0]//2,2,-1,2).sum((1,3)); lv.append((c,v))
    r=lv[-1][0]/np.maximum(lv[-1][1],1e-6)[...,None]
    for c,v in lv[-2::-1]:
        r=np.repeat(np.repeat(r,2,0),2,1); r=nd.uniform_filter(r,(3,3,0)); h=v>0; r[h]=c[h]/v[h][:,None]
    os.makedirs('orth',exist_ok=True); np.savez_compressed(f'orth/{cx}_{cz}.npz',im=np.clip(r,0,255).astype(np.uint8),can=(can*8).astype(np.uint8),near=near); return a,round(time.time()-t)
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    L=[tuple(int(v) for v in a.split(',')) for a in sys.argv[1:]] if sys.argv[1]!='all' else [(x,z) for z in range(-7,6) for x in range(-7,7)]; old=os.path.getmtime('land/ground.npy'); L=[a for a in L if not os.path.exists(f'orth/{a[0]}_{a[1]}.npz') or os.path.getmtime(f'orth/{a[0]}_{a[1]}.npz')<old]
    with ProcessPoolExecutor(int(os.environ.get('HANDS','2'))) as ex:
        for a,s in ex.map(one,L): print(a,s,'s',flush=True)
