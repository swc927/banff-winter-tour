// One rooted plant (or a tiller clump for wheat) per outdoor instance.
// Geometry in metres, local Y up. Sunflower heads face mostly +Z.
import * as T from 'three'
import {crops} from './acreage.js'
import {Plant,gardenFinish,growers,bindBreeze,marginCurl} from './crops.js'
export {setBreeze} from './crops.js'
const {sin,cos,sqrt,PI}=Math,turn=2*PI,golden=2.399963
const radial=(a,d,y)=>[d*cos(a),y,d*sin(a)]
const root=[0,-.025,0]
const stem=0,blade=1,ribbon=3,palmate=4,narrow=5,taproot=-8,fixed=-7,fruitSkin=-2,disc=-3,petal=-4,ear=-5,spike=-6

function fieldFinish(){
  const m=gardenFinish(),base=m.onBeforeCompile
  m.onBeforeCompile=(shader,renderer)=>{
    base(shader,renderer)
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Differentiate the seed spirals, fluted rays and staggered grain.
      // Suppress the very fine pattern as a stalk recedes.
      float band=blade.y;
      float weave=1.-smoothstep(.016,.07,max(fwidth(band),fwidth(blade.x)));
      if(blade.z<-5.5){
        diffuseColor.rgb*=1.+.20*sin(51.*band+6.28*blade.x)*weave;
      }else if(blade.z<-4.5){
        diffuseColor.rgb*=1.+.20*sin(53.*band-4.*abs(blade.x))*weave;
      }else if(blade.z<-3.5){
        diffuseColor.rgb*=1.+.19*cos(blade.x*22.+band*2.)*weave;
      }else if(blade.z<-2.5){
        float theta=3.14159*blade.x;
        float a=sin(34.*theta+132.*band)*cos(21.*theta-97.*band);
        float seed=smoothstep(.015,.84,a)*weave*smoothstep(.08,.19,band);
        diffuseColor.rgb+=mix(vec3(.11,.055,.012),vec3(.48,.23,.008),smoothstep(.51,.86,band))*seed;
        diffuseColor.rgb*=.84+.16*a*weave;
      }else if(blade.z<-1.5){
        diffuseColor.rgb*=1.+.065*weave*cos(blade.x*117.+sin(band*9.));
      }
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      if(blade.z<-2.5&&skin==0.)roughnessFactor=.62;
    `)
  }
  return m
}

function leek(p){
  // Overlapping sheaths separate into alternate, folded blue-green blades.
  p.grid(6,12,stem,(t,q)=>{
    const a=turn*q,r=(.029+.007*cos(t*6.5))*(1+.047*cos(6*a+t))
    return [r*cos(a),.205*t-.023,r*sin(a),t<.43?0xe0dcaa:t<.82?0xa3b46b:0x437245,.75+.25*t]
  })
  for(let k=0;k<13;k++){
    const power=k/12
    const a=k*PI+.87*sin(k*3.8)+.37*p.r(),b=cos(a),d=sin(a)
    const spread=.326-.258*power,h=.086+.595*power+.082*p.r(),lo=.039+k*.011
    const twist=sin(k*1.87)*1.65,hook=.014+.034*p.r()
    p.grid(12,4,ribbon,(t,q)=>{
      const u=2*q-1,curl=marginCurl(t,u,k)
      const w=.034*(1-.15*t-.81*t**7)*(1+.044*curl)
      const rot=twist*t**1.5+.13*t*sin(11*t+k)
      const fold=w*(Math.abs(u)*(.62-.41*t)+.12*curl+.058*sin(u*7.+k)*t)
      const x=.019*(1-power)+spread*t*t+fold*cos(rot)+.014*sin(t*3.71+k)*t
      const z=u*w*cos(rot)-fold*sin(rot)+.034*t*t*sin(5*k)
      const y=lo+h*t+.203*(1-power)*sin(PI*t)+w*u*sin(rot)+fold*.38-hook*t**8
      return [x*b-z*d,y,x*d+z*b,t<.17?0x98ac60:k%3?0x327262:0x499067,.61+.29*t+.23*u*u+.06*cos(k+5*t)+.049*sin(u*10+k)+.08*curl]
    })
  }
}

function greens(p,chard){
  if(!chard){
    p.bulb([0,-.012,0],.078,.097,0x842139,5,.038,8,15,taproot)
    p.stick([0,-.094,0],[.017,-.155,.004],.018,0x8e3340,.006,6,fixed)
    p.stick([.017,-.155,.004],[.009,-.197,.013],.006,0x9c5646,.001,4,fixed)
  }
  const n=chard?14:12
  const tone=chard?[0x246132,0x447c33,0x276d35]:[0x39552c,0x6a7835,0x46702f]
  for(let k=0;k<n;k++){
    const a=k*golden+.31*p.r(),q=k/n,b=cos(a),d=sin(a)
    const rib=chard?[0xf5ae21,0xf8d96a,0xeb6514,0xec4431][k%4]:0xb83449
    const y=chard?-.009:.047,phase=turn*p.r()
    const top=(chard?.24+.25*q:.102+.194*q)*(.94+.12*p.r())
    const reach=(1-.71*q)*(chard?.302:.265),width=(chard?.111:.093)*(1-.37*q)
    // Both the coloured rib and the crinkled blade follow the same curve.
    const axis=(t,side,fold)=> {
      const x=reach*t*t+.041*sin(2.9*t)-fold
      const h=y+top*t+.119*(1-q)*sin(t*PI)+.36*fold
      const z=side+.029*sin(phase+t*3)*t
      return [x*b-z*d,h,x*d+z*b]
    }
    p.grid(8,3,stem,(t,v)=>{
      const r=(chard?.014:.008)*(.15+.85*(1-t*t))
      return [...axis(t,r*cos(turn*v),r*(.18+.78*sin(turn*v))),rib,.67+.39*t]
    })
    // Keep the petiole colour along the midrib as the margins flutter.
    p.grid(10,6,chard?7+k%4:6,(t,v)=>{
      const u=v*2-1,w=width*(.007+sin(PI*t**1.12)**.72)
      const wave=sin(28.7*t+phase+u*2.57),edge=u*u
      const curl=marginCurl(t,u,phase)
      const side=u*w*(1+.134*wave*edge+.135*curl)
      const ribs=sin(37*t-8*Math.abs(u)-1.56*u+.19*phase)
      const fold=w*(edge*(.39+.21*wave)+.11*sin(k+t*6.1)*u+.068*sin(11*u+7*t)*u+.157*curl+.091*ribs*Math.abs(u))
      return [...axis(.25+.75*t,side,fold),tone[k%3],.59+.43*t+.13*edge+.12*wave*Math.abs(u)]
    })
  }
}

function squash(p){
  // Flatten the base into the bed, deepen the furrows at the shoulders.
  function pumpkin(x,z,r,h,n,col){
    const tilt=.081*(p.r()-.5),phase=turn*p.r()
    p.grid(8,n*4,fruitSkin,(t,q)=>{
      const a=q*turn,lobe=cos(n*a),g=sin(t*PI)
      const width=r*(.004+g**.64)*(.941+.058*lobe+.023*sin(3*a+phase))
      const y=h*(.863-cos(PI*t)+.061*lobe*g-.232*t**11+tilt*g*cos(a))
      const angle=a+.08*t+.019*sin(3*a+phase)
      return [x+width*cos(angle),y,z+width*sin(angle),col,(.53+.52*t)*(.84+.16*lobe+.04*sin(5*a+phase))]
    })
    const neck=[x,h*1.59,z],bend=[x+.014,h*1.88,z-.018],tip=[x-.019,h*2.1,z-.044]
    p.stick(neck,bend,.034,0x75712b,.018,7,fixed)
    p.stick(bend,tip,.018,0x645530,.014,6,fixed)
    p.stick(tip,[tip[0]-.005,tip[1]+.004,tip[2]],.014,0xb9a063,.001,6,fixed)
  }
  pumpkin(-.186,.153,.224,.188,10,0xf57412)
  pumpkin(.236,-.042,.159,.124,8,0xff9820)
  for(let j=0;j<4;j++){
    const a=turn*(j+.54)/4+.1*(p.r()-.5),bend=radial(a+.18,.268,.038)
    const tip=radial(a,.494,.024),end=radial(a-.129,.617,.028)
    p.stick(root,bend,.012,0x829a3b,.009,4)
    p.stick(bend,tip,.009,0x809739,.007,4)
    p.stick(tip,end,.007,0x768c36,.003,4)
    // At the runner tip a young tendril curls around a horizontal axis.
    p.grid(8,3,stem,(t,q)=>{
      const arc=turn*1.36*t,r=.028-.011*t
      const x=.071*t,z=r*sin(arc)+.002*cos(turn*q)
      return [end[0]+x*cos(a)-z*sin(a),end[1]+.028-r*cos(arc)+.002*sin(turn*q),end[2]+x*sin(a)+z*cos(a),0xa2b94b]
    })
    for(const s of [-1,1]){
      const v=a+s*.822,b=cos(v),d=sin(v)
      const leaf=radial(a+s*.13,.383+.066*s,.157+.104*p.r())
      p.stick(s<0?bend:tip,leaf,.009,0x6a8e31,.006,4)
      // A fan of five primary veins radiating from the petiole. Each lobe
      // lifts on its vein and sags between veins and towards its point.
      p.grid(5,16,palmate,(t,q)=>{
        const u=q*2-1,angle=u*2.2,lobe=cos(4*PI*u)+.28*sin(29*PI*u+3*j)*t*t
        const r=(.004+t)*(.25-.119*u*u)*(1+.16*lobe+.04*sin(7*u+j))
        const x=r*cos(angle),z=r*sin(angle)
        const y=.055*sin(PI*t)-.086*t*t+.024*t*lobe+.022*t*sin(5*u+j)+.008*t*sin(23*u+18*t+j)
        return [leaf[0]+x*b-z*d,leaf[1]+y,leaf[2]+x*d+z*b,s>0?0x49852c:0x306b34,.61+.34*t+.092*lobe+.052*sin(8*q+j)]
      })
    }
  }
}

function sunflower(p){
  // The heavier head bows forwards on a narrow neck. Lower leaves hang
  // outwards while younger leaves stand closer to the stem.
  const bow=.064+.063*p.r(),lean=.068+.292*p.r(),drift=.045*(p.r()-.5)
  const trunk=t=>[.055*sin(t*4)+drift*t,1.64*t-.022,.067*t*t+bow*t**13]
  p.grid(13,7,stem,(t,q)=>{
    const [x,y,z]=trunk(t),r=.022-.011*t+.003*t**10,a=turn*q
    return [x+r*cos(a),y-r*sin(a)*t**10,z+r*sin(a),0x718534,.67+.29*t+.08*cos(3*a+t)]
  })
  for(let i=0;i<11;i++){
    const a=golden*i+.31*p.r(),b=cos(a),d=sin(a),base=trunk(.16+i*.072)
    const w=(1.06-.004*i*i)*(.92+.15*p.r()),fall=.094+.067*p.r()-.008*i
    const petiole=[base[0]+.081*b,base[1]+.071,base[2]+.081*d]
    p.stick(base,petiole,.009,0x678029,.005,4)
    p.grid(12,4,blade,(t,q)=>{
      const u=q*2-1,edge=u*u,teeth=cos(12*PI*t)+1.31*marginCurl(t,u,i)
      const width=.133*w*(.01+sin(PI*t**.69)**.72)*(1+.078*teeth*edge)
      const side=u*width+.025*t*t*sin(i*3.1+t)
      const x=.271*w*t-.061*edge*sin(PI*t)**.55*(1-t)
      const y=.058*sin(PI*t)-fall*t*t+width*(.16*u*sin(i+3*t)-.23*edge+.066*teeth*edge+.057*sin(t*33-6*Math.abs(u))*edge)
      return [petiole[0]+x*b-side*d,petiole[1]+y,petiole[2]+x*d+side*b,
        i%2?0x549129:0x397632,.55+.39*t+.11*edge+.055*cos(i+u*3+t*8)]
    })
  }
  const [x,y,z]=trunk(1),s=sin(lean),c=cos(lean)
  function plane(a,r,offset,h,tone,f,droop=0){
    const u=r*cos(a)-offset*sin(a),v=r*sin(a)+offset*cos(a)
    return [x+u,y+v*c+h*s-droop,z-v*s+h*c,tone,f]
  }
  p.grid(4,16,stem,(t,q)=>plane(turn*q,.108*t+.001,0,.037*t*t-.024,0x63802a,.72+.24*t))
  for(let j=0;j<14;j++){
    const a=j*turn/14
    p.grid(2,2,stem,(t,q)=>plane(a,.056+.087*t,.032*(2*q-1)*(.02+sin(t*PI)),-.007-.042*t*t,0x759936,.93))
  }
  for(let i=0;i<34;i++){
    const a=turn*(i+.37*p.r())/34,length=.096+.042*p.r(),bend=.059*p.r()-(i%2?.061:.033)
    const tone=[0xffb520,0xffc91a,0xffd320,0xffb306][i%4]
    const roll=.032*(p.r()-.5),droop=.009+.025*p.r()
    p.grid(5,2,petal,(t,q)=>{
      const u=q*2-1,w=.024*(sin(PI*t**.92)**.62+.034)*(1+.14*marginCurl(t,u,i))
      return plane(a,.086+length*t,u*w+roll*t*t,.019+bend*t*t+.012*sin(PI*t)*(u*u+.82*u*sin(i)+.54),tone,.52+.63*t+.086*u*u,droop*t**3)
    })
  }
  // Raised florets in a pair of interlocking spiral families. The central
  // disc and the outer pollen ring have different densities and colours.
  if(p.detail)for(let i=0;i<730;i++){
    const a=golden*i,ratio=sqrt((i+.44)/730),r=.103*ratio
    const depth=.057-.033*ratio*ratio+.004*ratio*sin(67*ratio+11*a)*cos(5*a-31*ratio)
    const pollen=ratio>.77+.025*cos(17*a)
    const tint=pollen?(i%3?0xcc7717:0xe8a027):(i%3?0x392014:0x5b3210)
    p.grid(1,5,stem,(t,q)=>{
      const phi=turn*q,rad=.0039*(1-.81*t)
      return plane(a,r+rad*cos(phi),rad*sin(phi),depth+.001+t*(pollen?.006:.0035),tint,(.51+.52*t)*(1+.16*sin(i)))
    })
  }
  p.grid(7,24,disc,(t,q)=>{
    const a=turn*q,grain=sin(67*t+11*a)*cos(5*a-31*t)
    return plane(a,.106*t*(1+.024*cos(5*a))+.0001,0,.057-.033*t*t+.004*t*grain,
      t<.23?0x735028:t<.78?0x422311:0xa95611,.96+.29*grain+.1*cos(9*a))
  })
}

function grain(p){
  // A tuft of independent culms. Alternate the last two flag leaves.
  for(let k=0;k<15;k++){
    const a=k*golden,b=cos(a),d=sin(a),r=sqrt(k/15)*.25
    const lean=.073*p.r()+.008,h=.72+.261*p.r(),bend=.032+.051*p.r()
    const node=t=>[(r+lean*t)*b,h*t-.021,(r+lean*t)*d]
    p.stick(node(0),node(1),.006,0xbd9c42,.003,3)
    for(let i=0;i<2;i++){
      const angle=a+PI*i+.13
      p.leaf(node(.44+i*.29),angle,.122+.048*p.r(),.057-i*.029,.017,i?0xdfb846:0xc4912c,.065,.26,.038,4,p.detail?2:1,narrow)
    }
    const [x,y,z]=node(1)
    p.grid(8,3,ear,(t,q)=>{
      const w=(p.detail?.01:.016)*sin(PI*t)**.68*(1+.17*cos(8*t*PI+turn*q))+.0027
      const side=bend*t*(.55+.45*t),angle=q*turn+2*t
      return [x+w*cos(angle)+side*b,y+.156*t,z+w*sin(angle)+side*d,
        k%3?0xe6b145:0xf4c957,.75+.37*t+.18*cos(8*t*PI+turn*q)]
    })
    // Alternating pairs of swollen grains nest along the bent rachis.
    // Each glume has a darker keel and a narrow shoulder at the awn.
    if(p.detail)for(let i=0;i<14;i++){
      const v=.07+.057*i,theta=a+PI*i+.49*sin(i*1.72)
      const width=(.007+.002*sin(PI*v))*(1-.27*v)
      p.grid(3,5,ear,(t,q)=>{
        const s=v+.206*t,phi=q*turn
        const drift=bend*s*(.55+.45*s),off=.006+.017*t-.005*t*t
        const w=width*sin(PI*t)**.63
        return [x+drift*b+off*cos(theta)+w*cos(phi),y+.156*s,
          z+drift*d+off*sin(theta)+w*sin(phi),i%3?0xeac063:0xcd9242,.61+.54*t+.13*cos(phi-theta)]
      },true)
    }
    // Slender awns grow from successive spikelets along the bent ear.
    for(let j=0;j<7;j++)p.grid(1,1,stem,(t,q)=>{
      const base=.19+.108*j,r=bend*base*(.55+.45*base)+.048*t
      const o=.008+.031*t,angle=a+golden*j,width=(q-.5)*(t?.0003:.0034)
      return [x+r*b+o*cos(angle)+width*sin(angle),y+.156*base+.084*t,z+r*d+o*sin(angle)-width*cos(angle),0xeec565]
    })
  }
}

function lavender(p){
  // Silvery lanceolate leaves below whorls of violet flowers.
  for(let k=0;k<19;k++){
    const a=golden*k+.28*p.r(),b=cos(a),d=sin(a),r=sqrt(k/19)*.278
    const reach=.38+.144*p.r()-.59*r,h=.113+.049*p.r()
    const node=t=>[r*(.164+.836*t)*b,reach*t-.022,r*(.164+.836*t)*d]
    const tone=[0x7842a5,0x9d6abd,0x8752cb,0x654290][k%4]
    p.stick(node(0),node(1),.004,0x648364,.002,3)
    for(let j=0;j<6;j++){
      const angle=a+1.96*j
      p.leaf(node(.105+j*.117),angle,.101+.035*p.r(),.064,.015,j%2?0x65845d:0x809c77,.028,.33,.042,p.detail?4:2,p.detail?2:1,narrow)
    }
    const [x,y,z]=node(1)
    if(p.detail)for(let floret=0;floret<24;floret++){
      const u=floret*golden,t=.1+.16*Math.floor(floret/4)+.03*sin(u)
      const base=.015+.01*sin(PI*t),tip=.004+.005*sin(PI*t)
      const cx=x+r*.123*t*b+base*cos(u),cz=z+r*.123*t*d+base*sin(u)
      p.grid(1,7,spike,(v,q)=>{
        const f=v,ray=turn*q,lip=.5+.5*cos(ray-u)
        const off=tip*(.41+.59*f+.23*f*sin(3*ray+u))
        return [cx+.013*f*cos(u)+off*cos(ray),y+h*t+(.014-.008*lip)*f+.003*sin(3*ray+u),cz+.013*f*sin(u)+off*sin(ray),
          floret%3?0xab77df:0x8760cc,.58+.58*f]
      })
    }
    p.grid(10,4,spike,(t,q)=>{
      const u=q*turn+t*3.2+k,open=sin(PI*t)**.51
      const width=(.007+.018*open)*(.83-.31*cos(10*PI*t))*(1-.28*t)*(1+.16*sin(u+7*t))
      return [x+width*cos(u)+r*.123*t*b,y+h*t+.006*open*sin(3*u),z+width*sin(u)+r*.123*t*d,
        t>.79?0xb880f6:t<.09?0x695280:tone,.73+.25*open-.18*cos(10*PI*t)]
    })
  }
}

function carrot(p){
  // A pair of roots with staggered shoulders and independently fanned foliage.
  for(const s of [-1,1]){
    const offset=p.p.length
    growers.carrot(p)
    for(let j=offset;j<p.p.length;j+=3){
      p.p[j]+=.102*s
      p.p[j+2]+=.036*s
    }
  }
}

const batches=[]
let finish,shadow
export function plantLibrary(variant=0){
  if(batches[variant])return batches[variant]
  const {kale,savoy,red,lettuce}=growers
  const forms={kale,savoy,red,lettuce,carrot,leek,beet:p=>greens(p,false),
    chard:p=>greens(p,true),squash,sunflower,grain,lavender}
  const plants={}
  const material=finish??=fieldFinish()
  const depth=shadow??=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  depth.onBeforeCompile=s=>bindBreeze(s)
  const sizing={kale:1.12,savoy:1.36,red:1.34,lettuce:1.22,carrot:1.32}
  for(const [name,,,height] of crops){
    const seed=5925+37*Object.keys(plants).length+983*(variant%4)
    // The first visit only builds meshes that can be seen from this row.
    Object.defineProperty(plants,name,{enumerable:true,configurable:true,get(){
      const p=new Plant(seed,variant>=4,false,name)
      forms[name](p)
      const geometry=p.geometry(),s=sizing[name]??1
      geometry.computeBoundingBox()
      geometry.scale(s,height/geometry.boundingBox.max.y,s)
      const value={geometry,material,depth}
      Object.defineProperty(plants,name,{enumerable:true,value})
      return value
    }})
  }
  return batches[variant]=plants
}
