// Winter neighbours. Reuse the worker portrait, gait solver and clothing
// shaders, caching mesh buffers by identity across the two valleys.
import {Group} from 'three'
import {Skin,pivot,contact,V,sides,bindSkins} from './sculpt.js'
import {limb,solve} from './farmers.js'
import {portrait,textile} from './portrait.js'

const {sin,cos}=Math
const clothes=[
  [0x38675e,0x183838,0xe29938],[0xb36e35,0x6e4024,0x274759],
  [0x963e47,0x612834,0xe6bd84],[0x334f7e,0x263452,0xb77536],
  [0xd79738,0x843f2b,0x398481],[0x3a8996,0x25566d,0xd6592a]
]
const shapes=[]
export function neighbour(id){
  const pack=shapes[id],buffers=[]
  const person=bindSkins(pack,()=>make(id),pack?null:buffers)
  if(!pack)shapes[id]=buffers
  return person
}
function make(id){
  const child=id>=4,beard=!child&&id%2===1
  const [coat,trim,scarf]=clothes[id]
  const root=new Group(),chest=pivot(root,0,.895)
  const suit=new Skin()
  suit.y([[-.086,.02,.02],[-.082,.196,.244],[-.054,.192,.24],[.022,.188,.224],
    [.101,.183,.221],[.107,.179,.218],[.18,.184,.218],[.31,.171,.216],
    [.32,.164,.207],[.393,.169,.23],[.445,.157,.216],[.506,.113,.148],[.512,.065,.066]],
    (_,y)=>y<-.052||y===.107||y===.32||y>.41?trim:coat,36,
    (q,y)=>1+.017*sin(4*q+y*27)+.009*sin(18*q+63*y))
  suit.ell(-.129,.383,0,.11,.12,.185,trim,-.27)
  for(const s of sides){
    suit.rod([.161,.107,.093*s],[.092,-.024,.197*s],.011,trim)
    suit.rod([.169,.107,.093*s],[.101,-.024,.197*s],.003,0xd4a664)
  }
  for(let j=0;j<5;j++){
    const y=-.022+.09*j
    suit.rod([.191-.004*j,y,0],[.187-.004*j,y+.09,0],.009,trim)
    suit.ell(.197-.004*j,y,0,.009,.009,.009,0xc39052)
  }
  for(let j=0;j<5;j++){
    suit.ell(.028,.473+.022*j,0,.143-.002*j,.041,.143-.005*j,
      j===2?0xf3d4a1:scarf,-.077,0,28)
  }
  suit.build(chest).material=textile
  const {head,expression}=portrait(chest,beard)
  if(id===2||id===3){
    const wire=new Skin()
    for(const s of sides){
      const at=q=>[.117-.012*cos(q),.122+.017*sin(q),s*(.033+.024*cos(q))]
      for(let j=0;j<24;j++)wire.rod(at(j*Math.PI/12),at((j+1)*Math.PI/12),.0017,0x3c2923,.0017,6)
      wire.rod(at(0),[-.01,.133,.082*s],.0015,0x41291a)
    }
    wire.rod([.13,.127,-.01],[.13,.127,.01],.0017,0xc18c47)
    wire.build(head)
  }
  const legs=sides.map(s=>limb(root,coat,0x343642,trim,s))
  const ao=contact(root)
  ao.patch(0,0,.36,.29,.28)
  ao.finish()
  const shoulder=V(),axis=V(),hand=V()
  for(const leg of legs){
    const s=leg.side
    leg.foot.position.set(-.063*s,.098,.122*s)
    leg.foot.rotation.y=-.13*s
    leg.shadow.position.copy(leg.foot.position)
    leg.shadow.position.y=0
    solve(leg.thigh,leg.shin,shoulder.set(0,.897,.089*s),leg.foot.position,.437,.416,axis.set(1,0,.094*s))
  }
  function update(t,wind,greet=false){
    t+=id*1.351
    const breath=sin(t*1.85)*.008
    chest.rotation.set(.016*sin(t),.038*sin(t*.87),-.022+breath)
    head.rotation.set(.049*cos(t*.79),.16*sin(t*.61),.037+.047*cos(t*1.48))
    expression(t,wind,.53*sin(t*.88),.14)
    for(const leg of legs){
      const s=leg.side
      const lift=s===1&&greet?.5+.5*sin(t*1.69):0
      shoulder.set(.011,.394,.207*s).applyQuaternion(chest.quaternion).add(chest.position)
      leg.palm.position.copy(shoulder).add(hand.set(.083+.265*lift+.012*cos(t+s),-.535+.645*lift,s*(.083+.046*lift)))
      leg.palm.rotation.z=lift*1.38
      solve(leg.upper,leg.sleeve,shoulder,leg.palm.position,.306,.277,axis.set(-1,-.6,.34*s))
    }
  }
  return {root,head,update}
}

// Youngest stage rests in a wicker carrycot. Older children stand beside
// their parent with a proportionally larger head and growing coat size.
export function carrycot(){
  const cot=new Skin()
  const root=new Group()
  for(const x of [-.19,.19])for(const z of [-.105,.105])
    cot.rod([x,.013,z],[x,.335,z],.021,0x603e24)
  cot.ell(0,.32,0,.341,.075,.196,0x8a5525)
  for(let i=0;i<7;i++){
    const y=.32+i*.019
    cot.y([[y,.32,.176],[y+.013,.325,.181],[y+.019,.32,.176]],i%2?0xb0773b:0xcb9653,32)
  }
  cot.ell(0,.414,0,.314,.058,.172,0xf1dfbd,0,0,24)
  cot.ell(-.128,.464,0,.106,.099,.089,0xb76142)
  cot.ell(-.103,.488,0,.084,.085,.077,0xe3ab88)
  for(const z of [-.027,.027])
    cot.ell(-.092,.571,z,.002,.003,.01,0x573b32)
  cot.ell(-.059,.56,0,.004,.003,.011,0xa2594a)
  cot.ell(.122,.469,0,.174,.086,.108,0x6a9391,0,0,22)
  for(let j=0;j<6;j++)cot.ell(.006+j*.039,.469,0,.016,.085,.106,j%2?0x82a4a1:0xf3d7aa)
  cot.build(root)
  return root
}
