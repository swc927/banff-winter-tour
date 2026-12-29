import * as T from 'three'
import {TAU,sin,cos,sqrt,atan2,abs,sides,black,hoof,bone,eye,pale,V,pivot,cloth,pigment,Skin,contact} from './sculpt.js'

import {mount} from './mounts.js'
import {farmer} from './farmers.js'
import {smallStock} from './stock.js'
function breath(group,emitters){
  // World-space puffs trail the nose after each exhalation.
  const points=new Float32Array(emitters.length*3*4), alpha=new Float32Array(points.length/3)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(points,3))
  geo.setAttribute('puff',new T.BufferAttribute(alpha,1))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute float puff; varying float a;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(255.*projectionMatrix[1][1]/max(1.,-mv.z),1.,96.);
        a=puff;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying float a;
      void main(){
        #include <logdepthbuf_fragment>
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.93,.965,1.,a*(1.-smoothstep(.01,.5,d)));
      }`
  })
  const cloud=new T.Points(geo,mat);cloud.frustumCulled=false;cloud.renderOrder=4;group.add(cloud)
  const n=V(0,0,0),inv=new T.Matrix4()
  return (t,wind)=>{
    group.updateWorldMatrix(true,false)
    inv.copy(group.matrixWorld).invert()
    emitters.forEach(([node,offset,strength],k)=>{
      node.updateWorldMatrix(true,false)
      n.set(...offset).applyMatrix4(node.matrixWorld).applyMatrix4(inv)
      for(let j=0;j<4;j++){
        const i=4*k+j, u=((t*(.4+.027*(k%4))+k*.211-j*.042+2)%1)*2.5
        points[3*i]=n.x+wind*u*.58+.044*sin(j+k+t)
        points[3*i+1]=n.y+u*.26+.058*sin(j*6.91+t*3)
        points[3*i+2]=n.z+u*(.06-.1*wind)
        alpha[i]=u<1?strength*.18*sin(u*Math.PI)**1.15:0
      }
    })
    geo.attributes.position.needsUpdate=geo.attributes.puff.needsUpdate=true
  }
}

function fodder(group){
  const hay=new Skin(),ao=contact(group)
  let seed=206
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  for(const [x,z,l,h,w] of [[3.483,-.47,3.81,.553,.33],[-.7,-.616,1.74,.173,.236]]){
    const wood=0x65442b, end=0x7a5636
    if(h>.5){
      for(const side of sides){
        for(const u of [-1,0,1]){
          const a=x+w*.78*side,b=z+l*.47*u
          hay.rod([a,-.025,b],[a,.597,b],.052,end,.052,6)
        }
        for(let j=0;j<3;j++){
          const a=x+w*(.74+.095*j)*side
          hay.rod([a,.271+.12*j,z-l*.49],[a,.271+.12*j,z+l*.49],.073,j===1?wood:end,.073,6)
        }
        for(let j=0;j<3;j++){
          const b=z+l*.487*side
          hay.rod([x-w,.266+.12*j,b],[x+w,.266+.12*j,b],.069,wood,.069,6)
        }
      }
    }
    for(let i=0;i<12;i++){
      const p=z+(i/11-.5)*l*.77
      hay.ell(x,h-.097,p,w*.917,.213,l*.106,0xb48a42,.05,0,10)
    }
    for(let i=0;i<320;i++){
      const k=2*rnd()-1
      const X=x+w*.82*k,Z=z+l*.94*(rnd()-.5)
      const y=h+.143-.105*k*k+.033*sin(Z*18)+.049*rnd()
      hay.rod([X,y,Z],[X+.22*(rnd()-.5),y+.118*(rnd()-.42),Z+.313*(rnd()-.5)],.009,[0xae7837,0xc99441,0xd1ae59,0xe2be6e][i%4],.003,3)
    }
    ao.patch(x,z,w*2.18,l*.711,.52)
  }
  for(let k=0;k<125;k++){
    const x=3.48+(rnd()-.5)*1.79,z=-.4+4.13*(rnd()-.5)
    hay.rod([x,.016,z],[x+.223*(rnd()-.5),.017,z+.246*(rnd()-.5)],.006,0xc39849,.003,3)
  }
  hay.build(group);ao.finish()
}

export function addLife(group,rail,uniforms){
  const yard=pivot(group)
  yard.name='Winter feeding'
  const animate=[],emitters=[]
  mount(yard,[-4.15,0,1.05],'horse',rail?1:0,1.024,-.28,emitters,animate,.31)
  mount(yard,[5.008,0,.62],'cow',rail?1:0,1.016,Math.PI+.036,emitters,animate,1.12)
  mount(yard,[5.09,0,-1.717],'cow',rail?0:1,1.059,Math.PI+.168,emitters,animate,4.34)
  for(const [i,entry] of [[-1.45,-.236,-.02,.977],[.06,-.609,3.02,1.021],[-1.23,-1.518,-.82,.83],[-.67,-2.116,-1.76,.94]].entries()){
    smallStock(yard,...entry,false,1.73*i,animate)
  }
  smallStock(yard,-2.541,3.05,rail?.21:.52,1.035,true,.15,animate)
  fodder(yard)
  farmer(yard,true,rail,emitters,animate)
  farmer(yard,false,rail,emitters,animate)
  const vapor=breath(yard,emitters)
  function update(t,dusk,wind){
    for(const fn of animate)fn(t,wind)
    vapor(t,wind)
  }
  update(0,0,1)
  return update
}
