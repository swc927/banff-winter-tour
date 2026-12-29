"""Derive slope and shelter maps from the two packed DEMs. Added detail is synthetic."""
from pathlib import Path
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
import numpy as np
import subprocess
art=Path(__file__).resolve().parents[1]/'art'
rng=np.random.default_rng(22271)
def soft(a,b,x):
 t=np.clip((x-a)/(b-a),0,1)
 return t*t*(3-2*t)
def fnoise(size):
 grid=rng.standard_normal((size,size)).astype('f')
 u=(np.arange(2048,dtype='f')+.5)*size/2048
 return map_coordinates(grid,np.meshgrid(u,u),order=3,mode='reflect')
for site in ('lake','rail'):
 img=np.asarray(Image.open(art/(site+'.png')),dtype='f')
 dem=(img[:,:,0]*16+img[:,:,1]/16)-1024
 # Surface gradients are computed at 16 m intervals. Preserve ridge position
 # and use an unsharp mask to partially restore the rounded divides.
 pos=(np.arange(2048,dtype='f')+.5)/2
 h=map_coordinates(dem,np.meshgrid(pos,pos,indexing='ij'),mode='nearest')
 unfocus=gaussian_filter(h,4.2)
 h+=.66*(h-unfocus)
 steep=soft(.18,.79,np.hypot(*np.gradient(unfocus,16)))
 rough=(fnoise(280)*6.0+fnoise(670)*3.8+fnoise(1260)*2.3)
 h+=rough*steep
 dy,dx=np.gradient(h,16)
 light=np.zeros_like(h)
 for step in (2,7,20,54):
  light+=np.clip((h-gaussian_filter(h,step))/(step*16),-.48,.48)
 shelter=.51+.47*light
 baked=np.stack((.5+.276*np.arctan(dx),.5+.276*np.arctan(dy),shelter),axis=2)
 Image.fromarray((np.clip(baked,0,1)*255+.5).astype('uint8')).save(art/(site+'-slope.webp'),quality=94,method=5)
 print(site,'slope ready',flush=True)
