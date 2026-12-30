// Full diffuse maps from Poly Haven. See PHOTO_CREDITS.md for sources.
// These are measured colour variations, read as data relative to the
// surrounding leaf, peel or petal. The plant still supplies its own pigment.
import * as T from 'three'

const scans={}
for(const part of ['leaf','flower','skin','root']){
  const uniform=scans[part+'Scan']={value:null}
  const source=globalThis.__atlas?.[part+'_scan.webp']
  if(!source)continue
  const image=new Image()
  image.decoding='async'
  image.onload=()=>{
    const map=new T.Texture(image)
    map.name=part+'_scan'
    map.flipY=false
    map.anisotropy=4
    map.needsUpdate=true
    uniform.value=map
  }
  image.src=source
}

const {PI,sin,cos}=Math
// Coordinates measured with the origin at top left, in 1024ths. Trace
// along a photographed midrib and fan across its actual side veins. Each
// continuous surface keeps its specimen and orientation at both distances.
export function surfaceUV(out,mode,index,t,q){
  const u=(2*q-1)*(index%2?1:-1)
  let x=0,y=0
  if(mode>0){
    const wave=sin(PI*t)
    if(mode===3||mode===5){
      // Narrow blades along the small lance-shaped specimen.
      x=601-292*t
      y=367+23*t+u*(7+34*wave*t**.48)
    }else if(index%3===0){
      x=632-297*t
      y=147+19*t+u*(72-54*t+55*wave)
    }else if(index%3===1){
      x=874-425*t
      y=896+14*t+22*t*t*t+u*(72-54*t+45*wave)
    }else{
      x=638-412*t
      y=637+16*t+38*t*t+u*(77-58*t+55*wave)
    }
  }else if(mode===-4||mode===-6){
    // Gazania ray, with a pleat running out from the narrow base.
    x=159-121*t
    y=39-3*t+12*t*t+u*(2+10*sin(PI*t**1.34))
  }else if(mode===-3){
    x=72+32*t*cos(q*2*PI)
    y=448+32*t*sin(q*2*PI)
  }else if(mode===-1||mode===-2||mode===-5||mode===-8){
    // A tilted projection keeps the UVs continuous at the seam and
    // converges to one point at each pole. Turn the skin on each fruit.
    const angle=q*2*PI+index*2.4,r=sin(PI*t)
    const root=mode===-8
    x=(root?416:339)+(root?88:87)*cos(angle)*r
    y=(root?482:456)+129*cos(PI*t)+46*r*sin(angle)
  }
  out.push(Math.round(x*64),Math.round(y*64))
}

export function bindScans(shader){
  Object.assign(shader.uniforms,scans)
  shader.vertexShader='varying vec2 surface;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    surface=uv;
  `)
  shader.fragmentShader=`
    uniform sampler2D leafScan,flowerScan,skinScan,rootScan;
    varying vec2 surface;
  `+shader.fragmentShader
}

// One additional lookup per covered fragment. Fade the contribution
// before mipmaps reach adjacent atlas islands. An undecoded sampler is
// black, so the base material remains visible during asynchronous decode.
export const scanFinish=`
  vec2 footprint=fwidth(surface);
  float coverage=1.-smoothstep(.003,.021,max(footprint.x,footprint.y));
  if(coverage>0.&&surface.x>0.){
    vec3 texel;
    float structure;
    if(blade.z>.5){
      texel=texture2D(leafScan,surface).rgb;
      float tissue=dot(texel,vec3(.31,.58,.11));
      structure=clamp((tissue-.232)*5.,-.55,.57);
      float spot=smoothstep(.004,.095,texel.r-texel.g);
      float weight=coverage*smoothstep(.018,.092,tissue);
      diffuseColor.rgb*=1.+weight*(structure*vec3(1.08,.93,.68)+spot*vec3(.49,-.5,-.58));
      skin+=weight*(.15*spot-.12*structure);
      relief+=weight*(.16*structure-.042*spot);
    }else{
      if(blade.z< -7.5){
        texel=texture2D(rootScan,surface).rgb;
        structure=(dot(texel,vec3(.37,.42,.21))-.294)*3.4;
        skin=.61;
      }else if((blade.z> -4.5&&blade.z< -2.5)||blade.z< -5.5){
        texel=texture2D(flowerScan,surface).rgb;
        structure=(texel.g-(abs(blade.z+3.)<.25?.33:.58))*2.8;
        skin=.49;
      }else{
        texel=texture2D(skinScan,surface).rgb;
        structure=(texel.g-.428)*3.2;
        if(blade.z< -4.5)skin=.53;
      }
      structure=clamp(structure,-.42,.54)*coverage*smoothstep(.012,.08,texel.r);
      diffuseColor.rgb*=1.+structure;
      skin-=.18*structure;
      relief+=.117*structure;
    }
  }
`

// A paused first frame can leave all four maps waiting for the first
// valley change. Spread their uploads across separate idle callbacks.
export function warmPhotos(renderer,defer){
  const maps=Object.values(scans)
  function next(){
    const map=maps.shift().value
    if(map)renderer.initTexture(map)
    if(maps.length)defer(next)
  }
  defer(next)
}
