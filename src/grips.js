// A crop's working height is also the pivot for the instance in the field.
// Rates scale all stages together, including the physical release event.
import {BufferGeometry,Float32BufferAttribute} from 'three'
import {Skin,sin,cos} from './sculpt.js'

const styles={
  squash:    ['cradle',.205,1.22],
  savoy:     ['cradle',.178,1.11],
  red:       ['cradle',.171,1.12],
  lettuce:   ['cradle',.133,1.01],
  carrot:    ['root',.08,1.03],
  beet:      ['root',.094,1.08],
  leek:      ['root',.152,1.09],
  kale:      ['cut',.204,1.02],
  chard:     ['cut',.164,1.01],
  sunflower: ['cut',.62,1.1],
  grain:     ['cut',.34,1.04],
  lavender:  ['cut',.195,.99],
  basil:     ['pinch',.13,.91],
  pepper:    ['twist',.26,1],
  tomato:    ['twist',.35,.94],
  apple:     ['twist',1.49,1.02]
}
export const cropGrip=crop=>styles[crop]?.[1]??.112
export function method(crop,kind){
  const type=styles[crop]?.[0]
  return kind==='garden'&&type==='cut'?'pinch':type
}
export function tempo(crop,kind){
  return (styles[crop]?.[2]??1)*(kind==='garden'?1.09:1)
}

// Each work glove has two sets of joint deltas. Interpolate from the open
// shape towards a full wrap or a thumb/index pinch, in one draw per hand.
function glove(side,wrap,pinch){
  const skin=new Skin()
  const leather=0xa67447,light=0xd19c62,pad=0x6b432f
  const z=side*.038
  skin.ell(0,.017,z,.055,.054,.026,leather,-.04,0,14)
  skin.ell(0,.045,z,.053,.026,.033,pad,0,0,12)
  skin.rod([-.047,.041,z+.019*side],[.047,.041,z+.019*side],.004,light,.004,7)
  for(let i=0;i<4;i++){
    const u=i-1.5,grasp=wrap+(i===3?.68:1.15)*pinch
    let start=[.023*u,-.009+.002*u*u,z-.002*side*u*u]
    const radius=.0103+(i===0?0:.0013)
    const fold=.16+grasp*(.52-.05*i)
    for(let j=0;j<3;j++){
      const a=fold+j*(.11+grasp*.64),d=[.035,.023,.019][j]*(1-.052*u*u)
      const b=[start[0]+u*d*(.075-.042*grasp),start[1]-d*cos(a),start[2]-side*d*sin(a)]
      skin.link(start,b,radius*(1-.064*j),j===2?pad:leather)
      if(j===0)skin.rod([start[0],start[1],start[2]+radius*.8*side],
        [b[0],b[1],b[2]+radius*.8*side],.0024,light,.002,5)
      start=b
    }
  }
  const a=[.04,.026,z],b=[.062,.009,z-side*(.022+.006*wrap)]
  const c=[.064-.028*wrap-.039*pinch,-.003-.023*pinch,z-side*(.046+.012*wrap+.01*pinch)]
  skin.link(a,b,.019,leather,.016)
  skin.link(b,c,.016,light,.013)
  skin.ell(...c,.013,.012,.012,pad,0,0,8)
  return skin
}
export function fitGlove(leg,wrap,pinch=0){
  if(!leg.workGlove){
    const {side,palm}=leg
    const mesh=glove(side,0,0).build(palm)
    const shapes=[glove(side,1,0),glove(side,0,1)].map(s=>{
      const shape=new BufferGeometry()
      shape.setAttribute('position',new Float32BufferAttribute(s.p,3))
      shape.setIndex(s.i)
      shape.computeVertexNormals()
      return shape
    })
    for(const key of ['position','normal'])
      mesh.geometry.morphAttributes[key]=shapes.map(g=>g.attributes[key])
    mesh.updateMorphTargets()
    mesh.name='Leather work glove '+side
    leg.workGlove=mesh
  }
  const mesh=leg.workGlove
  leg.palm.children[0].visible=false
  mesh.visible=true
  mesh.morphTargetInfluences[0]=wrap
  mesh.morphTargetInfluences[1]=pinch
}

// The grip target is the fruit centre. Leave the last eight centimetres
// of the solved forearm to the leather gauntlet, with the fingers on the
// far side of the fruit and the heel of the hand against the cuff.
export function fruitWrist(leg,twist){
  const {palm,sleeve,workGlove}=leg
  if(!leg.gauntlet){
    const cuff=new Skin()
    cuff.y([[.031,.035,.022,0,-.064],[.049,.048,.029,0,-.05],
      [.072,.044,.034,0,-.031],[.091,.044,.036,0,-.011],
      [.099,.048,.041,0,-.004],[.105,.047,.042],[.112,.043,.038]],
      (x,y)=>y>.098?0x684431:0x97603c,16)
    leg.gauntlet=cuff.build(palm)
    leg.gauntlet.name='Picking cuff'
  }
  leg.gauntlet.visible=true
  sleeve.scale.x*=.68
  workGlove.position.set(0,.009,.025)
  palm.quaternion.copy(sleeve.quaternion)
  palm.rotateZ(Math.PI/2)
  palm.rotateY(.27-.93*twist)
}

// Rotate both blades about the brass rivet. Tips cross on the working
// stroke, below the opposite glove supporting the bunch.
export function clippers(rig){
  const blades=[]
  for(const side of [-1,1]){
    const body=new Skin()
    body.link([-.008*side,0,-.105],[0,0,0],.011,0x9b3523,.007)
    body.rod([0,0,-.017],[.01*side,0,.044],.009,0xa5b4b4,.007)
    body.rod([.01*side,0,.044],[-.003*side,0,.096],.007,0xd8dfdf,.001)
    body.ell(0,side*.006,0,.011,.005,.011,0xd1a967)
    const blade=body.build(rig)
    blade.name='Harvest blade '+side
    blades.push(blade)
  }
  return (origin,angle,close,size)=>{
    for(let i=0;i<2;i++){
      const blade=blades[i]
      blade.visible=size>0
      blade.scale.setScalar(size)
      blade.rotation.y=angle+(2*i-1)*(.42-.56*close)
      blade.position.set(origin.x+.082*sin(angle)*size,origin.y,
        origin.z+.082*cos(angle)*size)
    }
  }
}
