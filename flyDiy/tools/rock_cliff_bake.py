# THE SCATTERED ROCKS WEAR THE CLIFFS' TEXTURE (WS-218; the user, 10 Dec 2026: "the one with rocks and a little greenery in it, with
# the same modifications as everywhere else where it is used; for the cliffs definitely"). The cliffs' set is rocksB (28b_ground_fields.js
# code 12). Its colour correction (grade.rocksB there, splat_ground.js sFetch + sRecolour) is repeated in grade() below: CHANGE BOTH.
# Each rock keeps its model, its unwrap and the fine light and dark of its own scan; the cliff photo is projected on it from three
# sides (6 m a tile, the reef 12) and painted into a picture of the same size. The greenery stays on what looks up.
#   python flyDiy/tools/rock_cliff_bake.py     writes media/tex/trees/<rock>_cliff.<hash>.jpg and prints trees.js ROCK_CLIFF
import json,gzip,re,struct,glob,numpy as np
import os,hashlib
from PIL import Image
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
TEX=F+'/media/tex/trees/'
src=open(F+'/src/viewer/trees_pack.js',encoding='utf8').read()
cols={}
for line in src.split('\n'):
    l=line.strip().rstrip(',')
    if l.startswith('{"name"') and '"kind":"rock"' in l:
        l=re.sub(r'""\s*\+\s*B\s*\+\s*"','"',l)
        try: c=json.loads(l)
        except Exception as e: print('parse',l[:60],e); continue
        cols[c['name']]=c
lin=lambda a: np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
srgb=lambda a: np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
def load(p): return lin(np.asarray(Image.open(p).convert('RGB')).astype(float)/255)
L=lambda c:c@np.array([.299,.587,.114])
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def hx(h): return lin(np.array([int(h[i:i+2],16) for i in(1,3,5)])/255)
def turn(c,a):
    k=.57735027; a=np.asarray(a)[...,None]
    cr=np.stack([k*(c[...,2]-c[...,1]),k*(c[...,0]-c[...,2]),k*(c[...,1]-c[...,0])],-1)
    return c*np.cos(a)+cr*np.sin(a)+k*(c.sum(-1,keepdims=True)*k)*(1-np.cos(a))
def grade(c):
    g=dict(gain='#adadad',sat=0,grass=1,hue=58,contrast=1.42,selHue=124,selWidth=48,selShift=-66,selSat=1.26,selLight=.9,selSoft=.5)
    gn=hx(g['gain']); mean=np.array([.1648,.1158,.046]); lm=(mean*gn)@np.array([.2126,.7152,.0722])
    gc=(np.array([.119,.1528,.0305])*hx('#ffc8a0')*[.35,.36,.66]+np.array([.169,.1211,.0241])*[.26,.46,.89]+np.array([.3005,.2486,.1239])*hx('#b3b3a6'))/3
    c=c*gn; l=L(c)[...,None]; c=l+(c-l)*g['sat']
    l=L(c); dark=1-ss(lm*.55,lm*1.25,l); c=c+(gc/L(gc)*l[...,None]-c)*(dark*g['grass'])[...,None]
    veg=np.clip((c[...,1]-np.maximum(c[...,0],c[...,2]))/np.maximum(c.max(-1),1e-4)*3,0,1)[...,None]
    c=c+(c*[.96,1.08,.92]-c)*veg*.2
    d=np.pi/180
    c=np.maximum(lm+(c-lm)*g['contrast'],0); c=turn(c,np.full(c.shape[:2],g['hue']*d))
    l=L(c);ch=np.linalg.norm(c-l[...,None],axis=-1)
    h=np.arctan2(1.7320508*(c[...,1]-c[...,2]),2*c[...,0]-c[...,1]-c[...,2])
    dh=np.abs(np.mod(h-g['selHue']*d+np.pi,2*np.pi)-np.pi); W=g['selWidth']*d; B=g['selSoft']
    w=(1-ss(W*(1-B),W,dh))*ss(0,.02+.1*B,ch/np.maximum(l,1e-3))
    t=turn(c,g['selShift']*d*w); lt=L(t)[...,None]
    t=lt+(t-lt)*(1+(g['selSat']-1)*w)[...,None]
    return np.maximum(t*(1+(g['selLight']-1)*w)[...,None],0)
raw=load(glob.glob(F+'/media/tex/ground/rocksB_diff_512.*.jpg')[0]); G=grade(raw)
def dec(col,si=0):
    s=col['subjects'][si];p=s['rungs'][0]['parts'][0]
    b=gzip.open(glob.glob(F+'/media/geo/trees/'+col['name']+'.*.gz.bin')[0]).read()[p['off']:p['off']+p['len']]
    nv,nt,wide=struct.unpack('<3I',b[:12]);o=12;bb=np.array(s['bb'])
    pos=bb[:3]+(np.frombuffer(b,'<i2',nv*3,o).reshape(-1,3)+32768.)/65535*(bb[3:]-bb[:3]);o+=nv*6
    nr=np.frombuffer(b,'i1',nv*3,o).reshape(-1,3)/127.;o+=nv*3
    uv=np.array(p['uvMin'])+np.frombuffer(b,'<u2',nv*2,o).reshape(-1,2)/65535*np.array(p['uvScl']);o+=nv*4
    o+=nv; idx=np.frombuffer(b,'<u4' if wide else '<u2',nt*3,o).reshape(-1,3)
    return pos,nr,uv,idx
def samp(t,uv):
    h,w,_=t.shape;x=uv[:,0]%1*w-.5;y=uv[:,1]%1*h-.5;x0=np.floor(x).astype(int);y0=np.floor(y).astype(int);fx=(x-x0)[:,None];fy=(y-y0)[:,None]
    f=lambda a,b:t[b%h,a%w]
    return (f(x0,y0)*(1-fx)+f(x0+1,y0)*fx)*(1-fy)+(f(x0,y0+1)*(1-fx)+f(x0+1,y0+1)*fx)*fy
def blur(a,r): return np.stack([np.asarray(Image.fromarray(a[...,k].astype('f4'),'F').resize((max(1,a.shape[1]//r),max(1,a.shape[0]//r)),Image.BOX).resize((a.shape[1],a.shape[0]),Image.BICUBIC)) for k in range(a.shape[2])],-1)
lg=L(G)[...,None]; grey=np.median(G[L(G)>np.percentile(L(G),80)],0)
DARK=0.72   # the rock part alone, the greenery as on the cliffs (the user, 10 Dec: "the rock part a little darker")
sat=(G.max(-1)-G.min(-1))/np.maximum(G.max(-1),1e-4); G=G*(DARK+(1-DARK)*ss(.2,.6,sat))[...,None]   # the grey texels are the rock
lr=L(raw)[...,None]; ROCK=DARK*grey*np.clip(lr/blur(lr,64),.45,1.6)          # the same photo with its greenery taken as rock
# THE YELLOWISH SCANS KEEP THEIR OWN PICTURE (the user, 10 Dec: "by fully repainting you lose the baked lighting"): every one but the grey pack.
# Their yellow partly out (KEEP: the saturation and the light left, a pale scan no lighter than `mean`), the cliffs' greenery painted over, shaded by the scan's own light
KEEP=dict(sat=.5,light=.85,mean=.085); GREEN=ss(.2,.6,sat)[...,None]*np.ones(3)
# THE GROUND'S SHADE ON THE GREY ONES (the user, 10 Dec: "a dark gradient, dark to transparent on top, to emulate the AO of the ground, only on
# the grey ones"): the light left at the foot, full again at `top` of the rock's height. The game buries them by 0.45 of it: the shade starts at that line (`foot`)
AO=dict(light=.68,foot=.42,top=.75)   # softer (the user, 10 Dec evening: "the gradient should be more subtle, the end result now is too dark"; it was .3 to .9)
def bake(col,T):
    own=col['name']!='rocks'
    t=load(glob.glob(TEX+(tx.get(col['name']) or col['name']+'_*base*'))[0]);H,Wd,_=t.shape
    out=np.zeros_like(t);got=np.zeros((H,Wd),bool);sz=col['place'].get('size',1)
    sl=L(t)[...,None];shade=np.clip(sl/np.maximum(blur(sl,32),1e-3),.5,1.7)
    lit=np.clip(sl/sl.mean(),.25,1.15); base=(sl+(t-sl)*KEEP['sat'])*min(KEEP['light'],KEEP['mean']/sl.mean()); mask=np.zeros((H,Wd,1))
    for si in range(len(col['subjects'])):
        pos,nr,uv,idx=dec(col,si); bb=col['subjects'][si]['bb']
        for tr in idx:
            x,y=uv[tr,0]*Wd,uv[tr,1]*H;A=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0])
            if abs(A)<1e-9: continue
            x0,x1=max(int(x.min())-2,0),min(int(x.max())+3,Wd);y0,y1=max(int(y.min())-2,0),min(int(y.max())+3,H)
            if x0>=x1 or y0>=y1: continue
            gx,gy=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5)
            b1=((gx-x[0])*(y[2]-y[0])-(x[2]-x[0])*(gy-y[0]))/A;b2=((x[1]-x[0])*(gy-y[0])-(gx-x[0])*(y[1]-y[0]))/A;b0=1-b1-b2
            e=1.5*max(np.hypot(x[1]-x[0],y[1]-y[0]),np.hypot(x[2]-x[0],y[2]-y[0]),np.hypot(x[2]-x[1],y[2]-y[1]))/abs(A)
            inn=(b0>=0)&(b1>=0)&(b2>=0);ok=(b0>=-e)&(b1>=-e)&(b2>=-e)&(inn|~got[y0:y1,x0:x1])
            if not ok.any(): continue
            B=np.stack([b0[ok],b1[ok],b2[ok]],1);p=B@pos[tr]*sz/T;n=B@nr[tr];n/=np.linalg.norm(n,axis=1)[:,None]
            w=np.abs(n)**6;w/=w.sum(1)[:,None];o=si*.31
            s3=lambda X:samp(X,p[:,[2,1]]*[1,-1]+o)*w[:,:1]+samp(X,p[:,[0,2]]+.37+o)*w[:,1:2]+samp(X,p[:,[0,1]]*[1,-1]+.71+o)*w[:,2:]
            up=ss(.35,.9,n[:,1])[:,None];c=s3(G) if own else (s3(ROCK)*(1-up)+s3(G)*up)*(AO['light']+(1-AO['light'])*ss(AO['foot'],AO['top'],(B@pos[tr][:,1]-bb[1])/(bb[4]-bb[1])))[:,None]
            iy=gy[ok].astype(int);ix=gx[ok].astype(int);out[iy,ix]=c;mask[iy,ix]=s3(GREEN)[:,:1]*up;got[iy,ix]|=inn[ok]
    filled=out.sum(-1)>0
    if own: return t,np.clip(base*(1-mask)+out*lit*mask,0,1)
    out*=shade;out[~filled]=out[filled].mean(0)
    return t,np.clip(out,0,1)
tx={'rocks':'free_rock_assets_pack_rockscollection_base.*'}
TILE={'coast_rocks_03':12}
if __name__=='__main__':
    import io
    for n,c in cols.items():
        t,o=bake(c,TILE.get(n,6)); f=io.BytesIO(); Image.fromarray((srgb(o)*255+.5).astype('u1')).save(f,'JPEG',quality=86); f=f.getvalue()
        for old in glob.glob(TEX+n+'_cliff.*.jpg'): os.remove(old)
        name='%s_cliff.%s.jpg'%(n,hashlib.sha256(f).hexdigest()[:8]); open(TEX+name,'wb').write(f); print("%s: '%s',"%(n,name),len(f)//1024,'KB')
