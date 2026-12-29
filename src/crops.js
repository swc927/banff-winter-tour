// Kitchen garden. Individual plants share their geometry across both valleys.
// Metres in greenhouse coordinates, plants rooted at local y=0.
import * as T from 'three'
import {randomSource} from './elevation.js'

const {sin,cos,PI}=Math,tau=2*PI
const sides=[-1,1]
const leafGreen=0x397329,stalk=0x60813a,twig=0x626720
const fruit=-1,stem=0,broad=1,frost=2
const color=new T.Color()

// A small periodic grain map gives wax, veins and fruit skin relief at close
// range. Sampling in the leaf's own UV frame keeps the grain attached in wind.
let cuticle
function leafGrain(){
  if(cuticle)return cuticle
  const rand=randomSource(33701),data=new Uint8Array(128*128)
  for(let i=0;i<data.length;i++)data[i]=rand()*256
  cuticle=new T.DataTexture(data,128,128,T.RedFormat)
  cuticle.wrapS=cuticle.wrapT=T.RepeatWrapping
  cuticle.generateMipmaps=true
  cuticle.magFilter=T.LinearFilter
  cuticle.minFilter=T.LinearMipmapLinearFilter
  cuticle.needsUpdate=true
  return cuticle
}
function gardenFinish(){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.71})
  m.onBeforeCompile=s=>{
    s.uniforms.cuticle={value:leafGrain()}
    s.vertexShader='attribute vec3 vein; varying vec3 blade;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      blade=vein;
    `)
    s.fragmentShader='uniform sampler2D cuticle; varying vec3 blade;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float u=abs(blade.x),t=blade.y;
      vec2 st=vec2(blade.x,t*1.83);
      float wax=texture2D(cuticle,st*1.17).r-.5;
      float pore=texture2D(cuticle,st*.27).r-.5;
      float blot=texture2D(cuticle,st*.061).r-.5;
      float relief=.009*wax+.018*pore;
      if(blade.z>.5){
        // The two halves of each leaf have offset, tapering lateral veins.
        float px=max(.002,fwidth(u));
        float v=t*6.4-u*(1.47-.65*u)-.25*blade.x+.065*blot+.045*sin(17.*t+3.*blade.x);
        float aa=max(.006,fwidth(v));
        float fade=1.-smoothstep(.13,.64,aa);
        float width=.036*(1.-.87*t);
        float centre=1.-smoothstep(width*.36,width+px,u);
        float side=1.-smoothstep(.004,.037+aa*.59,abs(fract(v)-.5));
        float network=abs(fract(4.5*u-1.64*abs(fract(v)-.5)+.38*pore+.19*blot)-.5);
        float vein=.53*centre*(1.-.7*t)+(.37*side*(1.-u)+.07*(1.-smoothstep(.015,.088,network)))*fade;
        float edge=smoothstep(.77,1.,u+.092*pore+.063*blot);
        float fold=cos(6.283*v)*fade;
        vec3 pigment=diffuseColor.rgb;
        vec3 sap=pigment.r>pigment.g*1.23?vec3(.76,.44,.53):vec3(.51,.64,.24);
        diffuseColor.rgb=mix(pigment,sap,saturate(vein*.71));
        diffuseColor.rgb*=vec3(1.+.23*blot,.97+.13*blot,.94-.18*blot)*
          (1.+.088*fold+.14*pore+.072*wax+.12*edge);
        float dry=smoothstep(.16,.44,blot+.56*pore+.08*wax)*edge;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.165,.039),dry*.49);
        relief+=.097*vein+.023*fold+.036*blot;
        if(blade.z>1.5){
          float rime=smoothstep(.82,1.02,u+.16*blot+.15*pore+.12*wax+.08*sin(v*3.));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.75,.84),rime*(.42+.32*wax));
        }
      }else if(blade.z<-.5){
        diffuseColor.rgb*=1.+.075*blot+.052*wax+.051*pore;
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(blade.z<-.5)roughnessFactor=.39+.055*sin(blade.y*6.28)+.115*blot+.076*wax;
      if(blade.z>.5)roughnessFactor=.61+.15*pore+.095*blot;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 tx=normalize(dFdx(-vViewPosition)+vec3(.0000001));
      vec3 ty=normalize(dFdy(-vViewPosition)+vec3(.0000001));
      normal=normalize(normal-2.5*(tx*dFdx(relief)+ty*dFdy(relief)));
    `).replace('#include <opaque_fragment>',`
      #if NUM_DIR_LIGHTS > 0
        if(blade.z>.5||abs(blade.z+4.)<.25){
          // Light filters through the thin lamina, especially at its rim.
          vec3 key=directionalLights[0].direction;
          float back=max(0.,dot(-normal,key));
          float scatter=pow(max(0.,dot(normalize(vViewPosition),-key)),4.);
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color*
            vec3(.22,.26,.13)*(.12+back*(.42+.58*scatter))*(.64+.54*abs(blade.x));
        }
      #endif
      #include <opaque_fragment>
    `)
  }
  return m
}

class Plant{
  p=[];c=[];i=[];uv=[]
  constructor(seed,detail=false){this.r=randomSource(seed);this.detail=detail}
  grid(rows,cols,mode,point,closedPoles=false){
    // Resample the same curved surface around a selected plant. A one-row
    // stem uses exact end points, and a closed fruit owns its pole indices.
    if(this.detail&&!closedPoles&&rows>1&&cols>=2){
      const scale=mode===stem?2:4
      rows*=scale;cols*=scale
    }
    const offset=this.p.length/3
    for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
      const t=j/rows,q=k/cols
      const [x,y,z,c,f=1]=point(t,q)
      this.p.push(x,y,z)
      color.setHex(c)
      this.c.push(color.r*f,color.g*f,color.b*f)
      this.uv.push(2*q-1,t,mode)
      if(j&&k){
        const d=offset+j*(cols+1)+k,a=d-cols-2
        if(!closedPoles||j>1)this.i.push(a,a+1,d-1)
        if(!closedPoles||j<rows)this.i.push(a+1,d,d-1)
      }
    }
  }
  stick(a,b,r,c=stalk,s=r,cols=5){
    const h=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const u=h.clone().cross(Math.abs(h.y)<.93?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize()
    const v=h.clone().cross(u)
    this.grid(1,cols,stem,(t,q)=>{
      const p=t?b:a,d=t?s:r,i=d*cos(q*tau),j=d*sin(q*tau)
      return [p[0]+i*u.x+j*v.x,p[1]+i*u.y+j*v.y,p[2]+i*u.z+j*v.z,c]
    })
  }
  // Blade width peaks nearer the petiole on a domed basil leaf. Other
  // blades use a positive cup to turn both edges upwards along the rib.
  leaf([x,y,z],a,l,h,w,c,arch,cup=.25,frill=.15,rows=6,cols=4,mode=broad){
    const b=cos(a),d=sin(a),phase=this.r()*tau,gain=.82+.34*this.r()
    const convex=cup<0,tip=.91+.17*cos(phase),reach=l*(1+.09*sin(phase))
    this.grid(rows,cols,mode,(t,q)=>{
      const u=2*q-1,edge=u*u
      const ripple=sin((rows-.63)*PI*t+phase+2*u)*.72+.28*sin(11*t+phase*2-3*u)
      const width=w*(.006+sin(PI*t**(convex?.798:1.1))**(convex?.62:.83))
      const side=u*width*(1+frill*ripple)+.16*w*t*sin(4*t+phase)
      const fold=cup*width*edge
      const dist=reach*t-.23*fold+width*.09*frill*cos(8*t+u)
      const high=h*t*tip+arch*sin(PI*t)+fold+width*(.069*Math.abs(u)+edge*frill*ripple+.26*u*cos(phase+3*t))
      return [x+dist*b-side*d,y+high,z+dist*d+side*b,c,gain*(.46+.58*t+.07*edge+.079*ripple)]
    })
  }
  // Smooth skin wraps around a slanted axis. Pepper lobes flare out at
  // the base, while tomatoes have shallower ribs near their shoulders.
  bulb([x,y,z],r,h,c,lobes=5,amount=.05,rows=7,n=12){
    if(this.detail){rows*=3;n*=3}
    const p=tau*this.r(),bell=amount>.12,lean=(bell?.19:.066)*h
    const offset=this.p.length/3
    this.grid(rows,n,fruit,(t,q)=>{
      const a=q*tau,g=sin(PI*t),lobe=cos(lobes*a+p+.26*t)
      const s=(t===0||t===1)?0:g**(bell?.44:.93)
      const rib=amount*(bell?.86:.22+.68*t)*lobe
      const w=s*r*(1+rib+.033*sin(a+p))*(bell?.78+.38*t:.952+.096*t)
      const v=h*(-cos(PI*t)-.21*t**10+(bell?.23:.057)*(1-t)**9-(bell?.14:.02)*lobe*g*(1-t))
      const shift=lean*(1-t)
      return [x+w*cos(a)+shift*cos(p),y+v,z+w*sin(a)+shift*sin(p),c,
        (.59+.53*t+.05*cos(3*a+p)+rib)*(1-.29*t**8)]
    },true)
    for(let j=0;j<=rows;j++)this.seams.push([offset+j*(n+1),offset+j*(n+1)+n,j===0||j===rows])
  }
  seams=[]
  geometry(){
    const g=new T.BufferGeometry()
    for(const [name,data] of [['position',this.p],['color',this.c],['vein',this.uv]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,3))
    g.setIndex(this.i)
    g.computeVertexNormals()
    // Preserve separate UVs at the seam without a hard line in highlights.
    const normal=g.attributes.normal,v=new T.Vector3(),n=new T.Vector3()
    for(const [first,last,pole] of this.seams){
      const step=pole?1:last-first
      v.set(0,0,0)
      for(let i=first;i<=last;i+=step)v.add(n.fromBufferAttribute(normal,i))
      v.normalize()
      for(let i=first;i<=last;i+=step)normal.setXYZ(i,v.x,v.y,v.z)
    }
    g.computeBoundingSphere()
    return g
  }
}

// Rounded leaf tips need a whole row of samples along the free margin.
// A curved rib and two rolled margins let the leaf stand or droop naturally.
function fan(p,a,y,reach,rise,width,arch,c,kind){
  const kale=kind==='kale',soft=kind==='lettuce',b=cos(a),d=sin(a)
  const phase=tau*p.r(),spread=.88+.2*p.r(),gain=.82+.3*p.r()
  const belly=(soft?.061:kale?.017:.035)*spread
  const frill=kale?.243:soft?.143:.104
  p.grid(10,6,kale?frost:broad,(t,q)=>{
    const u=q*2-1,edge=u*u,roll=edge*edge
    const v=t*(1-(kale?.23:.174)*edge*t)
    const wave=sin(PI*v),slope=PI*cos(PI*v)
    const dx=reach+belly*slope,dy=rise+arch*slope
    const inv=1/Math.hypot(dx,dy)
    const margin=sin((kale?26:18)*t+phase+u*2.8)+.41*sin(13*t-7*u+phase)
    const flute=sin(9*u+phase+5*t)
    const w=width*spread*(.008+sin(PI*.844*t**(kale?1.44:1.24))**(kale?.84:.64))
    const side=w*u*(1+frill*margin*edge-.08*roll)+.19*width*t*sin(phase+2*t)
    const lift=w*(.39*edge+.24*u*cos(phase+4*t)+frill*(roll*margin+.63*flute*t*t)+.085*Math.abs(u))
    const x=reach*v+belly*wave-dy*inv*lift+.011*edge*t*margin
    const top=y+rise*v+arch*wave+dx*inv*lift
    return [x*b-side*d,top,x*d+side*b,c,
      gain*(.31+.7*t+.102*edge+.055*flute+.057*margin*edge)]
  })
}

// Each overlapping wrapper curves along its own meridian. The crosswise
// arc continues past the crown, leaving loose, overlapping tips on top.
function cabbage(p,red,palette){
  const yaw=p.r()*tau
  for(let i=0;i<7;i++){
    const k=i/6,a=yaw+i*2.4+.28*p.r()
    fan(p,a,.016+k*.024,.256-.087*k,.01+.14*k+.025*p.r(),
      .128-.017*k,.038+.02*p.r(),palette[i<4?0:1],red?'red':'savoy')
  }
  for(let i=0;i<9;i++){
    const k=i/8,a=yaw+2.4*i+.23*p.r(),phase=tau*p.r()
    const radius=(red?.132:.144)-.047*k,height=(red?.109:.1)-.022*k
    const end=1.62+2.12*k+.19*p.r(),gain=.87+.21*p.r()
    const c=palette[i<2?1:i<6?2:3]
    p.grid(8,8,broad,(v,q)=>{
      const u=2*q-1,edge=u*u
      const rim=Math.max(edge,v**5)
      const wave=sin(22*v+phase+3*u)+.57*sin(13*u-6*v+phase)
      const arc=.09+end*v-(.43+.39*k)*edge*v*v+.092*u*v
      const across=u*(.011+.98*sin(PI*.91*v**.89)**.59)*(1+.052*wave)
      const angle=a+.54*v+.14*sin(PI*v+phase)
      const fold=(red?.024:.043)*wave+.132*rim+.16*(1-k)*v**7
      const x=radius*sin(arc)*cos(across)*(1+fold)
      const z=radius*sin(across)*(1+fold)
      const y=.133-height*cos(arc)*cos(across)*(1+fold)+.009*rim*wave
      return [x*cos(angle)-z*sin(angle),y,x*sin(angle)+z*cos(angle),c,
        gain*(.38+.53*v+.18*rim+.06*wave)]
    })
  }
}

function rosette(p,kind){
  const winter=kind==='kale'
  const palette={
    savoy:[0x355e39,0x4d803d,0x81a944,0xb3c96c],
    red:[0x364a49,0x584258,0x79435e,0x993b63],
    lettuce:[0x498826,0x7faf2b,0xaac944,0xd0de70],
    kale:[0x234c40,0x33654d,0x4b8259,0x7c9d57]
  }[kind]
  const neck=winter?.022:.003
  p.stick([0,-.014,0],[0,neck+.094,0],.016,stalk,.011)
  if(kind==='red'||kind==='savoy')return cabbage(p,kind==='red',palette)
  const count=14
  for(let i=0;i<count;i++){
    const a=2.39997*i+.32*p.r(),t=i/(count-1),outer=1-t
    const y=neck+t*.087,c=palette[t<.23?0:t<.55?1:t<.83?2:3]
    const reach=(winter?.269:.241)*outer**(winter?1.05:.8)+.015
    const rise=.014+(winter?.288:.164)*sin(t*2.57)+.034*p.r()
    const width=(winter?.124:.129)*(1-.62*t*t)
    fan(p,a,y,reach,rise,width,.057*outer+.013*p.r(),c,kind)
  }
}

function tomato(p,late){
  const vine=y=>[.039*sin(y*9),y,.025*sin(11*y)]
  const top=late?1.29:1.37
  p.stick([.042,-.016,0],[.042,1.48,0],.014,0x966c38,.011,8)
  let node=vine(0)
  for(let i=1;i<=16;i++){
    const next=vine(top*i/16)
    p.stick(node,next,.011-i*.00041,stalk,.011-i*.00042,6)
    if(i%4===2)p.stick(node,[.042,node[1],0],.005,0xbea46b)
    node=next
  }
  for(let i=0;i<9;i++){
    const a=i*2.399+.4*p.r(),b=cos(a),d=sin(a),h=.145+i*.139
    const base=vine(h),reach=.242+.061*p.r()
    const pitch=.217*p.r()-(i?.099:.012)
    // Follow the two stem segments exactly at each leaflet junction.
    const branch=t=>[base[0]+reach*b*t,h+pitch*t+.17*Math.min(t,.54)-.23*Math.max(t-.54,0),base[2]+reach*d*t]
    p.stick(base,branch(.54),.005,stalk,.0038)
    p.stick(branch(.54),branch(1),.0038,stalk,.002)
    for(const s of sides)for(let k=0;k<3;k++)
      p.leaf(branch(.23+.258*k+.035*s),a+s*(1.16-.09*k),.143-.015*k,-.093+.021*k+.037*p.r(),.052-.004*k,
        k===0?0x316433:leafGreen,.034,.083,.34,6,4)
    p.leaf(branch(1),a,.142,-.112,.052,0x538731,.033,.14,.28,6,4)
  }
  for(let j=0;j<5;j++){
    const a=j*2.4+(late?1.7:.12),base=vine(.414+j*.192)
    const truss=[base[0]+.148*cos(a),base[1]-.026,base[2]+.148*sin(a)]
    p.stick(base,truss,.0055,twig,.004)
    // The truss carries short individual pedicels, with younger fruit
    // towards its tip. The plum cultivar has elongated fruit.
    let knot=truss
    for(let k=0;k<5;k++){
      const b=a+2.48*k,r=(.058-k*.005)*(.92+.14*p.r()),h=r*(late?1.31:.88)
      const radius=r*(late?.84:1)
      const next=[truss[0]+.012*k*cos(a),truss[1]-.056*k,truss[2]+.012*k*sin(a)]
      if(k)p.stick(knot,next,.0041-.00034*k,twig,.0037-.00034*k,4)
      knot=next
      const tip=[knot[0]+.071*cos(b),knot[1]-.028-.024*p.r(),knot[2]+.071*sin(b)]
      const loc=[tip[0],tip[1]-.807*h,tip[2]]
      p.stick(knot,tip,.0037,stalk,.003,4)
      const stage=j+.29*k+.79*p.r()+(late?.55:0)
      const c=stage<3.22?(k%2?0xc8290e:0xe0431c):stage<4.35?0xec8517:0x95af3b
      p.bulb(loc,radius,h,c,5,late?.034:.073,7,12)
      for(let i=0;i<5;i++)p.leaf(tip,b+1.257*i,radius*.77,-h*.068,.008,0x426324,.009,.15,0,2,2,stem)
    }
  }
}
function pepper(p,gold){
  p.stick([0,-.017,0],[0,.495,0],.013,stalk,.007)
  for(let i=0;i<6;i++){
    const a=i*2.39+.3*p.r(),h=.226+i*.075+.042*p.r(),r=.186-.012*i+.032*p.r()
    const node=[r*cos(a),h+.117,r*sin(a)]
    p.stick([0,h*.7,0],node,.006,stalk,.004)
    const c=i>=4?0x3e7d26:i===3?0xe88419:gold?0xeab723:0xd52d14
    const length=.072+.027*p.r()
    p.bulb([node[0],node[1]-.039-.8*length,node[2]],.052+.017*p.r(),length,c,4,.173,9,16)
    p.stick(node,[node[0],node[1]-.042,node[2]],.007,twig,.017)
    for(let k=0;k<5;k++)p.leaf([node[0],node[1]-.034,node[2]],a+k*1.257,.037,-.004,.012,0x446721,.008,.04,.08,2,2,stem)
    for(const s of sides){
      const angle=a+.82*s
      const tip=[node[0]+.059*cos(angle),node[1]+.146,node[2]+.059*sin(angle)]
      p.stick(node,tip,.004,stalk,.002)
      p.leaf(node,angle,.174,-.119,.052,0x347026,.047,-.109,.054)
      p.leaf(tip,angle-.55*s,.163,-.015-.077*p.r(),.049,0x47792e,.041,-.12,.058)
      p.leaf(tip,angle+1.28*s,.129,.064*p.r(),.043,0x598b2d,.036,-.154,.047)
    }
  }
}

function carrot(p){
  // A low, matte orange shoulder, pinched where the shoots emerge.
  const widths=[.024,.037,.036,.025,.004],levels=[-.063,-.005,.012,.022,.018]
  p.grid(4,10,stem,(t,q)=>{
    const i=Math.min(3,Math.floor(4*t)),f=t*4-i
    const a=tau*q,r=(widths[i]*(1-f)+widths[i+1]*f)*(1+.04*sin(4*a))
    return [r*cos(a),levels[i]*(1-f)+levels[i+1]*f,r*sin(a),
      t<.8?0xd46f1b:0x9a7621,.64+.35*t+.058*sin(3*a)]
  })
  for(let i=0;i<6;i++){
    const a=2.4*i+.32*p.r(),l=.162-.023*i+.028*p.r(),h=.143+.033*i+.039*p.r()
    const elbow=[l*.29*cos(a),.017+h*.61,l*.29*sin(a)]
    const tip=[l*cos(a),.017+h,l*sin(a)]
    p.stick([0,.014,0],elbow,.0039,0x799532,.0024,3)
    p.stick(elbow,tip,.0024,0x799532,.0009,3)
    const tone=[0x467528,0x3f772d,0x589431][i%3]
    for(const sign of sides)for(let k=0;k<5;k++){
      const v=.054+.203*k+.048*sign
      const start=elbow.map((e,j)=>e+v*(tip[j]-e))
      const angle=a+sign*(1.18-.13*k),b=cos(angle),d=sin(angle)
      const len=(.084-.011*k)*(.94+.12*p.r())
      // Alternate broad and narrow stations to cut deep notches in
      // opposite sides of a pinna, keeping each frond to a single strip.
      p.grid(5,1,stem,(u,q)=>{
        const z=(2*q-1)*len*[.022,.183,.065,.208,.083,.003][Math.round(u*5)]
        const dist=len*u+z*.37
        return [start[0]+b*dist-d*z,start[1]+len*(.29*u+.22*sin(PI*u))+.39*z*sign,
          start[2]+d*dist+b*z,tone,.7+.49*u+.12*q]
      })
    }
    p.leaf(tip,a,.035,.027,.013,0x78a43a,.005,.093,.35,3,1,stem)
  }
}

function basil(p){
  for(let i=0;i<4;i++){
    const a=i*2.4,h=.186+.094*p.r(),r=.067+.036*p.r()
    const axis=t=>[r*t*cos(a),h*t,r*t*sin(a)]
    p.stick(axis(0),axis(1),.004,stalk,.0026)
    // Opposite leaves rotate a quarter turn at every node. New growth
    // at the top is paler and more upright than older convex blades.
    for(let k=0;k<4;k++)for(const s of sides){
      const angle=a+k*PI/2+s*PI/2+.37*p.r()
      p.leaf(axis(.32+.225*k),angle,.117-.015*k,-.064+.034*k+.015*p.r(),
        .049-.006*k,[0x2e6934,0x3f7d2e,0x548d31,0x8fb83a][k],
        .037-.004*k,-.31,.081,4,4)
    }
  }
}

const growers={
  tomato:p=>tomato(p,false),plum:p=>tomato(p,true),
  pepper:p=>pepper(p,false),gold:p=>pepper(p,true),
  savoy:p=>rosette(p,'savoy'),red:p=>rosette(p,'red'),
  lettuce:p=>rosette(p,'lettuce'),kale:p=>rosette(p,'kale'),carrot,basil
}
let stock
function nursery(){
  const material=gardenFinish()
  return Object.entries(growers).map(([name,grow],i)=>{
    const plant=new Plant(434+37*i)
    grow(plant)
    const radius=name==='carrot'?.082:name==='basil'?.104:.143
    plant.grid(3,12,stem,(t,q)=>{
      const r=radius*t*(.91+.09*sin(q*tau*5)+.091*cos(q*tau*7))
      return [r*cos(q*tau),.003+.018*(1-t)+.007*sin(q*tau*3)*t,r*sin(q*tau),0x2f1f15,.28+.42*t+.28*plant.r()]
    })
    return {name,geometry:plant.geometry(),material}
  })
}

export function plantCrops(group,rail){
  stock??=nursery()
  const r=randomSource(rail?382:1284),o=new T.Object3D()
  const sets=Object.fromEntries(stock.map(s=>[s.name,[]]))
  function put(name,x,z,size=1,y=.79){
    o.position.set(x+.038*(r()-.5),y-.004,z+.038*(r()-.5))
    const spread=name==='kale'?.91:1
    o.scale.set(size*spread*(.87+.13*r()),size*(.88+.14*r()),size*spread*(.87+.13*r()))
    o.rotation.y=tau*r()
    o.updateMatrix()
    sets[name].push(o.matrix.clone())
  }
  for(const s of sides){
    for(let j=0;j<2;j++)for(let i=0;i<4;i++){
      const x=1.93*s+(j-.5)*.696,z=-2.71+.731*i+.052*j
      put(s<0?((i+j)%2?'tomato':'plum'):((i+j)%2?'gold':'pepper'),x,z,s<0?1:1.04)
    }
    for(let j=0;j<3;j++)for(let i=0;i<4;i++)
      put('kale',s*2.26+.478*(j-1),5.267+.53*i,.81+r()*.15,.48)
  }
  for(let j=0;j<3;j++)for(let i=0;i<7;i++){
    const x=-1.93+.487*(j-1),z=-.045+.508*i+.034*j
    put(i<3?((i+j+rail)%2?'red':'savoy'):'lettuce',x,z,1+.16*r())
  }
  for(let j=0;j<5;j++)for(let i=0;i<5;i++)
    put('carrot',1.93+.274*(j-2),.01+.323*i+.043*(j%2),1+.08*r())
  for(let j=0;j<4;j++)for(let i=0;i<5;i++)
    put('basil',1.93+.364*(j-1.5),1.763+.382*i+.015*j,1+.142*r())
  for(const {name,geometry,material} of stock){
    const rows=sets[name]
    const plants=new T.InstancedMesh(geometry,material,rows.length)
    plants.name='Garden · '+name
    rows.forEach((m,i)=>plants.setMatrixAt(i,m))
    plants.castShadow=plants.receiveShadow=true
    group.add(plants)
  }
}

// The outdoor nursery reuses the same leaf mesh and growing forms.
export {Plant,gardenFinish,growers}
