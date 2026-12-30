// Winter neighbours. Reuse the worker portrait, gait solver and clothing
// shaders, caching mesh buffers by identity across the two valleys.
import {Group} from 'three'
import {Skin,pivot,contact,V,sides,bindSkins} from './sculpt.js'
import {limb,solve} from './farmers.js'
import {portrait,textile} from './portrait.js'
import {individual} from './features.js'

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
  const broad=beard?1.046:child?.946:1
  // Curved storm flap, shaped waist and contrasting shoulder seam. Scale
  // the garment separately so cuffs, neck and face retain their proportions.
  const rows=[[-.105,.005,.02],[-.098,.181,.238],[-.086,.187,.241],
    [-.076,.178,.228],[-.034,.177,.224],[.008,.175,.226],[.024,.168,.217],
    [.034,.173,.224],[.073,.171,.218],[.084,.166,.214],[.107,.154,.202],
    [.119,.16,.207],[.153,.168,.213],[.183,.161,.207],[.195,.153,.204],
    [.211,.165,.208],[.25,.165,.22],[.263,.157,.211],[.284,.164,.217],
    [.319,.174,.219],[.337,.163,.216],[.354,.171,.223],[.391,.164,.223],
    [.412,.159,.217],[.437,.152,.208],[.459,.139,.195],[.495,.115,.155],
    [.521,.108,.134],[.524,.01,.01]]
  suit.y(rows,(_,y)=>y<-.084||y===.107||y===.337||y>.409?trim:coat,36,
    (q,y)=>1+.021*sin(4*q+y*27)+.015*sin(12*q+47*y)+.007*sin(21*q-34*y))
  suit.ell(-.129,.389,0,.11,.125,.181,trim,-.27)
  suit.ell(-.138,.453,0,.088,.087,.145,0x48352e,-.27)
  for(let i=2;i<rows.length-2;i++){
    const [y,a]=rows[i],[h,b]=rows[i+1]
    suit.rod([a+.007,y,0],[b+.007,h,0],.012,trim,.012,6)
    suit.rod([a+.022,y,-.007],[b+.022,h,-.007],.003,0xb89760,.003,4)
    if(i%4===3)suit.ell(a+.023,y,0,.006,.008,.008,0xb18e58,0,0,8)
  }
  for(const s of sides){
    suit.rod([.153,.133,.086*s],[.118,-.026,.18*s],.012,trim)
    suit.rod([.166,.133,.086*s],[.128,-.026,.18*s],.003,0xd4a664)
    for(let j=0;j<6;j++){
      const z=(.114+j*.012)*s
      suit.rod([.117-j*.006,.417,z],[.109-j*.006,.421,z+.009*s],.0013,0xddc693,.0013,4)
    }
    if(!child){
      suit.rod([.162,.364,.083*s],[.131,.331,.155*s],.011,trim)
      suit.rod([.17,.36,.088*s],[.138,.327,.154*s],.0025,0xcea664)
      suit.ell(.161,.329,.118*s,.008,.007,.007,0xd7a951,0,0,8)
    }
  }
  if(id===0||id===3){
    // A leather satchel strap follows the yoke and crosses the fitted coat.
    let last
    for(let j=0;j<=19;j++){
      const f=j/19,z=.181-.383*f,y=.472-f*.519
      const x=.016+.177*Math.sqrt(1-(z/.235)**2)
      const at=[x,y,z]
      if(last)suit.rod(last,at,.017,0x69412d,.017,6)
      last=at
    }
    const buckle=[[.191,.359,.089],[.201,.337,.123],[.21,.298,.094],[.21,.32,.06]]
    for(let j=0;j<4;j++)suit.rod(buckle[j],buckle[(j+1)%4],.0037,0xdbad65)
  }
  const jacket=suit.build(chest)
  jacket.material=textile
  jacket.scale.set(.883*broad,1,.836*broad)
  const knit=new Skin()
  knit.ell(.027,.504,0,.122,.054,.119,trim,-.17,0,22)
  knit.y([[.465,.087,.093,.027],[.476,.12,.132,.028],[.481,.129,.136,.028],
    [.491,.136,.136,.029],[.503,.134,.132,.031],[.508,.126,.128,.03],
    [.518,.135,.135,.028],[.524,.131,.131,.029],[.529,.123,.124,.03],
    [.541,.127,.129,.031],[.56,.113,.114,.034],[.567,.103,.11,.033],
    [.574,.096,.106,.034],[.559,.076,.076,.032]],
    (_,y)=>y===.518||y===.491?0xf0d39b:y===.508?trim:scarf,38,
    (a,y)=>1+.015*sin(a*4+y*19)+.019*cos(6*a-y*53))
  for(let i=0;i<knit.p.length;i+=3){
    const q=Math.atan2(knit.p[i+2],knit.p[i]-.03)
    knit.p[i+1]+=-.021*cos(q)+.009*sin(q+id)+.004*sin(5*q)
  }
  // Raised inner roll closes the gap behind the jaw during a head turn.
  knit.y([[.536,.083,.083,.032],[.551,.108,.101,.026],[.56,.101,.103,.025],
    [.577,.097,.094,.023],[.581,.088,.086,.022],[.559,.061,.061,.022]],
    (_,y)=>y<.56?trim:scarf,36,(a,y)=>1+.017*sin(a*9+14*y))
  knit.build(chest).material=textile
  const {head,expression:face}=portrait(chest,beard)
  const expression=individual(head,face,id)
  const width=[1.004,.986,1.078,1.046,1.017,1.043][id]
  head.scale.set(width,id===1?1.059:1.017,width)
  if(id===2||id===3){
    const wire=new Skin()
    for(const s of sides){
      const at=q=>[.105-.012*cos(q),.122+.017*sin(q),s*(.033+.024*cos(q))]
      for(let j=0;j<24;j++)wire.rod(at(j*Math.PI/12),at((j+1)*Math.PI/12),.0017,0x3c2923,.0017,6)
      wire.rod(at(0),[-.01,.133,.082*s],.0015,0x41291a)
    }
    wire.rod([.117,.127,-.01],[.117,.127,.01],.0017,0xc18c47)
    wire.build(head)
  }
  const legs=sides.map(s=>limb(root,coat,0x343642,trim,s))
  const ao=contact(root)
  ao.patch(0,0,.36,.29,.28)
  ao.finish()
  const shoulder=V(),axis=V(),hand=V()
  for(const leg of legs){
    const s=leg.side
    leg.foot.position.set((.062-.012*cos(id))*s,.095,.109*s)
    leg.foot.rotation.y=-.115*s
    leg.shadow.position.copy(leg.foot.position)
    leg.shadow.position.y=0
    for(const joint of [leg.upper,leg.sleeve,leg.thigh,leg.shin])joint.scale.y=joint.scale.z=.858*broad
    leg.palm.scale.setScalar(.86)
  }
  let focused=false,arrival=-3,pending=false
  const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x))
  function update(t,wind,watch=false){
    t+=id*1.351
    if(pending||watch&&!focused)arrival=t
    pending=false;focused=watch
    const age=t-arrival
    const gesture=smooth(age/.39)*smooth((2.08-age)/.74)
    const attend=watch?1:gesture
    const pulse=t*(1.68+.081*id)+.21*sin(t*.98)
    const breath=sin(pulse)
    const transfer=.024*sin(t*.73+sin(t*.43))+.013*gesture
    const shift=child?.034*(1-cos(t*2.37)):.006*(1-cos(t*1.36))
    const nod=gesture*sin(7.9*age+id)
    const look=.31*sin(t*.52)+.086*cos(t*.99)
    const height=.898-shift+.003*breath
    chest.position.set(-.009+.011*sin(t*1.12),height,transfer)
    chest.rotation.set(-1.13*transfer,-.152*gesture+.051*sin(t*.87),
      -.028+.013*breath-.064*gesture)
    // Refocus towards the camera and acknowledge the visitor once. Small
    // glances, breaths and different stances continue between encounters.
    const aim=(id-1.5)*.095-.083
    head.rotation.set(.043*cos(t*.79)+.052*gesture,
      look*(1-attend)+(aim+.092*gesture)*attend,
      .045+.056*cos(t*1.48)+.099*nod-(child?-.103:.058)*attend)
    const syllable=gesture*(.51+.31*sin(t*17)+.17*sin(t*23.7))
    expression(t,wind,.52*sin(t*.88)*(1-attend),.13,.81*gesture+.16*attend,syllable)
    for(const leg of legs){
      const s=leg.side
      const lift=s===(id%2?1:-1)?gesture:0
      const sway=.019*cos(t+s)+.008*breath
      const loose=child?.051*sin(t*3.7+s):0
      shoulder.set(0,0,.083*s).applyQuaternion(chest.quaternion).add(chest.position)
      solve(leg.thigh,leg.shin,shoulder,leg.foot.position,.437,.416,axis.set(1,0,.106*s))
      shoulder.set(.011,.396,.172*s*broad).applyQuaternion(chest.quaternion).add(chest.position)
      leg.palm.position.copy(shoulder).add(hand.set(.112+.135*lift+sway+loose,
        -.533+(.704+.052*sin(t*7.7))*lift+.55*Math.abs(loose),
        s*(.083+(.136+.059*cos(t*11.8))*lift+sway)))
      leg.palm.rotation.set(.25*lift*cos(t*11.8),.21*s,2.4*lift+.084)
      solve(leg.upper,leg.sleeve,shoulder,leg.palm.position,.306,.277,axis.set(-1,-.6,.34*s))
    }
  }
  update(0,0)
  return {root,head,update,greet(){pending=true}}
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
