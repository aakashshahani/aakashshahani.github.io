"""more.py <to>: the near squares round the streets that can be walked on the island, added to a finished map. Company names on their walls go first. Run in the folder with baked/ and final3/"""
import sys,os,json,shutil,subprocess,numpy as np, scipy.ndimage as nd
from PIL import Image
KTX='C:/Users/aakas/station-tools/ktx/app/bin/ktx.exe'; to=sys.argv[1]; MORE=['n-5_6','n-6_6','n-7_6','n-7_5','n-8_5']
# found by looking, in dots of the square's picture: a sign in cold colours, a red one, dark letters
SPOTS={'n-6_6':[(625,508,646,538,'cold'),(798,508,818,534,'cold'),(312,622,330,642,'cold'),(626,640,648,660,'cold')],'n-7_5':[(866,222,882,250,'red'),(310,680,326,714,'red'),(676,646,696,660,'red'),(996,1031,1009,1050,'red'),(492,272,506,284,'dark'),(370,272,378,284,'dark')]}
rng=np.random.default_rng(1); near=json.load(open(to+'/near.json')); have={q['id'] for q in near}; all_={q['id']:q for q in json.load(open('final3/near.json'))}; os.makedirs('more',exist_ok=True)
for k in MORE:
    im=np.asarray(Image.open(f'baked/{k}.png').convert('RGB')).astype(np.float32).copy()
    for x,y,u,v,how in SPOTS.get(k,[]):
        p=im[y:v,x:u]; r,g,b=p[...,0],p[...,1],p[...,2]; grey=p.mean(2)
        m={'cold':(b-r>18)|(g-np.maximum(r,b)>14),'red':(r-np.maximum(g,b)>14)|(p.min(2)>150),'dark':grey<np.median(grey)-14}[how]; m=nd.binary_dilation(m,iterations=1); rest=p[~m]
        p[m]=(np.median(rest,0) if len(rest)>8 else np.array([96,90,84]))+rng.normal(0,5,(int(m.sum()),1))
    if k in SPOTS: Image.fromarray(np.clip(im,0,255).astype(np.uint8)).save(f'more/{k}.png'); subprocess.run([KTX,'create','--format','R8G8B8_SRGB','--assign-tf','srgb','--assign-primaries','bt709','--encode','basis-lz','--clevel','2','--qlevel','90','--generate-mipmap',f'more/{k}.png',f'{to}/{k}.ktx2'],check=True)
    else: shutil.copy(f'final3/{k}.ktx2',to)
    shutil.copy(f'final3/{k}.hk',to); near+=[all_[k]]*(k not in have); print(k,round(sum(os.path.getsize(f'{to}/{k}.{e}') for e in ('hk','ktx2'))/1e6,2),'MB')
json.dump(near,open(to+'/near.json','w'),separators=(',',':')); print(len(near),'near squares')
