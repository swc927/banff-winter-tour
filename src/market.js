// Produce stand, raised beds and pens. All dimensions in metres, measured
// from the centre of a quiet stretch of the farm lane.
import * as T from 'three'
import {randomSource} from './elevation.js'
import {timberGrain} from './farm.js'
import {Skin} from './sculpt.js'
import {plantLibrary} from './field-plants.js'

const {sin,cos,PI}=Math
export const beds=[[-4.48,5.46],[-1.46,5.46],[-4.48,2.08],[-1.46,2.08]]
export const stalls=[.64,-2.72,-6.08]
export const market=[-1.97,-7.35]
export const table=[-3.04,-1.86]
export const kennel=[4.58,5.51]

// One set of shared buffers for the common parts, independent of valley.
let plank,soil,grit
function patch(){
  if(soil)return
  const rnd=randomSource(345)
  const g=new T.PlaneGeometry(2.14,1.99,76,68).rotateX(-PI/2)
  const p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    const ridge=cos(x*9.45+.09*sin(z*11))
    const k=.71+.45*rnd()+.11*ridge
    colors.push(k,k,k)
    p.setY(i,.038*ridge+.021*rnd()+.009*sin(z*14+x*5))
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  soil=g
  const speck=new Skin()
  for(let i=0;i<320;i++){
    const x=(rnd()-.5)*2.03,z=(rnd()-.5)*1.9,w=.004+.016*rnd()
    const y=.038*cos(x*9.45+.09*sin(z*11))+.009*sin(z*14+x*5)
    speck.ell(x,y+.014,z,w,.71*w,1.4*w,[0x98734d,0x53341e,0x3c281a,0x735135][i%4],0,0,5)
  }
  grit=speck.build(new T.Group())
  plank=new T.BoxGeometry()
}
function label(group,text,x,y,z,w,h,colour){
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=Math.round(512*h/w)
  const ctx=canvas.getContext('2d')
  ctx.fillStyle=colour;ctx.fillRect(0,0,512,canvas.height)
  ctx.strokeStyle='#dbc590';ctx.lineWidth=4;ctx.strokeRect(9,9,494,canvas.height-18)
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold '+Math.round(canvas.height*.54)+'px Georgia, serif'
  ctx.fillStyle='#fff6d4';ctx.fillText(text,256,canvas.height*.52,452)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map}))
  sign.position.set(x,y,z)
  sign.receiveShadow=true;group.add(sign)
}
export function marketKit(group,ground,rail){
  patch()
  const boxes=[],o=new T.Object3D(),rnd=randomSource(478),produce=new Skin()
  const cedar=0xb48050,weathered=0x70462c,cream=0xffe3b5
  function box(x,y,z,w,h,d,col=cedar,pitch=0,roll=0){
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(pitch,0,roll);o.updateMatrix()
    boxes.push([o.matrix.clone(),new T.Color(col).multiplyScalar(.88+.2*rnd())])
  }
  function post(x,z,h,w=.12){
    box(x,ground(x,z)+h/2-.06,z,w,h+.12,w)
    box(x,ground(x,z)+h,z,w+.022,.046,w+.022,weathered)
  }
  function fence(x,z,u,v,h=1){
    const a=ground(x,z),b=ground(u,v),dx=u-x,dz=v-z
    for(const j of [.33,.7]){
      const y=(a+b)/2+j*h
      box((x+u)/2,y,(z+v)/2,dx+.04,.124,dz+.04,j>.6?cedar:weathered,
        dz?Math.atan2(a-b,dz):0,dx?Math.atan2(b-a,dx):0)
    }
  }
  const tops=beds.map(([x,z],i)=>{
    const y=ground(x,z)+.385
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        box(x,y-.455+.181*j,z+s*1.03,2.27,.177,.082,j===1?0x935a39:cedar)
        box(x+s*1.102,y-.455+.181*j,z,.078,.177,1.99,j===1?0x915934:cedar)
      }
      for(const t of [-1,1])post(x+s*1.12,z+t*1.04,y+.085-ground(x+s*1.12,z+t*1.04),.113)
    }
    box(x,y-.194,z+1.084,.694,.207,.034,weathered)
    label(group,'BED  '+(i+1),x,y-.194,z+1.105,.664,.197,'#2b4540')
    const earth=new T.Mesh(soil,new T.MeshStandardMaterial({vertexColors:true,roughness:1}))
    earth.receiveShadow=true
    earth.position.set(x,y,z)
    const gravel=grit.clone()
    gravel.position.copy(earth.position)
    group.add(earth,gravel)
    return earth
  })
  // A lower front rail keeps hatchlings visible from the path.
  const dishes=[],goods=[]
  for(let i=0;i<=3;i++){
    const z=2.32-3.36*i
    for(const x of [1.98,3.98,5.98])post(x,z,i===0?.72:1.06)
    for(const x of [1.98,3.98])fence(x,z,x+2,z,i===0?.72:1.04)
    if(i<3){
      fence(5.98,z-3.36,5.98,z)
      fence(1.98,z-3.36,1.98,z,i===0?.37:.71)
      const y=ground(2.54,stalls[i])
      box(2.54,y+.054,stalls[i],.54,.194,.86,weathered)
      for(const s of [-1,1]){
        box(2.54+s*.245,y+.175,stalls[i],.054,.115,.86)
        box(2.54,y+.175,stalls[i]+s*.403,.44,.115,.054)
      }
      const hay=new Skin()
      for(let j=0;j<62;j++){
        const x=rnd()*.37-.185,z=rnd()*.65-.325
        hay.rod([x,.018,z],[x+rnd()*.12-.06,.135+rnd()*.06,z+.11*rnd()-.055],.011,j%2?0xb38332:0xedcd77,.005,4)
      }
      const feed=hay.build(group)
      feed.position.set(2.54,y+.148,stalls[i])
      dishes.push(feed)
      // A visible batch beside the pen clears when the player sells it.
      const batch=new Skin()
      if(i===2){
        batch.y([[0,.105,.105],[.013,.112,.112],[.318,.112,.112],[.354,.081,.081],
          [.421,.045,.045],[.445,.05,.05],[.451,.001,.001]],(_,h)=>h>.42?0xc2311c:0xd9dfd9,28)
        batch.ell(0,.18,.11,.045,.062,.007,0x185966)
      }else{
        for(let k=0;k<6;k++){
          const y=k*.016
          batch.y([[y,.154,.13],[y+.01,.16,.136],[y+.016,.154,.13]],k%2?0xc88d4d:0x95572d,24)
        }
        if(i===0){
          for(let n=0;n<6;n++)batch.ell(.087*sin(1.047*n),.096,.061*cos(1.047*n),
            .036,.051,.036,n%2?0xf9edcd:0xdeac75,.28*n,0,14)
        }else{
          for(let n=0;n<45;n++)batch.ell(.105*sin(n*3.875),.136+.041*cos(1.72*n),
            .083*cos(n*3.875),.061,.051,.055,n%3?0xeee5c9:0xcfbeab,.35*n,0,8)
        }
      }
      const batchMesh=batch.build(group)
      batchMesh.position.set(2.54,ground(2.54,stalls[i]-.716),stalls[i]-.716)
      goods.push(batchMesh)
    }
  }
  // A slatted kennel, a brass tag and an enamel food dish.
  const [kx,kz]=kennel,ky=ground(kx,kz)
  for(let j=0;j<7;j++){
    const y=ky-.066+j*.132
    for(const s of [-1,1]){
      box(kx+s*.65,y,kz,.06,.13,1.15,0xa04330)
      box(kx+s*.499,y,kz+.567,.31,.13,.073,0xba5434)
    }
    box(kx,y,kz-.546,1.3,.13,.056,0x773425)
  }
  for(const s of [-1,1]){
    box(kx+s*.353,ky+.883,kz,.84,.072,1.41,0x3a5352,0,-s*.49)
    box(kx+s*.353,ky+.881,kz+.699,.86,.083,.068,cream,0,-s*.49)
  }
  box(kx,ky+.718,kz+.577,.741,.19,.076,weathered)
  label(group,'PIP',kx,ky+.72,kz+.619,.454,.146,'#194138')
  const bowl=new Skin(),meal=new Skin()
  bowl.y([[0,.144,.144],[.09,.162,.162],[.101,.146,.146],[.055,.12,.12],[.048,.002,.002]],
    (_,y)=>y>.08?0xffebc8:0xa6382b,32)
  const bx=3.04,bz=5.51,by=ground(bx,bz)
  bowl.build(group).position.set(bx,by,bz)
  for(let j=0;j<73;j++){
    const a=j*2.4,r=.0132*Math.sqrt(j)
    meal.ell(sin(a)*r,.127-r*.37,cos(a)*r,.018,.017,.02,j%2?0x96532d:0xad6932,0,0,6)
  }
  const kibble=meal.build(group)
  kibble.position.set(bx,by,bz)
  const [mx,mz]=market,my=ground(mx,mz)
  const accent=rail?0xb04d30:0x317064
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=mx+3.13*s,z=mz+.87*t
    post(x,z,my-ground(x,z)+2.6,.125)
  }
  box(mx,my+2.32,mz+.91,6.36,.172,.09,weathered)
  for(let j=0;j<18;j++){
    const x=mx+(j-8.5)*.38,c=j%2?accent:cream
    box(x,my+2.59,mz,.381,.048,2.43,c,.186)
    box(x,my+2.27,mz+1.169,.381,.2,.055,c)
  }
  box(mx,my+2.275,mz+1.213,2.544,.424,.058,weathered)
  label(group,rail?'BOW VALLEY  •  MARKET':'LAKESIDE  •  MARKET',
    mx,my+2.275,mz+1.247,2.5,.4,'#213833')
  // Fruit, staggered packing cases and the family bench.
  for(let j=0;j<8;j++){
    const x=mx+.784*(j-3.5),z=mz+.06
    box(x,my+.37,z,.756,.877,1.12,weathered)
    box(x,my+.797,z,.769,.055,1.14,cedar)
    for(const t of [-1,1]){
      box(x,my+.938,z+.5*t,.76,.238,.039)
      box(x+.358*t,my+.938,z,.038,.238,.98)
    }
    for(let k=0;k<58;k++){
      const u=(rnd()-.5)*.57,v=(rnd()-.5)*.82
      produce.ell(x+u,my+1.14-.57*u*u-.23*v*v+rnd()*.05,z+v,.07,.071,.072,
        [0xd94f29,0xf7ad42,0x83a447,0xc73725][j%4],0,0,9)
    }
  }
  const [tx,tz]=table,ty=ground(tx,tz)
  for(const s of [-1,1]){
    box(tx+s*1.34,ty+.389,tz,.108,.978,.12,weathered)
    box(tx+s*1.34,ty+.19,tz+.48,.112,.55,.115,weathered)
  }
  for(const h of [.55,.71,.87])box(tx,ty+h,tz,3.22,.146,.055)
  for(let j=0;j<4;j++)box(tx,ty+.451,tz+.08+.14*j,3.18,.069,.126)
  // Flower borders stay even when the player's beds are empty.
  for(const side of [-1,1]){
    const x=side*5.94
    for(let j=0;j<10;j++){
      const z=-5+j*1.3
      post(x,z,.76)
      if(j)fence(x,z-1.3,x,z,.8)
    }
    for(let i=0;i<15;i++){
      const z=-5+i*.85,px=x+side*(.299+.22*rnd())
      const {geometry,material,depth}=plantLibrary(i%3)[i%3?'lavender':'sunflower']
      const flower=new T.Mesh(geometry,material)
      flower.customDepthMaterial=depth
      flower.position.set(px,ground(px,z)-.01,z)
      flower.rotation.y=rnd()*2.45-1.225
      flower.scale.setScalar(.79+rnd()*.28)
      flower.castShadow=flower.receiveShadow=true
      group.add(flower)
    }
  }
  produce.build(group)
  const timber=new T.InstancedMesh(plank,new T.MeshStandardMaterial({roughness:.84,map:timberGrain()}),boxes.length)
  boxes.forEach(([matrix,color],i)=>{timber.setMatrixAt(i,matrix);timber.setColorAt(i,color)})
  timber.castShadow=timber.receiveShadow=true
  group.add(timber)
  return {tops,dishes,kibble,goods}
}
