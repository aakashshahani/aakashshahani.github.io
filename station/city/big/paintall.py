"""paintall.py near|far: every square, three at a time; one that is done already is left (AGAIN=1 does all)"""
import sys,os,time
from concurrent.futures import ProcessPoolExecutor,as_completed
import paint
G=None
SHORE=[(-560,-700),(-420,-60),(0,60),(560,60),(700,-260),(1250,-700),None,(-2600,650),(-1900,740),(-1100,980),(-600,1330),(200,1330),(900,1250),(1600,880),(2300,300)]
def rank(x,z):
    """metres from the water's edge on either side: what lies close to it can be flown past and is painted first"""
    d=1e9
    for p,q in zip(SHORE,SHORE[1:]):
        if p and q: u,v=q[0]-p[0],q[1]-p[1]; k=min(1,max(0,((x-p[0])*u+(z-p[1])*v)/(u*u+v*v))); d=min(d,((x-p[0]-u*k)**2+(z-p[1]-v*k)**2)**.5)
    return d
def job(a):
    global G
    if G is None: G=paint.ground()
    kind,c,shapes=a
    try: return paint.cell(kind,*c,shapes,G)
    except Exception as e: return f'FAILED {kind} {c} {e!r}'
if __name__=='__main__':
    kind=sys.argv[1]; A=paint.gather(kind); S=paint.SIZE[kind]; k=kind[0]; t=time.time()
    todo=[c for c in A if -3500<=c[0]*S<3500 and -3100-S<c[1]*S<3000 and (os.environ.get('AGAIN') or not os.path.exists(f'baked/{k}{c[0]}_{c[1]}.npz'))]; print(kind,len(A),'squares,',len(todo),'to do',flush=True)
    if kind=='near': todo.sort(key=lambda c:rank(c[0]*S+S/2,c[1]*S+S/2)); todo=todo[:int(os.environ.get('MOST','9999'))]
    else: todo.sort(key=lambda c:(c[1],c[0]))
    with ProcessPoolExecutor(3) as ex:
        f=[ex.submit(job,(kind,c,A[c])) for c in todo]
        for i,q in enumerate(as_completed(f)): print(i+1,q.result(),flush=True)
    print('DONE',round(time.time()-t),'s')
