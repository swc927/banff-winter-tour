// Articulated workers facing local +X. One unit is a metre, with Y up.
import {portrait,textile} from './portrait.js'
import {TAU,sin,cos,sqrt,atan2,abs,sides,V,pivot,Skin,contact} from './sculpt.js'

const clamp=x=>Math.max(0,Math.min(x,1))
function ease(x){const q=clamp(x);return q*q*(3-2*q)}
const blend=(a,b,t)=>a+(b-a)*t
const up=V(0,1,0), forward=V(1,0,0)
const angle=x=>atan2(sin(x),cos(x))

function parka(torso,walking,coat,lining){
  const body=new Skin()
  const cols=walking?[0x753423,0x9e4028]:[0x1b3550,0x31546d]
  const profile=[[-.079,.165,.219],[-.073,.192,.238],[-.058,.196,.242],[-.039,.184,.229],
    [-.015,.191,.234],[.021,.181,.226],[.064,.176,.219],[.11,.167,.21],[.119,.159,.203],
    [.138,.168,.212],[.19,.172,.212],[.211,.166,.211],[.226,.17,.214,.004],[.297,.17,.215,.011],
    [.313,.164,.218,.013],[.326,.169,.224,.015],[.386,.172,.229,.015],
    [.441,.153,.228,.013],[.49,.135,.192,.006],[.518,.101,.132]]
  body.y(profile,(x,y,z)=>y<-.049||y===.119||y===.313?cols[0]:y>.39||x<-.14?cols[1]:coat,32,
    (a,l)=>1+.021*sin(a*5+l*17)+.016*sin(a*14+l*31)+.009*sin(a*21-l*16))
  for(let i=2;i<profile.length-1;i++){
    const [a,b,,d=0]=profile[i],[e,f,,g=0]=profile[i+1]
    body.rod([b+d+.005,a,0],[f+g+.005,e,0],.011,lining,.011,5)
  }
  for(let j=0;j<5;j++)body.ell(.191-.02*sin(j*.91),.01+.096*j,0,.008,.008,.008,0xb79866,0,0,6)
  for(const side of sides){
    body.rod([.161,.16,.079*side],[.13,.013,.164*side],.012,lining)
    body.rod([.165,.157,.079*side],[.134,.013,.164*side],.004,0xb88457)
    // Angled chest zip and leather pull, offset from the storm flap.
    if(side===1){
      body.rod([.13,.366,.169*side],[.164,.287,.091*side],.006,lining)
      body.rod([.135,.364,.167*side],[.137,.329,.164*side],.006,0xb68658)
      body.ell(.135,.362,.173*side,.006,.006,.006,0xd3b890,0,0,6)
    }
    for(let i=0;i<6;i++){
      const a=i/5
      body.rod([.006,.474+.022*a,side*(.195-.029*a)],[-.078,.45+.021*a,side*(.195-.029*a)],.0023,
        i%2?cols[1]:lining,.0023,4)
    }
  }
  // Insulated hood draped down the back. Rolled trim follows the seam.
  body.ell(-.156,.353,0,.089,.144,.182,lining,-.39)
  body.ell(-.167,.415,0,.084,.059,.149,0x372b26,-.32)
  for(let i=0;i<46;i++){
    const a=-1.96+3.92*i/45
    body.ell(-.113-.122*cos(a),.462-.095*cos(a)+.005*cos(i*4.4),.171*sin(a),
      .028,.025,.026,[0xb79571,0xcaa881,0xb29573][i%3],-.6,0,7,
      (q,l)=>1+.109*sin(q*5+106*l+i))
  }
  const scarf=walking?0x665642:0x903f2b
  body.ell(.038,.49,0,.134,.061,.133,scarf,-.14,0,20)
  // One folded cowl surface. The lighter stitch rows stay attached as the
  // fabric gathers below the chin and wraps high around the back of the neck.
  const seam=walking?0xb89050:0xde8745, wool=walking?0x8a7049:0xae5132
  // Fleece inner lining fills the hollow between the neck and outer folds.
  body.ell(.034,.532,0,.106,.047,.108,scarf,-.119,0,18)
  const top=body.p.length
  body.y([[.464,.113,.124,.033],[.479,.124,.135,.037],[.488,.127,.132,.036],
    [.496,.124,.13,.035],[.501,.123,.13,.036],[.503,.129,.132,.035],
    [.51,.13,.133,.035],[.515,.129,.132,.034],[.518,.128,.131,.034],
    [.524,.127,.13,.033],[.529,.124,.127,.033],[.533,.119,.124,.032],
    [.54,.123,.127,.032],[.55,.12,.123,.031],[.562,.115,.117,.032],
    [.571,.107,.113,.033],[.579,.094,.102,.032],[.575,.077,.089,.033],
    [.565,.067,.076,.034],[.546,.058,.071,.034]],
    (x,y)=>y===.51||y===.524?seam:y>.529?wool:scarf,52,
    (a,y)=>1+.013*sin(a*5+6*y)+.008*sin(15*a+39*y))
  for(let k=top;k<body.p.length;k+=3){
    const q=atan2(body.p[k+2],body.p[k]-.032)
    body.p[k+1]+=-.018*cos(q)+.006*sin(3*q)+.001*sin(9*q)
  }
  body.build(torso).material=textile
  return portrait(torso,walking)
}

function segment(parent,l,r,a,b,c){
  const obj=pivot(parent),part=new Skin()
  const section=[[-r*.88,.02],[-r*.68,.70],[-r*.33,.95],[0,1],[.17*l,1.035],
    [.41*l,.972],[.52*l,1.02],[.57*l,.974],[.64*l,1.07],[.694*l,.99],
    [.72*l,1.045],[.789*l,.944],[.835*l,1.033],[.895*l,.972],[l,.94],[l+.025,.45],[l+.03,.025]]
  part.x(section.map(([x,u])=>{
    const radius=blend(r,a,clamp(x/l))*u
    return [x,radius,radius*.966]
  }),(x,y,z)=>c&&x>l-.049?c:b,15,(angle,x)=>1+.017*sin(angle*5+x*30)+.024*cos(angle*3-x*40))
  if(c)part.rod([l-.047,0,0],[l+.006,0,0],a*1.031,c,a*.97,14)
  part.build(obj).material=textile
  return obj
}

function boot(parent){
  const shoe=pivot(parent),skin=new Skin()
  skin.y([[-.095,.132,.053,.042],[-.09,.157,.067,.043],[-.072,.163,.073,.044],
    [-.061,.164,.074,.044],[-.055,.155,.069,.045]],0x211f1e,22)
  skin.y([[-.059,.155,.07,.043],[-.045,.156,.071,.043],[-.019,.147,.071,.045],[-.004,.135,.069,.033],
    [.015,.09,.067,.006],[.062,.073,.067],[.12,.078,.071],[.14,.083,.079]],0x573b2c,18)
  skin.ell(.131,-.034,0,.074,.035,.067,0x332822)
  for(let i=0;i<5;i++){
    const y=.014+i*.018,x=.094-.006*i
    skin.rod([x,y,-.035],[x-.009,y+.009,.035],.004,0xb08e64,.004,5)
  }
  skin.build(shoe)
  return shoe
}

function makeTool(root,walking){
  const tool=pivot(root),metal=new Skin()
  tool.name=walking?'Pail':'Fork'
  if(walking){
    const steel=0x91a3a8
    metal.y([[-.414,.003,.003],[-.414,.108,.108],[-.403,.118,.118],[-.396,.114,.114],
      [-.37,.117,.117],[-.366,.121,.121],[-.36,.118,.118],[-.232,.139,.139],
      [-.227,.144,.144],[-.222,.141,.141],[-.181,.146,.146],[-.175,.151,.151],
      [-.169,.153,.153],[-.163,.148,.148],[-.169,.141,.141],[-.211,.135,.135],[-.215,.01,.01]],
      (x,y,z,a)=>y<-.397||y>-.175?0xc4ccca:sin(a*5)>.7?0x75888f:steel,32)
    metal.ell(0,-.198,0,.134,.018,.134,0x976137)
    metal.rod([-.052,0,0],[.052,0,0],.012,0x4d3120)
    for(const side of sides){
      metal.rod([side*.05,0,0],[side*.124,-.055,0],.005,steel)
      metal.rod([side*.124,-.055,0],[side*.15,-.204,0],.005,steel)
      metal.ell(.148*side,-.201,0,.009,.014,.014,0x4d5557)
    }
  }else{
    metal.rod([-.224,0,0],[1.07,0,0],.021,0xb67f48,.017)
    metal.rod([-.236,0,0],[-.086,0,0],.023,0x64432c,.022)
    metal.rod([.985,0,0],[1.15,0,0],.024,0x514640,.017)
    metal.rod([1.12,0,-.145],[1.12,0,.145],.015,0x444549)
    for(let j=-2;j<=2;j++){
      const z=j*.071
      metal.rod([1.12,0,z],[1.293,.012,z],.011,0x474646,.009)
      metal.rod([1.293,.012,z],[1.476,.09,z],.009,0x79746c,.003)
    }
  }
  metal.build(tool)
  if(walking)return {tool}
  const load=pivot(tool,1.343,.113,0)
  const hay=new Skin()
  for(let j=0;j<78;j++){
    const x=.088*sin(j*15.866),y=.071*sin(j*17.21),z=.121*sin(j*1.519)
    hay.rod([x-.13,y-.022,z-.04],[x+.11+.053*sin(j),y+.051,z+.053*cos(j)],.006,
      [0xc28a49,0xdeab56,0x996c31,0xeaaf59][j%4],.002,3)
  }
  hay.build(load)
  return {tool,load}
}

const dir=V(0,0,0),pole=V(0,0,0),bend=V(0,0,0)
function poseBone(obj,a,b,l){
  obj.position.copy(a)
  dir.copy(b).sub(a)
  obj.scale.x=dir.length()/l
  obj.quaternion.setFromUnitVectors(forward,dir.normalize())
}
// Two-bone solve with a pole in local space to control which way knees
// and elbows bend. Both ends remain attached during turns and tool use.
export function solve(first,second,a,b,l,r,axis=pole){
  dir.copy(b).sub(a)
  const d=dir.length(),along=(l*l-r*r+d*d)/(2*d)
  dir.divideScalar(d)
  pole.copy(axis).addScaledVector(dir,-dir.dot(axis)).normalize()
  bend.copy(a).addScaledVector(dir,along).addScaledVector(pole,sqrt(Math.max(.0001,l*l-along*along)))
  poseBone(first,a,bend,l);poseBone(second,bend,b,r)
}

export function limb(root,coat,pants,lining,side){
  const thigh=segment(root,.437,.107,.084,pants)
  const shin=segment(root,.416,.086,.076,pants,0x332e2b)
  const foot=boot(root),shadow=pivot(root)
  const ao=contact(shadow)
  ao.patch(.04,0,.211,.096,.54);ao.finish()
  const upper=segment(root,.306,.096,.074,coat)
  const sleeve=segment(root,.277,.079,.065,coat,lining)
  const palm=pivot(root),hand=new Skin()
  hand.ell(0,0,0,.057,.061,.046,0x996137,-.07,.12,16)
  hand.rod([-.045,.031,side*.025],[.034,.022,side*.038],.004,0xb68149,.003,6)
  hand.ell(.03,.021,-side*.039,.035,.024,.022,0xbe8348,.35)
  for(let i=0;i<4;i++){
    const x=-.039+.025*i
    const curl=.93+.071*sin(i*1.76)
    hand.ell(x,-.026,-side*.008,.014,.036*curl,.04*curl,0x9b6839,-.13,.12,10)
    hand.ell(x,-.042,-side*.021,.014,.017,.023,0x744121,-.29,0,7)
  }
  hand.build(palm)
  for(const [joint,label] of [[foot,'Boot'],[palm,'Glove'],[thigh,'Thigh'],[shin,'Shin'],[upper,'Upper arm'],[sleeve,'Forearm']])joint.name=label+' '+side
  return {thigh,shin,foot,shadow,upper,sleeve,palm,side}
}

// Route is measured in strides. Changing the clock speed changes how long
// a step takes without dragging a planted foot across the snow.
function route(p,out,offset=0){
  const a=TAU*p/8
  const yaw=atan2(-.675*cos(a),1.39*sin(a))
  out.set(-1.39*cos(a)+sin(yaw)*offset,0,3.036+.675*sin(a)+cos(yaw)*offset)
  return yaw
}

const start=V(0,0,0),end=V(0,0,0)
function plant(leg,root,p){
  const {foot,side}=leg
  const h=(p+(side>0?.045:.545))%1,mid=p-h+.282
  const yaw=route(mid,start,.106*side)
  const next=route(mid+1,end,.106*side)
  const swing=clamp((h-.564)/.436)
  const u=ease(swing)
  const roll=-.31*sin(TAU*swing)*(.75+.25*cos(Math.PI*swing))
  const lift=.087*sin(Math.PI*swing)**2+Math.max(.101*sin(roll),-.19*sin(roll))
  foot.position.lerpVectors(start,end,u).sub(root.position).applyAxisAngle(up,-root.rotation.y)
  foot.position.y=.095+lift
  foot.rotation.set(0,angle(yaw-root.rotation.y)+u*angle(next-yaw)-side*.072,roll,'YXZ')
}

const joint=V(0,0,0),shoulder=V(0,0,0),grip=V(0,0,0)
function poseLimbs(legs,root,hip,torso,tool,walking,stride,walk){
  for(const leg of legs){
    const {foot,palm,shadow,side:s}=leg
    if(walking)plant(leg,root,stride)
    else{
      foot.position.set(-.149*s,.095,.152*s)
      foot.rotation.y=-.16*s
    }
    shadow.position.set(foot.position.x,0,foot.position.z)
    shadow.rotation.y=foot.rotation.y
    shadow.visible=foot.position.y<.139
    joint.set(0,0,s*.09).applyQuaternion(hip.quaternion).add(hip.position)
    pole.set(1,0,s*.11)
    solve(leg.thigh,leg.shin,joint,foot.position,.437,.416)
    shoulder.set(.015,.393,s*.212).applyQuaternion(torso.quaternion).applyQuaternion(hip.quaternion).add(hip.position)
    if(walking){
      if(s===1){
        palm.position.copy(tool.position)
        palm.rotation.z=.066*walk
      }
      else{
        palm.position.copy(shoulder).add(grip.set(.049+.215*walk,-.53+.065*walk*walk-.018*walk,-.062))
        palm.rotation.z=.24*walk
      }
    }else{
      grip.set(s===1?0:.422,0,0).applyQuaternion(tool.quaternion)
      palm.position.copy(tool.position).add(grip)
      palm.quaternion.copy(tool.quaternion)
    }
    pole.set(-.94,-.65,s*.4)
    solve(leg.upper,leg.sleeve,shoulder,palm.position,.306,.277)
  }
}

export function farmer(group,walking,rail,emitters,animate){
  const coat=walking?(rail?0xbc4728:0xb33b25):(rail?0x3c5b76:0x315979)
  const pants=walking?0x344057:0x67533e,lining=walking?0x782e1f:0x20344d
  const root=pivot(group),hip=pivot(root),torso=pivot(hip)
  root.name=walking?'Pail carrier':'Feeding worker'
  const {head,expression}=parka(torso,walking,coat,lining)
  const {tool,load}=makeTool(root,walking)
  const legs=sides.map(s=>limb(root,coat,pants,lining,s))
  const contacts=contact(root)
  contacts.patch(0,0,.55,.36,.33);contacts.finish()
  emitters.push([head,[.13,.071,0],.44])
  animate.push((seconds,wind=1)=>{
    const t=seconds+(rail?.68:0)
    const breath=sin(1.61*t+(walking?0:1.84))+.21*sin(3.19*t)
    let stride=0,walk=0
    if(walking){
      // Unhurried turn by the collie, short rest, then another circuit.
      const lap=(t+1.7)%11.64,run=9.68,ramp=.83
      const elapsed=Math.min(run,lap)
      const pace=clamp(Math.min(lap,run-lap)/ramp)
      const travel=elapsed<ramp?elapsed**2/(2*ramp):elapsed>run-ramp?
        run-ramp-(run-elapsed)**2/(2*ramp):elapsed-ramp*.5
      // Uneven pacing, including a slower approach to the turn. Derive
      // step and foot contact from the same arc so the boots do not drift.
      const u=travel/(run-ramp)
      stride=8*u+.058*sin(TAU*u*2)-.031*sin(TAU*u*3)
      const phase=TAU*stride
      const sway=cos(phase-1.39)
      walk=cos(phase-.1)*pace
      root.rotation.y=route(stride,root.position)
      // A little more knee flex in the turns keeps the outside foot grounded.
      const turn=cos(stride*TAU/8)**4
      hip.position.set(.002,.893-.012*pace*cos(2*phase)-.016*turn+.003*breath,.031*sway*pace-.019*(1-pace))
      hip.rotation.y=.093*walk
      torso.rotation.set(.026*sway,-.2*walk,-.058-.023*pace-.01*breath)
      const watch=1-ease(Math.min(lap,abs(lap-run),11.64-lap)/1.28)*pace
      expression(t,wind,.36*sin(t*1.3)-watch,watch)
      head.rotation.x=.037*sin(1.16*t)+.018*sway
      const checkYard=ease((lap-1.69)/.59)*ease((3.76-lap)/.84)
      head.rotation.y=-.84*watch-.48*checkYard+.112*sin(t*.91)+.038*sin(t*2.6)
      head.rotation.z=-.055-.302*watch+.073*checkYard+.049*sin(t*.964)+.022*wind*sin(t*.73)
      tool.position.set(.089-.093*walk+.009*sin(phase)*pace,.794+.012*pace*cos(2*phase-.7)+.003*breath,.394+.021*sway)
      tool.rotation.set(-.047+.036*cos(phase+.61)*pace,.041*sin(t*.71),.132*pace*sin(phase-.71)+.021*breath)
    }else{
      // Set the fork, pull towards the near rail, lift and spread. Offset
      // the next sweep along the trough before relaxing the shoulders.
      const u=(t+.47+.138*sin(.665*t))%6.73
      const reach=ease((u-.13)/.97)-ease((u-1.89)/1.28)
      const dig=ease((u-.78)/.71)-ease((u-2.3)/.63)
      const lift=ease((u-2.42)/.78)-ease((u-3.54)/.54)
      const spread=ease((u-2.78)/.89)-ease((u-4.6)/1.54)
      const settle=ease((u-4.1)/.76)-ease((u-5.44)/1.13)
      const effort=.68*reach+.25*dig+.19*spread
      root.position.set(2.023,0,.16)
      hip.position.set(-.054-.035*dig+.06*reach,.894-.06*effort+.004*breath,-.039*reach+.033*settle)
      hip.rotation.y=.052*spread
      torso.rotation.set(.053*reach,-.31-.114*spread+.069*reach-.139*settle,-.174-.35*effort+.058*settle-.012*breath)
      expression(t,wind,.49*spread-.31*settle+.23*sin(1.6*t),.62-.48*settle)
      head.rotation.x=.054*dig-.071*spread+.023*sin(t*.74)
      const glance=settle*(.79+.19*cos(t*.6))
      head.rotation.z=-.221+.18*effort+.241*glance+.036*sin(1.17*t)
      head.rotation.y=.251*spread-.57*glance+.112+.084*sin(.8*t)
      tool.position.set(.121+.197*reach+.078*spread,1.15+.179*dig+.133*lift-.016*settle+.004*breath,.333-.05*reach+.007*sin(1.44*t))
      tool.rotation.set(.16*spread,.495+.123*spread+.066*sin(.8*t),-.236-.255*dig-.089*reach+.187*lift-.062*spread,'YXZ')
      const scoop=.001+.999*(ease((u-2.14)/.36)-ease((u-3.61)/.45))
      load.scale.setScalar(scoop)
      load.position.y=.113-.123*ease((u-3.62)/.53)
    }
    poseLimbs(legs,root,hip,torso,tool,walking,stride,walk)
  })
}
