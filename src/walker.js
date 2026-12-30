// The visitor is made on first entry. Build the costume in the workers'
// +X frame, then turn the whole rig once so its local forward is -Z.
import {Group,Color} from 'three'
import {TAU,sin,cos,sides,pivot,Skin,contact,V} from './sculpt.js'
import {limb,solve} from './farmers.js'
import {portrait,textile} from './portrait.js'
import {fruitWrist} from './grips.js'
import {chores} from './handwork.js'
import {individual} from './features.js'

const shell=0x206075,welt=0x14384a,strap=0x513424,brass=0xc9a46b
const smooth=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x))

// Sewn shoulder yoke and quilted baffles, shaped close to the waist.
function parka(torso){
  const cloth=new Skin()
  const rows=[[-.067,.03,.03],[-.066,.193,.239],[-.062,.204,.244],
    [-.057,.204,.245],[-.052,.191,.241]]
  for(let i=0;i<6;i++){
    const y=-.047+i*.074,a=.171-.017*sin(.76*i)+(i===0?.024:i===1?.009:0),b=.22-.015*sin(.96*i)+(i===0?.02:0)
    rows.push([y,a,b],[y+.014,a+.011,b+.008],[y+.037,a+.014,b+.011],[y+.064,a+.007,b+.005])
  }
  rows.push([.398,.162,.223],[.451,.147,.216],[.485,.125,.187],[.515,.087,.115],[.527,.01,.01])
  cloth.y(rows,(x,y)=>y<-.053?welt:y>.398?0x26566a:shell,40,
    (a,y)=>1+.015*cos(5*a+21*y)+.013*cos(14*a-16*y)+.006*sin(28*a+41*y))
  for(let i=4;i<rows.length-2;i++){
    const [y,a]=rows[i],[h,b]=rows[i+1]
    cloth.rod([a+.004,y,0],[b+.004,h,0],.012,welt,.012,6)
    if(i%5===1)cloth.ell(a+.015,y,0,.004,.007,.007,brass,0,0,6)
  }
  for(const s of sides){
    cloth.rod([.157,.127,.094*s],[.101,-.014,.185*s],.012,welt)
    cloth.rod([.168,.119,.097*s],[.127,.038,.154*s],.003,0xb2ae91)
  }
  const scarf=0x96372c
  cloth.ell(.031,.487,0,.144,.054,.14,scarf,-.16,0,20)
  cloth.y([[.463,.107,.114,.04],[.477,.129,.124,.04],[.498,.137,.136,.035],
    [.505,.14,.136,.035],[.509,.135,.134,.035],[.518,.132,.132,.035],
    [.527,.139,.133,.035],[.535,.133,.13,.035],[.556,.122,.119,.034],
    [.575,.098,.111,.034],[.579,.082,.091,.036],[.568,.066,.079,.036]],
    (x,y)=>y===.505||y===.518?0xe3a468:y<.505?0x70251c:scarf,38,
    (a,y)=>1+.02*cos(5*a+y*50)+.013*sin(9*a-10*y))

  // A gathered hood with a rough inner fleece edge and uneven guard hairs.
  cloth.ell(-.128,.452,0,.11,.097,.186,welt,-.29,0,22)
  cloth.ell(-.116,.497,0,.088,.071,.159,0x342d25,-.16,0,20)
  for(let j=0;j<55;j++){
    const a=3.86*(j/54-.5),c=cos(a),z=.17*sin(a)
    const x=-.081-.134*c,y=.513-.062*c+.004*sin(13*j)
    const fibre=[0x947152,0xe3c29c,0xc09e79,0xc8ab84,0xd8b582]
    cloth.ell(x,y,z,.032,.027,.028,fibre[j%5],-.43,0,7,
      (q,l)=>1+.08*sin(q*6+l*80+j))
    for(let k=0;k<6;k++){
      const n=j*6+k,u=sin(2.41*n),v=cos(2.41*n)
      cloth.rod([x-.013*c,y+.01,z+.009*sin(a)],
        [x-.032*c+.012*v,y+.027+.012*u,z+.032*sin(a)+.013*v],
        .004,fibre[(j*3+k)%5],.00026,3)
    }
  }
  cloth.build(torso).material=textile
}

function pack(torso){
  const load=pivot(torso,-.229,.221)
  const canvas=new Skin(),leather=new Skin(),metal=new Skin()
  load.name='Trail pack'
  // The pack has a square section with rounded corners under the flap.
  function pouch(rows,tint){
    const start=canvas.p.length
    canvas.y(rows,tint,28)
    for(let k=start;k<canvas.p.length;k+=3){
      const row=rows[Math.floor((k-start)/(28*3))]
      for(const j of [0,2]){
        const center=j===0?row[3]||0:0
        const value=(canvas.p[k+j]-center)/row[j===0?1:2]
        canvas.p[k+j]=center+Math.sign(value)*Math.abs(value)**.61*row[j===0?1:2]
      }
    }
  }
  pouch([[-.207,.025,.017],[-.201,.088,.134],[-.181,.1,.151],
    [-.153,.101,.153],[-.118,.093,.146],[-.083,.097,.152],[.051,.098,.15],
    [.111,.095,.148],[.158,.081,.142],[.187,.056,.122],[.189,.006,.01]],
    (x,y)=>y<-.154?0x65402b:y<-.118?0x99572e:0xa66235)
  pouch([[.045,.009,.09,-.096],[.057,.019,.141,-.09],[.085,.024,.151,-.088],
    [.14,.037,.154,-.076],[.181,.092,.15,-.017],[.195,.094,.145,-.008],
    [.21,.082,.128],[.212,.006,.012]],0xb26c38)
  pouch([[-.15,.008,.071,-.094],[-.142,.032,.105,-.097],[-.117,.036,.108,-.098],
    [-.037,.03,.106,-.1],[-.02,.028,.106,-.101],[-.01,.017,.096,-.099],
    [-.008,.009,.021,-.093]],(x,y)=>y<-.036?0x92502d:strap)
  for(const s of sides){
    const z=.074*s
    leather.rod([-.116,.164,z],[-.122,.009,z],.012,strap,.011)
    leather.rod([-.122,.162,z],[-.086,.215,z],.012,strap)
    leather.rod([-.08,.212,z],[.051,.206,z],.012,strap)
    for(const h of [.022,.049])metal.rod([-.134,h,z-.016],[-.134,h,z+.016],.003,brass)
    for(const i of sides)metal.rod([-.134,.021,z+.016*i],[-.134,.05,z+.016*i],.003,brass)
    for(let j=0;j<3;j++)metal.ell(-.136,.072+.022*j,z,.004,.004,.004,0x322119,0,0,6)
    leather.rod([-.117,-.133,.106*s],[-.117,-.025,.106*s],.005,strap)
    const web=new Skin()
    const path=[[-.177,.246],[-.126,.4],[-.065,.469],[.006,.502],
      [.088,.472],[.133,.414],[.155,.334],[.152,.245],[.135,.147],[.095,.116],[.026,.082],[-.19,.077]]
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i]
      web.link([a[0],a[1],s*.14],[b[0],b[1],s*.14],.021,0x453629)
    }
    web.build(torso).material=textile
  }
  // Brushed steel flask with a screw cap in the side sleeve.
  metal.y([[-.146,.001,.001,-.002,.172],[-.14,.04,.04,-.002,.172],
    [.058,.04,.04,-.002,.172],[.074,.034,.034,-.002,.172],[.081,.023,.023,-.002,.172],
    [.086,.026,.026,-.002,.172],[.102,.024,.024,-.002,.172],[.104,.001,.001,-.002,.172]],
    (x,y)=>y>.082?strap:0x97a5ab,16)
  leather.y([[-.153,.002,.002,0,.171],[-.142,.046,.049,0,.171],[-.051,.046,.049,0,.171],
    [-.043,.045,.047,0,.171],[-.022,.043,.045,0,.171],[-.017,.04,.045,0,.171]],0x76503b,16)
  leather.rod([-.138,-.035,-.09],[-.138,-.035,.09],.003,0x291c17)
  metal.rod([-.141,-.034,.053],[-.15,-.073,.04],.004,brass)
  leather.ell(-.135,-.093,0,.003,.024,.037,0x633521,0,0,14)
  for(const s of sides)metal.rod([-.139,-.102,.022*s],[-.139,-.082,0],.002,brass)
  canvas.build(load).material=textile
  leather.build(load)
  metal.build(load)
  return load
}

function visitor(torso){
  const {head,expression}=portrait(torso,true)
  head.name='Visitor head'
  // Recolour only this visitor's knit cap. The farmers keep their own palette.
  const trim=head.children.find(m=>m.material===textile)
  const {position,color}=trim.geometry.attributes
  const tintAt=new Color(),dark=new Color(0x803520),cuff=new Color(0xb34b23),wool=new Color(0xd45e27)
  for(let i=0;i<color.count;i++){
    const y=position.getY(i)
    if(y<.12)continue
    const c=tintAt.fromBufferAttribute(color,i)
    const tone=c.getHex()
    if(tone!==0x554331&&tone!==0x6b5843)continue
    const tint=tone===0x6b5843?cuff:y<.192?dark:wool
    color.setXYZ(i,tint.r,tint.g,tint.b)
  }
  return {head,expression:individual(head,expression,6)}
}

// In stance the boot advances backwards in local space by the exact distance
// travelled. Transfer weight from the heel to the toe before lifting the boot.
const stride=1.24,stance=.598
function footprint(leg,cycle,weight,root,ground){
  const {foot,shadow,side}=leg
  const h=(cycle+(side===1?0:.5))%1
  const u=Math.max(0,(h-stance)/(1-stance))
  const roll=weight*(.145*(1-smooth(h/.099)+smooth((h-.75)/.217))
    -.418*(smooth((h-.46)/.215)-smooth((h-.675)/.185)))
  const reach=stride*(.5*stance-h+smooth(u))
  const yaw=-side*(.141-.094*weight)
  const anchor=roll>0?-.108:.196
  const pivotX=anchor*(1-cos(roll))-.09*sin(roll)
  const lift=weight*.083*sin(Math.PI*u)**2
  const dx=weight*reach+.042*side*(1-weight)+cos(yaw)*pivotX
  const dz=side*(.131-.031*weight)-sin(yaw)*pivotX
  // First orient the ankle along the slope, then refit the lowest tread
  // to the triangulated surface. The heel can straddle a change of slope.
  const a=root.rotation.y+Math.PI/2,c=cos(a),s=sin(a)
  const x=root.position.x+c*dx+s*dz,z=root.position.z-s*dx+c*dz
  let pitch=0,bank=0,base=0
  if(ground){
    const u=cos(a+yaw),v=sin(a+yaw)
    base=ground(x,z)-root.position.y
    pitch=Math.atan2(ground(x+.13*u,z-.13*v)-ground(x-.13*u,z+.13*v),.26)
    bank=Math.atan2(ground(x-.053*v,z-.053*u)-ground(x+.053*v,z+.053*u),.106)
  }
  foot.rotation.set(bank,yaw,roll+pitch,'YXZ')
  const point=leg.point
  let height=-Infinity
  for(const vertex of leg.sole){
    point.copy(vertex).applyQuaternion(foot.quaternion)
    const floor=ground?ground(x+c*point.x+s*point.z,z-s*point.x+c*point.z)-root.position.y:0
    height=Math.max(height,floor-point.y)
  }
  foot.position.set(dx,height+lift,dz)
  shadow.position.set(dx,base,dz)
  shadow.rotation.set(bank,yaw,pitch,'YXZ')
  shadow.scale.setScalar(1-lift*5.6)
}

export function makeWalker(){
  const root=new Group(),rig=pivot(root,0,0,0,Math.PI/2)
  root.name='Winter visitor'
  const hip=pivot(rig),torso=pivot(hip)
  // A joined trouser seat remains under the jacket as the spine inclines.
  const waist=new Skin()
  waist.ell(-.004,-.012,0,.124,.107,.179,0x333c4a,-.09,0,24)
  waist.build(hip).material=textile
  parka(torso)
  const {head,expression}=visitor(torso)
  const packFrame=pack(torso)
  torso.scale.set(.915,1,.907)
  head.scale.set(1.078,1.014,1.12)
  const work=chores(rig)
  const legs=sides.map(side=>{
    const leg=limb(rig,shell,0x333c4a,welt,side)
    const sole=leg.sole=[]
    leg.point=V()
    for(const joint of [leg.upper,leg.sleeve,leg.thigh,leg.shin])joint.scale.y=joint.scale.z=.92
    const p=leg.foot.children[0].geometry.attributes.position
    for(let i=0;i<p.count;i++){
      if(p.getY(i)<-.054)sole.push(V().fromBufferAttribute(p,i))
      if(p.getY(i)>.02)p.setY(i,.02+.36*(p.getY(i)-.02))
    }
    leg.foot.children[0].geometry.computeVertexNormals()
    const cuff=new Skin()
    cuff.x([[.244,.038,.037],[.249,.089,.085],[.257,.094,.089],
      [.303,.092,.085],[.311,.09,.084],[.321,.088,.082],[.382,.084,.077],
      [.398,.084,.077],[.427,.069,.069],[.451,.052,.052],[.465,.002,.002]],
      x=>x<.311?0x402c23:0x553929,20)
    cuff.build(leg.shin)
    return leg
  })
  const ao=contact(rig)
  ao.patch(-.064,0,.472,.31,.27)
  ao.finish()
  const a=V(0,0,0),axis=V(0,0,0),swing=V(0,0,0)
  function update(time,distance,speed,wind=1,ground){
    const action=work.begin(time)
    const cycle=distance/stride,phase=TAU*cycle
    const pace=smooth(Math.abs(speed)/.69)
    const brisk=smooth((Math.abs(speed)-1.23)/1.14)
    const breath=sin(1.54*time)+.149*sin(3.36*time)
    const step=pace*cos(phase-.25),load=pace*sin(phase-.34)
    const elbow=pace*(cos(phase-.52)+.058*sin(phase*2))
    const brace=pace*cos(2*phase-1.52)
    const rise=pace*cos(2*phase-.61)
    hip.position.set(.006,.899-.024*rise+.0031*breath,
      .028*load+(1-pace)*(.014+.007*sin(time*.92)))
    hip.rotation.set(.034*step,.102*step,-.014)
    torso.rotation.set(-.056*step,-.214*step-.023*sin(time*.75),
      -.051-.025*pace-.054*brisk-.007*breath)
    head.rotation.set(.017*sin(time*1.18),.092*step+.12*sin(time*.855)+.049*sin(time*2.35),
      .042+.063*brisk+.021*rise+.041*sin(time*1.33))
    if(action){
      // Keep both feet planted as the hips travel back and the shoulders
      // turn over the working hand. The gaze arrives ahead of the wrist.
      hip.position.x+=action.shift-.32*action.sink
      hip.position.y-=action.sink
      hip.position.z+=.022*action.reach
      torso.rotation.z-=action.lean
      torso.rotation.y+=action.turn
      torso.rotation.x+=.051*action.reach
      head.rotation.z+=action.nod
      head.rotation.y*=1-action.blend
    }
    expression(time,wind,.47*sin(time*.91),action?action.scan:.35+.12*pace,action?.reach||0)
    packFrame.rotation.set(.016*load,.012*step,.018*rise)
    packFrame.position.y=.221+.004*brace
    for(const leg of legs){
      const {side:s,foot,palm}=leg
      footprint(leg,cycle,pace,root,ground)
      a.set(0,0,.092*s).applyQuaternion(hip.quaternion).add(hip.position)
      solve(leg.thigh,leg.shin,a,foot.position,.437,.416,axis.set(1,0,.089*s))
      a.set(.014,.409,.194*s).applyQuaternion(torso.quaternion)
        .applyQuaternion(hip.quaternion).add(hip.position)
      const arc=-s*elbow
      palm.position.copy(a).add(swing.set(.046+(.211+.036*brisk)*arc+.011*breath,
        -.551+.056*arc*arc+.029*arc+.038*brisk,s*(.078+.013*arc)))
      if(leg.workGlove){
        leg.workGlove.visible=false
        leg.workGlove.position.set(0,0,0)
        leg.fruitGrip=undefined
        if(leg.gauntlet)leg.gauntlet.visible=false
        palm.children[0].visible=true
      }
      palm.rotation.x=0
      palm.rotation.y=0
      palm.rotation.z=.21*arc+.088*brisk
      if(action)work.pose(leg,a)
      // Lower the elbow pole while reaching overhead. Keeping the original
      // pole can flip the joint as the forearm crosses shoulder height.
      const high=s===1&&action?action.overhead:0
      solve(leg.upper,leg.sleeve,a,palm.position,.306,.277,axis.set(-1+.7*high,-.39-.68*high,.247*s))
      if(leg.fruitGrip!==undefined)fruitWrist(leg,leg.fruitGrip)
    }
  }
  update(0,0,0,1)
  return {root,update,act:work.act,busy:work.busy}
}
