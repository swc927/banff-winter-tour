"""Fetch, sample and bake mountain relief in metres. No photographic textures."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import numpy as np, requests, math, time
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter, zoom
out=Path(__file__).resolve().parent.parent/'art'
cache=out.parent/'cache'
out.mkdir(exist_ok=True)
cache.mkdir(exist_ok=True)
sites=[('lake',51.2276,-115.4967,180),('rail',51.3994,-116.1284,255)]
def get(pair):
 x,y=pair
 file=cache/f'{x}-{y}.png'
 if not file.exists():
  for k in range(5):
   try:
    r=requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{x}/{y}.png',timeout=15)
    r.raise_for_status()
    im=Image.open(BytesIO(r.content))
    assert im.size==(256,256)
    file.write_bytes(r.content)
    break
   except Exception as e:
    print(e,flush=True)
    time.sleep(1+k*2)
 rgb=np.asarray(Image.open(file),dtype=np.float32)
 return rgb[:,:,0]*256+rgb[:,:,1]+rgb[:,:,2]/256-32768.
def getmap(lat,lon):
 tx=(lon+180)/360*4096
 ty=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*4096
 a,b=math.floor(tx)-3,math.floor(ty)-3
 pitch=40075016.686*math.cos(math.radians(lat))/4096/256
 with ThreadPoolExecutor(7) as e:
  data=np.block([list(e.map(get,[(a+x,b+y) for x in range(7)])) for y in range(7)])
 def sample(x,z):
  return map_coordinates(data,[(ty-b)*256-.5+z/pitch,(tx-a)*256-.5+x/pitch],order=3,mode='nearest')
 return sample
import json
from PIL import ImageDraw
from scipy.ndimage import distance_transform_edt as edt

def ease(t):
 t=np.clip(t,0,1)
 return t*t*(3-2*t)

def pack(file,h,mask):
 q=np.rint((h+1024)*16).astype('uint16')
 img=np.stack((q//256,q%256,np.clip(mask*255+.5,0,255)),axis=-1).astype('uint8')
 Image.fromarray(img).save(out/(file+'.png'),compress_level=9)

def smoothnoise(n, scale, dim):
 arr=rng.standard_normal(size=(n,n)).astype('float32')
 step=np.arange(dim,dtype='float32')*n/dim
 return map_coordinates(arr,np.meshgrid(step,step),order=3,mode='grid-wrap')*scale

def lot(x,z,cx,cz,a,w,d):
 u,v=x-cx,z-cz
 return ease((w+14-abs(u*math.cos(a)-v*math.sin(a)))/14)*ease((d+14-abs(u*math.sin(a)+v*math.cos(a)))/14)

def localsite(name,x,z,h):
 n=lambda a,b:smoothnoise(a,b,len(x))
 radius=np.hypot(x,z)
 relief=n(32,2.8)+n(62,1.6)+n(134,.79)+n(260,.33)+n(443,.13)
 if name=='lake':
  pts=json.loads((Path(__file__).parent/'lake.json').read_text())
  im=Image.new('L',(len(x),len(x)))
  d=ImageDraw.Draw(im)
  for way in ['shore','canal']:
   d.polygon([(round(512-i/2),round(512-j/2)) for i,j in pts[way]],255)
  m=np.asarray(im)>128
  bank=gaussian_filter((edt(~m)-edt(m))*2,1.34)+n(76,1.1)+n(240,.45)
  ice=ease((1-bank)/3)
  land=.2+np.maximum(0,bank)*.126+relief*.56
  land=np.maximum(.16+.034*bank,land)
  land=land*ease((bank+1)/10)
  inland=h+relief
  ss=ease((bank-38)/220)
  h=land*(1-ss)+np.maximum(land*.32,inland)*ss
  h=h*(1-ice)+ice*(n(60,.022)+n(220,.014))
  for L in [(55,338,.73,33,10),(-40,366,.5,24,11)]:
   t=lot(x,z,*L)
   h=h*(1-t)+(4.3+.012*(z-338)+.003*x)*t
  # Keep the end of the peninsula high enough to support its stand of spruces.
  h=np.maximum(h,.9*ease((-np.hypot((x+6)*1.45,z-186)+18)/12))
  return h, ice
 # A fictional, gentle railway bend at the real scale of the valley floor.
 line=47*(np.cos(z/176.)-1)+.048*z
 df=x-line
 dist=abs(df)
 river=df+110+21*np.sin(z/106.)-15*np.sin(z/57.)
 bank=abs(river)-38-8*np.sin(z/70.)+n(72,2.9)+n(230,1)
 water=ease((1-bank)/3)
 h=h+relief
 hills=np.maximum(-1.7,h)+.3
 h=hills*ease((dist-44)/130)+(.04*dist+.28*relief)*(1-ease((dist-44)/130))
 h=h*ease((bank+2)/37)-2.5*(1-ease((bank+2)/37))
 h=h*ease((dist-6)/16)+(.48*ease((dist-3)/3)+.094*relief)*(1-ease((dist-6)/16))
 h=h*ease((dist-3)/3)
 return h,water

def make(name,lat,lon,brg):
 smp=getmap(lat,lon)
 rad=math.radians(brg)
 c,s=math.cos(rad),math.sin(rad)
 # East and south from the chosen centre for a local camera looking down -Z.
 def field(x,z):return smp(x*c-z*s,x*s+z*c)-(1520 if name=='lake' else 1524)
 z,x=np.mgrid[-512:513,-512:513].astype(np.float32)
 h=field(x*32,z*32)
 detail=smoothnoise(218,5.1,len(x))+smoothnoise(480,3,len(x))
 dy,dx=np.gradient(h/32.)
 h=h+detail*np.clip(np.hypot(dx,dy)*1.7,0,1)
 # March in the direction of the low sun to account for large-scale ridge occlusion.
 ray=(-.42,.47,-.83) if name=='lake' else (-.72,.55,.43)
 occ=np.full_like(h,-1e6)
 for i in np.unique(np.int32(np.geomspace(1,430,85))):
  shade=np.roll(h,(-round(i*ray[2]),-round(i*ray[0])),(0,1))
  occ=np.maximum(occ,(shade-h)/(32*i))
 shadow=1-ease((occ-ray[1]+.043)/.085)
 pack(name,h,gaussian_filter(shadow,.56))
 a=field(x*2,z*2)
 local,mask=localsite(name,x*2,z*2,a)
 blend=ease((512-np.maximum(abs(x),abs(z)))/115)
 local=local*blend+(1-blend)*a
 pack(name+'-detail',local,mask*blend)
 print(name, h.min(),h.max(),local.min(),local.max(),flush=True)

if __name__=='__main__':
 rng=np.random.default_rng(1630)
 for args in sites:make(*args)
 def fbm(start):
  return sum(smoothnoise(start*2**i,.62**i,512) for i in range(int(np.log2(512/start))+1))
 noise=np.stack([fbm(8),fbm(27),fbm(64)],axis=-1)
 Image.fromarray(np.uint8(np.clip(128+noise*43,0,255))).save(out/'grain.png')
