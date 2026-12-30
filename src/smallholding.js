// This layer is built only on entering Farm Life. Everything shares the
// existing valley, terrain sampler, light rig and animated crop materials.
import * as T from 'three'
import {estates,crops} from './acreage.js'
import {clamp} from './elevation.js'
import {plantLibrary} from './field-plants.js'
import {makeWalker} from './walker.js'
import {pickingMotion} from './reach.js'
import {produceMesh} from './produce.js'
import {animal} from './menagerie.js'
import {pivot} from './sculpt.js'
import {Plant} from './crops.js'
import {bedCount,animals,seeds,people,childStage,dogName} from './homestead.js'
import {beds,marketKit,market,kennel,table,stalls} from './market.js'
import {neighbour,carrycot} from './residents.js'

const {sin,cos,PI,hypot,abs}=Math
const half=PI/2
const dog=[3.26,4.11]

// Copy the joint transforms of the original, animated stock. The new
// hierarchy has its own placement and age, sharing GPU buffers and coats.
function shareRig(source,group){
  const root=source.clone()
  group.add(root)
  const from=[],to=[]
  source.traverse(n=>from.push(n))
  root.traverse(n=>to.push(n))
  return {root,update(){
    for(let i=1;i<to.length;i++){
      to[i].position.copy(from[i].position)
      to[i].quaternion.copy(from[i].quaternion)
      to[i].scale.copy(from[i].scale)
      to[i].visible=from[i].visible
    }
  }}
}

let sprout
function seedling(){
  if(!sprout){
    // Cotyledons and first true leaves flex in the same wind as adult crops.
    const blade=new Plant(727)
    blade.stick([0,-.017,0],[0,.087,0],.006,0x809741,.004)
    for(const side of [0,PI]){
      blade.leaf([0,.068,0],side,.083,.045,.047,0x71a540,.019,.16,.083,11,8)
      blade.leaf([0,.087,0],side+half,.048,.058,.028,0x91b94f,.012,.16,.11,10,8)
    }
    const {material,depth}=plantLibrary(0).lavender
    sprout={geometry:blade.geometry(),material,depth}
  }
  const mesh=new T.Mesh(sprout.geometry,sprout.material)
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}

function plantedBed(parent,top,i){
  const group=pivot(parent,...top.position.toArray())
  const plants=[]
  let previous
  function grow(bed,inspect,mask){
    top.material.color.setHex(bed?.watered?0x513424:0x825539)
    top.material.roughness=bed?.watered?.45:.96
    const key=bed?[bed.crop,bed.growth,inspect,mask].join('-'):''
    if(previous===key)return
    previous=key
    for(const m of plants)if(m)m.visible=false
    if(!bed)return
    const ratio=bed.growth/seeds[bed.crop].days
    const [type]=crops[bed.crop],wide=type==='squash'
    const cols=wide?2:3
    for(let r=0;r<2;r++)for(let j=0;j<cols;j++){
      const k=r*cols+j,u=k*4.27+2.11*i
      if(mask&(1<<k))continue
      const x=(j-(cols-1)/2)*(wide?1:.663)+.023*sin(u),z=(r-.5)*1.31+.036*cos(u)
      const y=.038*cos(x*9.45+.09*sin(z*11))+.009*sin(z*14+x*5)+.006
      const m=plants[k]??=seedling()
      if(!m.parent)group.add(m)
      m.visible=true
      const g=ratio?plantLibrary((k+i)%3+(inspect?4:0))[type]:sprout
      m.geometry=g.geometry;m.material=g.material;m.customDepthMaterial=g.depth
      m.position.set(x,y,z)
      m.scale.setScalar((ratio?.2+.75*ratio:1.06)*(.94+.095*sin(u))*(wide?.81:1))
      m.rotation.y=type==='sunflower'?.41*sin(u):u
    }
  }
  return {plants,grow}
}

// The raised beds are solid. Try the direct line, then the shortest clear
// path around either end of the box to the stem on the opposite side.
export function bedPath(start,bed,stem,blocked){
  const [cx,cz]=bed
  const end={x:stem.x,z:cz+Math.sign(stem.z-cz)*1.425}
  const routes=[[end]]
  for(const side of [-1,1]){
    const x=cx+side*1.5,corner={x,z:end.z}
    routes.push([corner,end],[{x,z:2*cz-end.z},corner,end])
  }
  let best=Infinity,via
  for(const path of routes){
    let p=start,length=0
    for(const q of path){
      const dx=q.x-p.x,dz=q.z-p.z,d=hypot(dx,dz)
      length+=d
      const n=Math.max(1,Math.ceil(d/.06))
      for(let j=1;j<=n;j++)if(blocked(p.x+dx*j/n,p.z+dz*j/n)){length=Infinity;break}
      if(!Number.isFinite(length))break
      p=q
    }
    if(length<best){best=length;via=path}
  }
  if(via)return {via,length:best,standOff:abs(end.z-stem.z)}
}

function spray(group){
  const geo=new T.IcosahedronGeometry(.017,0)
  const splash=new T.InstancedMesh(geo,new T.MeshBasicMaterial(),64)
  splash.visible=false;splash.frustumCulled=false
  group.add(splash)
  const o=new T.Object3D()
  let age=0,rain,up
  function start(action,x,y,z){
    age=0
    rain=action==='water'
    up=action!=='plant'&&!rain&&action!=='feed'&&action!=='pet'
    splash.material.color.setHex(rain?0xaaefff:action==='plant'?0xc2904c:0xffd275)
    splash.position.set(x,y,z)
    splash.visible=true
  }
  function update(dt){
    if(!splash.visible)return
    age+=dt
    if(age>1.32){splash.visible=false;return}
    for(let j=0;j<splash.count;j++){
      const f=clamp((age-j*.0078)/.82)
      const v=j*2.39996,r=Math.sqrt((j+.5)/64)*f*(up?.62:rain?.84:.21)
      o.position.set(r*cos(v),up?1.1*f:f*(1-f)*.67+.88*(1-f*f),r*sin(v))
      const sz=f>0&&f<1?sin(PI*f)**.44:0
      o.scale.set(sz,sz*(rain?2.9:1),sz)
      o.updateMatrix();splash.setMatrixAt(j,o.matrix)
    }
    splash.instanceMatrix.needsUpdate=true
  }
  return {start,update}
}

export function smallholding(world,rail){
  const root=new T.Group(),valley=+rail
  const {hub,cross}=estates[valley],south=cross+65
  const ground=(x,z)=>world.shape.surface(hub+x,south+z)
  root.name='Family smallholding'
  root.position.set(hub,0,south)
  const yard=world.scene.getObjectByName('Winter feeding')
  const {tops,dishes,kibble,goods}=marketKit(root,ground,rail)
  const plant=tops.map((top,i)=>plantedBed(root,top,i))
  const collie=yard.getObjectByName('Border collie'),pet=shareRig(collie,root)
  const sprayFX=spray(root),herd=[],children=[]
  const neighbours=people.map((person,i)=>{
    const a=neighbour(i)
    a.root.name=person.name
    a.root.scale.setScalar([.957,1.047,.98,1.013][i])
    root.add(a.root)
    return a
  })
  const footprint=[],stops=[]
  // A wide entrance down the lane, bounded by the planted windbreaks.
  const block=(x,z,w,d,h=1)=>footprint.push({x,z,w,d,h})
  const stop=(section,index,label,x,z,reach)=>stops.push({section,index,label,x,z,reach})
  for(const [i,[x,z]] of beds.entries()){
    block(x,z,1.17,1.1,2.12)
    stop('bed',i,'Bed '+(i+1),x,z,2.5)
  }
  block(4,-2.72,2.09,5.12,1.44)
  for(const [i,z] of stalls.entries())stop('animal',i,animals[i].name,2,z,2.02)
  block(...market,3.27,1.07,2.96)
  stop('market',0,'Farm stand',market[0],market[1]+1.15,2.32)
  block(...kennel,.73,.67,1.31)
  block(...dog,1.12,.88,.87)
  stop('dog',0,dogName,...dog,2.74)
  block(...table,1.61,.55)
  stop('family',0,'Family bench',table[0],table[1]+.82,2.21)
  const fixed=footprint.length,staticStops=stops.length
  let game,farm,section='overview',index=0,spin=0,tilt=0
  let actionTime=0,faceTarget=null,picker,worker
  let x=.85,z=7.93,yaw=.081,pitch=-.205,face=yaw,metres=0,speed=0,first=false,walker
  world.scene.add(root)
  root.visible=false
  function move(g,x,z,y=0,angle=0){
    g.position.set(x,ground(x,z)+y,z)
    // A clone facing backwards can carry π on both other Euler axes.
    // Reset all axes before pointing the muzzle at the feed trough.
    g.rotation.set(0,angle,0)
  }
  function grow(){
    for(let i=0;i<beds.length;i++){
      const b=farm.beds[i]
      plant[i].grow(b,section==='bed'&&i===index,b?bedCount(game,valley,'home'+i).mask:0)
    }
  }
  function sync(state){
    game=state;farm=game.farms[valley]
    grow()
    kibble.visible=game.pet.fed
    for(const [i,a] of farm.animals.entries()){
      dishes[i].visible=!!a?.fed
      goods[i].visible=!!a?.ready
      if(!a){if(herd[i])herd[i].root.visible=false;continue}
      if(!herd[i]){
        if(i===0){
          const pen=pivot(root)
          herd[i]={root:pen,update:animal(pen,'hen',0,0,0,1,2.5)}
        }else herd[i]=shareRig(yard.getObjectByName(i===1?'Feeding ewe':'cow'),root)
      }
      const m=herd[i].root
      m.visible=true
      const scale=[.46,.54,.53][i]+[.54,.46,.47][i]*a.growth/animals[i].days
      m.scale.setScalar(scale)
      move(m,2.97+[.38,.73,1.41][i]*scale,stalls[i],.002,-PI+.28)
    }
    footprint.length=fixed;stops.length=staticStops
    for(const [i,a] of neighbours.entries()){
      const spouse=i===game.spouse
      const px=spouse?table[0]:market[0]+(i-1.5)*1.438
      const pz=spouse?table[1]+.93:market[1]+2.5
      move(a.root,px,pz,0,-half+(spouse?0:(1.5-i)*.095))
      block(px,pz,.29,.28,1.88)
      stop('person',i,people[i].name,px,pz,1.64)
    }
    for(let i=0;i<2;i++){
      const kid=game.kids[i]
      if(children[i])children[i].root.visible=false
      if(!kid)continue
      const stage=childStage(kid)
      if(!children[i]){
        const holder=pivot(root),cot=carrycot(),person=neighbour(4+i)
        holder.add(cot,person.root)
        children[i]={root:holder,cot,person}
      }
      const {root:g,cot,person}=children[i]
      g.visible=true;g.name=kid.name
      const px=table[0]+(i?1:-1)*.87,pz=table[1]+1.03
      move(g,px,pz)
      block(px,pz,.34,.28,1.68)
      stop('family',i,kid.name,px,pz,1.45)
      cot.visible=stage==='Baby'
      person.root.visible=!cot.visible
      person.root.rotation.y=-half
      person.root.scale.setScalar(stage==='Toddler'?.496:stage==='Child'?.694:.9)
      person.head.scale.setScalar(stage==='Toddler'?1.55:stage==='Child'?1.25:1.04)
    }
    if(blocked(x,z)){x=.85;z=7.93;yaw=face=.081}
  }
  function ensureWalker(){
    if(walker)return
    walker=makeWalker()
    root.add(walker.root)
    picker=pickingMotion(walker,blocked,ground)
  }
  function harvest(i,commit,finish){
    ensureWalker()
    if(picker.picking())return false
    const bed=beds[i],top=tops[i].position
    if(section==='bed')worker??={x:bed[0]+1.5,z:bed[1]+1.425,face:half,metres:0}
    const start=worker??{x,z}
    let next
    for(const [slot,m] of plant[i].plants.entries()){
      if(!m?.visible)continue
      const stem=m.position.clone().add(top)
      const path=bedPath(start,bed,stem,blocked)
      if(path&&(!next||path.length<next.path.length))next={slot,m,stem,path}
    }
    if(!next)return false
    const {slot,m,stem,path}=next,base=m.position.y
    const crop=crops[farm.beds[i].crop][0]
    faceTarget=null
    walker.root.visible=true
    return picker.pick({...path,x:stem.x,y:stem.y,z:stem.z,kind:'bed',crop,model:produceMesh(crop),
      lift(t){m.position.y=base+.07*t},commit:()=>commit(slot),finish})
  }
  function focus(key,i=0){
    picker?.cancelPick()
    worker=null
    if(section!==key||index!==i)spin=tilt=0
    section=key;index=i
    if(key==='walk')ensureWalker()
    if(walker)walker.root.visible=key==='walk'&&!first
    if(farm)grow()
  }
  function fx(action,i=0){
    if(section==='walk'&&walker){
      const target=nearest()
      faceTarget=target?Math.atan2(x-target.x,z-target.z):yaw
      walker.act(action,target?.section)
    }
    if(['talk','gift','date','marry'].includes(action))neighbours[i]?.greet?.()
    if(action==='care')children[i]?.person.greet?.()
    if(['plant','water','harvest'].includes(action)){
      const p=tops[i].position
      sprayFX.start(action,p.x,p.y+.045,p.z)
    }else if(action==='feed')sprayFX.start(action,...dishes[i].position.toArray())
    else if(action==='pet')sprayFX.start(action,...kibble.position.toArray())
    else if(action==='collect'||action==='buy'){
      const p=herd[i].root.position
      sprayFX.start(action,p.x,p.y+.25,p.z)
    }
  }
  function steer(dx,dy){
    if(section==='walk'){
      yaw-=dx;pitch=clamp(pitch-dy,-1.14,.66)
    }else{
      spin=clamp(spin-dx,-.83,.83)
      tilt=clamp(tilt+dy,-.41,.83)
    }
  }
  function eye(value=!first){
    first=value
    return first
  }
  function blocked(a,b,h=0){
    if(!h&&(abs(a)>5.55||b>9.6||b< -6.18))return true
    for(const item of footprint){
      if(h&&h>item.h)continue
      if(abs(a-item.x)<item.w+(h?.16:.282)&&abs(b-item.z)<item.d+(h?.16:.282))return true
    }
    return false
  }
  function nearest(){
    if(section!=='walk')return null
    let best=Infinity,result=null
    for(const p of stops){
      const dx=p.x-x,dz=p.z-z,d=hypot(dx,dz)
      if(d>p.reach)continue
      const score=d+.46*(dx*sin(yaw)+dz*cos(yaw))/Math.max(d,.01)
      if(score<best){best=score;result=p}
    }
    return result
  }
  function walk(camera,aim,t,dt,wind,keys,stick){
    const down=k=>+keys.has(k)
    yaw+=(down('ArrowLeft')-down('ArrowRight'))*dt*1.93
    const f=down('KeyW')+down('ArrowUp')-down('KeyS')-down('ArrowDown')-stick.y
    const s=down('KeyD')-down('KeyA')+stick.x
    const step=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?2.45:1.61)/Math.max(1,hypot(s,f))
    const dx=(cos(yaw)*s-sin(yaw)*f)*step,dz=(-cos(yaw)*f-sin(yaw)*s)*step
    const oldX=x,oldZ=z
    const guide=picker.step(dt,x,z,face,f||s||down('ArrowLeft')||down('ArrowRight'))
    if(guide){
      x+=guide.dx;z+=guide.dz;face=guide.face
    }else{
      if(!blocked(x+dx,z))x+=dx
      if(!blocked(x,z+dz))z+=dz
    }
    const d=hypot(oldX-x,oldZ-z)
    if(guide)metres+=d
    else if(d>.0001){
      const delta=Math.atan2(oldX-x,oldZ-z)-face
      face+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*18))
      metres+=d
    }
    speed+=((dt?d/dt:0)-speed)*(1-Math.exp(-22*dt))
    const y=ground(x,z),g=walker.root
    g.position.set(x,y,z)
    if(walker.busy?.()&&d>.0001)walker.act(null)
    if(walker.busy?.()&&faceTarget!==null){
      const turn=faceTarget-face
      face+=Math.atan2(sin(turn),cos(turn))*(1-Math.exp(-dt*14))
    }
    if(d||walker.busy?.())actionTime+=dt
    else actionTime=Math.max(actionTime,t)
    g.rotation.y=face
    walker.update(actionTime,metres,speed,wind,ground)
    aim.set(hub+x,y+1.19,south+z)
    const u=sin(yaw)*cos(pitch),v=cos(yaw)*cos(pitch)
    let r=3.1
    for(let a=.1;a<r;a+=.1){
      const cx=x+a*u,cz=z+a*v
      const clearance=aim.y-sin(pitch)*a-ground(cx,cz)
      if(clearance<.27||blocked(cx,cz,clearance)){r=a-.1;break}
    }
    g.visible=(!first||picker.picking())&&r>.79
    if(g.visible)camera.position.set(aim.x+r*u,aim.y-r*sin(pitch),aim.z+r*v)
    else camera.position.set(aim.x,y+1.59,aim.z)
    camera.rotation.set(pitch,yaw,0,'YXZ')
    return g.visible?56:67
  }
  function pose(camera,aim,t,dt,wind,keys,stick){
    sprayFX.update(dt)
    for(let i=0;i<herd.length;i++)if(herd[i]?.root.visible)herd[i].update(t,wind)
    pet.update()
    const heading=collie.rotation.y
    move(pet.root,dog[0]+.55*sin(heading),dog[1]+.55*cos(heading),0,heading)
    for(const [i,v] of neighbours.entries())v.update(t,wind,section==='person'&&index===i)
    for(const {person} of children)if(person.root.visible)person.update(t,wind,true)
    if(section==='walk')return walk(camera,aim,t,dt,wind,keys,stick)
    const view=(x,y,z,r,angle,elev,fov)=>{
      const az=angle+spin,el=clamp(elev+tilt,-.09,1.42)
      aim.set(x+hub,y,z+south)
      camera.position.set(aim.x+r*sin(az)*cos(el),aim.y+r*sin(el),aim.z+r*cos(az)*cos(el))
      camera.position.y=Math.max(camera.position.y,world.shape.surface(camera.position.x,camera.position.z)+.19)
      camera.lookAt(aim)
      return fov
    }
    if(section==='bed'){
      const b=farm.beds[index],p=tops[index].position
      if(worker){
        const a=worker,step=picker.step(dt,a.x,a.z,a.face)
        const d=step?hypot(step.dx,step.dz):0
        if(step){a.x+=step.dx;a.z+=step.dz;a.face=step.face;a.metres+=d}
        speed+=((dt?d/dt:0)-speed)*(1-Math.exp(-22*dt))
        walker.root.position.set(a.x,ground(a.x,a.z),a.z)
        walker.root.rotation.y=a.face
        walker.update(actionTime+=dt,a.metres,speed,wind,ground)
        return view(p.x+.31*(a.x-p.x),p.y+.38,p.z+.39*(a.z-p.z),3.68,-.77,.59,48)
      }
      const h=b?.growth?crops[b.crop][3]*(.2+.75*b.growth/seeds[b.crop].days):.12
      return view(p.x,p.y+h*.59,p.z,3.03,-.14,.76,46)
    }
    if(section==='animal'){
      const a=farm.animals[index],z=stalls[index]
      const m=a&&herd[index].root
      const y=ground(3.71,z)
      return view(m?m.position.x-.16:3.52,y+(a?[.25,.55,.9][index]*m.scale.y:.49),
        z,a?[1.58,2.26,3.61][index]:4.43,a?[-.73,-.79,-1.03][index]:-1.04,a?.33:.68,45)
    }
    if(section==='dog')return view(dog[0],ground(...dog)+.42,dog[1],2.75,-.08,.31,47)
    if(section==='person'){
      const m=neighbours[index].root,p=m.position
      return view(p.x,p.y+1.444*m.scale.y,p.z,1.57,.118,.06,41)
    }
    if(section==='family')return view(table[0],ground(...table)+.88,table[1]+.91,3.65,0,.36,49)
    if(section==='market')return view(market[0],ground(...market)+1.14,market[1]+1.12,7.6,-.06,.27,47)
    return view(0,ground(0,0)+.6,.24,16.2,.123+.072*sin(.12*t),.59,48)
  }
  return {root,pose,sync,focus,fx,steer,eye,nearest,harvest,
    picking:()=>!!picker?.picking(),cancelPick:()=>picker?.cancelPick()}
}
