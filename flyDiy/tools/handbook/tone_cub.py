# the dark-orange Cub pictures (body_*, finA_*, finS_*) brought to the yellow Cub's light: only the paint (warm, saturated) moves,
# by one brightness ramp taken from cub_whole; black, glass, tyres and metal stay
from PIL import Image
import numpy as np,glob,os,sys
src,out=sys.argv[1]+'/',sys.argv[2];os.makedirs(out,exist_ok=True)
L=lambda n:np.asarray(Image.open(src+n+'.webp').convert('RGBA')).astype(float)
def paint(a):
    r,g,b=a[...,0],a[...,1],a[...,2];v=a[...,:3].max(2);s=(v-a[...,:3].min(2))/np.maximum(v,1)
    return np.clip((s-.38)/.22,0,1)*np.clip((r-g)/12,0,1)*np.clip((g-b)/14,0,1)*np.clip((v-34)/40,0,1)
a,b=L('body_j'),L('cub_whole')
pa=(paint(a)>.9)&(a[...,3]>250);pb=(paint(b)>.6)&(b[...,3]>250)
va,vb=a[...,:3].max(2)[pa],b[...,:3].max(2)[pb]
q=np.linspace(.01,.99,60);x=np.quantile(va,q);y=np.quantile(vb,q)
xs=np.arange(256.);ramp=np.interp(xs,np.r_[0,x,255],np.r_[0,y,255]);k=np.ones(31)/31
ramp=np.maximum.accumulate(np.convolve(np.pad(ramp,15,'edge'),k,'valid'))
px=b[...,:3][pb];bins=np.clip(vb.astype(int),0,255);tab=np.zeros((256,3));have=[]
for i in range(256):
    m=np.abs(bins-i)<=4
    if m.sum()>40: tab[i]=np.median(px[m],0);have.append(i)
for c in range(3): tab[:,c]=np.interp(xs,have,tab[have,c])
tab*= (xs/np.maximum(tab.max(1),1))[:,None]
for f in sorted(glob.glob(src+'body_*.webp')+glob.glob(src+'fin[AS]_*.webp')):
    n=os.path.basename(f)[:-5]
    if n.endswith('_m'): continue
    i=L(n);w=paint(i)[...,None];v=i[...,:3].max(2);t=tab[np.clip(ramp[v.astype(int)].round().astype(int),0,255)]
    o=i.copy();o[...,:3]=i[...,:3]*(1-w)+t*w
    Image.fromarray(o.round().clip(0,255).astype('uint8')).save(out+'/'+n+'.png')
