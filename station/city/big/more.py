"""more.py <to> <x0> <z0> <x1> <z1>: the near squares that lie in a box and are not there yet (numbers of squares of 250 metres), added to a finished map. Company names on their
walls go first: every picture is looked at in full size before it is added, and what can be read goes into SPOTS. Run in the folder with baked/ and final3/"""
import sys,os,json,shutil,subprocess,numpy as np, scipy.ndimage as nd
from PIL import Image
KTX='C:/Users/aakas/station-tools/ktx/app/bin/ktx.exe'; to=sys.argv[1]; box=list(map(int,sys.argv[2:6]))
# found by looking, in dots of the square's picture: a sign in cold colours, a red one, dark letters, letters of any colour on a pale wall, a whole board
SPOTS={'n-6_6':[(625,508,646,538,'cold'),(798,508,818,534,'cold'),(312,622,330,642,'cold'),(626,640,648,660,'cold')],'n-7_5':[(866,222,882,250,'red'),(310,680,326,714,'red'),(676,646,696,660,'red'),(996,1031,1009,1050,'red'),(492,272,506,284,'dark'),(370,272,378,284,'dark')],
 'n-4_-10':[(434,1126,465,1141,'letters'),(0,1203,30,1218,'letters'),(145,1203,176,1218,'letters'),(114,1193,142,1199,'red')],'n6_-10':[(405,652,474,664,'board'),(957,895,1024,906,'board')],'n3_-10':[(933,14,970,23,'dark')],'n0_-10':[(486,774,529,797,'board')],
 'n5_-6':[(562,773,615,783,'dark'),(98,694,121,707,'dark')],'n-5_-4':[(281,765,316,772,'dark'),(336,761,370,767,'dark'),(784,772,827,779,'dark')],'n-1_-10':[(167,1140,181,1149,'red'),(126,1155,141,1163,'red')],'n4_-6':[(899,115,939,143,'dark')],
 'n-3_7':[(318,3,375,15,'dark'),(378,3,418,15,'letters'),(496,3,508,15,'dark'),(833,0,864,9,'board'),(621,611,656,630,'dark'),(672,620,690,630,'dark'),(640,597,660,615,'board')],'n6_6':[(88,8,100,46,'dark'),(161,8,171,46,'dark'),(394,4,406,40,'dark'),(360,108,373,118,'dark')],
 'n11_1':[(86,712,142,724,'dark'),(950,820,1006,830,'dark'),(68,875,258,895,'dark')],'n0_7':[(246,660,280,669,'dark')],'n10_3':[(613,562,661,575,'board')]}
rng=np.random.default_rng(1); near=json.load(open(to+'/near.json')); have={q['id'] for q in near}; far={q['id'] for q in json.load(open(to+'/far.json'))}; all_={q['id']:q for q in json.load(open('final3/near.json')) if 'f%d_%d'%tuple(int(v)>>1 for v in q['id'][1:].split('_')) in far}; os.makedirs('more',exist_ok=True)
MORE=[k for k in sorted(all_) if k not in have and k[0]=='n' and (lambda x,z:box[0]<=x<box[2] and box[1]<=z<box[3])(*map(int,k[1:].split('_')))]; much=0
for k in MORE:
    im=np.asarray(Image.open(f'baked/{k}.png').convert('RGB')).astype(np.float32).copy()
    for x,y,u,v,how in SPOTS.get(k,[]):
        p=im[y:v,x:u]; r,g,b=p[...,0],p[...,1],p[...,2]; grey=p.mean(2)
        m={'cold':(b-r>18)|(g-np.maximum(r,b)>14),'red':(r-np.maximum(g,b)>14)|(p.min(2)>150),'dark':grey<np.median(grey)-14,'letters':(grey<np.percentile(grey,80)-22)|(r-np.maximum(g,b)>14),'board':np.ones(grey.shape,bool)}[how]; m=nd.binary_dilation(m,iterations=1); rest=p.reshape(-1,3) if how=='board' else p[~m]
        p[m]=(np.median(rest,0) if len(rest)>8 else np.array([96,90,84]))+rng.normal(0,5,(int(m.sum()),1))
    if k in SPOTS: Image.fromarray(np.clip(im,0,255).astype(np.uint8)).save(f'more/{k}.png'); subprocess.run([KTX,'create','--format','R8G8B8_SRGB','--assign-tf','srgb','--assign-primaries','bt709','--encode','basis-lz','--clevel','2','--qlevel','90','--generate-mipmap',f'more/{k}.png',f'{to}/{k}.ktx2'],check=True)
    else: shutil.copy(f'final3/{k}.ktx2',to)
    shutil.copy(f'final3/{k}.hk',to); near+=[all_[k]]*(k not in have); much+=sum(os.path.getsize(f'{to}/{k}.{e}') for e in ('hk','ktx2'))
json.dump(near,open(to+'/near.json','w'),separators=(',',':')); print(len(MORE),'more,',round(much/1e6,1),'MB,',len(near),'near squares')
