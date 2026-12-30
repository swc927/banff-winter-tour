// Local coordinates in metres. The entrances face +Z in building space.
// Keep spawn points, collisions, snow exclusion and lights on the same frame.
import * as T from 'three'
import {distanceToBlock} from './acreage.js'
import {makeWalker} from './walker.js'
import {pickingMotion} from './reach.js'
import {clamp} from './elevation.js'

const {sin,cos,abs,hypot}=Math
export function destinations(rail){
  return {
    barn:frame(-11.65,-16.6,rail?.17:.225,6.08,13.3,-2.86),
    garden:frame(10.2,-1.8,0,4.1,11.45,-2.35),
    house:frame(4.76,-16.1,rail?-.17:-.117,4.9,10.85,-1.96),
    yard:frame(0,0,0,8,12.2,4.97)
  }
}
function frame(x,z,a,door,start,end){
  const c=cos(a),s=sin(a)
  return {x,z,a,c,s,door,start,end,
    at:(u,v)=>[x+u*c+v*s,z+v*c-u*s],
    local:(u,v)=>[(u-x)*c-(v-z)*s,(u-x)*s+(v-z)*c]}
}
export function obstacles(rail,id,sites=destinations(rail)){
  const blocks=[]
  const add=(x,z,w,d,a=0,h=3)=>blocks.push({x,z,w,d,c:cos(a),s:sin(a),h})
  function wall(x,z,u,v){
    add((x+u)/2,(z+v)/2,hypot(u-x,v-z)/2+.08,.1,Math.atan2(z-v,u-x),1.22)
  }
  if(id==='main'){
    const {barn,garden,house}=sites
    for(const s of [-1,1]){
      add(...house.at(3.46*s,.18),2.1,5.42,house.a,6)
      add(...house.at(1.15*s,5.76),.185,1.12,house.a)
      add(...house.at(3.5*s,5.92),1.21,.57,house.a)
      add(...barn.at(3.93*s,.195),2.01,6.395,barn.a)
      add(...garden.at(2.06*s,0),1.06,4.18,0,2.7)
      add(...garden.at(2.26*s,6.06),.85,1.25,0,1.12)
    }
    add(...barn.at(0,-5.48),5.95,.72,barn.a)
    add(...garden.at(0,-3.71),3.2,.51)
    add(...house.at(0,-4.72),5.45,.65,house.a)
    {
      const x=20,z=-6.6,w=3.79,d=4.05,a=rail?-.55:-.69
      add(x,z,w+.36,d+.44,a)
      add(...frame(x,z,a).at(0,d+1),1.43,1.19,a)
      for(const s of [-1,1])add(...frame(x,z,a).at(3.56*s,d+.95),1.18,.56,a,1.69)
    }
    for(const p of [[-28,-24,-28,18],[-28,18,-17,16],[-17,16,-14,-6],[-14,-6,-25,-6],
      [28,-22,28,18],[28,18,17,15],[17,15,13,4],[15,-22,26,-22],[-26,-24,-20,-24]])wall(...p)
    add(-19,-4,2.5,1.47);add(19.6,3.43,1.4,1.55)
    // Feeding rails, horse, collie route and the room a worker needs to lift a fork.
    add(-4.1,1.05,1.47,.65,-.28,1.86);add(-.72,-.77,1.72,2.02,0,1.1)
    add(4.34,-.48,2.2,2.41,0,1.6)
  }else{
    for(const s of [-1,1]){
      wall(s*7.6,-4,s*7.6,8);wall(s*7.6,8,s*2.7,8);wall(s*7.6,-4,s*2.85,-4)
    }
    if(id==='dairy'){
      add(-1.3,-7,4.42,2.87);add(9.9,-9,2.21,2.39)
      add(-.18,-1.47,1.4,.38,0,.89);add(-3.58,-3,.7,.47,0,.82)
    }
    if(id==='pigs'){
      add(-5.9,-10.1,4.3,2.86);add(-2.45,-4.16,1.66,1.66);add(1.6,-5.61,1.94,1.81)
      add(2.94,-.02,1.36,.44,0,.94)
    }
    if(id==='pigs'||id==='dairy')add(5.7,-2.44,1.83,1.45)
    if(id==='poultry'){
      for(const [x,z,w,d] of [[-2.43,-5.76,2.69,1.81],[4.43,-6,1.99,1.81]]){
        add(x,z,w+.11,d+.26);add(x,z+3.05,.55,1.51,0,.87)
      }
      add(1,-2.65,.36,.36);add(-4.1,1.32,.36,.36);wall(6.63,-3.86,6.63,3)
    }
    if(id==='orchard'){
      add(-3.15,-8,3.81,2.36);add(2.6,-2.91,1.24,.77);add(-1.87,-1.26,.89,.38,0,.93)
      for(const x of [-5.8,-3.8,5.8])for(const z of [-3.3,1.1,5.44])add(x+.23,z,.48,.44)
      for(const x of [8.7,12.45])for(let i=0;i<5;i++)add(x,-10.9+i*4.27,.29,.31)
    }
  }
  return blocks
}
const inside=(x,z,b,r)=>{
  const dx=x-b.x,dz=z-b.z
  const a=Math.max(0,abs(dx*b.c-dz*b.s)-b.w)
  const d=Math.max(0,abs(dx*b.s+dz*b.c)-b.d)
  return a*a+d*d<r*r
}
export function visitor(){
  const {root,update,act,busy}=makeWalker()
  let facing=null
  let fields,soil,origin,sites,zone,id,blocks,herd,locals,frameTime=0
  let x=0,z=0,yaw=0,pitch=-.13,face=0,metres=0,velocity=0,camDistance=3.36
  let eye=false,goal=null,interior='',focus=0,workYaw=null
  const temp=new T.Vector3(),look=new T.Vector3(),delta=new T.Vector3()
  function cropGround(x,z){
    if(id==='rows')return soil(x,z)
    const [p,q]=sites.garden.local(x,z)
    return id==='main'&&abs(p)<3.12&&abs(q)<4.1?.047:0
  }
  const picker=pickingMotion({act},blocked,cropGround)
  function pick(target){
    if(!picker.pick(target))return false
    goal=facing=null
    const [u,v]=sites.garden.local(target.x,target.z)
    // Show the working side. Inside the greenhouse, look down the clear
    // aisle instead of sending the camera through one of the raised beds.
    workYaw=target.kind==='garden'&&abs(u)<1.15&&v<4.1?(v<1?0:Math.PI):
      Math.atan2(x-target.x,z-target.z)+(target.kind==='field'?1.98:1.47)
    return true
  }
  function start(world,rail,holding,key,plot){
    picker.cancelPick()
    world.scene.add(root)
    act?.(null);facing=null
    sites=destinations(rail)
    id=holding?.site.id??'main'
    zone=sites[holding?'yard':key]
    origin=holding?.origin??world.shape.yard
    blocks=obstacles(rail,id,sites)
    herd=holding?.detail
    locals=holding?[]:['Pail carrier','Border collie','Feeding worker'].map(n=>world.scene.getObjectByName(n)).filter(Boolean)
    if(plot){
      id='rows';origin=new T.Vector3()
      fields=world.harvest.estate
      soil=world.shape.surface
      const half=plot.length/2-1.9
      zone=sites.rows=frame(plot.x,plot.z,plot.turn?Math.PI/2:0,0,half,-half)
      locals=[]
      blocks=fields.props.map(p=>{
        const [w,d,h]=p.kind==='shed'?[4.95,3,4.7]:p.kind==='tractor'?[1.51,2.66,3.1]:[1.97,1.97,11]
        return {x:p.x,z:p.z,w,d,h,c:cos(p.angle),s:sin(p.angle)}
      })
    }
    yaw=face=zone.a;pitch=plot?-.23:-.13;velocity=metres=0;goal=null;eye=false;interior=''
    ;[x,z]=zone.at(0,zone.start)
    camDistance=3.36;focus=0;workYaw=null
    root.visible=true
  }
  function position(a,b,angle){
    if(blocked(a,b))return false
    picker.cancelPick()
    x=a;z=b;yaw=face=angle;pitch=-.31;goal=null;velocity=0
    return true
  }
  function perform(action,target){
    picker.cancelPick()
    goal=null
    facing=target?Math.atan2(x-target.x,z-target.z):yaw
    act(action,target?.kind)
  }
  function blocked(u,v){
    if(id==='rows')return !fields.blocks.some(b=>distanceToBlock(u,v,b)<=.15)||blocks.some(b=>inside(u,v,b,.39))
    const bound=id==='main'?26:14
    if(abs(u)>bound||abs(v)>bound||blocks.some(b=>inside(u,v,b,.36)))return true
    if(herd)for(const a of herd.children){
      const r={rabbit:.23,hen:.24,rooster:.3,pig:.76,goat:.73,goose:.42}[a.name]
      if(hypot(a.position.x-u,a.position.z-v)<.36+r*a.scale.x)return true
    }
    for(const a of locals){
      a.getWorldPosition(temp).sub(origin)
      if(hypot(temp.x-u,temp.z-v)<.77)return true
    }
    return false
  }
  function steer(dx,dy){
    goal=null;workYaw=null;focus=0
    yaw-=dx;pitch=clamp(pitch-dy,-.86,.58)
  }
  function go(destination){
    picker.cancelPick()
    if(goal!==null){goal=null;return}
    if(destination)zone=sites[destination]
    // A manual walk can arrive at a different doorway than its starting point.
    if(interior)zone=sites[{Barn:'barn',Greenhouse:'garden',Farmhouse:'house'}[interior]]
    const [u,v]=zone.local(x,z)
    if(!interior&&(abs(u)>.41||v>zone.start+.5||v<zone.end-.3)){
      ;[x,z]=zone.at(0,zone.start)
      face=zone.a
    }
    const exit=!!interior||zone.local(x,z)[1]<zone.door
    goal=exit?zone.start:zone.end
    yaw=zone.a+(exit?Math.PI:0)
    pitch=id==='rows'?-.23:-.1
  }
  function advance(dt,keys,stick,play){
    const down=k=>+keys.has(k)
    let f=down('KeyW')+down('ArrowUp')-down('KeyS')-down('ArrowDown')-stick.y
    let side=down('KeyD')-down('KeyA')+stick.x
    const turn=down('ArrowLeft')-down('ArrowRight')
    if(turn||side||f)goal=null
    const approach=picker.step(dt,x,z,face,turn||side||f)
    if(approach){
      x+=approach.dx;z+=approach.dz;face=approach.face
      const dist=hypot(approach.dx,approach.dz)
      metres+=dist
      velocity+=((dt?dist/dt:0)-velocity)*(1-Math.exp(-22*dt))
      frameTime+=dt
      return
    }
    yaw+=turn*dt*1.9
    let cap=Infinity
    if(goal!==null){
      const [u,v]=zone.local(x,z)
      // Centre on the clear aisle before approaching a narrow doorway.
      if(abs(u)>.02){
        cap=abs(u)
        if(play)side=(goal===zone.start?1:-1)*Math.sign(u)
      }else{
        cap=abs(v-goal)
        if(cap<.006)goal=null
        else if(play)f=1
      }
    }
    const size=hypot(f,side)
    const rate=keys.has('ShiftLeft')||keys.has('ShiftRight')?2.25:1.54
    const step=Math.min(cap,Math.min(1,size)*dt*rate)
    const dx=(cos(yaw)*side-sin(yaw)*f)*step/(size||1)
    const dz=(-cos(yaw)*f-sin(yaw)*side)*step/(size||1)
    const oldX=x,oldZ=z
    const n=Math.ceil(step/.07)
    for(let j=0;j<n;j++){
      if(!blocked(x+dx/n,z))x+=dx/n
      if(!blocked(x,z+dz/n))z+=dz/n
    }
    const dist=hypot(x-oldX,z-oldZ)
    if(goal!==null&&step>.004&&dist<.001)goal=null
    if(dist>.0001){
      const desired=Math.atan2(oldX-x,oldZ-z)
      const angle=desired-face
      face+=Math.atan2(sin(angle),cos(angle))*(1-Math.exp(-dt*17))
      metres+=dist
    }
    velocity+=((dt?dist/dt:0)-velocity)*(1-Math.exp(-22*dt))
    if(busy?.()&&dist>.0001)act(null)
    if(busy?.()&&facing!==null){
      const delta=facing-face
      face+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-dt*14))
    }
    if(play||dist>0||busy?.())frameTime+=dt
  }
  function pose(cam,wind,zoom,dt){
    const [u,v]=sites.barn.local(x,z),[p,q]=sites.garden.local(x,z)
    const barn=id==='main'&&abs(u)<5.77&&abs(v)<6.17
    const glass=id==='main'&&abs(p)<3.12&&abs(q)<4.1
    const [hx,hz]=sites.house.local(x,z)
    const porch=id==='main'&&abs(hx)<1.35&&hz> -4.9&&hz<7.52
    const home=porch&&hz<4.9
    interior=barn?'Barn':glass?'Greenhouse':home?'Farmhouse':''
    const h=id==='rows'?soil(x,z):barn?.055:glass?.047:porch?(hz>7.09?.158:hz>6.66?.317:.475):0
    root.position.set(x,h,z).add(origin);root.rotation.y=face
    update(frameTime,metres,velocity,wind,id==='rows'?soil:undefined)
    const rise=.013*Math.sin(metres*9.0)*Math.min(1,velocity)
    focus=clamp(focus+dt*(picker.picking()&&workYaw!==null?2.1:-2.1))
    const blend=focus*focus*(3-2*focus),angle=(workYaw??yaw)-yaw
    const pan=yaw+blend*Math.atan2(sin(angle),cos(angle))
    const tilt=pitch+(-.32-pitch)*blend
    look.copy(root.position);look.y+=T.MathUtils.lerp(eye?1.58+rise:1.24,.93,blend)
    delta.set(sin(pan)*cos(tilt),-sin(tilt),cos(pan)*cos(tilt))
    let distance=T.MathUtils.lerp(eye?0:3.36*zoom,2.48,blend)
    // Pull the camera in at a wall or a gate. Near a wall the visitor
    // sees through their own eyes instead of the inside of their hood.
    for(let d=.1;d<distance;d+=.08){
      const cx=x+delta.x*d,cz=z+delta.z*d,cy=look.y-root.position.y+delta.y*d
      if(cy<.35||(id==='rows'&&cy+h<soil(cx,cz)+.39)||(porch&&cy>2.08)||((glass||barn)&&cy>(glass?2.37:2.81))||
        blocks.some(b=>cy<b.h+.26&&inside(cx,cz,b,.18))){
        distance=Math.max(0,d-.1);break
      }
    }
    camDistance=Math.min(distance,camDistance+dt*5)
    root.visible=(!eye||focus>0)&&camDistance>.84
    if(root.visible)cam.position.copy(look).addScaledVector(delta,camDistance)
    else{cam.position.copy(root.position);cam.position.y+=1.58+rise}
    cam.rotation.set(tilt,pan,0,'YXZ')
    return (eye?66:55)*Math.min(1.48,Math.max(1,1.19/cam.aspect))
  }
  function shot(key,t,first){
    picker.cancelPick()
    const g=sites[key]
    const d=Math.min(t*1.54,g.start-g.end)
    ;[x,z]=g.at(0,g.start-d)
    yaw=face=g.a;pitch=-.115;eye=first
    velocity=1.54;metres=d;frameTime=t;camDistance=3.36
    if(key==='rows'){
      pitch=-.23
      if(first==='side'){pitch=-.39;yaw+=.94+.2*sin(t*.46)}
    }
    if(first==='crops'){eye=true;yaw+=.84+.22*Math.sin(t);pitch=-.37}
    if(first==='stalls'){eye=true;yaw+=.96+.27*Math.sin(t-.9);pitch=-.061}
    if(first==='kitchen'){eye=true;yaw+=.94+.27*Math.sin(t-.9);pitch=-.18}
  }
  return {root,start,steer,go,advance,pose,shot,perform,position,
    pick,picking:picker.picking,cancelPick:picker.cancelPick,
    stop(){picker.cancelPick();goal=null;root.removeFromParent()},
    switchEye(){eye=!eye;workYaw=null;focus=0},state(){return {x,z,yaw,eye,inside:interior,auto:goal!==null,
      entered:!!interior||zone.local(x,z)[1]<zone.door,metres}}}
}
