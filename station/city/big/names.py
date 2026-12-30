"""After paintall.py near: company names and advertisements that can be read on the walls go. Patches found by looking, in dots of the square's picture."""
import numpy as np, scipy.ndimage as nd
from PIL import Image
RED,PALE,ALL=lambda a:a[...,0]-np.maximum(a[...,1],a[...,2])>14,lambda a:a.mean(2)>88,lambda a:np.ones(a.shape[:2],bool)
SPOTS={'n8_2':[(10,890,102,909,RED),(469,896,546,913,RED),(979,845,1020,864,PALE),(188,784,282,808,PALE),(849,881,874,898,PALE),(820,846,829,862,PALE)],'n-6_5':[(499,11,528,69,ALL)]}
rng=np.random.default_rng(1)
for k,boxes in SPOTS.items():
    f=f'baked/{k}.png'; im=np.asarray(Image.open(f).convert('RGB')).astype(np.float32).copy()
    for x,y,u,v,letters in boxes:
        p=im[y:v,x:u]
        if letters is ALL: src=im[v+4:v+36,x:u]; p[:]=src[np.arange(v-y)%len(src)]; continue # the wall under it goes on
        m=nd.binary_dilation(letters(p),iterations=1); rest=p[~m]; dark=rest[rest.mean(1)>14] if len(rest) else np.array([[52,66,68]],np.float32)
        p[m]=(np.median(dark,0) if len(dark)>12 else np.array([52,66,68]))+rng.normal(0,5,(int(m.sum()),1))
    Image.fromarray(np.clip(im,0,255).astype(np.uint8)).save(f); print(k,len(boxes),'patches')
