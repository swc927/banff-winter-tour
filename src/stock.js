import {TAU,sin,cos,sqrt,atan2,abs,sides,hoof,bone,eye,pale,V,pivot,Skin,contact} from './sculpt.js'

import {pelt,eyeLids,nostril} from './pelts.js'

// Local +X points towards the muzzle. Each pose is a function of absolute
// time so the same step can be replayed, scrubbed and filmed offline.
const ink=0x201f20, charcoal=0x302d2a, tan=0x655341
const unit=u=>Math.max(0,Math.min(1,u))
const ease=u=>(u=unit(u),u*u*(3-2*u))
function windowed(t,start,end,fade){
  return ease((t-start)/fade)*ease((end-t)/fade)
}
function pulse(t,period,width){
  const d=t-period*Math.round(t/period)
  return Math.exp(-d*d/(width*width))
}
// Constant speed between short eased acceleration and braking phases.
function run(t,length,ramp){
  const u=Math.min(length,Math.max(0,t)),a=Math.min(u,length-u)
  const d=a<ramp?a*a*(1-a/(3*ramp))/ramp:a-ramp/3
  const r=d/(length-2*ramp/3)
  return u>length*.5?1-r:r
}
function patrol(t){
  const laps=Math.floor((t+1.5)/11.4),u=t-11.4*laps
  return TAU*laps-1.55+2.22*run(u+1.5,3.42,.66)+(TAU-2.22)*run(u-4.46,4.79,.57)
}

const up=V(0,1,0)
function limb(parent,sections,c){
  const piece=pivot(parent),skin=new Skin(),delta=V(0,0,0)
  skin.y(sections,c,9)
  skin.build(piece).material=pelt()
  return (base,end)=>{
    delta.subVectors(end,base)
    piece.position.copy(base)
    piece.scale.y=delta.length()
    piece.quaternion.setFromUnitVectors(up,delta.normalize())
  }
}
function dogLeg(parent,side,front,scale){
  const thigh=limb(parent,front?[
    [-.10,.036,.032],[.11,.043,.037],[.61,.061,.052],[1,.077,.061],[1.32,.042,.035],[1.43,.002,.002]
  ]:[
    [-.20,.028,.022],[.08,.046,.041],[.58,.083,.059,-.015],[.87,.101,.065,-.008],[1.25,.06,.049],[1.38,.003,.002]
  ],ink)
  const lower=limb(parent,[
    [-.08,.016,.017],[.03,.024,.022],[.3,.021,.018],[.74,.037,.03],[1,.039,.033],[1.12,.024,.027]
  ],(x,y)=>y<.56+.08*sin(x*100)?bone:ink)
  const sock=limb(parent,[
    [-.10,.018,.017],[.09,.023,.022],[.54,.018,.017],[.94,.022,.021],[1.13,.016,.016]
  ],front?bone:(x,y)=>y<.64+.08*sin(x*69)?bone:charcoal)
  const foot=pivot(parent),shoe=new Skin()
  foot.name=(front?'Fore':'Hind')+(side<0?' left':' right')+' paw'
  shoe.ell(.007,.024,0,.043,.024,.033,bone,-.06,0,10)
  for(let j=-1;j<=1;j++)shoe.ell(.033-.006*j*j,.015,j*.018,.022,.014,.015,pale,-.08,0,7)
  shoe.build(foot).material=pelt()
  const ao=contact(foot)
  ao.patch(.012,0,.098,.061,.53);ao.finish()
  const shadow=foot.children.at(-1)
  const upper=V(0,0,0),wrist=V(0,0,0),knee=V(0,0,0),ankle=V(0,0,0)
  const a=V(0,0,0),b=V(0,0,0)
  const radius=.55/scale,offset=side*.086
  const phase=(front?.27:0)+(side<0?.5:0)
  // Convert each paw's world-space foothold into the turning body's frame.
  // Paw pads stay stationary for 61% of a stride, including the entire pause.
  function plant(p,angle){
    const length=front?.205:-.255
    p.set((radius+offset)*sin(angle)+length*cos(angle),0,
      (radius+offset)*cos(angle)-length*sin(angle)-radius)
  }
  return (t,yaw,bob,roll)=>{
    const period=.84,h=(t/period+phase)%1,time=t+(.305-h)*period
    const prev=patrol(time)-yaw,next=patrol(time+period)-yaw
    plant(a,prev);plant(b,next)
    const r=unit((h-.61)/.39),s=ease(r),lift=unit(a.distanceTo(b)/.32)*sin(Math.PI*r)**2
    foot.position.lerpVectors(a,b,s)
    foot.position.y=lift*(front?.073:.06)
    foot.rotation.set(0,prev+s*(next-prev),-.23*sin(TAU*r)*lift,'YXZ')
    shadow.visible=lift<.18
    ankle.copy(foot.position);ankle.y+=.031
    upper.set(front?.189:-.237,(front?.409:.401)+bob+roll*side,offset)
    wrist.copy(ankle)
    wrist.y+=front?.071:.117
    wrist.x+=front?-.013-.027*lift:-.071-.014*lift
    // Solve the elbow or stifle in the sagittal plane. The canine hock
    // bends in the opposite direction from the stifle over each hind paw.
    const dx=wrist.x-upper.x,dy=upper.y-wrist.y
    const d=Math.max(.01,Math.hypot(dx,dy)),sign=front?-1:1
    const bend=sign*sqrt(Math.max(.0005,.161**2-.25*d*d))
    knee.lerpVectors(upper,wrist,.5)
    knee.x+=bend*dy/d;knee.y+=bend*dx/d
    thigh(knee,upper);lower(wrist,knee);sock(ankle,wrist)
  }
}

function collie(root,x,z,scale,angle,animate){
  root.name='Border collie'
  const torso=pivot(root),skin=new Skin(),shade=contact(root)
  shade.patch(0,0,.61,.224,.32);shade.finish()
  skin.x([[-.375,.006,.02,.402],[-.346,.084,.084,.41],[-.27,.127,.11,.417],
    [-.168,.116,.106,.422],[-.079,.129,.105,.408],[.061,.158,.123,.399],
    [.188,.166,.129,.399],[.264,.131,.102,.397],[.299,.059,.062,.382],[.311,.003,.003,.388]],
    (x,y,z)=>x>.243+.015*sin(z*60)||x>.145&&y<.29?bone:y>.433?0x29272a:ink,20)
  for(const side of sides){
    // Sparse tapering locks break the silhouette on the haunches and bib.
    for(let j=0;j<25;j++){
      const a=j*2.4,r=.4+.6*(j%7)/6
      const u=-.255+.059*cos(a),v=.4+.082*sin(a),w=side*(.083+.048*r)
      skin.rod([u,v,w],[u-.057*r,v-.102*r,w+side*.014],.016, j%5===1?charcoal:ink,.002,4)
    }
    // A continuous chest joins the bib to the shoulder. Its edge locks
    // follow the body instead of pointing out through the silhouette.
    skin.ell(.231,.379,side*.046,.091,.125,.072,bone,.16,0,16,
      (q,x)=>1+.042*sin(13*q+41*x)+.017*cos(25*q-81*x))
    for(let j=0;j<31;j++){
      const u=.247+.045*sin(j*.76),v=.394+.036*cos(j*1.3)
      const w=side*(.055+.038*sin(j*1.67))
      const reach=.091+.039*sin(1.63*j)
      const c=j%3?bone:pale
      skin.rod([u,v,w],[u-.023,v-reach,w+side*.012],.005,c,.0004,4)
    }
  }
  skin.build(torso).material=pelt()
  const neck=pivot(torso,.176,.439),ruff=new Skin()
  ruff.x([[-.066,.073,.074],[-.017,.134,.126],[.063,.133,.125],[.118,.116,.111],
    [.137,.103,.103],[.158,.096,.094],[.182,.094,.095],[.207,.078,.082],[.226,.052,.061]],
    (x,y)=>x>.173&&y>.003?ink:bone,28,
    (a,x)=>1+.035*sin(a*12+x*44)+.023*cos(a*21-x*53))
  for(let j=0;j<66;j++){
    const a=TAU*j/66,b=.126+.009*sin(32.8*j)
    ruff.rod([.09,.103*cos(a),.11*sin(a)],[-.025-.027*abs(sin(j)),b*cos(a)-.009,b*sin(a)],.0053,j%4?bone:pale,.00031,4)
  }
  // A leather collar compresses the ruff beneath its rolled edges.
  ruff.x([[.119,.112,.108],[.12,.125,.121],[.124,.127,.122],[.13,.122,.119],
    [.147,.117,.113],[.15,.117,.114],[.152,.115,.112],[.152,.098,.094]],
    (x,y,z)=>x<.124||x>.148?0x592219:0x9b3122,36)
  for(let j=0;j<40;j++){
    const a=TAU*j/40,c=cos(a),d=sin(a)
    ruff.rod([.129,.124*c,.12*d],[.129,.124*cos(a+.09),.12*sin(a+.09)],.00089,0xc59566,.00087,4)
  }
  ruff.ell(.144,-.119,0,.008,.017,.006,0x9b8b67,.08,0,10)
  ruff.ell(.149,-.149,0,.021,.024,.006,0xe3af55,.08,0,16)
  for(const s of sides)ruff.ell(.149,-.149,.005*s,.017,.019,.002,0x996a2d,.08,0,14)
  ruff.build(neck).material=pelt()
  const skull=pivot(neck,.215,.012),cap=new Skin()
  skull.name='Head'
  cap.x([[-.119,.001,.001,.006],[-.091,.061,.058,.01],[-.056,.085,.08,.021],
    [-.022,.092,.087,.02],[.013,.086,.083,.019],[.042,.072,.072,.014],
    [.061,.056,.059,.006],[.08,.048,.05,.001],[.109,.043,.048,-.003],
    [.14,.038,.044,-.007],[.162,.034,.041,-.008],[.179,.029,.037,-.01],
    [.191,.018,.029,-.01],[.195,.001,.001,-.011]],0xffffff,32,(q,x)=>1+.055*cos(q*3+x*7))
  cap.build(skull).material=pelt('collie')
  const detail=new Skin(),nose=new Skin()
  nose.x([[.151,.001,.001,-.007],[.164,.02,.03,-.003],
    [.179,.026,.035,.001],[.195,.023,.034,.001],[.203,.017,.023,0],
    [.206,.001,.001,-.002]],0x231e1d,24,(q,x)=>1+.098*cos(q*3+1.2))
  for(const s of sides)nostril(nose,s,.199,.0035,.023,.267,0x322c2b,0x453935,.89)
  nose.rod([.205,-.003,0],[.184,-.026,0],.0018,eye,.001,5)
  nose.build(skull).material=pelt('nose')
  const jaw=pivot(skull,.052,-.026),chin=new Skin()
  chin.ell(.012,-.009,0,.052,.031,.043,0x272225,-.18,0,16)
  for(const s of sides)chin.ell(.033,-.016,.029*s,.046,.014,.009,0x48292b,-.22,0,10)
  chin.ell(.066,-.021,0,.068,.014,.037,0x3d2527,-.01,0,16)
  chin.ell(.049,-.033,0,.073,.014,.032,bone,0,0,16)
  chin.ell(.102,-.013,0,.056,.011,.023,0xb75a59,-.155,0,15)
  chin.rod([.124,-.0065,0],[.154,-.016,0],.00088,0x893535,.00042,5)
  chin.build(jaw).material=pelt('suede')
  const eyes=[],ears=[]
  for(const s of sides){
    detail.ell(.032,.048,s*.058,.023,.009,.01,0x2b2420,.05,0,16)
    detail.ell(.051,.032,s*.054,.015,.015,.01,0x241b19,.09,0,12)
    eyes.push(eyeLids(skull,.059,.034,.060,s,.68,.79,0x985c2a,true))
    for(let j=0;j<9;j++){
      const x=.102+j*.008,y=-.016+.009*sin(j*4.316),z=s*(.046-.001*j)
      detail.ell(x,y,z,.0018,.0016,.0014,tan,0,0,5)
      detail.rod([x,y,z],[x-.016,y-.011+.012*sin(j),z*1.63],.00066,0xb9a282,.00011,3)
    }
    detail.rod([.082,-.037,.031*s],[.147,-.039,.026*s],.0035,0x382523,.0031,6)
    for(let j=0;j<33;j++){
      const u=j/32,z=s*(.069+.014*cos(u*3.8)),y=.044-.113*u
      detail.rod([.005,y,z*.91],[-.05+.014*cos(j*2.6),y-.017-.014*sin(j),z*1.13],.0036,
        j%4?ink:charcoal,.0003,3)
    }
    const ear=pivot(skull,-.028,.078,.054*s),pin=new Skin()
    pin.y([[-.023,.052,.032],[.026,.042,.032,-.006,-s*.012],[.064,.027,.024,-.01,-s*.016],
      [.096,.013,.013,-.024,-s*.021],[.112,.002,.002,-.034,-s*.024]],ink,10)
    pin.ell(.023,.035,s*.012,.012,.044,.018,0x64483d,.22,0,9)
    if(s>0)pin.ell(.016,.073,s*.014,.042,.012,.021,ink,-.72,0,14)
    for(let j=0;j<13;j++){
      const y=.024+.024*sin(j*1.63)
      pin.rod([.021,y,.012*s],[.036,y+.018+.012*cos(j),s*.015],.002,j%3?tan:charcoal,.0001,3)
    }
    pin.build(ear).material=pelt();ears.push(ear)
  }
  detail.build(skull).material=pelt()
  const tail=pivot(torso,-.318,.446),plume=new Skin()
  plume.x([[-.235,.048,.041,-.115],[-.153,.058,.049,-.084],[-.087,.055,.046,-.029],[-.024,.041,.034,.007],[.01,.029,.026,.008]],ink,12)
  plume.build(tail).material=pelt()
  const tip=pivot(tail,-.208,-.106),fan=new Skin()
  fan.x([[-.278,.001,.001,-.01],[-.219,.033,.025,-.039],[-.159,.044,.036,-.054],
    [-.112,.055,.041,-.052],[-.047,.056,.041,-.023],[.012,.052,.042,.004],[.037,.033,.033,.022]],x=>x<-.146?bone:ink,12)
  for(let j=0;j<22;j++){
    const u=-.212*j/22,w=.037*sin(j*2.4)
    fan.rod([u,-.044,w],[u-.071,-.093-.01*cos(j),w*1.32],.014,u<-.114?bone:ink,.001,4)
  }
  fan.build(tip).material=pelt()
  const legs=[]
  for(const s of sides)for(const fore of [false,true])legs.push(dogLeg(root,s,fore,scale))
  animate.push(t=>{
    const u=t+1.5-Math.floor((t+1.5)/11.4)*11.4-1.5
    const yaw=patrol(t),speed=unit(abs(patrol(t+.05)-patrol(t-.05))/.073)
    const step=t*TAU/.84
    const watch=windowed(u,1.24,4.84,.82),sniff=windowed(u,7.95,9.81,.56)
    root.position.set(x-.777+.55*sin(yaw),0,z+.474+.55*cos(yaw))
    root.rotation.y=yaw
    const bob=-.009*speed*cos(2*step)+.004*sin(3.7*t)+.002*sin(6.1*t)-.009*sniff
    const roll=.007*speed*sin(step)
    torso.position.y=bob;torso.rotation.x=-roll*5.3
    torso.scale.z=1+.025*sin(4.26*t)
    for(const leg of legs)leg(t,yaw,bob,roll)
    const listen=pulse(t+.5,4.37,.47)+.53*pulse(t-3.28,6.14,.35)
    neck.rotation.set(0,.208*speed-.318*watch+.085*sin(2.27*t),
      .73-.19*speed+.126*watch+.046*sin(2*step+.63)*speed-1.414*sniff,'YXZ')
    skull.rotation.set(.173*listen,.114*sin(3.71*t)+.15*speed+.065*watch,
      -.716+.091*speed+.127*watch+.051*sin(t*3.22)+.41*sniff,'YXZ')
    jaw.rotation.z=-(.131+.055*sin(t*14.86+.45*sin(2.3*t)))*(1-sniff)*(1-.76*listen)
    const blink=pulse(t+angle+.138*sin(1.331*t),3.17,.05)+.75*pulse(t-4.326,7.266,.049)
    for(let j=0;j<2;j++){
      eyes[j](unit(blink),.122*watch-.09*sniff+.06*sin(3.8*t+j))
      ears[j].rotation.x=(2*j-1)*(.089+.13*sin(t*4.53+j)+.39*pulse(t+j,3.73,.122))
      ears[j].rotation.z=.135+.262*sniff-.15*watch+.068*sin(step+j*.3)*speed
    }
    const wag=.203+.25*watch+.073*cos(t*2.5)
    tail.rotation.y=wag*sin(t*6.4+.5*sin(1.28*t))
    tail.rotation.z=.22+.051*cos(3.2*t)-.22*watch+.074*sniff
    tip.rotation.y=.82*wag*sin(t*6.4+.5*sin(1.28*t)-.88)
    tip.rotation.z=-.02+.083*sin(3.2*t-.44)
  })
}

function ewe(root,phase,animate){
  root.name='Feeding ewe'
  const fleece=phase>2?0xd7c6aa:0xdccbb0,shadow=0xb39e82
  const skin=new Skin(),coat=new Skin(),shade=contact(root),chest=pivot(root,0,.573)
  shade.patch(0,0,.775,.408,.32)
  // The fleece follows one continuous surface from shoulder to rump.
  // Vary the depth of the staples in three scales across the animal,
  // leaving softer curls along the spine and soiled tips under the belly.
  const sections=[]
  for(let i=0;i<=62;i++){
    const a=Math.PI*i/62,u=-cos(a),r=Math.pow(Math.max(0,sin(a)),.72)
    const x=.502*u-.023
    const fullness=1-.08*u+.036*cos(6*u+.3*phase)
    const y=.016-.022*cos(4*u)+.011*u
    sections.push([x,.319*r*fullness+.003,.282*r*fullness+.003,y])
  }
  function wool(q,x){
    const bend=.65*sin(q*6+phase+27*x)+.44*cos(q*4-36*x)
    return .46*cos(18*q+21*x+bend)*sin(79*x+bend+phase)+
      .34*sin(29*q+61*x+phase+2*bend)+.20*cos(16*q-148*x+3*bend)
  }
  coat.x(sections,(x,y,z,q)=>{
    const fiber=wool(q,x)+.13*sin(y*129+z*168)
    if(y<-.175+.012*fiber)return fiber<-.12?shadow:0xc8b398
    return fiber<-.34?0xcdbb9d:fiber>.38?0xe6dbc4:fleece
  },96,(q,x)=>1+.023*sin(6*q+19*x+phase)+.042*wool(q,x)+.011*cos(q*43+163*x))
  coat.ell(-.487,-.051,0,.063,.156,.061,fleece,.15,0,9)
  coat.build(chest).material=pelt('wool')
  for(const s of sides)for(const rear of [false,true]){
    const a=(rear?-.327:.295)+s*(.053+.028*sin(phase*1.9)),b=s*.129
    for(const split of sides)skin.ell(a+.013,.029,b+split*.018,.052,.029,.016,hoof,.09,0,7)
    const pastern=[a-.012,.08,b],knee=[a+(rear?-.054:.022),.195,b],thigh=[a+(rear?.041:-.013),.396,b]
    skin.link([a,.038,b],pastern,.025,ink,.03)
    skin.link(pastern,knee,.023,ink,.031)
    skin.link(knee,thigh,.031,(x,y)=>y<.287?charcoal:shadow,.049)
    skin.ell(thigh[0]-.01,thigh[1]+.042,b,rear?.105:.081,.153,.083,fleece,-.18,0,11)
    shade.patch(a,b,.123,.075,.54)
  }
  skin.build(root).material=pelt();shade.finish()
  const neck=pivot(root,.313,.615),ruff=new Skin()
  ruff.x([[-.09,.129,.127],[.021,.194,.163],[.133,.151,.144],[.219,.13,.118],[.27,.083,.077]],
    (x,y)=>y<-.083?shadow:fleece,16,(q,k)=>1+.056*cos(8*q-k*62))
  for(let j=0;j<14;j++){
    const q=2.399*j
    ruff.ell(.12+.052*cos(j),.12*cos(q),.119*sin(q),.087,.049,.047,fleece,.18,0,6)
  }
  ruff.build(neck).material=pelt('wool')
  const skull=pivot(neck,.236,.025),cap=new Skin()
  const brow=phase>1&&phase<4?0x44362e:0x292626
  skull.name='Head'
  cap.x([[-.122,.001,.001,.033],[-.091,.091,.092,.022],[-.036,.108,.102,.015],
    [.01,.107,.099,.013],[.052,.091,.089,.013],[.084,.076,.078,.012],
    [.113,.074,.067,.005],[.147,.071,.06,-.008],[.176,.064,.057,-.017],
    [.198,.058,.054,-.022],[.218,.044,.05,-.03],[.23,.025,.032,-.033],
    [.235,.001,.001,-.032]],(x,y,z)=>x>.187?0x413635:x<-.014&&y>.013?fleece:y>.007?brow:ink,26)
  const woolCap=new Skin()
  woolCap.ell(-.046,.084,0,.099,.055,.105,fleece,.076,0,22,
    (q,x)=>1+.068*sin(11*q+51*x)+.042*cos(19*q-88*x))
  for(let j=0;j<30;j++){
    const a=j*2.399963,r=.083+.005*sin(j*1.53)
    woolCap.ell(-.04+r*cos(a),.086+.008*cos(j*1.64),r*sin(a),.026,.019,.021,
      j%4?fleece:bone,a,0,8,(q,x)=>1+.09*sin(6*q+x*74))
  }
  woolCap.build(skull).material=pelt('wool')
  const nose=new Skin()
  nose.ell(.216,-.032,0,.024,.025,.051,0x362929,.06,0,16,(q,x)=>1+.14*sin(3*q+1.2))
  nose.rod([.239,-.029,0],[.22,-.074,0],.0034,eye,.002,5)
  const ears=[],eyes=[]
  for(const s of sides){
    cap.ell(.043,.043,s*.083,.033,.021,.012,0x342924,-.19,0,12)
    cap.ell(.048,.059,s*.081,.027,.009,.009,brow,-.08,0,10)
    eyes.push(eyeLids(skull,.05,.038,.093,s,.76,.25,0x8b5a2e))
    nostril(nose,s,.23,-.024,.036,.415,0x483834,0x74564c,.69)
    nose.rod([.222,-.065,0],[.199,-.065,s*.031],.0028,eye,.0016,5)
    for(let j=0;j<8;j++){
      const x=.168+.004*j,z=s*(.057-.001*j)
      cap.rod([x,-.028,z],[x-.011,-.043+.012*cos(j*4),z*1.52],.00081,tan,.0001,3)
    }
    const ear=pivot(skull,-.037,.049,s*.075),pin=new Skin()
    pin.ell(-.033,.002,s*.092,.049,.025,.098,brow,.08,s*.34,10)
    pin.ell(-.001,.008,s*.104,.024,.015,.075,0x875d4f,.08,s*.34,8)
    if(phase>1)pin.ell(-.009,-.02,s*.146,.015,.025,.016,0xd79c29,.1,0,6)
    pin.build(ear).material=pelt();ears.push(ear)
  }
  cap.build(skull).material=pelt()
  nose.build(skull).material=pelt('nose')
  const jaw=pivot(skull,.009,-.053),chin=new Skin()
  chin.ell(.078,-.023,0,.106,.029,.045,brow,-.009,0,10)
  chin.ell(.179,-.022,0,.042,.021,.04,charcoal,.23,0,14)
  chin.build(jaw)
  animate.push(t=>{
    const a=t+phase*2.07,pace=1+.047*sin(phase)
    const u=pace*a%10.95
    const look=windowed(u,2.7,6.05,.96)
    const beat=a*(9.94+.41*cos(phase))+.46*sin(2.7*a)
    const nibble=(.5+.5*cos(beat))*(1-.68*look)
    const blink=unit(pulse(a+.17*cos(2.1*a),4.72+.32*sin(phase),.074)+pulse(a-.217,8.9,.061))
    for(const glance of eyes)glance(blink,.11*look+.08*sin(1.9*a))
    const rustle=.17*sin(a*1.41)+.36*pulse(a,5.12,.16)
    neck.rotation.set(0,.09*sin(2.6*a)+.19*look*sin(.97*a),
      -.658+1.283*look+.033*nibble+.054*sin(a*2.58),'YXZ')
    skull.rotation.set(.062*sin(1.59*a),.063*sin(3.117*a)+.109*look*sin(a*2.71),
      -.36-.438*look+.047*cos(a*3.241),'YXZ')
    jaw.rotation.z=-(.014+.073*nibble)*(.91+.09*cos(a*4.64))
    jaw.position.z=.008*sin(beat)*(1-.51*look)
    ears[0].rotation.x=rustle-.41*look
    ears[1].rotation.x=-.15*sin(2.172*a)+.273*look+.45*pulse(a,3.33,.11)
    chest.scale.z=1+.021*sin(2.84*a)
    chest.rotation.z=.016*sin(1.87*a)+.067*look-.046
  })
}

export function smallStock(group,x,z,angle,scale,isDog,phase,animate){
  const root=pivot(group,x,0,z,angle)
  root.scale.setScalar(scale)
  if(isDog)collie(root,x,z,scale,angle,animate)
  else ewe(root,phase,animate)
}
