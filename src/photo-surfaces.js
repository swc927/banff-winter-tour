// The same source serves both the photo viewer and the 3D material.
// See PHOTO_CREDITS.md for the 24 specimens and three object scans.
import * as T from 'three'
import {specimens,foliage,photoURL} from './specimens.js'

const scans=Array.from({length:4},()=>({value:null}))
const cells=Object.fromEntries(specimens.map(([key],i)=>[key,
  [i%3+3*(Math.floor(i/6)%2),Math.floor(i%6/3)+2*Math.floor(i/12)]]))
const {PI,sin,cos}=Math
export function surfaceUV(out,mode,index,t,q,kind){
  if(mode===0||mode===-7){out.push(0,0);return}
  const [x,y]=cells[mode>0?foliage[kind]??kind:kind]
  const across=(2*q-1)*(index%2?1:-1)
  let s,v
  if(mode>0){
    // Trace the photographed rib to the tip. Vary width between leaves,
    // keeping the vein in register even when a leaf folds or twists.
    s=.5+(.406+.016*(index%4))*across*sin(PI*(.12+.82*t))**.62
    v=.044+.91*t
  }else if(mode===-4){
    s=.045+.026*across*sin(PI*t)
    v=.100-.078*t
  }else if(mode===-3){
    s=.5+.453*t*cos(q*2*PI)
    v=.5+.453*t*sin(q*2*PI)
  }else{
    // Roll the skin around closed fruit. The seam and both poles meet.
    const a=q*2*PI+index*2.4,r=sin(PI*t)
    s=.5+.43*cos(a)*r
    v=.5-.41*cos(PI*t)+.135*sin(a)*r
  }
  out.push(Math.round((x+s)*65535/6),Math.round((y+v)*65535/4))
}

export function bindScans(shader){
  scans.forEach((uniform,i)=>shader.uniforms['crop'+i]=uniform)
  shader.vertexShader='varying vec2 surface;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    surface=uv;
  `)
  shader.fragmentShader=`
    uniform sampler2D crop0,crop1,crop2,crop3;
    varying vec2 surface;
  `+shader.fragmentShader
}

// Remove low-frequency lighting from the photograph before the sun,
// sky and moving highlights are applied. Fall back to the live pigment
// during decode and fade the detail before mips can bleed across cells.
export const scanFinish=`
  vec2 footprint=fwidth(surface);
  float coverage=1.-smoothstep(.001,.009,max(footprint.x,footprint.y));
  if(coverage>0.&&surface.x>0.){
    vec2 coord=fract(surface*2.);
    vec3 texel,localMean;
    if(surface.y<.5){
      if(surface.x<.5){texel=texture2D(crop0,coord).rgb;localMean=textureLod(crop0,coord,4.).rgb;}
      else{texel=texture2D(crop1,coord).rgb;localMean=textureLod(crop1,coord,4.).rgb;}
    }else{
      if(surface.x<.5){texel=texture2D(crop2,coord).rgb;localMean=textureLod(crop2,coord,4.).rgb;}
      else{texel=texture2D(crop3,coord).rgb;localMean=textureLod(crop3,coord,4.).rgb;}
    }
    vec3 detail=texel-localMean;
    vec3 luminance=vec3(.30,.58,.12);
    float structure=clamp(dot(.78*texel+2.1*detail,luminance)-.314,-.44,.65);
    float weight=coverage*smoothstep(.015,.087,dot(localMean,luminance));
    if(blade.z< -7.5)skin=.61;
    else if(blade.z< -2.5)skin=.51;
    diffuseColor.rgb*=1.+weight*(structure+.54*detail);
    skin-=weight*.16*structure;
    relief+=weight*.143*structure;
  }
`

const size=384
async function stamp(ctx,[key,x,y,tx,ty,wx,wy],i){
  // Orchard apples use a scan. Decode their comparison photo only on demand.
  if(key==='apple'&&globalThis.__atlas['apple.mesh'])return
  const image=new Image()
  image.src=photoURL(key)
  await image.decode()
  // The original lavender photo has a clockwise EXIF orientation.
  if(key==='lavender')[x,y,tx,ty,wx,wy]=[y,1-x,ty,1-tx,wy,-wx]
  const {width:w,height:h}=image
  const source=new DOMMatrix([2*wx*w,2*wy*h,(tx-x)*w,(ty-y)*h,(x-wx)*w,(y-wy)*h])
  const {a,b,c,d,e,f}=source.inverse()
  ctx.save()
  ctx.translate((i%3)*size,Math.floor(i/3)*size)
  ctx.scale(size,size)
  ctx.beginPath()
  ctx.rect(0,0,1,1)
  ctx.clip()
  ctx.transform(a,b,c,d,e,f)
  ctx.drawImage(image,0,0)
  ctx.restore()
}

// Decode at most six pictures together and upload just four small shared
// sheets. No new material or draw call per plant. Capture waits for all four.
let ready
export function warmPhotos(renderer,defer=fn=>fn()){
  return ready??=(async()=>{
    for(let i=0;i<scans.length;i++){
      await new Promise(resolve=>defer(resolve))
      const sheet=document.createElement('canvas')
      sheet.width=size*3
      sheet.height=size*2
      const ctx=sheet.getContext('2d',{alpha:false})
      await Promise.all(specimens.slice(i*6,i*6+6).map((spec,j)=>stamp(ctx,spec,j)))
      const map=new T.CanvasTexture(sheet)
      map.name='crop'+i
      map.flipY=false
      map.anisotropy=4
      renderer.initTexture(map)
      scans[i].value=map
    }
  })()
}
