import * as T from 'three'
import {randomSource} from './land.js'

// White marks compressions, green marks lamplight and blue marks contact shade.
export function snowPaths(rail){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1536
  const ctx=canvas.getContext('2d')
  const r=randomSource(rail?6216:6153)
  ctx.fillStyle='#000';ctx.fillRect(0,0,1536,1536)
  ctx.setTransform(16,0,0,16,768,768)
  ctx.globalCompositeOperation='lighter'
  function mark(x,z,rx,rz,tint,angle=0){
    ctx.save();ctx.translate(x,z);ctx.rotate(angle);ctx.scale(rx,rz)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,tint);g.addColorStop(.55,tint);g.addColorStop(1,'transparent')
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  function route(start,end,sideways){
    const [a,b]=start,[c,d]=end
    const n=Math.floor(Math.hypot(c-a,d-b)/.58), angle=Math.atan2(a-c,d-b)
    for(let i=0;i<n;i++){
      const f=i/n
      const x=a+(c-a)*f+Math.sin(f*5)*sideways,z=b+(d-b)*f
      mark(x,z,.82,.84,'#180000')
      const dx=(i%2===0?.106:-.106)
      mark(x+dx*Math.cos(angle)+r()*.02,z+dx*Math.sin(angle),.115,.216,'#bb0000',angle+r()*.24-.12)
    }
  }
  route([1,23],[4,-9],1.4)
  route([.6,4.2],[-10,-9.4],.95)
  route([16.8,-2],[4,-9],.34)
  route([-7,3],[9,3.4],.14)
  for(let i=0;i<430;i++){
    let x=r()*15-7.5,z=r()*6.5-3
    mark(x,z,.064+r()*.17,.12+r()*.18,'#570000',r()*Math.PI)
  }
  for(const [x,z] of [[-10,-9],[4,-9],[17,-2]]){
    mark(x,z,4.1,4.1,'#00bb00')
    mark(x,z,2.1,2,'#007300')
  }
  for(const [x,z,w,h] of [[-11.6,-16,9,8],[4.8,-16,7,7],[20,-6,6,6]])mark(x,z,w,h,'#0000c5')
  const tex=new T.CanvasTexture(canvas)
  tex.flipY=false;tex.anisotropy=4
  return tex
}
