// Scale is metres. The local +X axis points toward the snout. Each species
// keeps the same joint and mesh order across colourways for baked rigs.
import {sin,cos,sqrt,TAU,sides,bone,pale,eye,hoof,V,pivot,Skin,contact} from './sculpt.js'
import {pelt,nostril} from './pelts.js'
const dark=0x292422,cream=0xece1ca,peach=0xc98873
const ease=x=>(x=Math.max(0,Math.min(1,x)),x*x*(3-2*x))
function pause(t,from,to,edge){
  return ease((t-from)/edge)*ease((to-t)/edge)
}
function pulse(t,period,width){
  const d=(t/period-Math.round(t/period))*period/width
  return Math.exp(-d*d)
}
function segment(g,a,b,r,s,c,n=7){
  g.rod(a,b,r,c,s,n)
}
// Tapered elliptical vanes, with a bowed centreline, overlapping tips
// and darker roots. The tangent frame follows each feather on the wing.
function vane(g,a,b,width,arch,tint,depth=.27){
  const u=V(...b).sub(V(...a)),length=u.length()
  u.normalize()
  const w=V(0,0,0).crossVectors(u,V(0,1,0)).normalize()
  const v=V(0,0,0).crossVectors(w,u)
  const d=width*depth
  g.sweep(V(...a),u,v,w,[[0,.17*width,.23*d,0,0,.57],
    [.35*length,width,d,.88*arch,0,.82],[.68*length,.92*width,.89*d,.87*arch,0,1.04],
    [.91*length,.55*width,.64*d,.38*arch,0,.93],[length,.0002,.0002]],tint,6)
}
// Curve the orbit around the side of the skull. Sweep the dark lid,
// iris and pupil on the same continuous surface so the eye never floats.
// The goat iris leaves room for a narrow horizontal pupil.
function eyes(parent,x,y,z,r,iris,shape='bird'){
  const node=pivot(parent,x,y),skin=new Skin()
  const goat=shape==='goat',rabbit=shape==='rabbit',pig=shape==='pig'
  const yaw=goat?.32:rabbit?.51:pig?.47:.29
  const height=goat?.624:pig?.7:rabbit?.779:.94
  for(const s of sides){
    const axis=V(sin(yaw),0,s*cos(yaw)),h=V(cos(yaw),0,-s*sin(yaw)),v=V(0,s,0)
    const centre=V(0,0,z*s)
    const sections=[[-.51,.72,.7],[-.14,1.18,1.05],[.079,1.12,1.03],
      [.177,1,.91],[.205,.89,.874],[.259,.79,.824],
      [.306,.71,goat?.365:.69],[.334,.66,goat?.253:.628],[.369,.001,.001]]
    skin.sweep(centre,axis,h,v,sections.map(([d,w,b])=>[d*r,w*r,b*r*height]),(X,Y,Z,q)=>{
      const depth=(X*axis.x+(Z-z*s)*axis.z)/r
      if(depth<.184||depth>.319)return eye
      return iris
    },18,(q,d)=>goat&&d>.3*r?1-.079*cos(4*q):1)
    // Short lashes follow the upper lid and disappear with the blink.
    if(goat||pig||rabbit)for(let j=1;j<8;j++){
      const a=Math.PI*j/8,u=cos(a),b=sin(a)
      const start=centre.clone().addScaledVector(axis,.17*r)
        .addScaledVector(h,r*u).addScaledVector(v,s*r*height*b*.94)
      const end=start.clone().addScaledVector(axis,r*.31).addScaledVector(h,-r*.19)
      end.y+=r*(.19+.11*sin(j))
      segment(skin,start.toArray(),end.toArray(),r*.055,r*.008,dark,3)
    }
    skin.ell(.32*r,.167*r,s*(z+.258*r),.071*r,.068*r,.066*r,pale,0,0,7)
  }
  skin.build(node).material=pelt('cornea')
  return (t,period)=>{
    const blink=pulse(t+.83+.18*cos(1.46*t),period,.053)
    node.scale.y=1-.963*blink
    node.position.y=y-.16*r*blink
  }
}
function splitFoot(g,x,z,span){
  for(const s of sides){
    g.ell(x+.015,.033,z+s*.019,.056*span,.032,.019,hoof,.11,0,8)
    g.ell(x+.046,.021,z+s*.018,.029*span,.019,.016,0x352b25,.09,0,7)
  }
}

// Chicken toes spread from the heel. Geese have a continuous web between
// the outer digits. The tarsus pivots at the hock as the foot lifts.
function birdFeet(root,ao,goose){
  const feet=[],leg=goose?0xc36223:0xb57529,reach=goose?.118:.073
  const base=goose?.144:.116,w=goose?.081:.048
  for(const s of sides){
    const foot=pivot(root,-.034,base,w*s),skin=new Skin()
    segment(skin,[0,0,0],[.027,-base+.013,0],goose?.018:.009,goose?.015:.0085,leg,9)
    for(let j=1;j<6;j++){
      const y=base*j/7
      skin.ell(.027*y/base,-y,0,goose?.017:.0097,.0033,goose?.017:.0097,0x985821,0,0,6)
    }
    if(goose)skin.ell(.081,-base+.009,0,.061,.008,.045,0xd6782e,0,0,12)
    for(let j=-1;j<=1;j++){
      const end=[.029+reach*(1-.126*j*j),-base+.006,.406*j*reach]
      segment(skin,[.026,-base+.014,0],end,goose?.011:.006,.0035,leg)
      segment(skin,end,[end[0]+.006,-base+.002,end[2]],.003,.0004,hoof,5)
    }
    segment(skin,[.028,-base+.013,0],[-.011,-base+.006,.005*s],.007,.003,leg)
    skin.build(foot);feet.push(foot)
    ao.patch(.025,w*s,.093,.05,.41)
  }
  return t=>{
    const u=t%8.8
    for(let j=0;j<2;j++){
      const v=unitTurn(u-4.1-.41*j)
      const step=sin(Math.PI*v)**2
      feet[j].position.y=base+step*(goose?.041:.033)
      feet[j].rotation.z=step*(.26-.46*v)
      feet[j].position.x=-.034+.022*step
    }
  }
}
function unitTurn(t){ return Math.min(1,Math.max(0,t/.45)) }

function bird(root,kind,variant,ao){
  const goose=kind==='goose',cock=kind==='rooster'
  const base=goose?.339:.234
  const chest=pivot(root,0,base),g=new Skin(),tail=pivot(chest,goose?-.213:-.118,goose?.013:.058)
  const feathers=new Skin(), russet=cock?0x8a3818:variant?0x994925:0xbb762d
  const gold=cock?0xd59331:variant?0xc37939:0xe0ad62
  const hackle=goose?(variant?0x8d8376:pale):gold, back=goose?(variant?0x70665f:bone):russet
  const wing=goose?(variant?0x605b55:cream):cock?0x273231:russet
  const sheen=cock?0x163c38:goose?(variant?0x454244:0xc0b49c):0x65371f
  const mantle=goose?bone:cock?0x753114:0xb2642a
  const coat=(x,y,z)=>y<-.064?mantle:y>.08?back:wing
  const feet=birdFeet(root,ao,goose)
  ao.patch(-.021,0,goose?.45:.264,goose?.21:.135,.35)
  const k=goose?1.63:1
  g.x([[-.208*k,.006,.009,.041*k],[-.174*k,.061*k,.059*k,.024*k],
    [-.092*k,.116*k,.092*k,-.005*k],[.004,.132*k,.104*k,-.012*k],
    [.077*k,.118*k,.093*k,-.006*k],[.127*k,.094*k,.081*k,.013*k],
    [.154*k,.048*k,.063*k,.01*k],[.162*k,.003,.005,.011*k]],coat,18)
  for(const s of sides){
    g.ell(-.043,-.087*k,.048*s*k,.057*k,.077*k,.042*k,back,.34,0,10)
    const z=.093*s*k
    g.ell(-.034*k,.003*k,z,.137*k,.077*k,.037*k,wing,-.16,0,12)
    // Primary feathers, secondaries and successively smaller coverts.
    for(let row=0;row<3;row++)for(let j=0;j<7;j++){
      const f=j/6,tip=-.202+.041*row+.026*f+.048*f*f+.004*cos(3.4*j)
      const y=.053-.004*row-.089*f
      const depth=(.105+.013*row-.014*cos(Math.PI*f)**2)*k*s
      const c=row===0?(j%3?sheen:wing):row===1?(j%2?wing:back):j%3?back:wing
      vane(g,[k*(.043-.019*row),k*y,depth],[k*tip,k*(y+.036-.037*f),depth*.96],
        k*(.019+.0015*row),k*.009,c,.54)
    }
    for(let j=0;j<7;j++){
      const f=j/6
      if(cock){
        vane(feathers,[.024,.012,s*.01],[-.16-.033*f,.153-.096*f,s*(.029+.046*f)],
          .028,.029,j%3?sheen:0x1b2224,.4)
        vane(feathers,[.013,.013,s*.021],[-.17-.134*f,.132-.153*f,s*(.041+.027*f)],
          .026-.007*f,.044+.11*f,j%3===2?0x263a4b:j%3===1?0x16352e:0x182728)
      }else if(goose){
        vane(feathers,[0,-.021,s*.03],[-.187+.041*f,.055-.031*f,s*(.073*f+.012)],.026,.006,j%3?back:sheen,.59)
      }else{
        vane(feathers,[0,0,s*.014],[-.119-.036*f,.128-.093*f,s*(.012+.041*f)],
          .025,.009,j%4?sheen:russet,.47)
      }
    }
  }
  g.build(chest).material=pelt('feather');feathers.build(tail).material=pelt('feather')
  const lengths=goose?[.189,.18,.18]:[.206]
  const joints=[]
  let parent=chest,x=goose?.165:.098
  for(let i=0;i<lengths.length;i++){
    const neck=pivot(parent,x,0),n=new Skin(),l=lengths[i]
    const r=goose?[.071,.054,.043][i]:.078
    const radius=goose?[.055,.043,.039][i]:.048
    n.x([[-.96*r,.02,.018],[-.68*r,.77*r,.77*r],[-.1*r,1.01*r,1.01*r],[.29*l,r*.944,r*.944],
      [.67*l,.5*(radius+r*.91),.5*(radius+r*.91)],[l,radius,radius],[l+radius*.69,radius*.72,radius*.72],
      [l+radius*.98,.012,.014]],
      (x,y,z)=>goose?(y>0?hackle:bone):x<.09?russet:hackle,14)
    if(!goose)for(let row=0;row<2;row++)for(let j=0;j<28;j++){
      const a=TAU*(j+.5*row)/28,c=cos(a),s=sin(a)
      const start=.151+.039*row,tip=.026+.064*row+.021*cos(j*2.4)
      const inner=.052-.004*row,outer=.081-.011*row+.003*cos(21*a)
      const hue=j%5===0?0x98511e:j%4===0?0xb26924:j%3===0?russet:j%2===1?0xcf892e:gold
      vane(n,[start,inner*c,inner*s],[tip,outer*c,outer*s],.012,.002,hue,.33)
      // A sunlit rachis on the overlapping neck feathers.
      segment(n,[start,(inner+.002)*c,(inner+.002)*s],
        [tip+.007,outer*c,outer*s],.00091,.00019,j%4?gold:russet,3)
    }
    n.build(neck).material=pelt('feather');joints.push(neck);x=l;parent=neck
  }
  const head=pivot(parent,x,0),h=new Skin(),jaw=pivot(head,goose?.039:.026,-.008),j=new Skin()
  const comb=0xac2525,red=0xbf2c23,orange=goose?0xf58520:0xe3a13d
  h.x(goose?[[-.08,.01,.016,.008],[-.064,.051,.046,.011],[-.02,.073,.058,.017],
    [.022,.063,.055,.015],[.054,.038,.039,0],[.071,.021,.025,-.008]]:
    [[-.057,.018,.019,.001],[-.039,.044,.042,.008],[0,.053,.046,.008],
      [.025,.041,.041,.009],[.047,.028,.026,-.002],[.053,.009,.008,-.008]],
    goose?hackle:(x,y)=>x<-.012?gold:y>-.024?red:russet,21)
  h.x(goose?[[.028,.03,.036,.003],[.05,.034,.04,.001],[.081,.024,.033,-.008],
    [.12,.016,.027,-.016],[.137,.009,.018,-.022],[.141,.004,.01,-.028],[.142,.0001,.0001,-.029]]:
    [[.014,.012,.014],[.035,.016,.017,.004],[.058,.011,.013,.002],
      [.072,.006,.006,-.006],[.077,.002,.003,-.012],[.0775,.0001,.0001,-.013]],x=>x>.127?0xf2c2a0:orange,16)
  j.ell(goose?.05:.022,goose?-.017:-.005,0,goose?.049:.023,.008,goose?.027:.015,0xca671f,goose?-.114:0,0,9)
  for(const s of sides){
    h.ell(goose?.076:.043,goose?.002:.009,s*(goose?.031:.014),goose?.009:.0035,.003,.003,0x7f3d23,-.21,0,7)
    if(goose){
      segment(h,[.059,-.018,.031*s],[.127,-.026,.021*s],.0018,.0012,0x9e4621,5)
      for(let i=0;i<4;i++){
        const x=.083+i*.009
        segment(h,[x,-.021-i*.001,s*(.029-.001*i)],[x+.002,-.015-i*.001,s*(.028-.001*i)],
          .00068,.00041,0xed8625,3)
      }
    }else{
      segment(h,[.042,-.007,.014*s],[.068,-.01,.006*s],.0013,.00047,0x9f4321,4)
      h.ell(.017,-.035,s*.014,.016,cock?.035:.019,.012,comb,.15,0,9)
      h.ell(-.007,-.002,s*.043,.012,.017,.006,0xe2ac84,.23,0,8)
    }
  }
  if(!goose){
    h.ell(-.002,.05,0,.052,cock?.028:.016,.013,red,-.16,0,11)
    for(let i=0;i<5;i++){
      const height=(cock?.029:.013)*(.63+.41*sin(.68*i+.26))
      h.ell(-.044+i*.018,(cock?.072:.058)+.002*cos(i*1.12),0,.009,height,.008,red,.34,0,8)
    }
  }
  h.build(head).material=pelt();j.build(jaw).material=pelt('nose')
  head.name='Head'
  const blink=eyes(head,goose?.021:.017,goose?.026:.021,goose?.053:.041,goose?.011:.0078,goose?0x676158:0xdf9b3e)
  return t=>{
    const u=t%8.8,shifting=pause(u,4.1,5.6,.72)
    feet(t)
    chest.position.x=.019*shifting
    chest.position.y=base+.0026*sin(t*4.7)-.004*shifting
    chest.rotation.x=shifting*.063*sin((u-4.1)*7.3)
    chest.scale.z=1+.013*sin(t*5.4)
    const turn=.28*sin(t*1.7)+.17*sin(t*.81)+.31*pause(u,4.35,6.21,.34)
    const eat=goose?pause(u,.09,3.74,1.03):
      pulse(u-1.03,8.8,.194)+pulse(u-1.69,8.8,.216)+pulse(u-2.44,8.8,.172)+pulse(u-6.72,8.8,.194)
    const crow=cock?pause(u,3.11,4.55,.368):0
    const nod=.052*sin(3.9*t)+.023*cos(t*8.21)
    if(goose){
      const a=1.36-1.103*eat+nod*(1-eat),b=1.669-2.225*eat
      const c=1.231-2.227*eat
      joints[0].rotation.set(0,.41*turn,a,'YXZ')
      joints[1].rotation.z=b-a
      joints[2].rotation.z=c-b
      head.rotation.set(.05*sin(3.41*t),.51*turn*(1-eat),-.09-.79*eat-c+.052*sin(7.5*t),'ZXY')
    }else{
      const pitch=1.146+nod*(1-eat)-1.97*eat+.36*crow
      joints[0].rotation.set(0,turn*.54,pitch,'YXZ')
      head.rotation.set(.09*sin(t*3.5),turn*(1-eat),-pitch-.085-1.034*eat+.54*crow,'ZXY')
    }
    jaw.rotation.z=-.042-.117*pulse(t,2.13,.14)-.24*crow
    tail.rotation.z=.038*sin(t*2.8)-.121*eat+.06*shifting
    tail.rotation.y=.074*sin(t*3.16)+.15*pulse(t-.3,2.17,.21)*sin(31*t)
    blink(t,goose?3.31:2.85)
  }
}

function pasture(root,goat,variant,ao){
  const coat=goat?(variant?0xb07e54:0xe4dac2):variant?0xc88069:0xe2ad94
  const flank=goat?(variant?0x6f472b:0xa18f72):variant?0xab604d:0xba8170
  const spot=goat?0x433327:0x54423a
  const y=goat?.591:.461,hip=pivot(root,0,y),g=new Skin()
  const markings=(x,y,z)=>{
    if(goat){
      if(variant&&y>.204-.096*Math.abs(z)&&Math.abs(z)<.05+.019*cos(6*x))return dark
      if(y<-.136||x<-.22&&Math.abs(z)>.151)return flank
      return coat
    }
    const by=y+.013*cos(z*54+x*31)
    const bx=x+.012*sin(z*62+y*29)
    if(!variant&&((bx+.276)**2+(by-.092)**2<.011||
        (bx-.108)**2+(by-.14)**2<.006||(bx-.236)**2+(by+.035)**2<.009))return spot
    return by<-.117?flank:coat
  }
  const ribs=goat?[[-.484,.042,.091,-.028],[-.446,.153,.131,-.024],[-.37,.203,.169,-.016],
    [-.264,.206,.176,-.018],[-.146,.221,.19,-.038],[-.027,.246,.208,-.049],
    [.095,.232,.184,-.038],[.191,.221,.154,-.014],[.278,.219,.159,.017],
    [.346,.193,.142,.008],[.399,.126,.118,-.016],[.422,.057,.062,-.037]]:
    [[-.571,.044,.084,-.036],[-.527,.187,.182,-.006],[-.422,.254,.216,.009],
      [-.26,.271,.252,.019],[-.083,.286,.271,.012],[.033,.292,.266,.001],
      [.149,.272,.246,.006],[.281,.254,.211,.016],[.379,.223,.204,.004],
      [.432,.164,.168,-.005],[.465,.074,.076,-.023]]
  // Extra cross-sections on the spotted coat keep the patches irregular
  // without reducing the definition over the shoulder.
  const rows=[]
  for(let i=0;i<ribs.length;i++){
    const a=ribs[i],b=ribs[i+1]
    rows.push(a)
    if(b&&!goat)for(let j=1;j<5;j++)rows.push(a.map((v,k)=>v+(b[k]-v)*j/5))
  }
  rows.unshift([ribs[0][0]-.01,.0001,.0001,ribs[0][3]])
  rows.push([ribs.at(-1)[0]+.01,.0001,.0001,ribs.at(-1)[3]])
  g.x(rows,markings,goat?29:43,(q,l)=>1+.008*cos(q*15+l*52))
  for(const s of sides)for(let i=0;i<(goat?98:46);i++){
    const a=i*2.399963+1.3*s,dx=-.362+.672*(i+.5)/(goat?98:46)
    const h=goat?.007+.154*sin(a):.104+.091*cos(a)
    const width=(goat?.183:.266)*(1-.22*Math.abs(dx)*1.73)*sqrt(1-(h/(goat?.258:.293))**2)
    const z=width*s
    const tone=i%5===1?flank:markings(dx,h,z)
    if(goat)vane(g,[dx,h,z*.844],[dx-.028-.014*cos(2.66*a),h-.041+.015*sin(a),z+s*.013],
      .0068,.003,tone,.23)
    else segment(g,[dx,h,z*.977],[dx-.019,h+.012,z+s*.009],.00074,.0001,tone,3)
  }
  g.build(hip).material=pelt(goat?'fur':'suede')
  const hooves=new Skin(),forefoot=pivot(root,.289,.36,.115)
  ao.patch(-.021,0,.67,goat?.249:.333,.38)
  for(const s of sides)for(const rear of [false,true]){
    const x=(rear?-.349:.289)+(s<0?(rear?-.035:.081):0),z=(goat?.115:.159)*s
    if(goat&&!rear&&s>0){
      const step=new Skin()
      const foot=pivot(forefoot,-.289,-.36,-.115)
      splitFoot(step,x,z,.87)
      step.y([[.043,.025,.026,x,-z],[.092,.029,.024,x-.008,-z],
        [.186,.022,.022,x-.013,-z],[.246,.04,.035,x+.005,-z],
        [.296,.041,.036,x+.004,-z],[.39,.047,.041,x-.018,-z]],
        (x,y)=>y>.235?flank:dark,10)
      step.build(foot).material=pelt()
    }else{
      splitFoot(hooves,x,z,goat?.87:1.14)
      const bend=rear?-.044:.018
      hooves.y(goat?[[.041,.024,.026,x,-z],[.113,.027,.022,x-.013,-z],
        [.204,.023,.02,x+bend*.87,-z],[.258,.038,.033,x+bend,-z],
        [.292,.038,.034,x+bend*.78,-z],[.427,.057,.052,x+(rear?.046:-.041),-z]]:
        [[.049,.04,.036,x,-z],[.116,.032,.032,x-.007,-z],
          [.177,.042,.042,x+bend,-z],[.234,.052,.046,x+bend,-z],
          [.349,.086,.071,x+(rear?.03:-.018),-z]],(x,y)=>goat?(y>.234?flank:dark):y>.143?coat:flank,12)
    }
    const a=x+(rear?.026:-.022),b=goat?.468:.375
    hooves.ell(a,b,z,rear?.127:.089,goat?.211:.19,goat?.076:.101,
      (u,v,w)=>markings(u,v-y,w),rear?-.246:.259,0,13)
    ao.patch(x,z,.137,.093,.51)
  }
  hooves.build(root).material=pelt(goat?'fur':'suede')
  const tail=pivot(hip,goat?-.432:-.548,goat?.063:.115),fan=new Skin()
  if(goat){
    fan.x([[-.19,.004,.003,.148],[-.149,.037,.022,.135],[-.094,.045,.028,.084],
      [-.032,.044,.034,.029],[0,.033,.023]],flank,11)
    for(let i=0;i<11;i++)segment(fan,[-.094,.093,.024*cos(i)],[-.193+.022*sin(i),.116+.044*cos(i),.032*cos(i)],.012,.001,coat,4)
  }else{
    let p=[0,0,0]
    for(let j=1;j<=27;j++){
      const u=j/27,theta=u*TAU*1.39
      const r=.063-.021*u
      const q=[-.084*sin(Math.PI*u*.519),-.054+r*cos(theta),r*sin(theta)]
      segment(fan,p,q,.013-.008*u,.013-.008*u,flank,7);p=q
    }
    segment(fan,p,[p[0]-.029,p[1]-.045,p[2]-.026],.011,.001,spot)
  }
  fan.build(tail).material=pelt()

  const neck=pivot(hip,goat?.286:.337,goat?.037:-.021)
  const n=new Skin(),l=goat?.383:.185
  n.x(goat?[[-.136,.109,.12],[-.033,.166,.145],[.052,.147,.136],
    [.168,.115,.097],[.238,.099,.094],[.309,.106,.096],[.399,.091,.089]]:
    [[-.137,.173,.165],[-.007,.198,.183],[.086,.194,.185,.009],[.182,.149,.147,.019]],
    (x,y)=>goat&&y>.088?flank:coat,17)
  if(goat){
    for(let j=0;j<26;j++){
      const u=j*.009
      vane(n,[u,.126-.151*u,.028*sin(j)],[u-.101,.174-.219*u,.037*sin(j)],.013,.012,flank,.72)
    }
    n.x([[.176,.121,.103],[.183,.122,.104],[.208,.118,.101],[.212,.117,.099]],0x603726,21)
  }
  n.build(neck).material=pelt(goat?'fur':'suede')
  const head=pivot(neck,l,0),h=new Skin(),earNodes=[]
  const jaw=pivot(head,.028,-.056),chin=new Skin()
  const face=(x,y,z)=>{
    if(goat){
      if(Math.abs(z)<.018+.009*sin(17*x)&&y>.01)return pale
      return x>.209||Math.abs(z)>.066&&y>.021?flank:coat
    }
    if(!variant&&z>.075&&x<.179&&y>.015)return spot
    return y<-.067?flank:coat
  }
  h.x(goat?[[-.106,.042,.043,.006],[-.056,.123,.112,.012],
    [.013,.132,.113,.009],[.073,.113,.098,.004],[.126,.086,.077,-.009],
    [.181,.066,.057,-.019],[.219,.054,.048,-.024],[.253,.043,.043,-.031],
    [.268,.024,.035,-.033],[.273,.001,.001,-.03]]:[[-.104,.114,.122,.013],[-.036,.174,.177,.006],[.044,.187,.186,.004],
    [.134,.146,.147,-.019],[.209,.109,.105,-.043],[.267,.082,.073,-.054],
    [.331,.059,.067,-.036],[.365,.053,.064,-.029],[.377,.001,.001,-.031]],face,31)
  if(goat){
    h.ell(.252,-.031,0,.025,.028,.047,0x51433b,-.11,0,18,(q,x)=>1+.081*cos(3*q))
    segment(h,[.277,-.033,0],[.26,-.062,0],.0021,.0017,dark,6)
    chin.ell(.086,-.031,0,.138,.033,.059,flank,-.037,0,15)
    chin.ell(.19,-.013,0,.046,.019,.038,coat,.08,0,11)
  }else{
    h.ell(.351,-.03,0,.037,.059,.081,0xc47d6b,-.142,0,15)
    h.ell(.37,-.028,0,.022,.054,.072,0xe09c85,-.144,0,15)
    chin.ell(.142,-.066,0,.154,.053,.089,flank,.069,0,17)
    chin.ell(.242,-.045,0,.055,.029,.057,coat,.17,0,13)
    for(const s of sides)segment(h,[.323,-.094,s*.024],[.262,-.119,s*.053],.0036,.0018,0x703c34,6)
  }
  for(const s of sides){
    if(goat){
      // Tapered, recurved horns with narrow growth rings.
      const horn=[]
      for(let i=0;i<=22;i++){
        const u=i/22,r=(1-.944*u)*(.048+.003*sin(i*2.91))
        horn.push([.095+.24*u-.056*u*u,r,r*.69,-.028-.194*u*u,-s*(.064+.061*u),i%2?.81:1.02])
      }
      h.y(horn,(x,y)=>y>.214?0x6c5d4d:0xb9a480,11)
      nostril(h,s,.27,-.022,.033,.389,0x5b4d40,0x7f6a5b,.7)
      segment(h,[.26,-.062,0],[.218,-.066,s*.037],.0022,.0015,dark,6)
      for(let j=0;j<7;j++){
        const t=sin(2.4*j)
        segment(h,[.224+.012*t,-.037+.009*cos(j),s*.044],[.237+.025*t,-.055+.014*cos(j*3),s*.074],.00084,.00012,cream,3)
      }
    }else{
      h.ell(.387,-.032,s*.034,.009,.024,.017,0x59382f,-.197,0,10)
      for(let j=0;j<12;j++){
        const x=.273+.022*sin(2.4*j),y=-.038+.019*cos(1.9*j)
        segment(h,[x,y,s*.066],[x+.012*sin(j),y-.013+.007*cos(j),s*(.099+.012*sin(4*j))],
          .00086,.0001,j%3?flank:cream,3)
      }
    }
    const ear=pivot(head,goat?-.022:.009,goat?.041:.093,s*(goat?.074:.118))
    const pin=new Skin()
    if(goat){
      // Cupped and tapered outer ear with a darker concha.
      pin.ell(-.026,.007,s*.098,.051,.028,.118,coat,.06,.43*s,18,
        (q,x)=>1+.079*sin(q*3+x*24))
      pin.ell(-.009,.019,s*.101,.031,.014,.092,0x966756,.052,.415*s,14)
      for(let j=0;j<9;j++){
        const x=.01+.006*sin(2.47*j),z=.053+.012*j
        segment(pin,[x,.049-z*.43,s*z],[x+.007,.061-z*.43,s*(z+.013)],.0019,.0001,cream,3)
      }
    }else{
      pin.y([[-.021,.019,.019],[.014,.062,.039],[.069,.074,.03,-.014,-s*.032],
        [.107,.049,.029,-.008,-s*.071],[.129,.034,.023,.031,-s*.094],
        [.139,.012,.011,.056,-s*.105],[.14,.0001,.0001,.059,-s*.108]],
        (x,y,z)=>y>.06&&Math.abs(z)<.068&&x>.009?0xb46256:x>-.005?peach:flank,18)
    }
    pin.build(ear).material=pelt(goat?'fur':'suede');earNodes.push(ear)
  }
  h.build(head).material=pelt(goat?'fur':'nose');chin.build(jaw).material=pelt(goat?'fur':'suede')
  const beard=pivot(head,.116,-.101,0)
  if(goat){
    const hairs=new Skin()
    for(let i=0;i<46;i++){
      const x=.038*cos(i*2.49),z=.035*sin(i*2.49)
      const tip=[x-.032,-.105-.03*sin(i*1.64),z*.49+.008*sin(i)]
      vane(hairs,[x,.024,z],tip,i%3?.006:.003,.007,i%4?flank:coat,.38)
    }
    hairs.build(beard).material=pelt()
  }
  head.name='Head'
  const blink=eyes(head,goat?.065:.131,goat?.024:.011,goat?.098:.145,goat?.023:.017,goat?0xa97738:0x74432d,goat?'goat':'pig')
  return (t,wind)=>{
    const u=t%12.34,feeding=pause(u,.55,6.21,1.28)+pause(u,9.44,11.84,1.04)
    const listen=pause(u,6.48,9.2,.78)
    const chewing=sin(t*9.83+.46*cos(t*2.22))
    const turn=.106*sin(1.412*t)+.144*listen+.072*cos(2.13*t)
    const a=(goat?.776:-.199)+(goat?.056:.043)*sin(2.74*t)
    const low=goat?-1.002:-.582
    const pitch=a+(low-a)*feeding+.021*chewing
    const nod=(goat?-.542:-.222)+(goat?-.824:-.553)*feeding+.052*sin(t*3.176)+.126*listen
    const step=pulse(u-7.45,12.34,.275)
    forefoot.position.y=.36+.071*step
    forefoot.rotation.z=.23*step
    hip.position.x=.017*feeding+.008*sin(1.56*t)-.006*step
    hip.position.y=y+.004*sin(2.8*t)-.006*step
    hip.scale.z=1+.021*cos(2.91*t)
    neck.rotation.set(0,turn,pitch,'YXZ')
    head.rotation.set(.072*sin(1.23*t),.09*sin(t*2.49),nod-pitch,'ZXY')
    beard.rotation.z=-nod+.089*wind*sin(4.5*t)
    jaw.rotation.z=-.031-.053*chewing
    jaw.position.z=.011*cos(t*9.83)
    tail.rotation.y=.291*sin(t*3.76)+.53*sin(t*17.7)*pulse(t,3.77,.34)
    for(let i=0;i<2;i++){
      const s=i*2-1
      earNodes[i].rotation.x=s*((goat?-.462:.29)-.18*listen+.082*sin(t*2.4+i)+.47*pulse(t+i*.74,3.81,.14))
      earNodes[i].rotation.z=(goat?0:-.22)+.19*sin(t*2.4+i)
    }
    blink(t,goat?3.91:3.35)
  }
}

function rabbit(root,variant,ao){
  const coat=variant?0xaa8565:0xb8aea2,shade=variant?0x75533a:0x807365
  const fur=(x,y,z)=>y<-.042?cream:cos(112*x+67*z+21*y)>.86&&y<.065?shade:coat
  const body=pivot(root,0,.133),g=new Skin(),haunches=new Skin()
  g.x([[-.207,.032,.024,.012],[-.179,.083,.084,.012],[-.144,.119,.102,.023],[-.124,.126,.108,.026],
    [-.059,.129,.099,.024],[.002,.117,.093,.021],[.047,.114,.081,.033],[.079,.093,.074,.037],
    [.133,.048,.057,.061]],fur,21)
  g.ell(-.201,.014,0,.049,.056,.043,pale,.37,0,11)
  // Gradual flecking under the chin blends the pale bib into the coat.
  g.ell(.085,.019,0,.066,.08,.071,(x,y,z)=>x>.129||y<-.026?cream:coat,.421,0,18)
  for(const s of sides){
    haunches.ell(-.103,.109,s*.068,.105,.106,.059,
      (x,y)=>y<.035?shade:coat,-.274,0,20)
    haunches.ell(-.018,.026,s*.075,.092,.025,.029,
      (x,y)=>y>.043&&x<.002?coat:cream,-.055,0,16)
    haunches.ell(.086,.093,s*.044,.028,.085,.029,
      (x,y)=>y<.043?cream:coat,.405,0,14)
    haunches.ell(.119,.021,s*.048,.043,.019,.022,bone,-.123,0,14)
    for(let i=-1;i<2;i++)haunches.ell(.151-.003*i*i,.012,.049*s+.013*i,
      .017,.01,.009,cream,-.1,0,8)
    for(let i=0;i<44;i++){
      const x=.092*cos(2.39*i)-.053,y=.057*sin(2.39*i)
      const z=s*(.1-.009*sin(1.91*i)-Math.max(x,0)*.4)
      segment(g,[x,y,z*.72],[x-.019,y-.017,z*.96],.0014,.00018,i%4?coat:shade,4)
    }
  }
  haunches.build(root).material=pelt();g.build(body).material=pelt()
  const head=pivot(body,.119,.093),h=new Skin(),ears=[]
  h.x([[-.093,.019,.017,.005],[-.076,.055,.057,.018],[-.053,.073,.071,.02],
    [-.026,.082,.078,.016],[.001,.083,.076,.013],[.026,.079,.073,.009],
    [.049,.069,.063,-.001],[.071,.055,.052,-.01],[.089,.04,.041,-.016],[.099,.032,.031,-.018],
    [.111,.012,.014,-.023],[.114,.001,.001,-.023]],(x,y,z)=>{
      const arch=(x-.034)**2+.92*(y-.02)**2
      if(arch<.00041&&Math.abs(z)>.041)return shade
      if(arch<.00072&&y>.025&&Math.abs(z)>.04)return variant?0xc99f77:0xd2c6ad
      const blaze=.006+.003*cos(94*y)+.002*sin(88*x)
      return y<-.043+.012*cos(z*33)||Math.abs(z)<blaze?cream:coat
    },28)
  const muzzle=pivot(head,.106,-.021),nose=new Skin()
  nose.ell(.006,.001,0,.011,.0085,.013,0xb87670,0,0,14,(q,x)=>1+.115*cos(3*q))
  segment(nose,[.016,-.002,0],[.009,-.017,0],.0012,.0008,0x65463e,6)
  for(const s of sides){
    const ear=pivot(head,-.031,.069,.028*s),inside=new Skin()
    // The inner ear is cupped, with pink skin, a buff rim and a dark tip.
    inside.y([[0,.016,.015],[.029,.018,.022],[.067,.018,.029],[.099,.016,.031],
      [.126,.014,.028],[.146,.012,.024,-.003],[.155,.009,.018,-.007],
      [.166,.006,.011,-.012],[.17,.003,.003,-.016],[.171,.001,.001,-.017]],
      (x,y,z,q)=>y>.151?shade:cos(q)>.63?0xbe8c80:cos(q)>.21?cream:coat,22,
      q=>1-.53*Math.max(0,cos(q))**6)
    for(let i=0;i<10;i++){
      const y=.037+i*.0094
      const edge=(.025+.004*sin(i*.46))*(i%2?1:-1)
      segment(inside,[.007,y,edge],[.011,y+.019,edge*.93],.00071,.00007,bone,4)
    }
    inside.build(ear).material=pelt();ears.push(ear)
    nose.ell(-.021,-.011,s*.015,.031,.021,.025,cream,-.119,0,18)
    segment(nose,[.009,-.017,0],[.004,-.019,s*.014],.00097,.00056,shade,5)
    nose.ell(.014,.001,.006*s,.002,.0017,.003,0x56322c,.23,0,8)
    for(let j=0;j<11;j++)segment(nose,[-.013-.001*j,-.006+.005*cos(3*j),.033*s],
      [.011-.009*j,-.025+j*.006,(.094+.019*cos(3.1*j))*s],.00053,.00011,bone,3)
    // A soft change of coat colour above the eye is painted into the
    // skull below. Only the fine whisker roots rise above the cheeks.
    for(let j=0;j<7;j++){
      const x=-.019+.003*j,y=-.009+.005*cos(4.1*j)
      nose.ell(x,y,s*.039,.0015,.0013,.0014,shade,0,0,5)
    }
  }
  nose.build(muzzle).material=pelt();h.build(head).material=pelt()
  head.name='Head'
  const blink=eyes(head,.037,.024,.064,.0142,0x57372a,'rabbit')
  ao.patch(-.036,0,.257,.158,.59)
  return t=>{
    const u=t%7.93,nibble=pause(u,.47,2.98,.66)+pause(u,5.78,7.43,.64)
    const alert=pause(u,3.04,5.04,.55)
    body.position.y=.133+.003*sin(t*6.24)+.014*alert-.013*nibble
    body.scale.z=1+.024*cos(t*6.24)
    body.rotation.z=.116*alert-.233*nibble
    head.position.y=.093-.022*nibble
    head.rotation.set(.061*sin(t*3.28),.29*sin(t*2.42)+.259*alert,
      -.916*nibble+.074*alert+.058*sin(t*5.13),'YXZ')
    muzzle.position.y=-.022+.0036*sin(t*21.17+.29*cos(t*7.54))
    muzzle.position.x=.106+.0023*cos(t*21.17)
    for(let j=0;j<2;j++){
      ears[j].rotation.set((j*2-1)*(.21+.3*pulse(t+.67*j,2.5,.153)),
        -.44+.43*cos(t*2.514+.71*j),.34-.27*alert+.58*nibble+.19*sin(3.7*t+j),'ZXY')
    }
    blink(t,4.17)
  }
}

export function animal(parent,kind,x,z,yaw=0,scale=1,phase=0){
  const root=pivot(parent,x,0,z,yaw)
  root.name=kind
  root.scale.setScalar(scale*(kind==='rooster'?1.13:1))
  const ao=contact(root),variant=sin(phase*2.67+.15)<0
  let move
  if(kind==='goat'||kind==='pig')move=pasture(root,kind==='goat',variant,ao)
  else if(kind==='rabbit')move=rabbit(root,variant,ao)
  else if(kind==='hen'||kind==='rooster'||kind==='goose')move=bird(root,kind,variant,ao)
  else throw Error('Unknown farm animal '+kind)
  ao.finish()
  const rate=1+.037*sin(phase*1.71)
  const update=(t,wind=1)=>move(t*rate+Math.abs(phase),wind)
  update(0)
  return update
}
