// All coordinates here are in the same frame as the visitor's feet. Search
// for a stance on this side of the crop, including alongside a raised bed.
import {Vector3} from 'three'
import {cropGrip,method} from './grips.js'
const {cos,sin,hypot,atan2,abs}=Math
const relative=a=>atan2(sin(a),cos(a))

function stance(t,x,z,face,blocked,ground){
  const radius=t.standOff??(t.kind==='fruit'?.42:.49)
  const bearing=x===t.x&&z===t.z?face:atan2(x-t.x,z-t.z)
  const contact=t.y+(t.grip??cropGrip(t.crop))
  // Try a straight approach first, then step round the corner if necessary.
  for(const d of [radius,.57,.66,.74,.82]){
    for(const turn of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6]){
      const a=bearing+turn*Math.PI/12
      const u=t.x+sin(a)*d,v=t.z+cos(a)*d
      const y=contact-ground(u,v)
      if(y<-.04||y>1.75||d>.58&&(y<.16||y>1.52))continue
      const n=Math.max(1,Math.ceil(hypot(u-x,v-z)/.065))
      let i=1
      while(i<=n&&!blocked(x+(u-x)*i/n,z+(v-z)*i/n))i++
      if(i<=n)continue
      // Centre broad heads between both hands. Turn so that the stem
      // falls beneath the working glove for single-handed tasks.
      const grip=method(t.crop,t.kind)
      const offset=grip==='cradle'?0:grip==='cut'?.062:.17
      const yaw=a+Math.asin(offset/d)
      return {x:u,z:v,yaw,point:new Vector3(Math.sqrt(d*d-offset*offset),y,offset)}
    }
  }
}

export function pickingMotion(actor,blocked,ground){
  let job
  function pick(target){
    if(job||![target.x,target.y,target.z].every(Number.isFinite))return false
    actor.act(null)
    job={target,path:target.via?.slice()??[]}
    return true
  }
  function cancelPick(){
    if(!job)return
    job.cancelled=true
    if(job.reaching)actor.act(null)
    else{
      const {target}=job
      job=null
      target.finish?.(false)
    }
  }
  function step(dt,x,z,face,manual){
    if(manual)cancelPick()
    if(!job)return
    const {target}=job
    const via=job.path[0]
    const end=via??(job.end??=stance(target,x,z,face,blocked,ground))
    if(!end){cancelPick();return}
    const dx=end.x-x,dz=end.z-z,d=hypot(dx,dz)
    // Turn in place for a large change in direction. Ease the last step
    // and the turn to the working shoulder before either boot is planted.
    if(via&&d<1e-6){
      job.path.shift()
      return {dx:0,dz:0,face}
    }
    const walk=via||d>.22?atan2(-dx,-dz):end.yaw
    const turn=relative(walk-face)
    face+=Math.sign(turn)*Math.min(abs(turn),5.8*dt)
    if(d>1e-6){
      const f=Math.min(1,Math.min(1.51,.24+5.4*d)*dt/d)*Math.max(0,cos(turn))
      if(blocked(x+f*dx,z+f*dz)){cancelPick();return}
      return {dx:f*dx,dz:f*dz,face}
    }
    if(!job.reaching&&abs(relative(end.yaw-face))<1e-5){
      job.reaching=true
      actor.act('harvest',target.kind,{...target,point:end.point,finish:picked=>{
        const stopped=job.cancelled
        job=null
        target.finish?.(picked,stopped)
      }})
    }
    return {dx:0,dz:0,face}
  }
  return {pick,picking:()=>!!job,cancelPick,step}
}
