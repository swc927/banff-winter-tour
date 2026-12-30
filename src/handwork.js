// All motion is measured in the visitor's local +X frame. The wrist bones
// are solved by the walker after choosing the grip and shoulder targets.
import {InstancedMesh,IcosahedronGeometry,MeshLambertMaterial,Object3D} from 'three'
import {Skin,cos,sin,pivot,V} from './sculpt.js'

const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x))
const tip=[.437,-.074,0]
function wateringCan(rig){
  const can=pivot(rig),enamel=0x398a7b,edge=0xafd8c4,brass=0xd99e52
  can.name='Watering can'
  const metal=new Skin()
  metal.y([[-.335,.001,.001],[-.334,.135,.101],[-.325,.135,.102],[-.32,.13,.098],
    [-.287,.13,.098],[-.28,.135,.101],[-.275,.13,.098],[-.159,.13,.098],
    [-.153,.135,.101],[-.146,.13,.098],[-.129,.13,.098],[-.127,.117,.087],
    [-.151,.077,.068],[-.181,.001,.001]],
    (x,y)=>y<-.32||y>-.13?edge:y<-.149&&y>-.16?brass:enamel,32)
  metal.rod([-.07,0,0],[.07,0,0],.015,0x835030)
  for(const s of [-1,1]){
    metal.link([.064*s,0,0],[.124*s,-.045,0],.011,edge)
    metal.rod([.124*s,-.045,0],[.124*s,-.179,0],.011,edge)
  }
  metal.rod([.095,-.273,0],[.391,-.103,0],.036,enamel,.019,16)
  metal.rod([.125,-.152,0],[.257,-.184,0],.004,edge)
  metal.rod([.384,-.108,0],tip,.019,brass,.048,20)
  metal.rod(tip,[.44,-.072,0],.044,0x49453f,.042,20)
  metal.build(can)
  return can
}

function produce(rig,fruit,filled=true){
  const food=pivot(rig),bag=new Skin()
  if(fruit){
    food.name='Picked apple'
    bag.ell(.044,.043,-.006,.053,.049,.052,0xbd4226,0,0,16,
      a=>1+.024*cos(5*a))
    bag.rod([.044,.087,-.006],[.04,.11,-.006],.004,0x5b391a)
    bag.ell(.059,.102,-.006,.024,.005,.009,0x729137,.17,0,10)
  }else{
    food.name='Harvest basket'
    for(let i=0;i<8;i++){
      const h=-.216+i*.014
      bag.y([[h,.106+i*.005,.082+i*.003],[h+.006,.11+i*.005,.086+i*.003],
        [h+.014,.108+i*.005,.083+i*.003]],i%2?0xb07a46:0xd6a971,24)
    }
    bag.ell(0,-.204,0,.12,.015,.092,0x8e5c36)
    bag.ell(0,-.127,0,.144,.018,.104,0x66472d)
    for(let j=0;j<18;j++){
      const a=j*Math.PI/9,c=cos(a),s=sin(a)
      bag.rod([c*.108,-.216,s*.085],[c*.147,-.103,s*.108],.004,0x95603a,.004,4)
    }
    const handle=t=>[0,-.113+.113*sin(t),.098*cos(t)]
    for(let i=0;i<14;i++)bag.link(handle(i*Math.PI/14),handle((i+1)*Math.PI/14),.008,0x70401e)
    if(filled)for(let j=0;j<6;j++){
      const x=.092*cos(j*2.4),z=.061*sin(j*2.4)
      bag.ell(x,-.094,z,.051,.049,.037,[0x708444,0xa4af58,0x637834][j%3],-x*7,z*4,9)
    }
  }
  bag.build(food)
  return food
}

// Emit once at the moving spout or glove, then let each drop fall freely.
// Reuse one instance buffer for rain, grain and feed.
function particles(rig){
  const mesh=new InstancedMesh(new IcosahedronGeometry(1,0),new MeshLambertMaterial(),78)
  rig.add(mesh)
  mesh.name='Pour and scatter'
  mesh.visible=mesh.frustumCulled=false
  const tmp=new Object3D(),start=Array.from({length:mesh.count},()=>V())
  const last=V()
  let clock=0
  function animate(age,source,rain,sow){
    const total=rain?78:30,base=rain?.52:.58,span=rain?.61:.35
    if(clock===0)last.copy(source)
    mesh.material.color.setHex(rain?0x94dffb:sow?0xedbf7c:0xe5b047)
    mesh.count=0
    for(let j=0;j<total;j++){
      const birth=base+j*span/total,a=age-birth
      if(a<0)break
      if(clock<=birth)start[j].lerpVectors(last,source,(birth-clock)/Math.max(.00001,age-clock))
      const X=(rain?.99:1.36)+.47*cos(j*1.81)
      const Y=(rain?-1.2:.71)+.23*sin(j*1.72)
      const Z=(rain?.42:.94)*sin(j*2.399)-(rain?0:.38)
      tmp.position.copy(start[j])
      tmp.position.x+=X*a
      tmp.position.y+=a*(Y-4.905*a)
      if(tmp.position.y<.014)continue
      tmp.position.z+=Z*a
      const d=(rain?.009:sow?.012:.018)*(1+.23*sin(j))*smooth(tmp.position.y/.064)
      tmp.scale.set(d,d*(rain?2.77:1.35),d)
      tmp.rotation.z=rain?Math.atan2(X,1.2+9.81*a):j+a*9
      tmp.updateMatrix()
      mesh.setMatrixAt(mesh.count++,tmp.matrix)
    }
    last.copy(source);clock=age
    mesh.visible=!!mesh.count
    mesh.instanceMatrix.needsUpdate=true
  }
  return {animate,clear(){clock=0;mesh.visible=false}}
}

export function chores(rig){
  let task='',start,age,can,basket,apple,drops,raised,fruit
  const hand=V(),source=V()
  const state={blend:0,sink:0,lean:0,turn:0,nod:0,reach:0,scan:0}
  let pick,trug
  function act(action,zone,target){
    if(pick){
      const old=pick
      pick=null
      if(old.scale){old.model.removeFromParent();old.model.scale.copy(old.scale)}
      if(!old.picked)old.lift?.(0)
      if(trug)trug.visible=false
      old.finish?.(!!old.picked)
    }
    pick=target
    fruit=zone==='fruit'
    raised=zone==='bed'||zone==='garden'
    task=action==='plant'?'sow':action==='pet'?'feed':action
    if(!['water','sow','feed','harvest','gift','talk','care'].includes(task))task=''
    start=undefined
    if(can)can.visible=false
    if(basket)basket.visible=false
    if(apple)apple.visible=false
    drops?.clear()
    return !!task
  }
  function begin(time){
    if(!task)return
    start??=time
    age=time-start
    if(pick&&age>=0){
      // A dropped frame must never skip the contact or double the reward.
      if(!pick.released)age=Math.min(age,.91)
      if(age>=2.31){act(null);return}
      const bend=smooth(age/.61)*smooth((1.47-age)/.68)
      const crouch=Math.min(1.11,Math.max(0,(1.28-pick.point.y)/1.2))
      const stretch=Math.max(0,(pick.point.x-.46)/.34)
      state.blend=smooth(age/.57)*smooth((2.31-age)/.46)
      state.reach=bend
      state.sink=.50*crouch**1.5*(1-.41*stretch)*bend
      state.shift=.19*stretch*bend
      state.overhead=smooth((pick.point.y-1.15)/.25)*state.blend
      state.lean=(.10+1.08*crouch+.63*stretch)*bend
      state.turn=.12*bend-.19*smooth((age-1.23)/.55)*state.blend
      state.nod=(.33*crouch+.34*Math.max(0,pick.point.y-1.25))*bend-.23*state.blend*(1-bend)
      state.scan=pick.point.y>1.27?0:state.blend
      return state
    }
    state.shift=state.overhead=0
    if(age>=1.72||age<0){act(null);return}
    const reach=smooth(age/.52)*smooth((1.67-age)/.48)
    const blend=smooth(age/.38)*smooth((1.72-age)/.43)
    const bend=smooth(age/.59)*smooth((1.42-age)/.66)
    const lift=smooth((age-.67)/.64)
    const nod=sin((age-.27)*8)*reach
    const deep=task==='harvest'&&!fruit
    const friendly=task==='talk'||task==='gift'||fruit
    state.blend=blend;state.reach=reach
    state.sink=(deep?(raised?.234:.429):task==='care'?.244:friendly?.012:.069)*bend
    state.lean=deep?(raised?.772:1.1)*bend:fruit?-.114*bend:task==='talk'?.06*reach:task==='care'?.44*reach:.285*reach
    state.turn=deep?.128*bend:.134*nod
    state.nod=deep?.34*bend:fruit?.31*bend:friendly?-.087*nod:-.132*reach
    state.scan=deep?1-lift:!friendly?1:0
    return state
  }
  function pickingHand({palm,side},shoulder){
    const {point,model}=pick
    const {blend}=state
    const rise=smooth((age-.9)/.58)
    const drop=smooth((age-1.5)/.34)
    const pull=pick.kind==='garden'?smooth((age-.59)/.31):smooth((age-.74)/.16)
    const secure=smooth((age-1.81)/.16)
    const twist=smooth((age-.59)/.16)*(1-rise)
    if(side<0){
      // Keep the basket outside the knee in the squat, then bring its
      // handle under the opposite hand as the weight transfers.
      hand.set(.12,-.285,-.15).add(shoulder)
      hand.lerp(source.set(.343,1.053,-.108),rise)
      palm.position.lerp(hand,blend)
      trug??=produce(rig,false,false)
      trug.visible=true
      trug.position.copy(palm.position)
      trug.scale.setScalar(smooth(age/.22)*smooth((2.31-age)/.28))
      trug.rotation.z=.07*sin(7*age)*(1-drop)
      return
    }
    hand.copy(point)
    if(pick.kind==='garden'){
      const slide=smooth((pull-.2)/.8)
      hand.y+=.15*slide+.044*sin(Math.PI*slide)
    }else hand.y+=(pick.pull??(point.y>1.28?-.07:.07))*pull
    // Ease out along the stalk before swinging across. The glove stays
    // at the selected coordinates while the wrist turns to free the stem.
    hand.lerp(source.set(.438,1.21,.14),rise)
    hand.lerp(source.set(.412,.983,-.079),drop)
    palm.position.lerp(hand,blend)
    palm.position.x+=.14*sin(Math.PI*blend)
    // Keep some flex in the elbow. The fully bent stance is within this
    // radius, but the wrist must follow an arc on the way down and back.
    palm.position.sub(shoulder).clampLength(0,.574).add(shoulder)
    palm.rotation.z+=((point.y>1.28?1.84:.16)*(1-rise)+.61*rise-.31*drop-palm.rotation.z)*blend
    palm.rotation.y=-.39*twist
    if(!pick.released&&age>=.59){
      pick.lift?.(pull)
      if(age>=.9){
        pick.released=true
        pick.picked=pick.commit()!==false
        if(pick.picked&&model){
          pick.scale=model.scale.clone()
          rig.add(model)
        }
      }
    }
    if(pick.picked&&model){
      model.position.copy(palm.position)
      model.position.lerp(source.copy(trug.position).add(hand.set(.04,-.132,0)),secure)
      model.rotation.z=-.15*rise+.42*drop
      model.scale.copy(pick.scale).multiplyScalar(trug.scale.x)
    }
  }
  function pose(leg,shoulder){
    if(pick)return pickingHand(leg,shoulder)
    const {palm,side:s}=leg
    const {blend,reach}=state
    const water=task==='water',sow=task==='sow',scatter=sow||task==='feed'
    const right=s===1
    let angle=.08
    if(right&&water){
      const tip=smooth((age-.25)/.38)*smooth((1.38-age)/.34)
      hand.set(.12+.238*reach,-.486+.138*reach,.147+.062*sin(age*5.5))
      angle=-.943*tip
    }else if(right&&scatter){
      const cast=smooth((age-.35)/.46)*smooth((1.38-age)/.43)
      hand.set(.19+.311*cast,-.39+.236*cast,.115-.204*cast)
      angle=.59*cast
    }else if(task==='harvest'){
      const up=smooth((age-.64)/.62)
      if(right){
        if(fruit){
          hand.set(.326+.079*up,.424-.59*up,.043-.07*up)
          angle=1.92-.91*up
        }else{
          hand.set(.212+.218*up+(raised?.058:0),-.529+.335*up+(raised?.124:0),.063-.087*up)
          angle=.87*up
        }
      }else hand.set(.118,-.414,-.071)
    }else if(task==='care'||task==='gift'){
      hand.set(.235+.219*reach,task==='care'?-.287+.046*sin(11*age):-.118,s*(.072-.174*reach))
      angle=.89*reach
    }else if(right&&task==='talk'){
      hand.set(.206,.193+.057*sin(age*9),.208+.086*sin(age*13))
      angle=2.57
    }else hand.set(.156+.046*reach,-.499+.038*reach,s*.114)
    palm.position.lerp(hand.add(shoulder),blend)
    // Sweep past the chest on the way up to a branch. A straight lerp
    // through the shoulder makes the elbow pole reverse at mid-reach.
    if(right&&fruit){
      palm.position.x+=.204*sin(Math.PI*blend)
      palm.position.z+=.116*sin(Math.PI*blend)
    }
    palm.rotation.z+=(angle-palm.rotation.z)*blend
    if(!right)return
    if(water){
      can??=wateringCan(rig)
      can.visible=true
      can.scale.setScalar(smooth(age/.144)*smooth((1.72-age)/.15))
      can.position.copy(palm.position)
      can.rotation.z=angle
      source.set(...tip).applyQuaternion(can.quaternion).add(can.position)
    }
    if(water||scatter){
      drops??=particles(rig)
      drops.animate(age,water?source:palm.position,water,sow)
    }
    if(task==='harvest'||task==='gift'){
      const held=fruit?(apple??=produce(rig,true)):(basket??=produce(rig,false))
      held.visible=true
      held.position.copy(palm.position)
      const grab=task==='gift'?.11:fruit?.52:.777
      held.scale.setScalar(smooth((age-grab)/.22)*smooth((1.64-age)/.27))
      held.rotation.z=.092*sin(age*4.7)
    }
  }
  return {act,begin,pose,busy:()=>!!task}
}
