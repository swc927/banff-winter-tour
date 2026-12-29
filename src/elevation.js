import {grade} from './acreage.js'
import {fields} from './fields.js'
import * as T from 'three'
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export function ramp(a,b,x){const k=clamp((x-a)/(b-a)); return k*k*(3-2*k)}
export function randomSource(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
}
export function trackX(z){return 47*(Math.cos(z/176)-1)+.048*z}
export const path=s=>{
  // Invert integrated arc length instead of evenly spacing cars in Z.
  let z=s
  for(let i=0;i<3;i++){
    const a=47/176, b=.048
    const excess=.5*(a*a*(z/2-44*Math.sin(z/88))+2*a*b*176*(Math.cos(z/176)-1)+b*b*z)
    z=s-excess
  }
  return new T.Vector3(trackX(z),0,z)
}

export function field(pixels,pitch){
  const h=new Float32Array(pixels.length/4),a=new Float32Array(h.length)
  for(let i=0;i<h.length;i++){
    h[i]=pixels[4*i]*16+pixels[4*i+1]*.0625-1024
    a[i]=pixels[4*i+2]/255
  }
  return sampler(h,a,pitch)
}

export function sampler(h,a,pitch){
  const sample=(x,z,alpha=false)=>{
    let u=clamp(x/pitch+512,0,1023.9999),v=clamp(z/pitch+512,0,1023.9999)
    const i=Math.floor(u),j=Math.floor(v), k=i+j*1025, f=alpha?a:h
    u-=i;v-=j
    return (f[k]*(1-u)+f[k+1]*u)*(1-v)+(f[k+1025]*(1-u)+f[k+1026]*u)*v
  }
  sample.values=[h,a]
  return sample
}

export function district(rail,far,local){
  const yard=rail?new T.Vector3(-1,1.55,-262):new T.Vector3(132,8.05,217)
  function cleared(x,z){
    const a=x-yard.x,b=z-yard.z
    if(Math.abs(a)<36+2*Math.sin(.24*b)&&Math.abs(b)<32+2*Math.sin(.31*a))return true
    if(rail)return b>0&&b<158&&Math.abs(a+.293*b)<35&&a>-42
    return b>0&&b<94&&Math.abs(a+.42*b)<35- .09*b
  }
  function original(x,z){
    let d=Math.max(Math.abs(x),Math.abs(z))
    if(d>=1024){
      let h=far(x,z)
      // Add ridge-scale outcrops, preserving the low valley and main peak positions.
      if(h>340)h+=ramp(340,810,h)*(Math.sin(x*.0347+z*.018)*Math.sin(z*.02471+h*.043)*21+Math.sin(x*.0101-z*.0231+h*.031)*9)
      return h
    }
    let h=local(x,z)
    const u=Math.abs(x-yard.x),v=Math.abs(z-yard.z)
    if(u<57&&v<53)h=T.MathUtils.lerp(yard.y,h,ramp(0,1,Math.max((u-35)/22,(v-32)/21)))

    if(rail){
      const r=Math.abs(x-trackX(z))
      if(r<12)return ramp(2.8,6,r)*h+.14*Math.exp(-((r-3.9)**2)*2)
    }
    if(d<840)return h
    return T.MathUtils.lerp(h,far(x,z),ramp(840,1024,d))
  }
  const water=(x,z)=>Math.max(Math.abs(x),Math.abs(z))<1024?local(x,z,true):0
  const plots=fields[+rail]
  function ground(x,z){
    const h=grade(rail,x,z,original(x,z))
    if(x<13||x>260||z< -291||z>345)return h
    for(const site of plots){
      const d=Math.max(Math.abs(x-site.x),Math.abs(z-site.z))
      if(d<34)return T.MathUtils.lerp(site.y,h,ramp(19,34,d))
    }
    return h
  }
  return {ground,water,yard,cleared,far,original,plots}
}

function terrainAxis(rail,isX){
    const a=[]
    for(let i=0;i<=16384;){
      a.push(i)
      i+=i>=12288?145:i>=3072?55:i>=1024?28:i>=640?10:
          rail?(isX&&i<125?1.6:6):i<420?4.0:6
    }
    return [...a.slice(1).reverse().map(i=>-i),...a]
  }
export function groundReader(rail,position){
  const xs=terrainAxis(rail,true),zs=terrainAxis(rail,false),n=xs.length
  function cell(values,q){
    let i=0,j=values.length-1
    while(j-i>1){
      const m=(i+j)>>1
      if(values[m]<=q)i=m
      else j=m
    }
    return i
  }
  return (x,z)=>{
    const i=cell(xs,x),j=cell(zs,z)
    const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j])
    const k=3*(j*n+i)+1
    const b=position[k+3],c=position[k+n*3]
    return u+v<=1?position[k]*(1-u-v)+b*u+c*v:
      position[k+n*3+3]*(u+v-1)+b*(1-v)+c*(1-u)
  }
}
export function terrain(rail,{ground,water,far}){
  const geom=new T.BufferGeometry(), xvals=terrainAxis(rail,true),zvals=terrainAxis(rail,false)
  const n=xvals.length,m=zvals.length
  const pos=new Float32Array(n*m*3),data=new Float32Array(n*m*2)
  const idx=new Uint32Array((n-1)*(m-1)*6)
  let w=0
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const x=xvals[i], z=zvals[j], k=j*n+i
    pos[k*3]=x; pos[k*3+1]=ground(x,z); pos[k*3+2]=z
    data[2*k]=water(x,z)
    data[2*k+1]=T.MathUtils.lerp(1,far(x,z,true),ramp(1100,2100,Math.hypot(x,z)))
    if(i<n-1&&j<m-1){
      idx[w++]=k;idx[w++]=k+n;idx[w++]=k+1
      idx[w++]=k+1;idx[w++]=k+n;idx[w++]=k+n+1
    }
  }
  geom.setAttribute('position',new T.BufferAttribute(pos,3))
  geom.setAttribute('aux',new T.BufferAttribute(data,2))
  geom.setIndex(new T.BufferAttribute(idx,1))
  // Central differences on the nonuniform grid preserve the sharp skyline.
  const normals=new Float32Array(pos.length)
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const k=(j*n+i)*3, l=i>0?k-3:k, r=i<n-1?k+3:k
    const a=j>0?k-n*3:k, b=j<m-1?k+n*3:k
    const dx=(pos[l+1]-pos[r+1])/(pos[r]-pos[l])
    const dz=(pos[a+1]-pos[b+1])/(pos[b+2]-pos[a+2])
    const k1=1/Math.sqrt(dx*dx+dz*dz+1)
    normals[k]=dx*k1;normals[k+1]=k1;normals[k+2]=dz*k1
  }
  geom.setAttribute('normal',new T.BufferAttribute(normals,3))
  geom.boundingSphere=new T.Sphere(new T.Vector3(),24000)
  return geom
}
