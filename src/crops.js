// Kitchen garden. Individual plants share their geometry across both valleys.
// Metres in greenhouse coordinates, plants rooted at local y=0.
import * as T from 'three'
import {randomSource} from './elevation.js'
import {surfaceUV,bindScans,scanFinish} from './photo-surfaces.js'

const {sin,cos,PI}=Math,tau=2*PI
const sides=[-1,1]
const leafGreen=0x397329,stalk=0x60813a,twig=0x626720
const fruit=-1,stem=0,broad=1,frost=2,pinna=5,fixed=-7,taproot=-8
const color=new T.Color()

// The red channel is cuticle grain. Green and blue hold the wall and
// rounded centre of each cell in a seamless, jittered vein network.
// Build once on the first visit instead of fetching another image.
let cuticle
function leafGrain(){
  if(cuticle)return cuticle
  const rand=randomSource(33701),data=new Uint8Array(128*128*4)
  const dots=Float32Array.from({length:512},()=>.08+.84*rand())
  for(let j=0;j<128;j++)for(let i=0;i<128;i++){
    const x=i/8,y=j/8
    let a=4,b=4
    for(let u=(i>>3)-1;u<=(i>>3)+1;u++)for(let v=(j>>3)-1;v<=(j>>3)+1;v++){
      const k=2*((u&15)+16*(v&15))
      const dx=u+dots[k]-x,dy=v+dots[k+1]-y,r=dx*dx+dy*dy
      if(r<a){b=a;a=r}else if(r<b)b=r
    }
    const k=(128*j+i)*4,edge=Math.sqrt(b)-Math.sqrt(a)
    data[k]=rand()*256
    data[k+1]=255*Math.max(0,1-5*edge)
    data[k+2]=255*Math.min(1,edge*1.64)
    data[k+3]=255
  }
  cuticle=new T.DataTexture(data,128,128,T.RGBAFormat)
  cuticle.wrapS=cuticle.wrapT=T.RepeatWrapping
  cuticle.generateMipmaps=true
  cuticle.magFilter=T.LinearFilter
  cuticle.minFilter=T.LinearMipmapLinearFilter
  cuticle.needsUpdate=true
  return cuticle
}

const clock={value:0},wind={value:0}
export function setBreeze(time,strength){
  clock.value=time
  wind.value=strength
}

// Use one wind field for the colour and shadow passes. Tall plants bend
// from the root with the same phase as the distant rows. Leaf edges have
// a lighter, faster response which dies off at the petiole and midrib.
export function bindBreeze(shader,sheltered=false){
  shader.uniforms.cropTime=clock
  shader.uniforms.cropWind=wind
  shader.uniforms.underGlass={value:sheltered?1:0}
  shader.vertexShader='attribute vec3 vein; uniform float cropTime,cropWind,underGlass;\n'+
    shader.vertexShader.replace('void main() {',`
    void main() {
      mat4 frame=modelMatrix;
      float shelter=1.;
      #ifdef USE_INSTANCING
        frame*=instanceMatrix;
        // Raised beds inside the greenhouse get only a light draught.
        shelter-=.89*underGlass*step(.6,instanceMatrix[3].y);
      #endif
      float h=max(position.y,0.)*length(frame[1].xyz);
      float phase=dot(frame[3].xz,vec2(.36,.23));
      float wave=sin(cropTime*2.3+phase)+.32*sin(cropTime*3.6-phase*1.34);
      float air=cropWind*shelter*smoothstep(.015,.095,h);
      // Heavy squash, their stems and tomato stakes stay on their supports.
      if(abs(vein.z+2.)<.25||vein.z< -6.5)air=0.;
      vec2 localWind=vec2(frame[0].x,frame[2].x)/
        max(vec2(.01),vec2(dot(frame[0].xyz,frame[0].xyz),dot(frame[2].xyz,frame[2].xyz)));
      float lean=.049*wave*air*smoothstep(0.,.94,h);
      float flex=0.;
      if(vein.z>.5||abs(vein.z+4.)<.25){
        float fast=cropTime*5.64+phase+dot(position,vec3(8.,6.,-9.));
        float pulse=sin(fast)+.36*sin(1.67*fast+4.*position.z);
        float margin=vein.x*vein.x*sin(3.14159*vein.y);
        float freedom=smoothstep(0.,.96,vein.y);
        if(vein.z>3.5&&vein.z<4.5)margin=0.;
        if(vein.z>5.5)freedom*=smoothstep(.04,.52,abs(vein.x))*sin(3.14159*vein.y);
        else if(vein.z>4.5||vein.z<0.)freedom*=.36;
        flex=(.0065+.005*abs(wave))*air*freedom*(.55+.97*margin)*pulse;
      }
      vec2 shake=localWind*(lean*h+.47*flex);
    `).replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      objectNormal.y-=1.24*lean*dot(objectNormal.xz,localWind);
      objectNormal.xz-=objectNormal.y*flex*vec2(6.,-8.);
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed+=vec3(shake.x,flex,shake.y);
    `)
}
function gardenFinish(sheltered=false){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.71})
  m.onBeforeCompile=s=>{
    bindBreeze(s,sheltered)
    bindScans(s)
    s.uniforms.cuticle={value:leafGrain()}
    s.vertexShader='varying vec3 blade;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      blade=vein;
    `)
    s.fragmentShader='uniform sampler2D cuticle; varying vec3 blade;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float u=abs(blade.x),t=blade.y;
      vec2 st=vec2(blade.x,t*1.83);
      float wax=texture2D(cuticle,st*1.17).r-.5;
      vec3 grain=texture2D(cuticle,st*.27).rgb;
      float pore=grain.r-.5;
      float blot=texture2D(cuticle,st*.061).r-.5;
      float relief=.018*wax+.034*pore;
      float spar=0.;
      float skin=0.;
      if(blade.z>.5){
        float px=max(.0015,fwidth(u));
        float v=t*(6.3+.14*sin(9.*blade.x+4.*t))-u*(1.66-.76*u)-.25*blade.x+
          .095*blot+.05*sin(17.*t+3.*blade.x);
        float aa=max(.005,fwidth(v));
        float fade=1.-smoothstep(.13,.64,aa);
        float width=.041*(1.-.84*t);
        float centre=1.-smoothstep(width*.29,width+px,u);
        float branch=abs(fract(v)-.5);
        float side=1.-smoothstep(.003,.041+aa*.46,branch);
        // Parallel fibres in a leek. On squash, divide the fan into lobes
        // and put a radial midrib through each lobe.
        if(abs(blade.z-3.)<.25){
          float fibre=fract(10.4*u+.079*blot+.13*t);
          side=.43*(1.-smoothstep(.016,.124,abs(fibre-.5)));
          centre*=.49;
        }else if(abs(blade.z-4.)<.25){
          float rib=abs(fract(blade.x*2.+.5)-.5);
          centre=1.-smoothstep(.007,.06+px,rib);
          side=1.-smoothstep(.005,.054,abs(fract(t*7.-1.41*rib+.06*pore)-.5));
        }
        vec2 cells=vec2(.67*u+.16*t,.174*v+.045*u)+.012*vec2(pore,blot);
        vec3 lace=texture2D(cuticle,cells).rgb;
        float network=lace.g*.102+grain.g*.044;
        spar=.59*centre*(1.-.76*t)+(.273*side*(1.-u*.88)+.76*network)*fade;
        float edge=smoothstep(.77,1.,u+.092*pore+.063*blot);
        float fold=(cos(6.283*v)+.45*cos(12.566*v+2.*u))*fade;
        vec3 pigment=diffuseColor.rgb;
        vec3 sap=pigment.r>pigment.g*1.23?vec3(.74,.37,.49):vec3(.52,.67,.27);
        // The coloured stalk of a beet or chard continues into its leaf.
        if(blade.z>5.5){
          vec3 rib=blade.z<6.5?vec3(.46,.037,.088):
            blade.z<7.5?vec3(.96,.44,.022):blade.z<8.5?vec3(.98,.74,.17):
            blade.z<9.5?vec3(.86,.14,.014):vec3(.85,.07,.042);
          sap=mix(sap,rib,.73);
          pigment=mix(pigment,rib,centre*(1.-.47*t));
        }
        diffuseColor.rgb=mix(pigment,sap,saturate(spar*.62));
        diffuseColor.rgb*=vec3(1.+.32*blot,.97+.15*blot,.94-.21*blot)*
          (.92+.064*fold+.11*pore+.068*wax+.13*edge+.18*lace.b);
        float dry=smoothstep(.21,.5,blot+.5*pore+.145*wax)*edge;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.175,.043),dry*.58);
        relief+=.119*spar+.031*fold+.057*blot+.062*lace.b;
        skin=.435+.12*pore+.078*blot+.08*spar+.09*dry;
        if(abs(blade.z-2.)<.25){
          float rime=smoothstep(.82,1.02,u+.16*blot+.15*pore+.12*wax+.08*sin(v*3.));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.75,.84),rime*(.22+.19*wax));
          skin+=.12*rime;
        }
      }else if(blade.z< -7.5){
        float scar=smoothstep(.37,.68,pore+.34*blot+.15*wax);
        diffuseColor.rgb*=1.+.23*blot+.11*pore-.46*scar;
        relief+=.061*scar;
      }else if(blade.z<-.5&&blade.z> -2.5){
        diffuseColor.rgb*=vec3(1.+.08*blot,1.+.24*blot,1.-.09*blot)*
          (1.+.085*wax+.13*pore+.042*sin(51.*blade.x+t*3.));
        skin=(blade.z< -1.5?.376:.292)+.05*sin(t*6.28)+.096*blot+.056*wax;
        relief+=.025*blot;
      }
      ${scanFinish}
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(skin>0.)roughnessFactor=clamp(skin,.23,.69);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 tx=normalize(dFdx(-vViewPosition)+vec3(.0000001));
      vec3 ty=normalize(dFdy(-vViewPosition)+vec3(.0000001));
      normal=normalize(normal-2.2*(tx*dFdx(relief)+ty*dFdy(relief)));
    `).replace('#include <opaque_fragment>',`
      vec3 eyeDir=normalize(vViewPosition);
      #if NUM_HEMI_LIGHTS > 0
        if(skin>0.){
          // Approximate the broad sky reflection from the existing light.
          // Keep grazing reflections stronger than the face-on response.
          vec3 reflected=reflect(-eyeDir,normal);
          float sky=smoothstep(-.11,.86,dot(reflected,hemisphereLights[0].direction));
          float rim=pow(1.-saturate(dot(eyeDir,normal)),4.);
          outgoingLight+=hemisphereLights[0].skyColor*sky*(.013+.104*rim)*
            (1.-skin)*(.48+.52*smoothstep(.035,.33,diffuseColor.g+diffuseColor.r));
        }
      #endif
      #if NUM_DIR_LIGHTS > 0
        if(blade.z>.5||abs(blade.z+4.)<.25){
          vec3 key=directionalLights[0].direction;
          float back=max(0.,dot(-normal,key));
          float scatter=pow(max(0.,dot(eyeDir,-key)),4.);
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color*
            vec3(.25,.31,.135)*back*(.52+.68*scatter)*(.63+.64*u)*(1.-.76*spar);
        }
      #endif
      #include <opaque_fragment>
    `)
  }
  return m
}

// Ragged sections along the free margin only. The seed belongs to the
// leaf so each nick is present at the same place on both detail meshes.
export function marginCurl(t,u,phase){
  const edge=u**4
  const chip=Math.max(0,1-25*Math.abs(t-.55-.26*sin(phase+2*u)))
  const pleat=.59*sin(t*52+phase*4+4*u)+.41*sin(t*83+7*u-phase)
  return edge*t*(pleat-1.28*chip)
}

class Plant{
  p=[];c=[];i=[];uv=[];surface=[];specimens={}
  constructor(seed,detail=false,garden=false,kind="lettuce"){this.kind=kind;this.seed=seed;this.r=randomSource(seed);this.detail=detail;this.garden=garden}
  grid(rows,cols,mode,point,closedPoles=false){
    // Resample the same curved surface around a selected plant. A one-row
    // stem uses exact end points, and a closed fruit owns its pole indices.
    if(this.detail&&!closedPoles&&rows>1&&cols>=2){
      const scale=mode===stem||mode===pinna?2:4
      rows*=scale
      if(mode!==pinna)cols*=scale
    }else if(this.garden&&mode>0&&mode!==pinna){
      // The garden also appears in the valley and reflection passes.
      // Reserve most extra samples for the curved outline and free tip.
      rows+=rows>=8?4:1
    }
    const offset=this.p.length/3
    const specimen=this.specimens[mode]=(this.specimens[mode]??this.seed)+1
    for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
      const t=j/rows,q=k/cols
      const [x,y,z,c,f=1]=point(t,q)
      this.p.push(x,y,z)
      color.setHex(c)
      this.c.push(color.r*f,color.g*f,color.b*f)
      this.uv.push(2*q-1,t,mode)
      surfaceUV(this.surface,mode,specimen,t,q,this.kind)
      if(j&&k){
        const d=offset+j*(cols+1)+k,a=d-cols-2
        if(!closedPoles||j>1)this.i.push(a,a+1,d-1)
        if(!closedPoles||j<rows)this.i.push(a+1,d,d-1)
      }
    }
    if(closedPoles)for(let j=0;j<=rows;j++){
      const first=offset+j*(cols+1)
      this.seams.push([first,first+cols,j===0||j===rows])
    }
  }
  stick(a,b,r,c=stalk,s=r,cols=5,mode=stem){
    const h=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const u=h.clone().cross(Math.abs(h.y)<.93?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize()
    const v=h.clone().cross(u)
    this.grid(1,cols,mode,(t,q)=>{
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
      const width=w*(.006+sin(PI*t**(convex?.813:1.1))**(convex?.61:.83))
      const fringe=marginCurl(t,u,phase)
      const side=u*width*(1+frill*(ripple+.42*fringe))+.16*w*t*sin(4*t+phase)
      // A flexible blade cups around the centre rib. The lateral ridges
      // run obliquely toward the teeth, strongest on the convex herbs.
      const vein=sin(38*t-9*Math.abs(u)+.35*phase-.95*u)
      const ridge=(convex?.067:.044)*vein*Math.abs(u)*sin(PI*t)
      const fold=width*(cup*edge+.13*frill*fringe+ridge+.032*sin(36*t-8*Math.abs(u)+phase)*edge)
      const dist=reach*t-.23*fold+width*.09*frill*cos(8*t+u)
      const high=h*t*tip+arch*sin(PI*t)+fold+width*(.069*Math.abs(u)+edge*frill*ripple+.26*u*cos(phase+3*t))
      return [x+dist*b-side*d,y+high,z+dist*d+side*b,c,gain*(.46+.58*t+.07*edge+.079*ripple)]
    })
  }
  // Smooth skin wraps around a slanted axis. Pepper lobes flare out at
  // the base, while tomatoes have shallower ribs near their shoulders.
  bulb([x,y,z],r,h,c,lobes=5,amount=.05,rows=7,n=12,part=fruit){
    if(this.detail){rows*=3;n*=3}
    else if(this.garden){rows+=2;n+=4}
    const p=tau*this.r(),bell=amount>.12,lean=(bell?.19:.066)*h
    this.grid(rows,n,part,(t,q)=>{
      const a=q*tau,g=sin(PI*t),lobe=cos(lobes*a+p+.26*t)
      const s=(t===0||t===1)?0:g**(bell?.44:.93)
      const rib=amount*(bell?.86:.22+.68*t)*lobe
      const w=s*r*(1+rib+.033*sin(a+p))*(bell?.78+.38*t:.952+.096*t)
      const v=h*(-cos(PI*t)-.21*t**10+(bell?.23:.057)*(1-t)**9-(bell?.14:.02)*lobe*g*(1-t))
      const shift=lean*(1-t)
      return [x+w*cos(a)+shift*cos(p),y+v,z+w*sin(a)+shift*sin(p),c,
        (.59+.53*t+.05*cos(3*a+p)+rib)*(1-.29*t**8)]
    },true)
  }
  seams=[]
  geometry(){
    const g=new T.BufferGeometry()
    for(const [name,data] of [['position',this.p],['color',this.c],['vein',this.uv]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,3))
    g.setAttribute('uv',new T.Uint16BufferAttribute(this.surface,2,true))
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
  const frill=kale?.214:soft?.12:.085
  p.grid(10,6,kale?frost:broad,(t,q)=>{
    const u=q*2-1,edge=u*u,roll=edge*edge
    const v=t*(1-(kale?.23:.174)*edge*t)
    const wave=sin(PI*v),slope=PI*cos(PI*v)
    const dx=reach+belly*slope,dy=rise+arch*slope
    const inv=1/Math.hypot(dx,dy)
    const margin=sin((kale?26:18)*t+phase+u*2.8)+.41*sin(13*t-7*u+phase)
    const flute=sin(9*u+phase+5*t),curl=marginCurl(t,u,phase)
    // The blade puckers between ribs while the waxy rim rolls outward.
    const ridge=sin(37*t-7*Math.abs(u)+phase*.42)*sin(14*u+phase+11*t)
    const puckering=(kale?.081:soft?.037:.059)*ridge*(.2+.8*edge)
    const scallop=sin(17*u-3*t+phase)*t**7
    const rib=Math.abs(u)*sin(37.8*t-8.1*Math.abs(u)-1.57*u+.29*phase)
    const w=width*spread*(.008+sin(PI*.816*t**(kale?1.44:1.19))**(kale?.84:.64))
    const side=w*u*(1+frill*(margin*edge+.52*curl)-.08*roll)+.19*width*t*sin(phase+2*t)
    const lift=w*(.39*edge+.24*u*cos(phase+4*t)+frill*(roll*margin+.63*flute*t*t)+.085*Math.abs(u)+puckering+.035*rib+frill*(.87*curl+.43*scallop))
    const x=reach*v+belly*wave-dy*inv*lift+.011*edge*t*margin+.008*scallop
    const top=y+rise*v+arch*wave+dx*inv*lift
    return [x*b-side*d,top,x*d+side*b,c,
      gain*(.31+.7*t+.102*edge+.055*flute+.057*margin*edge+.061*ridge+.067*curl)]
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
    const end=1.8+1.76*k+.17*p.r(),gain=.87+.21*p.r()
    const c=palette[i<2?1:i<6?2:3]
    p.grid(8,8,broad,(v,q)=>{
      const u=2*q-1,edge=u*u
      const rim=Math.max(edge,v**5)
      const wave=sin(22*v+phase+3*u)+.57*sin(13*u-6*v+phase)
      const curl=marginCurl(v,u,phase)
      const arcs=sin(37*v+phase-9*Math.abs(u))
      const crinkle=(red?.009:.026)*arcs*sin(17*u+7*v+phase)
      const arc=.09+end*v-(.43+.39*k)*edge*v*v+.092*u*v+.057*rim*sin(16*u+phase+3*v)
      const across=u*(.011+.98*sin(PI*.91*v**.89)**.59)*(1+.052*wave+.073*curl)
      const angle=a+.54*v+.14*sin(PI*v+phase)
      // Keep the rolled lip shallower than the next layer of wrappers.
      const fold=(red?.013:.028)*wave+.043*rim+.055*(1-k)*v**7+crinkle+.042*curl
      const x=radius*sin(arc)*cos(across)*(1+fold)
      const z=radius*sin(across)*(1+fold)
      const y=.133-height*cos(arc)*cos(across)*(1+fold)+.003*rim*wave
      return [x*cos(angle)-z*sin(angle),y,x*sin(angle)+z*cos(angle),c,
        gain*(.38+.53*v+.18*rim+.06*wave+.053*arcs+.061*curl)]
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

// Ripe fruit has a pivot at its own centre. One shared mesh per cultivar
// includes the calyx. The attached green fruit stays in the vine mesh.
function onVine(p,ripe,loc,radius,height,draw){
  if(!ripe)return draw(p,loc)
  if(!p.ripe){
    const piece=new Plant(p.seed+91,false,true,p.kind)
    draw(piece,[0,0,0])
    p.ripe={geometry:piece.geometry(),radius,height,offsets:[]}
  }
  const batch=p.ripe,r=radius/batch.radius
  batch.offsets.push(new T.Matrix4().makeScale(r,height/batch.height,r).setPosition(...loc))
}

function tomato(p,late){
  const vine=y=>[.039*sin(y*9),y,.025*sin(11*y)]
  const top=late?1.29:1.37
  p.stick([.042,-.016,0],[.042,1.48,0],.014,0x966c38,.011,8,fixed)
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
      const ripe=j<3&&k===0
      const c=ripe?(late?0xc8290e:0xe0431c):stage<2.2?0xb4a235:stage<4?0x95af3b:0x679338
      onVine(p,ripe,loc,radius,h,(body,center)=>{
        body.bulb(center,radius,h,c,5,late?.034:.073,7,12)
        const cap=[center[0],center[1]+.807*h,center[2]]
        for(let i=0;i<5;i++)body.leaf(cap,b+1.257*i,radius*.77,-h*.068,.008,0x426324,.009,.15,0,2,2,stem)
      })
    }
  }
}
function pepper(p,gold){
  p.stick([0,-.017,0],[0,.495,0],.013,stalk,.007)
  for(let i=0;i<6;i++){
    const a=i*2.39+.3*p.r(),h=.226+i*.075+.042*p.r(),r=.186-.012*i+.032*p.r()
    const node=[r*cos(a),h+.117,r*sin(a)]
    p.stick([0,h*.7,0],node,.006,stalk,.004)
    const c=i>=3?0x3e7d26:gold?0xeab723:0xd52d14
    const length=.072+.027*p.r(),radius=.052+.017*p.r()
    const loc=[node[0],node[1]-.039-.8*length,node[2]]
    onVine(p,i<3,loc,radius,length,(body,center)=>{
      body.bulb(center,radius,length,c,4,.173,9,16)
      const cap=[center[0],center[1]+.005+.8*length,center[2]]
      for(let k=0;k<5;k++)body.leaf(cap,a+k*1.257,.037,-.004,.012,0x446721,.008,.04,.08,2,2,stem)
    })
    p.stick(node,[node[0],node[1]-.042,node[2]],.007,twig,.017)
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
  // Continue the underground part to a fine, slightly crooked point.
  const widths=[.0008,.008,.019,.028,.036,.037,.036,.025,.004]
  const levels=[-.236,-.191,-.121,-.075,-.033,-.005,.012,.022,.018]
  p.grid(8,10,taproot,(t,q)=>{
    const i=Math.min(7,Math.floor(8*t)),f=t*8-i
    const a=tau*q,r=(widths[i]*(1-f)+widths[i+1]*f)*(1+.04*sin(4*a))
    return [r*cos(a)+.016*(1-t)**3,levels[i]*(1-f)+levels[i+1]*f,r*sin(a)+.007*sin(PI*t*2),
      t<.9?0xd46f1b:0x9a7621,.64+.35*t+.058*sin(3*a)]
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
      // Lace-like carrot pinnae split toward both margins. The same
      // centreline carries the sparser walking mesh and the close view.
      const phase=i*1.64+k*.73,close=p.detail||p.garden
      p.grid(p.detail?22:p.garden?14:6,p.detail?2:1,pinna,(u,q)=>{
        const v=2*q-1
        const split=.5+.5*cos((close?9:5)*PI*u+v*.62+phase)
        const ribs=.014+.154*split**1.16
        const width=len*(.004+sin(PI*u)**.69*ribs)
        const off=v*width+.059*len*sin(PI*u)*sin(phase+3*u)
        const dist=len*u+.58*Math.abs(v)*width
        const roll=.19*sin(phase+u*PI)
        const lift=len*(.29*u+.22*sin(PI*u)+.025*sin(9*u+phase)*u)+off*(.39*sign+roll)+.28*width*Math.abs(v)
        return [start[0]+b*dist-d*off,start[1]+lift,
          start[2]+d*dist+b*off,tone,.61+.53*u+.17*q+.18*split]
      })
    }
    p.leaf(tip,a,.035,.027,.013,0x78a43a,.005,.093,.35,6,2,pinna)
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
  const material=gardenFinish(true)
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  depth.onBeforeCompile=s=>bindBreeze(s,true)
  return Object.entries(growers).map(([name,grow],i)=>{
    const plant=new Plant(434+37*i,false,true,name)
    grow(plant)
    // Soil belongs to the bed. Any geometry attached here follows the
    // plant when the gardener lifts it out of the ground.
    return {name,geometry:plant.geometry(),material,depth,ripe:plant.ripe}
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
  for(const {name,geometry,material,depth,ripe} of stock){
    const rows=sets[name]
    const plants=new T.InstancedMesh(geometry,material,rows.length)
    plants.customDepthMaterial=depth
    plants.name='Garden · '+name
    rows.forEach((m,i)=>plants.setMatrixAt(i,m))
    plants.castShadow=plants.receiveShadow=true
    if(ripe){
      const fruit=new T.InstancedMesh(ripe.geometry,material,rows.length*ripe.offsets.length)
      fruit.name='Ripe · '+name
      fruit.customDepthMaterial=depth
      fruit.castShadow=fruit.receiveShadow=true
      let slot=0
      for(const root of rows)for(const offset of ripe.offsets)
        fruit.setMatrixAt(slot++,new T.Matrix4().multiplyMatrices(root,offset))
      plants.add(fruit)
    }
    group.add(plants)
  }
}

// The outdoor nursery reuses the same leaf mesh and growing forms.
export {Plant,gardenFinish,growers}
