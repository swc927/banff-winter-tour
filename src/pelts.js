import {V,pivot,cloth,Skin,cos,sin,eye,pale} from './sculpt.js'

// Define the markings in the animal's resting frame so they stay attached to
// flexing shoulders. Individual hairs are too fine to model as polygon strips.
const materials=new Map()
export function pelt(kind='fur',coatIndex=0){
  const species=['cow','horse','wool','fur','bayFace','cowFace','collie','nose','cornea','feather','suede'].indexOf(kind)
  const key=2*species+coatIndex
  if(materials.has(key))return materials.get(key)
  const m=cloth.clone()
  m.customProgramCacheKey=()=> 'stock-hide'
  m.onBeforeCompile=shader=>{
    shader.uniforms.species={value:species}
    shader.uniforms.mark={value:+coatIndex}
    shader.vertexShader='varying vec3 rest;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      rest=position;
    `)
    shader.fragmentShader=`
      varying vec3 rest;
      uniform float species, mark;
      float speck(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      // Interpolated clumps in object space. Narrow the two axes across
      // the hair shaft to produce finer, aligned strands on top.
      float peltNoise(vec3 v){
        vec3 a=floor(v), b=fract(v);
        b=b*b*(3.-2.*b);
        vec3 h=vec3(1.,0.,0.), k=h.yxy, l=h.yyx;
        return mix(mix(mix(speck(a),speck(a+h),b.x),mix(speck(a+k),speck(a+k+h),b.x),b.y),
          mix(mix(speck(a+l),speck(a+l+h),b.x),mix(speck(a+l+k),speck(a+l+k+h),b.x),b.y),b.z)-.5;
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 p=rest;
      vec3 n=normalize(normal);
      vec3 view=normalize(vViewPosition);
      // The first shadow-casting directional light is the valley sun.
      // Keep reflection directions in the same world as the snowfield.
      vec3 lightDir=normalize(vec3(.28,.89,.37)),sunTint=vec3(1.,.87,.69);
      #if NUM_DIR_LIGHTS > 0
        lightDir=directionalLights[0].direction;
        sunTint=directionalLights[0].color*.39;
      #endif
      vec3 ray=reflect(-view,n);
      float highlight=max(0.,dot(ray,lightDir));
      float rim=pow(1.-abs(clamp(dot(n,view),-1.,1.)),3.);
      float x=p.x, y=p.y, z=p.z;
      float closeUp=1.-smoothstep(.001,.011,length(fwidth(p)));
      float nap=0., under=0., satin=.0;
      if(closeUp>.001){
        float wave=peltNoise(p*33.);
        vec3 brushed=vec3(x,y+.54*x+.003*wave+.007*sin(29.*x),z+.005*wave);
        if(species>1.5&&species<3.5)brushed=vec3(y,x-.27*y+.006*wave,z+.004*wave);
        under=peltNoise(brushed*vec3(39.,164.,148.))*closeUp;
        brushed.y+=.0015*under;
        nap=peltNoise(brushed*vec3(94.,631.,527.))*closeUp;
        if(species==2.){
          // Frizz and shadow at the roots of curled wool locks.
          float crimp=peltNoise(p*99.+wave*2.);
          under=closeUp*(.8*wave+.74*crimp);
          nap=closeUp*peltNoise(p*406.+crimp*2.);
        }
        // A wide lobe follows coat fibres. The short sharp lobe is only
        // used on smooth surfaces, particularly the nose and cornea.
        satin=pow(highlight,4.)*closeUp;
      }
      if(species<1.5){
        float curl=sin(22.*x+27.*z+12.*y)+.58*cos(40.*y-31.*x+z*11.);
        float border=sin(5.8*x+2.1*y+sin(z*7.+x*1.7)+mark)+sin(y*9.7+x*3.2+mark);
        border+=.72*sin(x*4.2+z*12.+mark*5.+4.*y)+.225*curl;
        float edge=border+.06*under+.08*nap+.022*sin(x*148.+y*102.+z*136.);
        float marking=smoothstep(.12,.21,edge+1.46*(1.-smoothstep(.53,.83,y)));
        float lightSock=1.-smoothstep(.34,.37,y+x*.051+z*.14+.019*curl);
        float darkPoint=smoothstep(.28,.84,y+.035*curl-.033*sin(18.*x));
        vec3 cow=mix(mix(vec3(.016,.014,.014),vec3(.173,.048,.023),mark),vec3(.917,.878,.779),max(marking,lightSock));
        vec3 bay=mix(vec3(.024,.013,.009),mix(vec3(.204,.047,.018),vec3(.302,.088,.032),mark),darkPoint);
        bay*=.88+.095*border+.096*curl*.22;
        if(x<-.4&&z>0.)bay=mix(bay,vec3(.81,.76,.66),1.-smoothstep(.209,.231,y+.011*curl));
        vec3 pigment=mix(cow,bay,species);
        outgoingLight*=pigment*(.93+.07*sin(11.*x+3.*y));
      }else if(species==4.||species==5.){
        bool bayHead=species==4.;
        float width=bayHead?.017+.018*smoothstep(.085,.19,y):.065+.018*sin(7.*x+mark);
        width+=.006*sin(38.*x+mark)+.004*sin(57.*y+z*10.)+.006*under;
        float d=abs(z+.01*sin(16.*x+mark)+.002*nap)-width;
        float white=(1.-smoothstep(-.002,.002,d))*smoothstep(.003,.052,y+x*.65);
        float soot=smoothstep(.264,.425,x)+.4*(1.-smoothstep(.026,.106,length(vec2(x-.14,y-.023))));
        float cheek=length(vec2((x-.079)*.86,y+.081));
        outgoingLight*=1.-.16*exp(-abs(cheek-.086)*68.);
        outgoingLight*=mix(vec3(1.),vec3(.34,.51,.58),soot);
        outgoingLight*=mix(vec3(1.),vec3(.79,.728,.634)/max(vColor.rgb,vec3(.008)),white);
      }else if(species==6.){
        float d=abs(z+.002*sin(y*95.+x*23.))-.011-.005*cos(43.*x)-.004*under;
        float white=max(1.-smoothstep(-.001,.002,d),smoothstep(.061,.096,x+.015*under-.32*y));
        outgoingLight*=mix(vec3(.012,.012,.014),vec3(.873,.812,.719),max(white,1.-smoothstep(-.064,-.052,y)));
        float orbit=length(vec2(x-.049,y-.037));
        outgoingLight*=.65+.35*smoothstep(.016,.045,orbit);
      }
      if(species==8.||species==7.||species==10.){
        // Approximate a bright winter sky above a broken dark treeline,
        // with a softer band of bounced snow light underneath. The sun
        // lobe samples the real scene light. No extra render pass.
        vec3 env=inverseTransformDirection(ray,viewMatrix);
        float horizon=.08+.041*sin(22.*env.x+9.*env.z)+.024*cos(53.*env.z);
        float sky=smoothstep(horizon,horizon+.18,env.y);
        float snow=1.-smoothstep(-.42,-.19,env.y);
        vec3 winter=vec3(.24,.38,.62)*sky+vec3(.44,.48,.54)*snow;
        winter+=vec3(.88,.92,.99)*exp(-3.6*abs(env.y-.23))*sky;
        if(species==8.){
          outgoingLight*=.84;
          outgoingLight+=winter*(.046+.046*rim)
            +sunTint*(.11*pow(highlight,18.)+.86*pow(highlight,122.));
        }else{
          float wet=species==7.?1.:.28;
          float pores=.87+.68*nap+.43*under;
          outgoingLight*=.96+.26*nap+.19*under;
          outgoingLight+=wet*(1.+.31*rim)*pores*(winter*.036+sunTint*(.21*pow(highlight,57.)+.068*satin));
        }
      }else{
        float wool=species==2.?1.:0.;
        float darkness=1.-smoothstep(.01,.4,dot(outgoingLight,vec3(.299,.587,.114)));
        float lustre=(.011+.018*darkness)*(.74+under+.42*nap);
        if(species==9.){
          // Small chevrons on the vanes and a green-blue flash on dark
          // feathers. Filter the barbs away beyond portrait distance.
          float shaft=y+.006*sin(39.*x+z*40.);
          float barb=sin(1740.*(shaft+.27*x+.45*abs(z))+.38*nap);
          float resolved=1.-smoothstep(.001,.004,length(fwidth(p)));
          outgoingLight*=1.+resolved*(.08*barb+.12*under);
          vec3 iridescence=mix(vec3(.092,.35,.31),vec3(.13,.27,.46),rim);
          outgoingLight+=iridescence*darkness*closeUp*(.095*rim+.19*satin)*(.8+nap*.46);
        }
        outgoingLight*=1.+(.54+.16*wool)*nap+(.44+.33*wool)*under;
        outgoingLight+=vec3(.77,.86,.99)*(.0015+(.047+.105*wool)*rim)*max(.13,1.+nap+under);
        outgoingLight+=sunTint*(satin*lustre+.052*rim*max(0.,dot(n,lightDir)))*closeUp;
      }
      #include <opaque_fragment>
    `)
  }
  materials.set(key,m)
  return m
}

// Local Z is the optical axis. Inset the pupil between the two curved
// margins. A blink closes towards the lower lid and carries the lashes down.
export function eyeLids(head,x,y,z,s,size,angle,iris,round=false){
  const orbit=pivot(head,x,y,z*s,angle*s)
  orbit.scale.setScalar(size)
  const lid=pivot(orbit),wet=new Skin()
  wet.ell(0,0,0,.027,.015,.0105,0x231916,-.08,0,16)
  wet.ell(.001,0,.003*s,.019,.013,.01,iris,-.07,0,14)
  wet.ell(.001,.001,.006*s,round?.012:.015,.009*(round?1.12:.91),.008,eye,-.07,0,14)
  wet.ell(.006,.005,.0132*s,.0016,.00145,.001,pale,0,0,6)
  for(const top of [1,-1]){
    let a
    for(let i=0;i<=9;i++){
      const u=i/9,arch=sin(Math.PI*u)
      const b=[-.029+.057*u,(top>0?.016:-.012)*arch-.002*u,s*(.009*arch+.001)]
      if(i)wet.rod(a,b,top>0?.0032:.002,0x261b19,.002,5)
      if(top>0&&i>0&&i<9)wet.rod(b,[b[0]-.011+.007*u,b[1]+.008+.003*sin(5*i),b[2]+s*(.011+.004*cos(i))],.00135,eye,.0002,3)
      a=b
    }
  }
  wet.build(lid).material=pelt('cornea')
  return (blink,gaze)=>{
    lid.scale.y=1-.95*blink
    lid.position.y=-.0048*blink
    lid.rotation.y=gaze*s
  }
}

// Recess the nasal cavity by sweeping its lip outwards and back into
// the muzzle. Both nostrils face partly forward and partly outwards.
export function nostril(skin,s,x,y,z,size,tone,lining,flat=1){
  const u=V(.776,.19,.60*s).normalize(),v=V(-.25,.966,0)
  const w=V(0,0,0).crossVectors(u,v).normalize()
  v.crossVectors(w,u).normalize()
  const rings=[[-.051,.001,.001],[-.032,.03,.037],[-.012,.032,.044],[-.005,.031,.042],[.005,.026,.038],
    [.008,.022,.033],[.006,.016,.031],[.003,.012,.024],[.001,0,0]]
  skin.sweep(V(x,y,s*z),u,v,w,rings.map(([h,a,b])=>[h*size,a*size*flat,b*size]),
    (X,Y,Z,q)=>{
      const d=(X-x)*u.x+(Y-y)*u.y+(Z-s*z)*u.z
      const inside=(Y-y)*v.y+(X-x)*v.x+(Z-s*z)*v.z
      return d<-.001*size?tone:d<.004*size&&Math.abs(inside)<.004*size?eye:
        Math.abs(inside)<.018*size*flat&&Math.abs((X-x)*w.x+(Y-y)*w.y+(Z-s*z)*w.z)<.032*size?0x1c1110:sin(q)>.71?lining:tone
    },18,(a,h)=>1+.13*sin(a*3+s*1.14))
}

// The renderer orders opaque meshes by material ID. Assign both coat palettes
// in a fixed order so equal-depth pixels at a joint survive either entry route.
for(const kind of ['horse','cow','bayFace','cowFace']){
  pelt(kind,0)
  pelt(kind,1)
}
for(const kind of ['fur','wool','nose','cornea','collie','feather','suede'])pelt(kind)
