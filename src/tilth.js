import * as T from 'three'
import {estates,crops} from './acreage.js'

// A metre grid stores plot identity and local coordinates, never imagery. This
// keeps the earth, wheel tracks and distant rows on the original terrain mesh.
export function cropPlan(rail){
  const {blocks,hub,cross,plots}=estates[+rail]
  const data=new Uint8Array(704*1152*4)
  function fill(a,b,c,d,type,turn=false,x=0,z=0,plot=0){
    for(let j=c;j<d;j++)for(let i=a;i<b;i++){
      const k=((j+512)*704+i)*4
      data[k]=type;data[k+1]=2*plot+Number(turn);data[k+2]=128+i-x;data[k+3]=128+j-z
    }
  }
  for(const [a,b,c,d] of blocks)fill(a,b,c,d,1)
  const [a,b,c,d]=blocks[0]
  fill(hub-11,hub+11,c,d,3,false,hub,cross)
  fill(a,b,cross-6,cross+6,2,true,hub,cross)
  fill(hub-3,hub+3,c,d,2,false,hub,cross)
  for(const p of plots){
    const {a,b,c,d,key,x,z,turn}=p
    fill(a-2,b+2,c-2,d+2,1,turn,x,z)
    // Green bit 0 gives row direction. Higher bits identify the plant seed.
    fill(a,b,c,d,10+key,turn,x,z,p.index)
    if(turn)fill(a,b,z-2,z+2,4,true,x,z)
    else fill(x-2,x+2,c,d,4,false,x,z)
  }
  const plan=new T.DataTexture(data,704,1152)
  plan.needsUpdate=true
  const cultivated=new T.DataTexture(new Uint8Array(16*plots.length),4,plots.length)
  return {planting:{value:plan},cultivated:{value:cultivated},clearedRows:{value:null},foliage:{value:crops.map(k=>new T.Color(k[2]))}}
}

export const tilth=`
// Scrub, soil and tyre ruts blend across the field boundaries. Fade individual
// ridges to their mean colour as their width falls below a pixel.
vec2 rural=P.xz+vec2(0.,512.);
float footprint=max(length(dFdx(rural)),length(dFdy(rural)));
if(rural.x>0.&&rural.y>0.&&rural.x<704.&&rural.y<1152.){
  // Disturb the boundary alone. Undo that offset in the local coordinates
  // so the centres of the furrows and the wheel ruts stay where they belong.
  vec2 fleck=.48*fine.gb+.31*dust.br+.13*frost.xy+.22*chips.gr;
  vec2 fray=clamp(fleck,vec2(-.27),vec2(.27));
  vec2 sampleAt=rural+fray;
  vec4 cell=floor(texture2D(planting,sampleAt/vec2(704.,1152.))*255.+.5);
  if(cell.x>0.){
    vec2 u=cell.zw-128.+fract(sampleAt)-fray;
    bool sideways=mod(cell.y,2.)>.5;
    if(sideways)u=u.yx;
    float scale=1.-smoothstep(.16,1.26,footprint);
    float t=abs(u.x);
    float fibre=clamp(.47+.68*chips.r+.46*fine.g+.64*rock.g+.37*dust.b,.0,1.);
    float clod=clamp(.49+.76*dust.b+.31*frost.x-.26*frost.y+.38*fine.b,0.,1.);
    vec3 soil=mix(vec3(.032,.017,.009),vec3(.188,.105,.052),fibre);
    soil*=.66+.61*clod+.12*ridges.y;
    soil+=vec3(.086,.066,.041)*smoothstep(.82,1.,clod);
    // Break up the bed at centimetre scale with the existing relief map.
    if(dist<13.){
      vec3 crumb=texture2D(rockNormal,uv*1.63+.037*fine.rg).rgb*2.-1.;
      vec3 grit=texture2D(grain,uv*2.85+fine.gb*.021).rgb-.5;
      float amount=1.-smoothstep(6.,13.,dist);
      float ridge=dot(crumb.xy,sun.xz);
      soil*=1.+amount*clamp(.67*ridge+.54*grit.r+.28*grit.b,-.52,.64);
      soil+=vec3(.21,.16,.09)*amount*smoothstep(.24,.46,grit.g+.19*ridge);
    }
    vec3 verge=mix(vec3(.093,.113,.036),vec3(.255,.284,.098),fibre);
    vec3 dirt=mix(vec3(.118,.074,.041),vec3(.392,.283,.164),fibre);
    dirt*=.84+.33*clod;
    float tyre=1.-smoothstep(.105,.245,abs(t-.88+.062*sin(u.y*.23)+.041*fine.b));
    float damp=clamp(.36+chips.r*.56+.26*hills.r+.29*fine.g,.0,1.);
    vec3 bed;
    if(cell.x>9.){
      int quarter=int(step(0.,u.x))+2*int(step(0.,u.y));
      vec4 state=texelFetch(cultivated,ivec2(quarter,int(cell.y*.5)),0);
      int crop=max(0,int(state.r*255.+.5)-1);
      float filled=step(.001,state.r),age=state.g;
      float pitch=crop==8?1.55:.88;
      float spacing=crop==8?1.6:(crop==10?.62:.74);
      float across=(t-2.)/pitch;
      float row=floor(across),slot=floor(u.y/spacing+.5);
      bool splitCrop=state.a>.5;
      // Unmodified plots avoid this lookup entirely. At a seam the zero
      // slot belongs to the positive half, including its subpixel jitter.
      if(state.a>.001&&state.a<.999&&row>=0.&&!(splitCrop&&slot==0.&&u.y<0.)){
        int part=4*int(cell.y*.5)+int(step(0.,u.x))+2*int(step(0.,splitCrop?u.y:slot));
        int span=int(texelFetch(clearedRows,ivec2(0,part),0).r*255.+.5);
        int station=slot<0.?-1-int(slot):int(slot);
        int idx=int(row)*span+station;
        if(station<span&&idx<8168){
          int flag=1<<(idx&7);
          int cleared=int(texelFetch(clearedRows,ivec2(3+(idx>>3),part),0).r*255.+.5);
          if((cleared&flag)!=0){
            int plantedAgain=int(texelFetch(clearedRows,ivec2(1024+(idx>>3),part),0).r*255.+.5);
            filled=(plantedAgain&flag)!=0?1.:0.;
            age=texelFetch(clearedRows,ivec2(1,part),0).r;
            state.b=filled*texelFetch(clearedRows,ivec2(2,part),0).r;
          }
        }
      }
      float canopySize=filled*(.18+.82*age);
      // Recently watered soil has a darker body and broken, low highlights.
      float wetness=state.b*clamp(.85+.27*fine.r+.32*dust.g,.45,1.);
      soil*=1.-.57*wetness;
      soil+=vec3(.14,.18,.23)*wetness*(.04+.76*pow(spec,21.))*(.22+.78*clod);
      vec2 offset=vec2(fract(across)-.5,u.y/spacing-slot);
      float crown=abs(offset.x+.061*chips.r+.067*fine.g+.045*dust.g);
      float along=abs(offset.y+.16*fine.b);
      float crest=1.-smoothstep(.09,.46,crown+.19*along+.11*dust.r);
      float phase=6.28318*(across+.058*fine.g+.036*dust.b);
      float hill=.5-.5*cos(phase);
      float edge=sin(phase)*sign(u.x);
      vec3 furrow=soil*(.89+scale*(-.27+.51*hill+.18*edge+.094*dust.g));

      // Reproduce both 32-bit hashes in harvest.scatter for the same row,
      // seed position and skipped seedlings, even on reversed or turned beds.
      if(dist<33.&&row>=0.){
        int i=int(row)*int(sign(u.x)),j=int(slot),plot=int(cell.y*.5);
        ivec2 first=ivec2(i+int(sign(u.x)),j)+313*ivec2(plot,plot+17);
        uvec2 h=uvec2(first)*374761393u+uvec2(j,i)*668265263u;
        h=(h^(h>>13u))*1274126177u;
        vec2 rnd=vec2(h^(h>>16u))*(1./4294967296.);
        vec2 nominal=offset*vec2(sign(u.x)*pitch,spacing);
        // Check the same 25/29 cm headland clearances as the mesh scatter.
        // Sample just inside the limits to include roots exactly on the line.
        vec2 margin=sign(u)*vec2(.249,.289)-nominal;
        vec2 corner=rural+(sideways?margin.yx:margin);
        float planted=step(9.5,texelFetch(planting,ivec2(corner),0).r*255.);
        vec2 delta=nominal-(rnd-.5)*vec2(.104,.16);
        if(slot==0.&&splitCrop)delta.y-=.12;
        float size=(.82+.32*rnd.y)*(crop==8?1.85:(crop==4||crop==5?.75:1.));
        size*=max(.3,canopySize);
        vec2 toward=sideways?sun.zx:sun.xz;
        float core=1.-smoothstep(.015,.146,length(delta)/size);
        float shade=1.-smoothstep(.036,.343,length(delta+.056*toward*size)/size+.043*dust.g);
        float ao=(.48*core+.42*shade)*step(.018,rnd.x)*(1.-smoothstep(18.,33.,dist));
        furrow*=vec3(1.)-vec3(1.,.96,.83)*ao*planted*filled;
      }

      // Interleave foliage and exposed earth across the canopy. Uneven
      // ripening follows the slope, while a softer glint travels with gusts.
      float ripeness=clamp(.47+.79*chips.g+.59*rock.b+.41*hills.r+.27*fine.r,0.,1.);
      float gust=texture2D(grain,(P.xz-vec2(1.,-.22)*drift)*vec2(.0036,.0016)+chips.rg*.024).g-.5;
      float wave=gust*min(1.45,wind)*(crop==10?.57:.28);
      float tram=abs(fract(across/12.)-.5);
      float cover=mix(.63,crest,scale)*(.87+.13*smoothstep(.014,.067,tram+.002*fine.g));
      vec3 vegetables=foliage[crop];
      vec3 green=mix(vec3(.034,.097,.036),vec3(.126,.191,.042),ripeness);
      float leaves=crop==10?.075:(crop==9||crop==11?.19:(crop==6?.51:.26));
      vegetables=mix(vegetables,green,leaves+.13*(.5-ripeness));
      if(crop==8)vegetables=mix(vegetables,vec3(.75,.19,.009),
        .11+.63*scale*(1.-smoothstep(.10,.21,length(vec2(crown,along))+.056*fine.b)));
      vegetables*=mix(vec3(.72,.78,.91),vec3(1.16,1.08,.95),ripeness);
      vegetables*=max(.42,1.+.40*chips.b+.31*rock.g+.54*fine.b+.17*hills.b+wave);
      float stalk=smoothstep(12.,32.,dist);
      vegetables=mix(green,vegetables,smoothstep(.14,1.,age));
      bed=mix(furrow,vegetables,cover*stalk*canopySize);
      bed*=1.+.07*edge*scale;
      // Both sides of the aisle share a broken strip of low cover.
      float rim=t+.31*fine.g+.23*dust.b+.16*frost.x+.22*chips.r;
      bed=mix(bed,verge,.75*(1.-smoothstep(1.91,2.29,rim)));
    }else if(cell.x==1.){
      float frostline=smoothstep(.22,.48,chips.g+.32*rock.r+.21*leeward);
      bed=mix(verge,vec3(.665,.721,.727),frostline*.45);
      bed*=1.+.26*fine.r+.18*dust.r;
    }else{
      float edge=cell.x==2.?2.87:1.64;
      float grass=cell.x==3.?.0:smoothstep(edge-.43,edge+.33,t+.48*chips.g+.43*fine.r+.23*dust.g+.11*frost.z);
      float rut=tyre*scale*(cell.x==3.?0.:1.);
      float tread=smoothstep(.45,.68,sin(35.*u.y+abs(t-.88)*23.))*rut;
      bed=mix(dirt,verge,grass);
      bed*=.92+.17*dust.g+.38*fine.r+.21*frost.x+.19*frost.z;
      bed=mix(bed,soil,smoothstep(.18,.50,fine.b+.43*dust.g+.21*rock.r)*.52);
      bed*=1.-(.29+.39*damp)*rut+.14*tread;
      if(cell.x==4.)bed=mix(bed,soil,.59*smoothstep(1.62,2.22,t+.26*fine.g+.15*dust.r));
      if(cell.x==4.)bed=mix(bed,verge,.44*(1.-smoothstep(.12,.56,t+.31*chips.r)));
      bed+=vec3(.31,.35,.39)*rut*damp*(.04+.7*pow(spec,33.));
    }
    vec3 day=mix(vec3(.61,.7,.82),vec3(.34,.42,.64),dusk);
    vec3 sunlit=mix(vec3(1.25,1.15,.96),vec3(1.17,.79,.54),dusk);
    // Match direct canvas rendering and the sRGB farm depth target.
    vec3 fieldColor=max(vec3(.004),bed*mix(day,sunlit,light)*occl);
    col=linearToOutputTexel(vec4(fieldColor,1.)).rgb;
  }
}
`
