import * as T from 'three'
import {TAU,sin,cos,abs,sides,black,hoof,bone,pivot,Skin,contact} from './sculpt.js'

import {pelt,eyeLids,nostril} from './pelts.js'

const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
function interval(t,start,attack,hold,decay){
  const u=t-start
  return ease(u,0,attack)*(1-ease(u,attack+hold,attack+hold+decay))
}

export function mount(parent,loc,kind,coatIndex,scale,heading,emitters,animate,phase){
  const animal=pivot(parent,...loc,heading)
  animal.name=kind
  animal.scale.setScalar(scale)
  const horse=kind==='horse', dark=horse?0x281914:(coatIndex?0x743b2b:0x241f1e)
  const base=horse?(coatIndex?0x904420:0x76381c):dark
  const velvet=horse?0x46302a:0xbf8174
  const body=pivot(animal),hide=pelt(kind,coatIndex)
  const skin=new Skin(), shade=contact(animal), hair=new Skin()
  // The animal faces +X. Croup, waist, belly, withers and brisket have
  // independent sections, with a deeper barrel and a softer topline in cattle.
  const profile=horse?[
    [-.99,.01,.01,1.13],[-.95,.16,.162,1.17],[-.87,.262,.267,1.218],
    [-.74,.327,.315,1.243],[-.57,.323,.32,1.228],[-.4,.308,.30,1.181],
    [-.21,.335,.317,1.13],[0,.363,.355,1.115],[.19,.374,.35,1.13],
    [.38,.387,.328,1.16],[.54,.394,.301,1.198],[.68,.35,.29,1.20],
    [.83,.235,.233,1.177],[.918,.07,.109,1.154],[.94,.005,.007,1.14]
  ]:[
    [-1,.025,.025,1.176],[-.973,.21,.184,1.14],[-.905,.314,.256,1.133],
    [-.741,.35,.308,1.115],[-.514,.38,.35,1.049],[-.207,.418,.412,1.005],
    [.02,.448,.417,.995],[.24,.419,.39,1.032],[.431,.388,.348,1.066],
    [.601,.375,.334,1.074],[.765,.315,.297,1.056],[.87,.188,.231,1.04],[.91,.005,.008,1.052]
  ]
  // A cubic cross-section through each pair of stations softens the spine,
  // hip and underbelly. Keep the steep end sections free of overshoot.
  const fine=[]
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i],lo=profile[Math.max(0,i-2)],hi=profile[Math.min(profile.length-1,i+1)]
    for(let j=0;j<4;j++){
      const t=j/4
      const q=a.map((v,k)=>v+t*(b[k]-v)+.5*t*(1-t)*((1-t)*(2*v-lo[k]-b[k])+t*(2*b[k]-v-hi[k])))
      fine.push([...q,0,.98])
    }
  }
  fine.push(profile.at(-1))
  skin.x(fine,(x,y,z)=>y<.85?0xc6c2bd:0xffffff,40,
    (a,x)=>1+.011*cos(3*a-.33)+.017*cos(5*a)*cos(x*5)+.009*sin(a*2+x*11))
  const rib=skin.build(body)
  rib.material=hide
  if(!horse){
    const milk=new Skin()
    milk.ell(-.632,.651,0,.248,.144,.215,0xc39886)
    for(const s of sides)for(const a of sides)milk.rod([-.618+s*.087,.55,a*.077],[-.619+s*.09,.476,a*.081],.023,0xad7969,.014)
    milk.build(body)
  }
  shade.patch(0,0,1.41,.72,.42)
  shade.finish()
  const limbs=[]
  for(const s of sides){
    for(const rear of [false,true]){
      const ankle=(rear?-.79:.61)+s*(rear?.076:.103)
      const shift=s*(horse?.189:.206)
      const path=rear?
        [[ankle,.076,.046],[ankle-.036,.16,.052],[ankle-.05,.221,.057],[ankle-.043,.298,.04],
         [ankle-.097,.489,.054],[ankle-.102,.561,.081],[-.76,.714,.106],[-.667,.813,.139],
         [-.66,.943,.207],[-.69,1.17,.22],[-.722,1.29,.17],[-.74,1.407,.074],[-.74,1.42,.001]]:
        [[ankle,.073,.042],[ankle-.036,.162,.052],[ankle-.043,.21,.056],[ankle-.048,.268,.037],
         [ankle-.053,.432,.041],[ankle-.043,.495,.058],[ankle-.035,.541,.063],[ankle-.05,.635,.066],
         [ankle-.064,.737,.089],[.53,.87,.133],[.566,1.01,.159],[.63,1.212,.174],
         [.58,1.36,.09],[.53,1.39,.002]]
      const ratio=horse?1:.897
      const sec=path.map(([x,y,r])=>[y*ratio,r,r*.74,x,-shift,.73+Math.min(y,1)*.27])
      const leg=new Skin()
      leg.y(sec,0xffffff,16)
      const flex=leg.build(animal)
      flex.material=hide
      // Three small morphs displace the upper joint with the body, move
      // the planted hoof between two rests and bend the knee on a step.
      const g=flex.geometry,positions=g.attributes.position
      const targets=[[],[],[],[]]
      for(let i=0;i<positions.count;i++){
        const y=positions.getY(i)
        const top=ease(y,.23,.96),bottom=1-top
        const fold=Math.sin(Math.PI*ease(y,.19,.89))
        targets[0].push(top,0,0)
        targets[1].push(0,0,top)
        targets[2].push(bottom,0,0)
        targets[3].push((rear?-1:1)*.081*fold,.098*bottom,0)
      }
      g.morphTargetsRelative=true
      g.morphAttributes.position=targets.map(a=>new T.Float32BufferAttribute(a,3))
      flex.updateMorphTargets()
      const foot=pivot(animal,ankle,0,shift),shoe=new Skin()
      for(const split of horse?[0]:sides){
        const half=horse?.068:.032, d=split*.036
        shoe.y([[0,.092,half,.017,d,.52],[.013,.097,half,.015,d,.7],
          [.039,.088,half,.007,d,.85],[.096,.069,half*.84,-.018,d,1],
          [.109,.062,half*.79,-.021,d,.71],[.116,.003,.006,-.023,d]],hoof,12)
      }
      shoe.build(foot)
      const cast=pivot(animal,ankle,0,shift)
      const print=contact(cast)
      print.patch(0,0,.197,.134,.62)
      print.finish()
      const start=rear?(s>0?7.6:11.91):(s>0?2.92:5.64)
      const amount=(horse?.158:.095)*(s===1?-1:1)
      limbs.push((t,dx,dz)=>{
        const u=(t+phase*1.91)%(horse?24:29)
        const d=horse?.58:.74, back=start+(horse?9.11:12.66)
        const a=ease(u,start,start+d),b=ease(u,back,back+d)
        const step=amount*(a-b)
        const lift=sin(Math.PI*a)+sin(Math.PI*b)
        const w=flex.morphTargetInfluences
        w[0]=dx;w[1]=dz;w[2]=step;w[3]=lift
        foot.position.x=cast.position.x=ankle+step
        foot.position.y=.098*lift
        foot.rotation.z=-.29*lift
        cast.scale.setScalar(1-.75*lift)
      })
    }
  }
  const tail=pivot(body,horse?-.927:-.967,horse?1.323:1.355,0)
  const tip=pivot(tail,-.128,-.39,0)
  const fringe=new Skin()
  for(let j=0;j<(horse?21:7);j++){
    let a=[0,0,0]
    for(let i=1;i<=8;i++){
      const u=i/8
      const b=[-.155*sin(u*1.8)-u*.041+.026*sin(4*u+j),-(horse?1.073:.958)*u*(1+.067*sin(j)),u*.075*sin(j*4.45)]
      const r=horse?.024:(i<6?.011:.021)
      const tone=j%4===0?dark:j%6===2?0x463731:black
      const rel=q=>[q[0]+.128,q[1]+.39,q[2]]
      if(i<4)hair.rod(a,b,r,tone,r,5)
      else fringe.rod(rel(a),rel(b),r,tone,i===8?.002:r,5)
      a=b
    }
  }
  hair.build(tail).material=pelt()
  fringe.build(tip).material=pelt()
  const neck=pivot(body,.565,horse?1.262:1.14,0)
  const collar=new Skin()
  if(horse){
    collar.x([[-.31,.025,.037,.028],[-.16,.205,.20,.054],[-.015,.296,.246,.083],
      [.105,.311,.228,.105],[.212,.31,.202,.163],[.283,.295,.185,.218],
      [.355,.265,.165,.302],[.472,.235,.151,.409],[.56,.193,.143,.502],
      [.646,.15,.145,.572],[.73,.02,.014,.604]],(x,y)=>y>.22?base:0x67331a,26)
    // The mane grows out of a dark dorsal ridge. Arched, overlapping
    // locks drape down one side, with a few finer wind-lifted ends.
    collar.x([[.016,.016,.022,.371],[.086,.038,.063,.405],
      [.213,.044,.068,.467],[.352,.045,.072,.558],
      [.474,.041,.061,.636],[.551,.043,.058,.688],[.624,.023,.041,.713]],dark,14)
    for(let j=0;j<88;j++){
      const u=j/87, x=.012+.60*u
      const h=.389+.339*u+.012*sin(13*u)
      const long=j%4>0,s=long?1:-1
      const length=(.118+.121*(.5+.5*sin(j*1.15)))*(long?1:.64)
      const width=(.006+.009*(.5+.5*cos(2*j)))*(long?1:.64)
      const z=(.217-.077*u)*s, bend=.021*sin(12*u+2)
      const hue=[black,dark,0x35231d,black,0x221a19,0x44322a][j%6]
      const locks=[[h-length,.0001,.0001,x-.104+bend,-z*.94],
        [h-length*.65,width*.83,.005,x-.073+bend,-z],
        [h-length*.29,width*1.27,.011,x-.052+bend,-z*.78],
        [h-.027,width,.02,x-.029,-z*.39],
        [h+.022,width,.018,x-.012,-z*.18],[h+.03,.002,.002,x,0]]
      collar.y(locks,hue,5)
      // Fine guard hairs separate the heavier locks, catching the low sun.
      if(j%3!==0){
        const shift=.008*cos(j*2.47),r=.009*sin(j*5.32)
        const loose=locks.map(([height,a,b,xx,zz],k)=>[
          height-(.019+r)*(1-k/5),Math.min(.0017,a),Math.min(.0011,b),
          xx+shift-.014*(1-k/5),zz-.007*s])
        collar.y(loose,j%4?0x372924:0x543e2d,3)
      }
    }
  }else{
    collar.x([[-.18,.01,.01,.097],[.04,.276,.262,.028],[.29,.256,.196,-.003],
      [.48,.232,.156,-.025],[.587,.19,.151,.006],[.669,.001,.001,0]],(x,y,z)=>x>.284&&x+.36*z<.46?bone:dark,18)
    collar.ell(.333,-.228,0,.231,.065,.065,dark,.23)
    // Two piping seams surround the leather strap and its brass bell.
    collar.x([[.331,.257,.191,-.01],[.336,.264,.201,-.01],
      [.341,.262,.198,-.01],[.394,.255,.191,-.01],[.399,.255,.193,-.01],
      [.403,.25,.185,-.01]],x=>x<.341||x>.394?0x44271c:0x824728,30)
    collar.ell(.367,-.267,0,.019,.031,.011,0x8b6232)
    collar.y([[-.362,.051,.04,.37],[-.358,.053,.042,.37],[-.35,.046,.039,.37],
      [-.298,.033,.024,.37],[-.288,.019,.013,.37],[-.283,.002,.002,.37]],
      (x,y)=>y<-.357?0x67411c:0xcf953a,18)
    collar.ell(.37,-.364,0,.012,.015,.012,0x473424)
  }
  collar.build(neck).material=pelt()
  const poll=pivot(neck,horse?.567:.515,horse?.528:.012,0)
  poll.name='Head'
  const head=new Skin()
  // The poll sits behind the eyes. The nasal bridge narrows above the
  // soft, flared nostrils. The underside belongs to the hinged jaw.
  const face=[[-.158,.001,.001,-.013],[-.117,.145,.121,-.007],[-.063,.188,.157,.003],
    [.003,.207,.169,.006],[.062,.201,.162,.003],[.107,.193,.152,-.003],
    [.144,.175,.141,-.009],[.186,.146,.123,-.025],[.227,.122,.108,-.046],
    [.267,.112,.098,-.062],[.30,.099,.091,-.079],[.364,.094,.09,-.119],
    [.394,.09,.092,-.144],[.43,.078,.086,-.183],[.474,.001,.001,-.219]]
  if(!horse)for(const f of face){f[1]*=.94;f[2]*=1.093}
  head.x(face,base,40,(q,x)=>1+.026*cos(q*4)*sin(8*x))
  head.build(poll).material=pelt(horse?'bayFace':'cowFace',coatIndex)
  const detail=new Skin()
  for(let j=0;j<(horse?48:29);j++){
    const r=.5+.5*sin(j*2.123),z=(r-.5)*(horse?.144:.164)
    const shade=horse?[dark,black,0x3b2b26,black][j%4]:j%3===1?bone:0xe5d3ba
    const root=(horse?.229:.201)-z*z*1.41
    const tipX=(horse?.239:.187)+.033*sin(j*2.41)
    detail.x([[-.065,.0001,.0001,root-.07,z],[.026,.018,.013,root-.016,z*.83],
      [.085,.015,.011,root-.01,z-.012+.005*sin(j*2.47)],[.126,.009,.007,root-.029,z-.008],
      [tipX*.45+.07,.006,.006,root-.054,z+.003],
      [tipX,.0001,.0001,root-.077-.031*cos(j*1.37),z+.019]],shade,5)
  }
  const jaw=pivot(poll,.024,-.076,0),chin=new Skin()
  chin.ell(.167,-.054,0,.233,.078,.101,horse?0x6d371e:dark,-.424,0,18)
  chin.ell(.378,-.181,0,.112,.051,.106,horse?0x352522:0x9b6251,-.39,0,20)
  chin.ell(.388,-.162,0,.103,.026,.11,horse?0x251c1a:0x5f392e,-.39)
  for(const s of sides)chin.ell(.037,-.032,s*.083,.113,.11,.055,base,.23)
  chin.build(jaw).material=pelt()
  const lips=pivot(poll,.411,-.204,0),nose=new Skin()
  const broad=horse?1:1.14
  nose.x([[-.124,.001,.001,.011],[-.099,.047,.071,.02],[-.05,.072,.093,.026],
    [.004,.081,.109*broad,.004],[.051,.076,.111*broad,-.017],[.09,.068,.094*broad,-.033],
    [.112,.05,.071*broad,-.044],[.121,.041,.045,-.047],[.125,.001,.001,-.049]],
    (x,y)=>y<-.074?horse?0x302321:0x92584e:velvet,30,(q,x)=>1+.045*cos(4*q+x*8))
  for(const s of sides){
    nostril(nose,s,.085,.013,.087*broad,horse?1.16:1.06,velvet,horse?0x53382f:0xe99d88,horse?1.06:.84)
    for(let j=0;j<17;j++){
      const x=.009+.069*(.5+.5*sin(2.411*j+.7)),y=-.018-.044*(.5+.5*cos(j*2.5))
      const z=s*(.111-.17*x)*broad
      nose.rod([x,y,z],[x+.021*sin(j),y-.018-.019*cos(j*.7),z+s*(.015+.02*sin(j*.76))],.00095,horse?0x916d52:0xd9ad95,.0001,3)
    }
    nose.rod([.123,-.043,0],[.11,-.09,s*.008],.0028,horse?0x261917:0x955950,.0016,5)
    nose.rod([.1,-.087,.036*s],[.045,-.072,.082*broad*s],.004,0x34201c,.002,6)
  }
  nose.build(lips).material=pelt('nose')
  const tuft=pivot(jaw,.422,-.185,0)
  if(!horse){
    const hay=new Skin()
    for(let j=0;j<11;j++){
      const len=.09+.096*(.5+.5*sin(41*j))
      const edge=sides[j%2]
      const a=[.006*sin(j),.007*cos(j),edge*.119]
      hay.rod([-.035,0,0],a,.004,0x9e6829,.003,4)
      hay.rod(a,[.073*sin(j),-len,edge*(.13+.041*cos(j*7))],.003,[0xd5aa59,0xad7b32,0xf1c986][j%3],.001,4)
    }
    hay.build(tuft)
  }
  const looks=[]
  for(const s of sides){
    const z=horse?.14:.151
    detail.ell(.138,.021,s*(z-.007),.052,.038,.02,horse?0x492719:dark,-.17,0,16)
    detail.ell(.126,.044,s*(z-.006),.051,.016,.022,base,-.12,0,14)
    detail.ell(.157,.003,s*(z-.004),.036,.008,.011,horse?0x563023:base,-.23,0,14)
    for(let i=0;i<12;i++){
      const y=.048+.009*sin(4.7*i),x=.113+i*.004
      detail.rod([x,y,(z+.006)*s],[x-.015,y+.005,(z+.014)*s],
        .00073,i%4?dark:0x81563c,.0001,3)
    }
    const glance=eyeLids(poll,.144,.024,z+.009,s,horse?1.1:1.18,.285,horse?0x543626:0x69442c)
    const ear=pivot(poll,.008,.135,s*.095)
    const pinna=new Skin()
    if(horse){
      pinna.y([[0,.029,.027],[.049,.043,.037],[.104,.041,.032,.003],
        [.158,.024,.022,.014],[.19,.003,.004,.024]],(x,y)=>y>.149?dark:base,12)
      pinna.ell(.025,.103,0,.023,.061,.023,dark,-.078)
    }else{
      pinna.ell(0,.088,0,.07,.122,.047,dark,.05)
      pinna.ell(.036,.106,0,.043,.083,.032,velvet)
      pinna.x([[.065,.032,.026,.146,-s*.016],[.068,.038,.028,.146,-s*.016],
        [.076,.038,.028,.146,-s*.016],[.078,.033,.027,.146,-s*.016]],0xf3a725,8)
      pinna.ell(.078,.15,-s*.008,.006,.008,.007,0x725226,0,0,10)
      pinna.rod([.04,.15,-s*.008],[.081,.15,-s*.008],.005,0x5b4834,.005,7)
    }
    for(let j=0;j<14;j++){
      const u=j/14,h=.055+.09*u,z=s*(.012+.007*sin(j*3.4))
      pinna.rod([horse?.025:.049,h,z],[horse?.039:.064,h+.016+.016*cos(j*.73),z+s*.011],
        .0016,j%3?dark:0x795340,.0001,3)
    }
    pinna.build(ear).material=pelt()
    looks.push((u,blink,notice)=>{
      const flick=interval((u+s*.92+4)%5.23,1.7,.096,.025,.19)
      ear.rotation.set(s*((horse?.28:1.63)+.081*sin(1.53*u+s)-.28*notice+.33*flick),
        s*(.31*sin(.83*u+s)+.48*flick),.23-.32*notice+.38*flick)
      glance(blink,.081*sin(.72*u)+.135*notice-.063*flick)
    })
  }
  detail.build(poll).material=pelt()
  emitters.push([lips,[.094,.006,0],.91])
  animate.push((t,w=0)=>{
    const u=t*(1+.035*cos(phase*2.1))+phase*1.77
    const shift=.016*sin(.66*u)+.012*sin(1.1*u)
    const pivotZ=.018*sin(.53*u)+.005*sin(1.82*u)
    body.position.set(shift,0,pivotZ)
    for(const bend of limbs)bend(t,shift,pivotZ)
    const breath=sin(u*(horse?1.19:1.42)+.16*sin(.77*u))
    rib.scale.z=1+.025*breath
    rib.scale.y=1+.008*breath
    rib.position.y=-.011*breath
    lips.scale.z=1+.046*breath
    const sweep=v=>interval((v+2.3)%7.79,1.79,.24,.05,.71)-.76*interval((v+2.3)%7.79,2.16,.22,.04,.42)
    tail.rotation.x=.056*sin(1.57*u)+.544*sweep(u)
    tail.rotation.z=-.068+.045*sin(1.71*u)+.02*w-.19*abs(sweep(u))
    tip.rotation.x=.71*sweep(u-.16)-.4*sweep(u)+.065*sin(2.57*u)+.036*w
    tip.rotation.z=.087*cos(2.91*u)-.064*w
    const b=(u+.36*sin(.73*u)+.083*cos(1.146*u))%11.82
    const blink=interval(b,1.12,.071,.022,.117)+interval(b,5.84,.06,.013,.121)+
      interval(b,6.17,.05,.015,.083)*.79+interval(b,9.28,.064,.02,.116)
    const chew=TAU*(.938*u+.061*sin(2.18*u)+.044*sin(.67*u))
    const chewWeight=1-.85*interval(u%7.18,1.41,.65,.59,.43)
    let notice
    if(horse){
      const a=u%16.28
      notice=interval(a,2.13,.75,1.83,1.4)+interval(a,10.42,.61,.35,.84)
      const nod=interval(a,6.39,1.23,1.32,1.43)+.52*interval(a,12.58,.75,.38,1.25)
      neck.rotation.z=-.174+.084*notice-.584*nod+.033*sin(.93*u)
      neck.rotation.y=-.224*notice+.032*sin(1.37*u)
      poll.rotation.z=-.464+.223*nod+.09*notice+.05*sin(1.4*u)
      poll.rotation.y=-.282*notice+.129*sin(.78*u)
      jaw.rotation.z=-.041*(.5+.5*cos(chew))*(1-notice)*chewWeight
    }else{
      const a=u%12.46
      notice=interval(a,2.34,.84,2.3,1.1)+.58*interval(a,8.86,.64,.92,.81)
      neck.rotation.z=-.137+.421*notice+.019*cos(1.34*u)
      neck.rotation.y=.034*sin(1.48*u)
      poll.rotation.z=-.148-.091*notice+.03*sin(1.74*u)+.013*cos(chew)
      poll.rotation.y=.116*sin(.72*u)+.204*notice
      jaw.rotation.z=-.048*(.5+.5*cos(chew))*chewWeight
      jaw.rotation.y=.044*sin(chew)*chewWeight
      tuft.scale.setScalar(.005+.995*interval(a,2.33,.24,1.12,1.09))
      tuft.rotation.z=.135*sin(chew)+.081*w
    }
    poll.rotation.x=.036*cos(1.13*u)
    for(const look of looks)look(u,blink,notice)
  })
}
