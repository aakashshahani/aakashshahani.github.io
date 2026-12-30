// floor.mjs <out> <dots a sheet> <quality>: the ground's pictures: one of everything from above, and one for every 500 m of dry land. Needs pic.npy (2 dots a metre) and ground_far.png from maps.py
import fs from 'fs'; import {execFile,execFileSync} from 'child_process'; import {promisify} from 'util'
const [,,out,dots,q]=process.argv, run=promisify(execFile), KTX=process.env.KTX??'ktx', PY=process.env.PY??'python'
fs.mkdirSync('floor',{recursive:true})
execFileSync(PY,['-c',`
import sys,json,numpy as np; from PIL import Image; 
n=int(sys.argv[1]); im=np.load('pic.npy',mmap_mode='r'); P=np.load('plan.npz'); sea=P['sea']; L=[]
for cz in range(-7,6):
    for cx in range(-7,7):
        x,z=cx*500+3500,cz*500+3100
        if x<0 or x>=7000 or z+500<=0 or z>=6100: continue
        s=sea[max(0,z):z+500,x:x+500]
        if (~s).mean()<.03: continue
        q=np.zeros((1000,1000,3),np.uint8); v=im[max(0,z*2):z*2+1000,x*2:x*2+1000]; t=max(0,-z*2); q[t:t+v.shape[0],:v.shape[1]]=v; Image.fromarray(q).resize((n,n),Image.LANCZOS).save(f'floor/g{cx}_{cz}.png',compress_level=1); L.append(f'{cx}_{cz}')
json.dump(L,open('floor/sheets.json','w')); print(len(L),'sheets')
`,dots],{stdio:'inherit'})
const L=JSON.parse(fs.readFileSync('floor/sheets.json')); fs.writeFileSync(out+'/sheets.json',JSON.stringify(L)); let t=0,k=0
const seal=async(a,b,q)=>{ await run(KTX,['create','--format','R8G8B8_SRGB','--assign-tf','srgb','--assign-primaries','bt709','--encode','basis-lz','--clevel','2','--qlevel',q,'--generate-mipmap',a,b]); t+=fs.statSync(b).size }
await seal('ground_far.png',out+'/ground.ktx2','60'); console.log('far picture',(t/1e6).toFixed(2),'MB')
await Promise.all([1,2,3].map(async()=>{ while(k<L.length){ const s=L[k++]; await seal(`floor/g${s}.png`,`${out}/g${s}.ktx2`,q) } })); console.log(L.length,'sheets, all pictures',(t/1e6).toFixed(2),'MB')
