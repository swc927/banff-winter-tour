// All three scales share the same whorls, sagged boughs and frost patterns.
// Geometry is one metre tall, rooted on Y=0. The card is 0.5 m × 1 m.
import * as THREE from 'three';
import atlas from '../art/spruce.webp';

export {seed,grow} from './conifers.js'
export function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}
export function texture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Offscreen portraits and all surface textures share one local atlas.
// The runtime needs no second WebGL context or synchronous GPU readback.
export async function createSpruce(geometries) {
  const image=window.__spruceImage??new Image();
  delete window.__spruceImage;
  if(!image.src)image.src=atlas;
  const [near]=await Promise.all([geometries,image.decode()]);
  const slice=(x,y,w,h)=>{
    const c=surface(w,h);
    c.drawImage(image,x,y,w,h,0,0,w,h);
    return texture(c.canvas);
  };
  return {
    near,
    foliage:slice(0,0,1536,1024),
    cards:near.map((_,i)=>slice((i%4)*384,1024+Math.floor(i/4)*768,384,768))
  };
}
