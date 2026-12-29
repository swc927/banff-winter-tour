// Head in local +X, measured from the neck joint. Profile and fine facial
// features use millimetres. The finished geometry is stored in metres.
import * as T from 'three'
import {Skin,pivot,sin,cos,TAU,abs,sqrt,sides,atan2} from './sculpt.js'

const sat=x=>Math.min(1,Math.max(0,x))
const mix=(a,b,q)=>a+q*(b-a)
const smooth=x=>(x=sat(x),x*x*(3-2*x))
const gauss=x=>Math.exp(-x*x)
const spot=(x,y,w,h)=>gauss(x/w)*gauss(y/h)
const tint=(base,to,q)=>base.lerp(to,sat(q))

// Chin, jaw, cheek, temple and forehead. The three dimensions after height
// are anterior extent, posterior extent and half breadth.
const profile=[
  [14,63,48,6],[16,78,16,22],[20,84,-7,29],[26,89,-22,39],
  [34,90,-32,48],[42,89,-44,56],[48,88,-51,59],[57,91,-65,62],
  [69,92,-77,65],[83,91,-84,68],[97,90,-90,71],[108,89,-95,73],
  [116,89,-99,72],[126,90,-101,71],[138,92,-103,72],
  [149,92,-103,74],[163,89,-102,75],[179,84,-96,73],
  [193,78,-87,68],[215,57,-71,55],[231,19,-42,31],[238,-8,-11,2]
]
function section(height,older){
  let k=0
  while(height>profile[k+1][0]&&k<profile.length-2)k++
  const a=profile[k],b=profile[k+1],u=sat((height-a[0])/(b[0]-a[0]))
  const result=[a[1],a[2],a[3]]
  for(let i=1;i<4;i++){
    const p=profile[Math.max(0,k-1)],q=profile[Math.min(profile.length-1,k+2)]
    const m=(b[i]-p[i])/(b[0]-p[0]),n=(q[i]-a[i])/(q[0]-a[0])
    result[i-1]=mix(a[i],b[i],smooth(u))+(b[0]-a[0])*u*(1-u)*(m*(1-u)-n*u)
  }
  if(!older){
    result[0]-=3.2*gauss((height-30)/32)
    result[2]-=6.7*gauss((height-48)/29)+1.4
  }
  return result
}
const feature=(y,z,older)=>{
  const d=abs(z),a=d-32,b=y-123
  const bridge=older?1:.8
  // The orbital planes turn inward at the nasal root. The eye mounds are
  // continuous with the lids, including the fold just below each brow.
  let x=3.4*spot(d-39,y-101,23,13)+2*spot(d-31,y-85,18,15)
  x+=5.2*spot(a,y-140,23,7)-8.8*spot(a,b,19,12)
  const t=a/15
  const line=b-.85*t
  const span=Math.sqrt(Math.max(0,1-t*t))
  const top=5.2*span-.64*t,lower=-4.0*span-.38*t
  x+=5.7*spot(a,line,13.5,7.2)
  x+=(1.45*gauss((line-top)/2)+1.07*gauss((line-lower)/1.8)-1.14*gauss((line-top-2.5)/1.3))*span
  x-=(older?2.05:1.18)*spot(a,line+9,17,3)
  x-=3.9*spot(d-59,y-130,13,17)
  // Dorsum, alar wings, columella, nostril undercut and philtrum.
  x+=bridge*(11.5*spot(z,y-112,8.1,24)+8.2*spot(z,y-97,8.2,13))
  x+=bridge*(15.5*spot(z,y-91,10.2,8.2)+11.3*spot(d-10,y-87,6.5,6.1))
  x+=4*spot(z,y-83,3,6)-3.1*spot(d-7.2,y-83.3,3.9,2.2)
  x+=1.6*spot(d-3.5,y-76,1.8,5.2)-.85*spot(z,y-75,2,6.3)
  // Upper and lower lip rolls and the slight rise of the mouth corners.
  const lip=y-61+.91*gauss(z/4)-.64*gauss((d-6)/4)-1.55*(d/23)**2-.035*z
  const width=1-smooth((d-14)/11)
  x+=width*(4*gauss((lip-2.61)/3.48)+4.5*gauss((lip+3.6)/3.9)-2.23*gauss(lip/1.38))
  x-=1.85*spot(d-24,y-62,4.5,3.9)+1.27*spot(d,y-48,19,3.8)
  x+=3.14*spot(d-26,y-68,24,32)
  x-=(older?2.05:.81)*spot(d-17-(86-y)*.43,y-73,3,17)
  x+=2.16*spot(z,y-31,21,8)
  return x
}

function skinSurface(older,portrait){
  const skin=new Skin(),rows=[]
  for(let y=14;y<=225;y+=y<29?2:y<48?3:y<101?1.42:y<145?1.68:5)rows.push([y,1,1])
  rows.push([234,1,1],[238,1,1])
  const count=108
  skin.y(rows,0xffffff,count)
  // bindSkins skips geometry generation when this is loaded from a bake.
  if(skin.p.length){
    const base=new T.Color(older?0xd69875:0xecad8e)
    const blush=new T.Color(older?0xb55a4b:0xd17161)
    const shade=new T.Color(older?0x7f4836:0xa66152)
    const hair=new T.Color(older?0x503b31:0x55321e)
    const temp=new T.Color()
    for(let j=0;j<rows.length;j++){
      const y=rows[j][0],[front,back,width]=section(y,older)
      for(let k=0;k<count;k++){
        const u=TAU*k/count,angle=u-.59*sin(u),c=cos(angle)
        const z=-width*sin(angle),d=abs(z),i=(j*count+k)*3
        const arc=c>0?c*(1+.274*(1-c*c)):c
        const frontal=smooth(c*2.1)
        const x=mix(back,front,.5+.5*arc)+frontal*feature(y,z,older)
        skin.p[i]=x*.001;skin.p[i+1]=y*.001;skin.p[i+2]=z*.001
        temp.copy(base)
        const blushMask=.44*spot(d-42,y-99,19,14)+.41*spot(z,y-90,16,10)
        tint(temp,blush,frontal*blushMask)
        tint(temp,shade,frontal*(.21*spot(d-29,y-117,20,9)+.45*spot(z,y-80,16,5)))
        tint(temp,hair,smooth((-x-17)/32)*smooth((y-71)/25))
        if(older){
          const beard=1-smooth((y-40-.015*d*d-2.7*sin(z*.19))/17)
          tint(temp,hair,.88*beard*(1-smooth((-x-2)/20)))
        }
        const occlusion=1-.32*gauss((y-158)/17)-.41*(1-smooth((y-11)/29))-.13*spot(d-34,y-128,24,9)
        temp.multiplyScalar(occlusion).toArray(skin.c,i)
      }
    }
  }
  const face=skin.build(portrait)
  const controls={value:new T.Vector4(1,0,0,0)}
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  face.material=mat
  mat.onBeforeCompile=shader=>{
    shader.uniforms.age={value:older?1:0}
    shader.uniforms.expression=controls
    shader.vertexShader='varying vec3 faceLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      faceLocal=position*1000.;
      // A quiet exhale opens the jaw, leaving the upper lip in place.
      transformed.y-=.0016*expression.w*(1.-smoothstep(49.,63.,faceLocal.y));
    `)
    shader.vertexShader='uniform vec4 expression;\n'+shader.vertexShader
    shader.fragmentShader=`
      varying vec3 faceLocal;
      uniform vec4 expression;
      uniform float age;
      float grain(vec2 uv) {
        vec3 p=fract(vec3(uv.xyx)*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float bell(float x){return exp(-x*x);}
      float spot(vec2 v){return exp(-dot(v,v));}
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float x=faceLocal.x, y=faceLocal.y, z=faceLocal.z;
      float d=abs(z), s=sign(z);
      vec2 uv=faceLocal.zy+faceLocal.x*vec2(.29,-.44);
      float aa=clamp(fwidth(z)+fwidth(y),.07,10.);
      float pore=grain(floor(uv*3.4));
      float mid=grain(floor(uv*.85));
      float fleck=grain(floor(uv*.52));
      outgoingLight*=1.+(.115*(pore-.5)+.081*(mid-.5))/(1.+aa);
      outgoingLight*=1.-.26*step(.95,fleck)*spot((fract(uv*.52)-.5)*3.65)*spot(vec2((d-31.)/36.,(y-101.)/14.));
      if(x>24.){
        vec3 lit=outgoingLight;
        // A cold flush spreads below the cheekbones with slight mottling.
        float flush=spot(vec2((d-37.)/23.,(y-98.)/14.))+.62*spot(vec2(z/12.,(y-91.)/8.));
        lit*=mix(vec3(1.),vec3(1.19,.878,.88),flush*(.73+.32*mid));
        lit+=vec3(.049,.027,.017)*(.22+.78*flush)*(.8+.32*mid);
        float browShade=spot(vec2((d-28.)/29.,(y-131.)/10.));
        lit*=1.-.18*browShade;
        lit*=1.-.14*spot(vec2((d-10.)/10.,(y-82.)/4.));
        lit+=vec3(.066,.052,.046)*spot(vec2(z/5.2,(y-94.)/4.2));
        vec3 reflected=vec3(.29,.36,.42)*(.33+.68*max(0.,normal.y));
        // Soft cold-sky fill, warmer thin skin around the nose.
        lit+=.018*vec3(1.,.42,.31)*spot(vec2(z/20.,(y-92.)/16.));
        float nostril=spot(vec2((d-7.7)/3.2,(y-83.3-.18*(d-7.))/1.64));
        lit*=1.-.9*nostril;
        float fold=d-17.-(86.-y)*.43;
        lit*=1.-(.077+.12*age)*spot(vec2(fold/1.19,(y-73.)/14.));
        float mouth=y-61.+.91*bell(z/4.)-.64*bell((d-6.)/4.)-1.55*pow(d/23.,2.)-.035*z;
        float lip=1.-smoothstep(16.,25.,d);
        float upper=bell((mouth-2.3)/3.1);
        float lower=bell((mouth+3.1)/3.25);
        lit*=mix(vec3(1.),vec3(.87,.45,.52),lip*(upper+.68*lower));
        lit*=1.-.84*lip*bell(mouth/(.66+expression.w*.73+.11*aa));
        lit+=.055*reflected*lip*bell((mouth+2.85)/.8);
        vec2 q=vec2(d-32.,y-123.);
        float t=q.x/15.;
        float lidY=q.y-.85*t;
        float width=sqrt(max(0.,1.-t*t));
        float top=mix(-2.15,5.03,expression.x)*width*width-.53*t;
        float base=mix(-2.15,-4.21,expression.x)*width*width-.32*t;
        float tear=1.-smoothstep(13.8,15.6,abs(q.x));
        float fuzz=clamp(.48*aa,.22,1.2);
        float white=tear*(1.-smoothstep(top-fuzz,top+fuzz,lidY))
          *smoothstep(base-fuzz,base+fuzz,lidY)*smoothstep(0.,.32,expression.x);
        vec2 irisCoord=vec2(q.x-s*expression.y,q.y-expression.z);
        float r=length(irisCoord);
        float streak=grain(vec2(floor(atan(irisCoord.y,irisCoord.x+.0001)*32.),floor(r*.72)));
        vec3 hue=mix(vec3(.167,.102,.046),vec3(.072,.121,.103),age);
        vec3 iris=hue*(.7+.77*streak)*(1.-.75*smoothstep(4.55,5.7,r));
        iris=mix(vec3(.009,.007,.006),iris,smoothstep(2.1,2.84,r));
        vec3 sclera=vec3(.495,.468,.434)*(1.-.64*min(1.,t*t));
        vec3 eye=mix(iris,sclera,smoothstep(5.85-fuzz,5.85+fuzz,r));
        eye*=.46+.54*smoothstep(0.,4.8,top-lidY);
        eye*=clamp(dot(lit,vec3(.9,1.,.82)),.26,1.1);
        eye+=vec3(.82,.88,.95)*spot((irisCoord-vec2(s*1.83,2.06))/1.04);
        eye+=vec3(.32,.35,.4)*spot((irisCoord-vec2(s*2.96,1.75))/.49);
        lit=mix(lit,eye,white);
        lit*=1.-.86*tear*bell((lidY-top)/(.76+.09*aa));
        lit*=1.-.34*tear*bell((lidY-base)/(.59+.087*aa));
        lit*=1.-.15*tear*bell((lidY-top-1.14)/1.4);
        lit*=1.-.27*tear*bell((lidY-top-2.85)/1.04);
        lit+=.064*reflected*tear*bell((lidY-base+.45)/.52);
        lit*=1.-(.09+.19*age)*spot(vec2(q.x/14.,(lidY-base+5.8)/1.31));
        // Short tapered brow fibres and fine lines radiating from the temples.
        float brow=y-139.6-.51*expression.w-.52*expression.x-3.85*bell((d-37.)/17.)+.27*max(0.,d-42.);
        float hairs=sin(4.7*d-brow*(.44+.04*d)+2.3*mid);
        float browMask=bell((d-32.)/21.)*bell((brow+.52*hairs)/(2.67+age*.61));
        lit*=1.-.94*min(1.,browMask*(1.27+.42*mid+.12*hairs));
        float wrinkle=sin(q.y*1.8-.53*q.x+.39*mid);
        lit*=1.-.17*age*spot(vec2((d-53.)/6.,q.y/6.))*wrinkle;
        float beard=1.-smoothstep(37.,54.,y-.017*d*d-3.5*sin(z*.2));
        float whisker=spot(vec2((d-13.)/15.3,(y-69.+.011*d*d)/5.82));
        float stubble=age*max(beard,1.-smoothstep(.14,.54,1.-whisker));
        lit=mix(lit,lit*vec3(.19,.13,.087),age*min(1.,whisker*1.54));
        lit*=1.+stubble*(.31*sin(5.2*z+.42*y+.85*mid)+.49*(pore-.5))/(1.+aa);
        outgoingLight=lit;
      }
      #include <opaque_fragment>
    `)
  }
  return controls.value
}

// The same wrapped stitch lighting follows hats and wool parkas through motion.
export const textile=new T.MeshLambertMaterial({vertexColors:true})
textile.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 fibre;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    fibre=position*1000.;
  `)
  shader.fragmentShader='varying vec3 fibre;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 yarn=vec2(fibre.x*.84+fibre.z,fibre.y+.21*fibre.z);
    vec3 n=fract(floor(fibre*2.1)*.1031);
    n+=dot(n,n.yzx+33.33);
    float speck=fract((n.x+n.y)*n.z);
    float row=sin(yarn.y*3.4);
    float strand=sin(yarn.x*3.6+abs(row)*1.96)*row;
    // Filter both the tight stitch and the wider cables independently.
    float footprint=length(fwidth(yarn));
    float nearView=1.-smoothstep(.46,3.1,footprint);
    float thread=sin(.86*yarn.x+1.24*abs(sin(yarn.y*.63)));
    float fold=sin(fibre.y*.113+.38*sin(fibre.y*.14)+fibre.x*.016+.011*fibre.z);
    float close=1.-smoothstep(1.4,6.2,footprint);
    vec3 tuft=fract(floor(fibre*.68)*.1031);
    tuft+=dot(tuft,tuft.yzx+33.33);
    float knot=fract((tuft.x+tuft.y)*tuft.z)-.5;
    float edge=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),3.);
    outgoingLight*=1.+(.35*(speck-.5)+.28*strand)*nearView;
    outgoingLight*=1.+(.17*thread+.38*knot+.054*fold)*close;
    outgoingLight+=vec3(.79,.89,1.)*(.004+.069*edge);
    #include <opaque_fragment>
  `)
}

function beard(s){
  const fibres=[0x483326,0x39271e,0x75584b,0x52392c,0x8c765d,0x36251d,0x675347,0x5a4331]
  for(let k=0;k<245;k++){
    const u=k*2.39996323,a=1.22*sin(u)
    const y=25+(.5+.5*cos(k*12.317))*(18+26*a*a)
    const [fore,back,r]=section(y,true)
    const z=r*sin(a),c=cos(a)
    const x=mix(back,fore,.5+.5*c*(1+.274*(1-c*c)))+feature(y,z,true)*smooth(c*2.1)
    const l=5+3*cos(k*17.2)+5*gauss(y/35)
    s.rod([(x-.42)*.001,y*.001,z*.001],
      [(x+1.1+1.53*sin(k))*.001,(y-l)*.001,(z+1.81*sin(2*a)+.73*cos(k))*.001],.00096,
      fibres[k%8],.0001,3)
  }
  for(const side of sides)for(let j=0;j<56;j++){
    const d=.38+j*.417,y=71.4-.01*d*d+1.76*sin(j*4.7)
    const [front,back,width]=section(y,true),c=sqrt(1-(d/width)**2)
    const x=mix(back,front,.5+.5*c*(1+.274*(1-c*c)))+feature(y,d,true)
    s.rod([.001*(x+.48),.001*y,d*side*.001],
      [.001*(x+1.86+.89*sin(j*3)),.001*(y-6.1+sin(j)*1.71),side*(d+2.3+.131*d)*.001],.00083,
      fibres[j%8],.00012,3)
  }
}

function ear(s,side,skin,hair){
  s.ell(-.006,.103,.071*side,.015,.031,.011,skin,-.12,0,14)
  s.ell(-.009,.109,.08*side,.011,.019,.004,0xa45646,-.15,0,12)
  s.ell(-.003,.102,.084*side,.006,.009,.002,0x7a4238,-.15,0,10)
  s.ell(.001,.101,.082*side,.005,.008,.004,skin)
  let last
  for(let k=0;k<=13;k++){
    const a=-1.4+4.96*k/13
    const p=[-.007-.011*sin(a),.107+.024*cos(a),(.081+.003*cos(a))*side]
    if(last)s.rod(last,p,.0027,skin,.0027,6)
    last=p
  }
  s.rod([-.009,.118,.084*side],[-.004,.112,.086*side],.0028,skin,.0023)
  s.rod([-.004,.112,.086*side],[-.006,.095,.086*side],.0023,skin,.001)
  s.ell(.002,.135,.068*side,.022,.028,.006,hair,.18)
  for(let j=0;j<22;j++){
    const u=j/21
    s.rod([.023-.027*u,.158,.072*side],[.019-.015*u,.123-.009*sin(j*.63),(.071+.003*u)*side],.0014,hair,.0002,4)
  }
}

function hat(s,older){
  const top=s.p.length
  const wool=older?0x554331:0xc66027, rib=older?0x6b5843:0xda7736
  s.y([[.152,.109,.085,-.007],[.174,.113,.092,-.011],[.194,.11,.091,-.013],
    [.218,.106,.088,-.017],[.246,.092,.079,-.027],[.259,.077,.071,-.034],
    [.274,.056,.058,-.043],[.283,.029,.034,-.049],[.285,.0001,.0001,-.047]],wool,64,
    (a,l)=>1+.019*sin(a*8+l*19)+.01*sin(a*17-l*44))
  s.y([[.155,.089,.074,-.007],[.15,.109,.085,-.007],[.153,.116,.095,-.011],[.158,.118,.096,-.011],
    [.178,.117,.096,-.011],[.189,.115,.094,-.011],[.191,.111,.091,-.011]],rib,76,
    a=>1+.005*cos(38*a))
  for(let k=0;k<94;k++){
    const a=TAU*k/94
    s.rod([-.011+.117*cos(a),.154,.096*sin(a)],[-.011+.115*cos(a),.189,.094*sin(a)],
      .002,wool,.00186,5)
  }
  // Turned edge with gathered ribbing, sloped down over the ears.
  for(let i=top;i<s.p.length;i+=3){
    const x=s.p[i],y=s.p[i+1],z=s.p[i+2]
    if(y<.149)continue
    const q=atan2(z,x+.011)
    const cuff=smooth((.24-y)/.05)
    s.p[i+1]+=cuff*(.017*cos(q)-.013+.002*sin(3*q))
    s.p[i]+=.0019*cos(q)*sin(7*q+8*y)*cuff
    s.p[i+2]=z*.962+.0021*sin(q)*sin(7*q+8*y)*cuff
  }
  if(!older){
    s.ell(-.046,.282,0,.029,.03,.031,rib,0,0,16,a=>1+.083*sin(a*7))
    for(let k=0;k<44;k++){
      const y=k/22-1,r=sqrt(1-y*y),q=k*2.399963
      s.rod([-.046,.282,0],[-.046+.034*r*cos(q),.282+.034*y,.034*r*sin(q)],.006,wool,.002,4)
    }
  }
}

export function portrait(parent,older){
  const head=pivot(parent,.042,.559,0)
  head.name=older?'Carrier head':'Feeder head'
  const controls=skinSurface(older,head)
  const hair=older?0x463327:0x573323,skin=older?0xc48665:0xd99372
  const trim=new Skin()
  trim.ell(.002,.041,0,.059,.086,.056,skin,0,0,16)
  trim.ell(-.059,.129,0,.051,.078,.071,hair,.23,0,18)
  for(const side of sides){
    // Loose stepped hairline under the turned brim. Sideburns taper in
    // front of the ear and individual locks are offset along the temple.
    trim.ell(-.011,.151,.067*side,.052,.025,.013,hair,.14,0,16)
    trim.ell(.017,.134,.066*side,.016,.026,.007,hair,-.09,0,10)
    for(let j=0;j<26;j++){
      const x=.047-.00135*j,z=side*(.072-.007*cos(j*.092))
      trim.rod([x,.159,z],[x-.014,.145-.019*(j/26)+.004*sin(j*.58),z+.004*side],.00137,
        j%4===0?(older?0x816b5b:0x834621):hair,.00012,4)
    }
    ear(trim,side,skin,hair)
    for(let i=0;i<16;i++){
      const u=i/15,x=-.026-u*.048
      trim.rod([x,.143,side*(.074-.025*u)], [x-.018,.088+.009*sin(i*7),side*(.064-.031*u)],
        .003,i%3?hair:0x764d35,.00038,4)
    }
  }
  if(older)beard(trim)
  hat(trim,older)
  trim.build(head).material=textile
  const lock=pivot(head,older?.028:-.069,older?.146:.11,older?.067:.049)
  const strands=new Skin()
  if(!older){
    // Interleaved locks cross at regular intervals down the braid.
    for(let j=0;j<3;j++)for(let i=0;i<13;i++){
      const t=i/12,a=j*TAU/3+7.3*t
      strands.ell(-.067*t+.01*cos(a),-.152*t,.046*t+.011*sin(a),
        .014-.006*t,.018-.006*t,.012-.005*t,
        [0x64321c,0x482419,0x834625][j],-.37,.36*cos(a),8)
    }
    strands.ell(-.063,-.144,.044,.017,.007,.016,0x292124)
  }
  for(let i=0;i<11;i++){
    const x=.002*i
    strands.rod([x,.001,0],[x-.009,-.023-.016*sin(i*.31),.006+.003*sin(i)],
      .00076,hair,.0001,4)
  }
  strands.build(lock).material=textile

  function expression(time,wind,glance,lower){
    const t=time+(older?0:1.71)
    const q=(t+.17*sin(.84*t))%16.36
    let closed=0
    for(const at of [1.29,5.87,6.18,10.15,14.44]){
      const h=q-at
      closed=Math.max(closed,smooth((h+.068)/.068)*smooth((.132-h)/.12))
    }
    const glanceTime=t+.064*sin(t*2.71)
    const k=glanceTime*1.28,j=Math.floor(k)
    const gaze=.88*mix(sin(j*3.87),sin((j+1)*3.87),smooth((k-j)*13))+.081*sin(t*5.3)
    const exhale=sin(t*1.74+.27*sin(t*3.6))
    controls.set((1-closed)*(.982-.06*wind-.086*lower),gaze+glance*1.6,
      .12-.65*lower+.24*sin(t*1.52),.42+.29*exhale+.07*sin(t*4.1))
    lock.rotation.set(.054*sin(t*2.7)+.035*wind,.072*sin(t*3.2),.073*wind*sin(2.19*t+.63))
  }
  return {head,expression}
}
