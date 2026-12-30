import {cropPlan,tilth} from './tilth.js'
import {fields} from './fields.js'
import * as T from 'three'
import rockN from '../art/rock_face_03_nor_gl.webp'
import rockD from '../art/rock_face_03_Diffuse.webp'
import snowN from '../art/snow_02_nor_gl.webp'
import snowD from '../art/snow_02_Diffuse.webp'
import lakeSlope from '../art/lake-slope.webp'
import railSlope from '../art/rail-slope.webp'
import {snowPaths} from './yard.js'
import {begin,inputs} from './dispatch.js'
import noiseSrc from '../art/grain.png'

import {sampler,district,groundReader} from './elevation.js'
import {survey} from './survey.js'
import lakeCanopy from '../art/lake-shade.png'
import railCanopy from '../art/rail-shade.png'
export {clamp,ramp,path,randomSource,trackX} from './elevation.js'
const loader=new T.TextureLoader()
export async function noiseTexture(){
  const tex=await loader.loadAsync(noiseSrc)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=4
  return tex
}
export const sunAt=rail=>(rail?new T.Vector3(-.72,.49,.43):new T.Vector3(-.291,.248,-.93)).normalize()
const work=[]
export function prepare(rail){
  if(!work[+rail]){
    work[+rail]=runSurvey(rail)
    work[+rail].catch(()=>{work[+rail]=null})
  }
  return work[+rail]
}
async function runSurvey(rail){
  // The parser may already have started this valley before reading the models.
  const startup=window.__advance
  const grid=startup?.rail===rail?await startup.result:await begin(rail)
  return grid??survey(inputs(rail))
}

let shared
async function surface(file,renderer,repeat=true){
  const tex=await loader.loadAsync(file)
  if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping
  else tex.flipY=false
  tex.anisotropy=4
  renderer.initTexture(tex)
  return {value:tex}
}
export async function land(rail,renderer){
  shared??=Promise.all([rockN,rockD,snowN,snowD].map(x=>surface(x,renderer)))
  // Load the exact 2048-square canopy imprint in parallel with the terrain.
  const surfaces=Promise.all([shared,surface(rail?railSlope:lakeSlope,renderer,false),
    surface(rail?railCanopy:lakeCanopy,renderer,false)])
  const {position,aux,normal,index,outer,inner,forest}=await prepare(rail)
  const {ground,yard}=district(rail,sampler(...outer,32),sampler(...inner,2))
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.BufferAttribute(position,3))
  geom.setAttribute('normal',new T.BufferAttribute(normal,3))
  geom.setAttribute('aux',new T.BufferAttribute(aux,2))
  geom.setIndex(new T.BufferAttribute(index,1))
  geom.boundingSphere=new T.Sphere(new T.Vector3(),24000)
  const [[rockNormal,rockAlbedo,snowNormal,snowAlbedo],slopeMap,shade]=await surfaces
  forest.shade=shade.value
  const maps={...cropPlan(rail),rockNormal,rockAlbedo,snowNormal,snowAlbedo,slopeMap,hoof:{value:snowPaths(rail)},yardOrigin:{value:yard}}
  return {ground,geom,yard,forest,maps,surface:groundReader(rail,position)}
}

export function landscape(scene,shape,shade,uniforms,rail){
  const mat=new T.MeshLambertMaterial({fog:false})
  mat.onBeforeCompile=s=>{
    // Both worlds share the compiled program. The ice elevation, tint and
    // headlight must follow the active material regardless of visit order.
    const pens=new T.Vector4(...fields[+rail].flatMap(f=>[f.x,f.z]))
    s.uniforms={...s.uniforms,pens:{value:pens},...uniforms,...shape.maps,woodShade:{value:shade},rail:{value:+rail}}
    const v='varying vec3 P; varying vec3 N; varying vec2 A;\n'
    s.vertexShader='attribute vec2 aux; '+v+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      P=position; N=normal; A=aux;`)
    s.fragmentShader=v+`
      uniform sampler2D grain,woodShade,planting,cultivated,clearedRows;uniform vec3 foliage[12];
      uniform vec3 sun;
      uniform float dusk,reflecting,hasMirror,drift,wind;
      uniform sampler2D rockNormal,rockAlbedo,snowNormal,snowAlbedo,slopeMap,mirror,hoof;
      uniform mat4 mirrorVP;
      uniform vec3 yardOrigin,probeAt;
      uniform samplerCube yardView;
      uniform float glaze;
      uniform vec4 head,pens;
      uniform float rail;
    `+s.fragmentShader.replace('#include <shadowmap_pars_fragment>',`
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
    `).replace('#include <colorspace_fragment>',`
      if(reflecting>.5 && (P.y<(rail>.5?-2.33:.15)||A.x>.03))discard;
      vec3 V=P-cameraPosition;
      float dist=length(V); V/=dist;
      float a=max(dot(V,sun),0.);
      float range=length(P.xz);
      vec3 n=normalize(N);
      vec3 gradient=texture2D(slopeMap,P.xz/32768.+.5).rgb;
      vec2 slope=tan((gradient.rg-.5)*3.623);
      vec3 survey=normalize(vec3(-slope.x,1.,-slope.y));
      n=normalize(mix(n,survey,.85*smoothstep(1050.,2200.,range)));
      float flatness=clamp(n.y,0.,1.);
      vec2 uv=mat2(.86,.51,-.51,.86)*P.xz+P.y*vec2(.13,.58);
      vec3 hills=texture2D(grain,uv*.00024).rgb-.5;
      vec3 rock=texture2D(grain,uv*.00145+hills.rg*.028).rgb-.5;
      vec3 chips=texture2D(grain,uv*.0067).rgb-.5;
      vec3 fine=texture2D(grain,uv*.063).rgb-.5;
      vec3 dust=texture2D(grain,uv*.95).rgb-.5;
      vec2 local=P.xz-yardOrigin.xz;
      vec2 pad=local/96.+.5;
      vec3 prints=texture2D(hoof,pad).rgb*(1.-smoothstep(45.,48.,max(abs(local.x),abs(local.y))));
      // Tilted rock strata and sheltered gullies retain snow at different depths.
      float tilt=P.y+.255*P.x-.091*P.z+rock.r*15.+hills.r*50.;
      vec2 faceUV=vec2((P.x-.31*P.z)*.00194,tilt*.00245)+rock.rg*.040;
      vec3 ledge=texture2D(rockAlbedo,faceUV).rgb;
      vec3 fracture=texture2D(rockNormal,faceUV).xyz*2.-1.;
      float bedding=texture2D(grain,vec2(P.x*.00055+tilt*.0005,tilt*.0052)).r-.5;
      float cliffs=1.-smoothstep(.70,.985,flatness);
      float seam=bedding*.63+rock.g*.32+chips.r*.46+rock.r*.29+fracture.y*.62+(ledge.g-.435)*.65;
      float high=smoothstep(400.,1090.,P.y+90.*hills.b);
      float shelter=smoothstep(.29,.75,gradient.b);
      float deposit=(.51-shelter)*.16;
      float powder=smoothstep(.673,.769,flatness+cliffs*(seam*.48+.21*hills.r+deposit)+.056*hills.g+high*.074);
      float canopy=(1.-smoothstep(395.,725.,P.y+202.*hills.r+143.*rock.g+175.*chips.g))*
        smoothstep(.56,.88,flatness+.22*hills.r+.32*rock.g)*smoothstep(775.,1560.,range);
      // Use metre-scale granular snow and wind-carved ripples at independent scales.
      vec2 suv=vec2(.478*P.x+.143*P.z,.143*P.x-.478*P.z);
      vec3 frost=texture2D(snowNormal,suv+fine.rg*.027).rgb*2.-1.;
      vec3 ridges=texture2D(snowNormal,suv*.081+chips.rg*.18).rgb*2.-1.;
      vec3 snowTint=texture2D(snowAlbedo,suv*.206).rgb;
      float leeward=texture2D(grain,vec2(P.x*.007,P.z*.03+P.x*.006)+fine.rg*.014).g-.5;
      vec3 snowN=normalize(n+vec3(frost.x,0.,-frost.y)*.25+vec3(ridges.x,0.,-ridges.y)*.36+vec3(.012,0.,.077)*leeward);
      vec3 rockN=normalize(n+vec3(fracture.x,fracture.y,fracture.x*.5)*(.36*cliffs));
      float lum=clamp(dot(mix(rockN,snowN,powder),sun)+cliffs*.105*seam,0.,1.);
      float occ=A.y*(dist<330.?getShadowMask():1.);
      float woodLight=texture2D(woodShade,P.xz/2048.+.5).r;
      woodLight=mix(woodLight,1.,smoothstep(970.,1024.,max(abs(P.x),abs(P.z))));
      float light=occ*(.17+.83*woodLight)*clamp(lum*1.96,0.,1.);
      float occl=clamp(.74+.26*flatness-.20*cliffs*(1.-shelter),.4,1.)*(.675+.325*woodLight);
      float detail=.045*hills.b+.048*rock.r+.058*chips.g+.045*fine.r+.036*dust.g+.051*leeward;
      vec3 skyLit=mix(vec3(.585,.70,.857),vec3(.337,.423,.615),dusk);
      vec3 solar=mix(vec3(1.035,.999,.938),vec3(1.,.735,.548),dusk);
      vec3 snow=mix(skyLit,solar,light)*occl+detail+.145*(snowTint-vec3(.78));
      float spec=max(dot(reflect(V,snowN),sun),0.);
      float glitter=pow(spec,31.);
      snow+=vec3(.25,.205,.137)*glitter*occ*woodLight;
      float spark=step(.962,texture2D(grain,suv*1.71).b);
      snow+=vec3(.9,.8,.62)*pow(spec,5.)*spark*(1.-smoothstep(4.,22.,dist));
      // Hooves and dropped fodder disturb the snow unevenly around each pen.
      vec2 penA=P.xz-pens.xy, penB=P.xz-pens.zw;
      vec2 pen=dot(penA,penA)<dot(penB,penB)?penA:penB;
      float tread=1.-smoothstep(1.6,5.9,length(pen*vec2(.92,1.14)+fine.rg*.8)+chips.g*1.4);
      float scuff=clamp(.24+.37*frost.x+.63*fine.b+.46*dust.g+.25*ridges.y,0.,1.);
      snow*=mix(vec3(1.),vec3(.76,.61,.47),tread*scuff);
      snow*=1.-.32*prints.r-.35*prints.b;
      snow+=vec3(.29,.139,.025)*prints.g*(.14+dusk);
      // A thin film of ice on compressed snow catches the sky at low angles.
      // Larger, unbroken areas of snow remain diffuse.
      if(glaze>.5&&dot(local,local)<980.){
        vec2 b=local-vec2(-11.65,-16.6);
        float angle=mix(.225,.17,rail);
        vec2 bay=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*b;
        vec2 pathA=vec2(bay.x*.59,(bay.y-11.)*.234);
        vec2 pathB=(local-vec2(10.2,6.1))*vec2(.76,.21);
        float pathDist=min(length(pathA),length(pathB));
        float packedSnow=(1.-smoothstep(.83,1.52,pathDist+.28*fine.r))*smoothstep(.2,1.38,local.y+11.);
        float slick=smoothstep(.013,.37,rock.g*.21+fine.b*.69+ridges.r*.22+chips.r*.62+dust.r*.095);
        vec3 slushN=normalize(mix(vec3(0.,1.,0.),snowN,.37));
        vec3 ray=reflect(V,slushN);
        vec3 gleam=textureCube(yardView,ray+clamp((P-probeAt)*.022,vec3(-.36),vec3(.36)),1.35).rgb;
        float wet=clamp(packedSnow*.72+prints.r*.63,0.,1.)*slick;
        float rim=pow(1.-max(0.,-dot(V,slushN)),3.);
        snow=mix(snow,mix(vec3(.235,.295,.34),gleam,.39+.53*rim),wet);
        snow+=vec3(.115,.053,.016)*exp(-.27*dot(bay-vec2(0.,6.22),bay-vec2(0.,6.22)))*(.87+dusk);
        snow+=wet*vec3(1.,.85,.62)*pow(max(0.,dot(ray,sun)),121.);
      }
      vec3 stone=mix(vec3(.15,.187,.233),vec3(.58,.526,.467),light)*occl*(1.+.37*seam+.33*rock.r);
      stone*=.36+1.48*ledge;
      vec3 col=mix(stone,snow,powder);
      // Broken stands of snow-covered conifers extend the treeline into the foothills.
      vec2 stand=vec2(P.x-.38*P.z,P.y+.64*P.z)+rock.rg*49.;
      float needles=texture2D(grain,stand*vec2(.0018,.00092),-1.42).b;
      float clump=texture2D(grain,stand*.00021).r;
      float mantle=smoothstep(.49,.685,needles*.63+clump*.37+.22*rock.r+.19*chips.r);
      vec3 pine=mix(vec3(.084,.122,.14),vec3(.217,.262,.25),light)+.145*chips.r+.15*rock.b+.092*hills.r+.145*needles;
      pine=mix(pine,snow*.91,.065+mantle*.84);
      col=mix(col,pine,canopy*.92);
      ${tilth}
      if(A.x>.002){
        float plume=texture2D(grain,P.xz*vec2(.00145,.0037)+rock.rg*.012).r-.5;
        float glaze=smoothstep(-.18,.255,plume+.18*rock.g+.16*hills.r-.05+fine.r*.065);
        vec4 q=mirrorVP*vec4(P.x,rail>.5?-2.5:0.,P.z,1.);
        vec2 m=q.xy/max(q.w,.001)*.5+.5;
        float within=1.-smoothstep(.465,.499,max(abs(m.x-.5),abs(m.y-.5)));
        float fresnel=.16+.75*pow(1.-abs(dot(V,snowN)),3.);
        vec3 reflection=texture2D(mirror,m+ridges.xy*.0048+fine.rg*.0016,1.16).rgb;
        vec3 ice=mix(vec3(.24,.434,.501),vec3(.61,.742,.79),glitter+glaze*.54);
        ice=mix(ice,reflection,within*hasMirror*clamp(fresnel+.18,.21,.81));
        ice+=vec3(.245,.222,.164)*pow(spec,91.);
        if(rail>.5)ice*=vec3(.61,.83,.85);
        ice*=.78+.22*woodLight;
        col=mix(col,ice,A.x*(rail>.5?.98:.85)*(.18+.82*glaze));
      }
      if(rail>.5&&dist<165.){
        vec2 delta=P.xz-head.xy;
        float along=dot(delta,head.zw),crossing=dot(delta,vec2(-head.w,head.z));
        float spot=(1.-smoothstep(.36,2.55+.134*max(along,0.),abs(crossing)))*smoothstep(.0,2.,along)*(1.-smoothstep(6.,30.,along));
        col+=vec3(.183,.112,.036)*spot*(.62+1.75*dusk);
      }
      float air=1.-exp(-dist*.000041);
      vec3 fog=mix(vec3(.628,.751,.866),vec3(.635,.605,.74),dusk)+pow(a,7.)*vec3(.10,.067,.046);
      col=mix(col,fog,air);
      col=mix(col,vec3(.82,.877,.91),smoothstep(14000.,18200.,dist)*.52);
      col+=vec3(.98,.75,.48)*(.041*pow(a,12.)+.245*pow(a,55.))*(1.-.47*dusk);
      gl_FragColor=vec4(col,1.);
    `)
  }
  const mesh=new T.Mesh(shape.geom,mat)
  mesh.receiveShadow=true
  scene.add(mesh)
}
