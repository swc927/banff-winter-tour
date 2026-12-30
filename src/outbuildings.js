// One instanced draw per finish in each clearing. Real section widths keep
// snow caps, thin siding and rounded metalwork visible on a close approach.
import * as T from 'three'
import {timberGrain} from './farm.js'
import {randomSource} from './elevation.js'
import {contact} from './sculpt.js'
const boxGeo=new T.BoxGeometry(),tubeGeo=new T.CylinderGeometry(1,1,1,20)
const eggGeo=new T.SphereGeometry(1,12,8)
const up=new T.Vector3(0,1,0),sides=[-1,1],tau=Math.PI*2
const snow=0xeef6ff,wood=0x9c714d,iron=0x42444a,pine=0x58362a,bone=0xf2e6c8
let grain
export function buildings(group,id,site){
  const r=randomSource(site.z*91+487),shades=contact(group)
  // A separate random stream keeps the orchard, roof caps and fixtures
  // in the same places when we add boards, hay or bedding.
  const detail=randomSource(site.x*477+138)
  const loose=new T.BufferGeometry(),points=[],colours=[]
  const sets={},o=new T.Object3D(),c=new T.Color(),dir=new T.Vector3()
  grain??=timberGrain()
  const surface=(mat,geo=boxGeo)=>({mat,geo,rows:[]})
  const timber=new T.MeshLambertMaterial({map:grain})
  const stone=new T.MeshLambertMaterial()
  const zinc=new T.MeshStandardMaterial({roughness:.36,metalness:.25})
  const lit=new T.MeshBasicMaterial()
  sets.plank=surface(timber);sets.solid=surface(stone)
  sets.pole=surface(stone,tubeGeo);sets.drift=surface(stone,eggGeo)
  sets.glow=surface(lit);sets.tin=surface(zinc,tubeGeo)
  function add(set,x,y,z,w,h,d,t,twist=0,amp=1){
    o.position.set(x,y,z);o.scale.set(w,h,d)
    if(typeof twist==='number')o.rotation.set(0,0,twist)
    else if(twist.isQuaternion)o.quaternion.copy(twist)
    else o.rotation.set(...twist)
    o.updateMatrix()
    set.rows.push([o.matrix.clone(),c.setHex(t).multiplyScalar(amp).clone()])
  }
  const plank=(...a)=>add(sets.plank,...a)
  const box=(...a)=>add(sets.solid,...a)
  const cap=(...a)=>add(sets.drift,...a)
  const glow=(...a)=>add(sets.glow,...a)
  const tin=(x,y,z,r,h,col=0xb8babb)=>add(sets.tin,x,y,z,r,h,r,col)
  const angle=new T.Quaternion()
  function stem(a,b,w,t,round=true){
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const d=dir.length()
    angle.setFromUnitVectors(up,dir.normalize())
    add(round?sets.pole:sets.plank,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,w,d,w,t,angle)
  }
  function roof(x,y,z,w,h,d,t){
    const slope=Math.atan2(h,w),len=Math.hypot(w,h)
    for(const s of sides){
      const xx=x+s*w/2,yy=y+h/2
      plank(xx,yy,z,len+.06,.16,d,t,-s*slope)
      box(xx+s*.114*Math.sin(slope),yy+.135,z,len+.11,.204,d+.08,snow,-s*slope)
      for(let i=0;i<13;i++){
        const a=i/12
        cap(x+s*w*a,y+h*(1-a)+.15,z+d*.5,len/16,.103+r()*.064,.095,snow,-s*slope)
      }
      for(let i=0;i<9;i++){
        const a=r()
        add(sets.pole,x+s*w*a,y+h*(1-a)-.075,z+d*.5,.014,.1+r()*.26,.014,0xc6deed)
      }
    }
    box(x,y+h+.14,z,.21,.18,d+.06,snow)
  }
  function windowAt(x,y,z,w,h){
    box(x,y,z,w+.15,h+.15,.087,pine)
    glow(x,y,z+.054,w,h,.035,0xffaf52)
    for(const s of [-1,0,1]){
      box(x+s*w/2,y,z+.093,.057,h+.115,.066,bone)
      box(x,y+s*h/2,z+.093,w+.115,.052,.066,bone)
    }
    box(x,y-h/2-.05,z+.097,w+.36,.076,.22,snow)
  }
  // Tapered ribbons share a single double-sided mesh. On a bale's face
  // they lie in XY, on bedding they lie in XZ with a raised tip.
  function curl(x,y,z,angle,len,width,lift,light,vertical=false){
    const dx=Math.cos(angle),dy=Math.sin(angle)
    if(vertical)points.push(x,y,z,x+dy*width,y-dx*width,z,x+dx*len,y+dy*len,z+lift)
    else points.push(x,y,z,x+dy*width,y,z-dx*width,x+dx*len,y+lift,z+dy*len)
    c.setHex(detail()<.4?0xe2be74:0xb98a42).multiplyScalar(light)
    for(const v of [.7,.95,1.16])colours.push(v*c.r,v*c.g,v*c.b)
  }
  function bedding(x,y,z,w,d,n,light=1){
    for(let i=0;i<n;i++){
      const a=detail()*tau,u=detail()-.5,v=detail()-.5
      curl(x+w*u,y+.019*detail(),z+d*v,a,.044+detail()*.146,.008+detail()*.008,
        .006+detail()*.038,light*(.47+.68*detail()))
    }
  }
  function baleBlock(x,y,z,w,h,d){
    plank(x,y+h*.51,z,w,h*.96,d,0x9c773b)
    for(let j=0;j<150;j++){
      const a=.14*(detail()-.64)
      curl(x+(detail()-.53)*w,y+detail()*h,z+d*.503,a,w*(.05+.129*detail()),.014,
        .018*detail(),.64+.59*detail(),true)
    }
    bedding(x,y+h,z,w,d,68,.81)
    for(const side of sides)box(x+side*w*.296,y+h*.5,z,.019,h+.013,d+.036,0x493927)
  }
  function lantern(x,y,z,h){
    const s=h*.112
    stem([x,y+.032,z],[x,y+.032,z+s*.83],s*.048,iron)
    tin(x,y,z+s*.75,s*.38,s*.15,0x302d2c)
    glow(x,y-s*.344,z+s*.75,s*.419,s*.588,s*.409,0xffbf61)
    tin(x,y-s*.68,z+s*.75,s*.298,s*.107,iron)
    for(const sign of sides)box(x+sign*s*.211,y-s*.34,z+s*.965,s*.045,s*.61,s*.044,iron)
  }
  function bay(x,y,front,w,h,depth){
    const rear=front-depth
    box(x,y+.019,front-depth*.48,w,.055,depth*1.06,0x513421)
    // Recessed plank lining, stall posts and a pendant lamp.
    for(let i=0;i<14;i++){
      const u=(i+.5)/14-.5
      plank(x+w*u,y+h*.5,rear+.033,w/14-.005,h,.06,0x704631,0,.48+.27*detail())
    }
    for(const sign of sides){
      plank(x+sign*w*.466,y+h*.5,front-.056,.057*w,h,.143,0x946041)
      plank(x+sign*w*.393,y+h*.5,rear+.098,w*.052,h,.083,0x422d23)
      for(const f of [.15,.52,.87])plank(x+sign*w*.488,y+h*f,front-depth*.51,.048,h*.057,depth,0x593521)
      stem([x+sign*w*.42,y+h*.71,rear+.135],[x+sign*w*.193,y+h*.947,rear+.135],w*.048,0x85563a,false)
    }
    plank(x,y+h*.943,rear+.16,w,.093,.175,0x493324)
    plank(x,y+h*.952,front-depth*.47,w,.078,.154,0x814e32)
    const lz=front-depth*.43
    stem([x,y+h*.854,lz],[x,y+h,lz],.01,iron)
    tin(x,y+h*.857,lz,w*.069,h*.028,0x68452f)
    glow(x,y+h*.819,lz,w*.062,h*.061,w*.057,0xffb254)
    bedding(x,y+.052,lz,w*.86,depth*.92,125,.72)
    if(id==='dairy'){
      for(const [u,v] of [[-.21,0],[.207,0],[-.146,.205]]){
        baleBlock(x+w*u,y+.067+h*v,rear+.62,w*.39,h*.205,.85)
      }
      // A livestock gate on the right, leaving the left bay accessible.
      const gz=front-.283
      for(let i=0;i<3;i++)plank(x+.182*w,y+.324+.306*i,gz,.52*w,.104,.075,wood)
      for(const f of [-.066,.424])plank(x+f*w,y+.582,gz,.107,1.139,.119,pine)
      stem([x-.066*w,y+.966,gz+.072],[x+.415*w,y+.275,gz+.072],.083,wood,false)
      for(const f of [.318,.925])box(x+.351*w,y+f,gz+.074,w*.18,.051,.022,iron)
      // A hay fork leaning against the stall post.
      const base=x-w*.305
      stem([base,y+.39,gz],[base-.292,y+1.97,gz-.183],.026,0xb48553)
      box(base,y+.396,gz,.291,.044,.048,iron,.18)
      for(let j=-2;j<=2;j++)stem([base+j*.065,y+.395,gz],[base+j*.073+.04,y+.067,gz+.058],.011,iron)
    }else{
      // Straw-lined nesting cubbies and roosting bars in the coops.
      const nz=rear+depth*.34
      for(const f of [.146,.486,.812]){
        plank(x,y+h*f,nz,w*.852,h*.072,depth*.495,0x75442a)
        if(f<.8)for(const sign of sides){
          const nx=x+sign*w*.189
          cap(nx,y+h*(f+.073),nz,w*.169,.046,.143,0xb18543)
          bedding(nx,y+h*(f+.087),nz,w*.31,.17,29,.72)
          if(id==='poultry')for(let j=-1;j<=1;j++)cap(nx+j*.049,y+h*(f+.107),nz+.041,.023,.031,.025,j?bone:0xbb7946,j*.33)
        }
      }
      for(const f of [-.402,0,.402])plank(x+w*f,y+h*.489,nz,.043,h*.688,depth*.444,pine)
      if(id==='poultry')stem([x-w*.47,y+h*.28,front-.288],[x+w*.47,y+h*.28,front-.288],.028,0xaa8153)
    }
  }
  function shed(x,z,w,h,rise,d,t,raised=0,open=false){
    const top=h+raised,front=z+d/2
    if(raised){
      for(const side of sides)for(const end of sides)plank(x+side*(w-.22),raised/2,z-end*d*.44,.19,raised,.19,pine)
    }
    const door=Math.min(w*(open?.673:.92),h*.84),height=h*.859
    if(open){
      const depth=Math.min(2.35,d*.62)
      plank(x,raised+h/2,z-depth*.5,w*2,h,d-depth,t)
      const span=w-door*.5
      for(const side of sides)plank(x+side*(w-span*.5),raised+h/2,front-depth/2,span,h,depth,t)
      plank(x,top-(h-height)/2,front-depth/2,door,h-height,depth,t)
      bay(x,raised,front,door,height,depth)
    }else plank(x,raised+h/2,z,w*2,h,d,t)
    const n=Math.ceil(w/.129),width=2*w/n
    for(let j=0;j<n;j++){
      const u=(j+.5)*width-w,ht=h+rise*(1-Math.abs(u)/w)
      const cut=open&&Math.abs(u)<door*.5?height:0
      plank(x+u,raised+(ht+cut)/2,front+.019,width-.01,ht-cut,.08,t,0,.82+r()*.33)
      if(j%2===0)plank(x+u-width/2,raised+(h+cut)*.5,front+.07,.035,h-cut,.056,t,0,.79)
      if(ht>h)plank(x+u,top+(ht-h)/2,z,width+.006,ht-h,d,t)
    }
    // Sliding panels sit on a steel track, clear of the window casings.
    for(const side of sides)plank(x+side*(w-.052),raised+h/2,front+.084,.15,h,.12,bone)
    if(!open)box(x,raised+height/2,front+.089,door,height,.088,0x281c18)
    const rail=raised+height+.077
    plank(x,raised+height+.057,front+.117,door+.29,.136,.116,bone)
    box(x,rail,front+.19,door*(open?1.94:1.37),.064,.055,iron)
    for(const s of sides){
      const pos=x+s*(open?(s===1?.614:.576):.248)*door
      plank(pos,raised+height*.5,front+.174,door*.485,height,.067,t,0,.66)
      for(let i=0;i<7;i++){
        plank(pos+(i-3)*door*.063,raised+height*.5,front+.204,door*.061,height,.029,t,0,.72+.35*detail())
      }
      for(const k of sides){
        const hanger=pos+k*.164*door
        plank(pos+k*.221*door,raised+height*.5,front+.228,.069,height,.04,bone)
        box(hanger,rail-.101,front+.267,.046,.226,.032,iron)
        add(sets.pole,hanger,rail+.009,front+.233,.049,.053,.049,0x28292d,[Math.PI/2,0,0])
      }
      for(const f of [.048,.95])plank(pos,raised+height*f,front+.237,door*.5,.075,.052,bone)
      stem([pos-s*.21*door,raised+.104,front+.24],[pos+s*.21*door,raised+height-.104,front+.24],.061,bone,false)
      const handle=pos-s*.169*door
      for(const dy of [-.056,.056])box(handle,raised+height*.456+dy,front+.264,.029,.021,.087,iron)
      box(handle,raised+height*.456,front+.297,.024,.144,.026,iron)
      if(w>2.4)windowAt(x+s*w*(open?.772:.691),raised+h*.586,front+.13,w*(open?.219:.318),h*.36)
    }
    if(rise>1)windowAt(x,top+rise*.334,front+.061,.68,.44)
    if(h>1.6)lantern(x,top-.034,front+.196,h)
    roof(x,top-.14,z,w+.53,rise+.22,d+.98,pine)
    shades.patch(x,z,w*1.75,d*.93,.47)
    for(const s of sides)cap(x+s*w*.85,.014,front+.04,w*.35,.11+r()*.23,.46+r()*.53,snow)
    return front
  }
  function rails(x,z,X,Z,n,wire=false){
    for(let i=0;i<=n;i++){
      const a=x+(X-x)*i/n,b=z+(Z-z)*i/n
      const h=1.12+r()*.071
      plank(a,h/2,b,.136,h,.136,wood)
      box(a,h+.032,b,.16,.072,.16,snow)
      if(i===n)break
      const da=(X-x)/n,db=(Z-z)/n
      for(const y of [.38,.7,1.019]){
        plank(a+da/2,y,b+db/2,Math.abs(da)+.08,.106,Math.abs(db)+.08,0x83664a)
        box(a+da/2,y+.064,b+db/2,Math.abs(da)+.09,.036,Math.abs(db)+.094,snow)
      }
    }
    if(wire){
      const m=Math.ceil(Math.hypot(X-x,Z-z)/.18)
      for(let i=0;i<m;i++)box(x+(X-x)*i/m,.53,z+(Z-z)*i/m,.009,1,.009,iron)
    }
  }
  for(const s of sides){
    rails(s*7.6,-4,s*7.6,8,6)
    rails(s*7.6,8,s*2.7,8,2)
    rails(s*7.6,-4,s*2.85,-4,2)
  }
  function pail(x,z,h){
    const w=.158
    tin(x,h*.38,z,w,h*.76)
    for(const i of [.06,.67,.754])tin(x,h*i,z,w+.009,.034,0x62646b)
    tin(x,h*.85,z,.111,h*.22);tin(x,h*.968,z,.137,.044,0xc8c5c0)
    for(const s of sides)box(x+s*.164,h*.696,z,.079,.025,.067,iron)
    shades.patch(x,z,.294,.315,.46)
  }
  function bales(x,z){
    for(const [dx,dy] of [[-.77,0],[.77,0],[0,1.25]]){
      const cy=dy+.73
      add(sets.pole,x+dx,cy,z,.74,1.51,.74,0xa87d42,[Math.PI/2,0,0])
      for(const s of sides)add(sets.pole,x+dx,cy,z+s*.47,.753,.023,.753,0x645232,[Math.PI/2,0,0])
      // Fibres run along the roll and across the cut face. Vary the
      // winding pitch and fibre length so the ends catch light unevenly.
      const phase=detail()*tau
      for(let i=0;i<478;i++){
        const k=detail()*tau,cs=Math.cos(k),sn=Math.sin(k),off=(detail()-.5)*1.32
        const x0=x+dx+.741*cs,y0=cy+.741*sn
        const len=.098+detail()*.147
        curl(x0,y0,z+off,.5*Math.PI+.384*(detail()-.5),len,.013,(detail()-.5)*.042,.74+.39*detail())
      }
      for(let i=0;i<1780;i++){
        const a=detail()*tau,cs=Math.cos(a),sn=Math.sin(a)
        const rad=.731*Math.sqrt(detail())+.011*Math.sin(a*4+phase)
        const angle=a+Math.PI*.5+(detail()-.5)*1.29
        const roll=Math.sin(66*rad-a+phase+.27*Math.sin(3*a))
        curl(x+dx+rad*cs,cy+rad*sn,z+.756+detail()*.016,angle,
          .04+.113*detail(),.012+detail()*.021,.018*detail(),.68+.49*detail()+roll*.21,true)
      }
      cap(x+dx,cy+.64,z,.47,.191,.78,snow)
    }
    bedding(x,.012,z+.79,3.06,.689,335,.89)
    shades.patch(x,z,2.55,1.71,.5)
  }
  function trough(x,z,l){
    for(const side of sides){
      plank(x,.32,z+side*.29,l,.33,.05,wood)
      plank(x+side*(l*.5-.026),.32,z,.056,.33,.62,0x76523b)
      for(const s of sides)plank(x+side*l*.419,.19,z+s*.184,.12,.38,.12,pine)
    }
    cap(x,.391,z,l*.497,.154,.266,0xc29650)
    for(let i=0;i<145;i++)box(x+(r()-.5)*l,.49+r()*.075,z+(r()-.5)*.61,.248,.013,.01,i%2?0xae8046:0xeac683,[0,r()*3,r()*.91-.34])
    bedding(x,.474,z,l,.58,297,.98)
    bedding(x,.003,z+.39,l,.68,117,.82)
    shades.patch(x,z,l*.84,.733,.47)
  }
  function hut(x,z,w,d){
    for(let i=0;i<24;i++){
      const a=(i+.5)*Math.PI/24,cs=Math.cos(a),sn=Math.sin(a)
      box(x+w*cs,.156+w*sn,z,w*.142,.123,d,0x95372a,a-Math.PI/2)
      if(sn>.54)box(x+(w+.095)*cs,.193+(w+.095)*sn,z,w*.141,.151,d+.06,snow,a-Math.PI/2)
      for(let j=0;j<9;j++)box(x+(w+.065)*cs,.156+(w+.066)*sn,z+(j/8-.5)*d,w*.147,.036,.059,i===0?iron:0x6c2e23,a-Math.PI/2)
      const ht=w*sn+.12
      if(Math.abs(cs)>.38)plank(x+w*cs,ht*.5,z+d/2,w*.138,ht,.081,wood)
      plank(x+w*cs,ht*.5,z-d/2,w*.14,ht,.09,pine)
    }
    const front=z+d/2, lintel=w*.73
    // The rounded shelter has a real straw bed extending to the far wall.
    // Pale rails and a pair of high vents show its depth from the yard.
    for(const side of sides){
      plank(x+side*w*.391,lintel*.5,front+.038,.114,lintel,.12,0x653f2a)
      plank(x+side*w*.526,.387,z,.115,.758,d*.92,0x74533c)
      stem([x+side*w*.364,lintel*.786,front+.068],[x+side*w*.166,lintel,front+.068],.074,wood,false)
      glow(x+side*w*.152,w*.489,z-d*.5+.058,.25,.067,.016,0xe4984d)
    }
    for(let i=0;i<4;i++)plank(x,lintel+.071+i*.096,front,.771*w,.093,.071,0x845b3b)
    plank(x,lintel,front+.071,.886*w,.125,.134,pine)
    for(const h of [.21,.36,.51])plank(x,h,z-d*.159,w*1.47,.136,.046,0x845b37)
    box(x,.081,z,w*1.41,.155,d*.998,0x7c542f)
    bedding(x,.147,z+.23,w*1.24,d*.84,304,.74)
    cap(x,.013,z+d*.46,w*.73,.151,.68,0xae8142)
    bedding(x,.117,z+d*.46,w*.87,.526,260,.86)
    shades.patch(x,z,w*1.5,d,.46)
  }
  function appleTree(x,z){
    // Low fruit is within reach. Higher fruit stays on the canopy.
    const sign=x>10?-1:1
    stem([x+.09,1.17,z],[x+.79*sign,1.63,z],.027,0x493226)
    stem([x+.79*sign,1.63,z],[x+.79*sign,1.54,z],.006,0x553d25)
    group.userData.apples.push([x+.79*sign,1.49,z])
    function limb(ax,ay,az,heading,len,level){
      const end=[ax+len*Math.cos(heading),ay+len*(level===3?.617:.87+r()*.9),az+len*Math.sin(heading)]
      const thickness=[.015,.033,.057,.094][level]
      stem([ax,ay,az],end,thickness,0x4d3529)
      if(level>0){
        stem([ax,ay+thickness,az],[end[0],end[1]+thickness,end[2]],thickness*.48,snow)
        for(const s of sides)limb(...end,heading+s*(.31+r()*.92),len*(.52+r()*.218),level-1)
      }else if(r()<.24)cap(end[0],end[1]-.034,end[2],.044,.051,.045,0xa43b21)
    }
    stem([x,0,z],[x+.107,1.21,z],.162,pine)
    for(let n=0;n<5;n++)limb(x+.107,1.185,z,n*tau/5+r()*.5,.79+r()*.383,3)
    cap(x,0,z,.69,.17,.63,snow)
  }
  function crate(x,z,y=0){
    for(const s of sides){
      for(let j=0;j<3;j++){
        plank(x,y+.065+j*.123,z+s*.242,.763,.105,.041,wood)
        plank(x+s*.353,y+.065+j*.123,z,.046,.107,.485,0xb88e60)
      }
      for(const q of sides)plank(x+s*.327,y+.187,z+q*.212,.049,.372,.053,pine)
    }
    box(x,y+.309,z,.664,.027,.419,0x321f1a)
    for(let i=0;i<18;i++)cap(x+(i%6-2.5)*.111,y+.37+r()*.028,z+.138*(Math.floor(i/6)-1),.056,.062,.066,i%3?0xae3020:0xac7029)
  }
  if(id==='dairy'){
    shed(-1.3,-7,4.3,3.35,2.05,5.6,0x33645b,0,true)
    shed(9.9,-9,2.07,2.62,1.33,4.51,0x996047)
    bales(5.67,-2.9)
    for(let i=0;i<5;i++)pail(-3.85-i*.411,-3.08+r()*.61,.676+r()*.12)
    trough(-.18,-1.47,2.58)
  }else if(id==='poultry'){
    shed(-2.43,-5.76,2.69,1.94,1.28,3.5,0x8c4030,.726,true)
    shed(4.43,-6,1.99,1.76,1.07,3.5,0x315460,.37,true)
    for(const [x,z,rise] of [[-2.43,-3.72,.73],[4.43,-3.89,.39]]){
      plank(x,rise*.5,z+1.09,.953,.084,2.364,wood,[Math.atan2(rise,2.2),0,0])
      for(let j=0;j<=9;j++)plank(x,rise*(1-j/9)+.065,z+j*.24,.93,.05,.068,pine)
    }
    for(const [x,z] of [[1,-2.65],[-4.1,1.32]]){
      tin(x,.044,z,.326,.083,0x983e2a);tin(x,.243,z,.204,.358)
      tin(x,.453,z,.23,.045,iron);tin(x,.493,z,.045,.059)
    }
    rails(6.63,-3.86,6.63,3,5,true)
  }else if(id==='pigs'){
    shed(-5.9,-10.1,4.15,2.98,2.67,5.44,0x8e4931)
    hut(-2.45,-4.16,1.566,2.86);hut(1.6,-5.61,1.89,3.18)
    trough(2.94,-.02,2.53)
    bales(5.71,-2.13)
  }else{
    shed(-3.15,-8,3.7,2.77,1.838,4.5,0x7c3529)
    shed(2.6,-2.91,1.13,.953,.53,1.3,0x72513a,.33,true)
    group.userData.apples=[[-1.92,.86,-1.07]]
    for(const x of [-5.8,-3.8,5.8])for(const z of [-3.3,1.1,5.44])appleTree(x+r()*.44,z)
    for(const x of [8.7,12.45])for(let i=0;i<5;i++)appleTree(x,-10.9+i*4.27)
    for(const x of [-2.26,-1.448])crate(x,-1.26)
    crate(-1.93,-1.24,.374)
    for(let i=0;i<6;i++)cap(-1.7+r(),.061,-.87+r()*.83,.064,.062,.061,0xba391a)
  }
  // Clusters of flattened straw with looser blades along the windward edge.
  for(let i=0;i<34;i++){
    const x=(detail()+detail()-1)*5.2,z=(detail()+detail()-1)*3.65-.56
    bedding(x,.003,z,.58+detail()*1.35,.47+detail()*.91,28+(i%6)*13,.94)
  }
  bedding(0,.003,-.382,10.4,6.16,1670,.81)
  loose.setAttribute('position',new T.Float32BufferAttribute(points,3))
  loose.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  loose.computeVertexNormals()
  const litter=new T.Mesh(loose,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  litter.receiveShadow=true;group.add(litter)
  for(const {mat,geo,rows} of Object.values(sets)){
    if(!rows.length)continue
    const mesh=new T.InstancedMesh(geo,mat,rows.length)
    rows.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
    mesh.receiveShadow=mesh.castShadow=mat!==lit
    group.add(mesh)
  }
  shades.finish()
  return dusk=>lit.color.setRGB(1+dusk*.41,.881+.19*dusk,.79)
}
