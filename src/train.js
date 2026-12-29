// Original wide-cab mountain freight locomotive. Direct longitudinal measurements
// are in metres, relative to the rail head. All rolling stock faces local +Z.
import * as T from 'three';
import {enamel} from './optics.js'

const railHeight = 0.27, motorLength = 22.3, carLength = 18.6;
const red = 0xdc2019, ox = 0x951d19, wine = 0x60191b, cream = 0xfff0cd;
const coal = 0x17181d, iron = 0x333337, alloy = 0x79716b, snow = 0xf5faff;
const both = [-1, 1], axis = new T.Vector3(0, 1, 0);
const vec = a => new T.Vector3(...a);
const palette = new Map();
function paintColor(hex) {
  let c=palette.get(hex);
  if (!c) { c=new T.Color(hex); palette.set(hex,c); }
  return c;
}
function randomStream() {
  let s = 82;
  return () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;
}

// Batch small, differently painted parts in a single indexed geometry.
function kit() {
  const p = [], c = [], uv = [], i = [], normals=[];
  function face(points, paint, normal, coords) {
    const [a,b,d] = points;
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2];
    const vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const flip=normal && nx*normal[0]+ny*normal[1]+nz*normal[2]<0 ? 1 : 0;
    const scale=(flip ? -1 : 1)/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
    const base=p.length/3;
    const plane=Math.abs(ny*scale)>.68 ? 1 : Math.abs(nz*scale)>.68 ? 2 : 0;
    const tint=Array.isArray(paint) ? null : paintColor(paint);
    for (let j=0;j<points.length;j++) {
      const v=points[j], x=v[0], y=v[1], z=v[2];
      p.push(x,y,z); normals.push(nx*scale,ny*scale,nz*scale);
      const col=tint || paintColor(paint[j]);
      c.push(col.r,col.g,col.b);
      if (coords) uv.push(coords[j][0],coords[j][1]);
      else uv.push((plane === 0 ? z : x) / 3, (plane === 1 ? z : y) / 4);
    }
    for (let j=1;j<points.length-1;j++) i.push(base,base+j+flip,base+j+1-flip);
  }
  function box(x,y,z,w,h,l,color) {
    const X=x+w*.5,Y=y+h*.5,Z=z+l*.5;
    x-=w*.5; y-=h*.5; z-=l*.5;
    const a=[x,y,z],b=[X,y,z],d=[x,Y,z],e=[X,Y,z];
    const f=[x,y,Z],g=[X,y,Z],j=[x,Y,Z],k=[X,Y,Z];
    face([f,g,k,j],color); face([b,a,d,e],color);
    face([g,b,e,k],color); face([a,f,j,d],color);
    face([j,k,e,d],color); face([a,b,g,f],color);
  }
  function rod(start,end,r,color,N=6,cap=false,r2=r) {
    const a=vec(start), b=vec(end), dir=b.clone().sub(a).normalize();
    const u=dir.clone().cross(Math.abs(dir.y) > .98 ? new T.Vector3(1,0,0) : axis).normalize();
    const v=dir.clone().cross(u);
    const lower=[],upper=[];
    for(let j=0;j<N;j++) {
      const t=2*Math.PI*j/N, off=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));
      lower.push(a.clone().addScaledVector(off,r).toArray());
      upper.push(b.clone().addScaledVector(off,r2).toArray());
    }
    for(let j=0;j<N;j++) {
      const k=(j+1)%N;
      face([lower[j],lower[k],upper[k],upper[j]],color);
    }
    if(cap) { face(lower.reverse(),color); face(upper,color); }
  }
  function pipe(points,r,color) {
    for(let j=1;j<points.length;j++) rod(points[j-1],points[j],r,color);
  }
  function hull(rows,color) {
    for(let j=1;j<rows.length;j++) {
      const a=rows[j-1], b=rows[j];
      for(let k=0;k<a.length;k++) {
        const l=(k+1)%a.length;
        face([a[k],a[l],b[l],b[k]],color);
      }
    }
    face(rows[0].slice().reverse(),color);
    face(rows.at(-1),color);
  }
  function geometry() {
    const g = new T.BufferGeometry();
    g.setIndex(i);
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    return g;
  }
  return {box,rod,pipe,face,hull,geometry};
}

// Fine chipped enamel, dark rain streaks, road dust at sill level.
function weathering() {
  const rand=randomStream(), N=256, data=new Uint8Array(N*N*4);
  for(let x=0;x<N;x++) {
    let drip=rand()**5;
    for(let y=0;y<N;y++) {
      const k=(y*N+x)*4, dust=Math.max(0,1-y/(N*.52));
      if(rand()<.011) drip=rand()**4;
      const tone=255-14*rand()-14*drip-27*dust-45*rand()**49;
      data[k]=tone; data[k+1]=tone-4*dust; data[k+2]=tone-5*dust; data[k+3]=255;
    }
  }
  const tex=new T.DataTexture(data,N,N);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter; tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true; tex.needsUpdate=true;
  return tex;
}

function bogie(k,z,engine) {
  const {box,rod}=k;
  const r=engine ? .533 : .46, t=engine?1.85:.96;
  box(0,.76,z,1.25,.6,2*t+.38,coal);
  for(const d of both) {
    box(d*1.04,.83,z,.21,.34,2*t+.45,iron);
    box(d*1.14,.93,z,.05,.072,2*t+.24,alloy);
    for(const dz of engine ? [-t,0,t] : [-t,t]) {
      const Z=z+dz;
      rod([d*.66,r,Z],[d*.83,r,Z],r,coal,engine?14:10,true);
      box(d*1.07,.65,Z,.24,.36,.47,iron);
      rod([d*1.12,r+.07,Z],[d*1.27,r+.07,Z],.17,0x52463d,8,true);
      if(!engine) continue;
      rod([d*1.26,r+.07,Z],[d*1.32,r+.07,Z],.11,coal,8,true);
      box(d*1.11,1.11,Z,.2,.05,.43,0xa1b0bc);
      for(const side of both) {
        box(d*1.065,.68,Z+side*.37,.19,.43,.14,coal);
        for(let j=0;j<4;j++) box(d*1.12,.55+j*.09,Z+side*.37,.17,.04,.16,0x5a5351);
      }
    }
    if(engine) for(const a of both) {
      rod([d*1.24,.83,z+a*.64],[d*1.24,.83,z+a*1.2],.14,0x514e4a,8,true);
      box(d*1.21,.71,z+a*.92,.17,.07,1.02,iron);
      k.pipe([[d*1.26,.76,z+a*1.03],[d*1.26,1.12,z+a*1.45],[d*1.23,1.17,z+a*2.2]],.031,coal);
    }
  }
}

function markings(group,number) {
  const sheet=document.createElement('canvas');
  sheet.width=1024; sheet.height=512;
  const ctx=sheet.getContext('2d');
  ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle='#fff4d6';
  ctx.font='900 275px Arial, sans-serif';
  ctx.fillText(number,512,154);
  ctx.font='bold 53px Arial, sans-serif';
  ctx.fillText('M O U N T A I N   D I V I S I O N',512,326);
  ctx.font='900 108px Arial, sans-serif';
  ctx.fillText('S  U  M  M  I  T',512,437);
  const map=new T.CanvasTexture(sheet);
  map.colorSpace=T.SRGBColorSpace; map.anisotropy=4;
  const labels=kit();
  function decal(x,y,z,w,h,side,v0,v1) {
    const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+(side?0:u*w/2),y+v*h/2,z-side*u*w/2]);
    labels.face(pts,0xffffff,null,[[0,v0],[1,v0],[1,v1],[0,v1]]);
  }
  for(const d of both) {
    decal(d*.87,4.405,8.301,1.02,.206,0,.43,.98);
    decal(d*1.569,2.47,6.61,2.19,.81,d,.267,1);
    decal(d*1.008,3.55,-1.43,8.85,.79,d,0,.27);
  }
  const mesh=new T.Mesh(labels.geometry(),new T.MeshLambertMaterial({map,alphaTest:.28}));
  group.add(mesh);
}

function engineBodies() {
  const k=kit(), {box,face,rod,hull,pipe}=k;
  const rand=randomStream();
  const row=(y,w,a,b)=>[[-w,y,a],[-w,y,b],[w,y,b],[w,y,a]];
  const cab=(y,w,rear,tip,corner)=>[[-w,y,rear],[-w,y,tip-corner],[-w+corner,y,tip],
    [w-corner,y,tip],[w,y,tip-corner],[w,y,rear]];

  // Deck, fuel tanks, traction assemblies and couplers.
  box(0,1.38,0,2.67,.41,20.53,coal);
  box(0,1.675,0,3.09,.19,20.77,0x28282b);
  box(0,1.786,0,3.11,.042,20.74,0xbeccd8);
  hull([row(.27,.82,-4.36,4.17),row(.58,1.19,-4.36,4.17),row(1.19,1.19,-4.36,4.17)],iron);
  for(const d of both) {
    bogie(k,d*7.7,true);
    box(0,.91,d*10.55,.32,.31,1.14,coal);
    box(-.04,.93,d*10.99,.42,.38,.29,0x4d3931);
    box(.12,.93,d*11.1,.14,.32,.16,0x342b28);
    box(d*1.527,1.49,0,.067,.23,18.8,iron);
    box(d*1.566,1.565,0,.018,.066,18.79,cream);
    rod([d*1.27,.99,-4.35],[d*1.27,.99,4.12],.17,0x24272b,12,true);
    for(let z=-4;z<=4;z+=1.55) box(d*1.197,.78,z,.034,.67,.085,0x555357);
    for(let z=-9;z<=9;z+=1.12) box(d*1.575,1.425,z,.021,.066,.206,0xffc024);
  }

  // Red cowl with chamfered corners and a raised cab with tapered roof.
  hull([cab(1.8,1.56,5.03,8.46,.35),cab(3.34,1.56,5.03,8.46,.35),
    cab(4.34,1.56,5.03,8.20,.35), cab(4.61,1.04,5.03,8.2,.11)],red);
  hull([cab(1.805,1.475,7.96,10.03,.46),cab(2.988,1.475,7.96,10.03,.46),
    cab(3.342,1.175,7.96,10.03,.16)],red);
  hull([cab(3.347,1.18,8.46,10.04,.17),cab(3.39,1.16,8.46,10.01,.17)],snow);
  box(0,4.636,6.62,2.06,.063,3.13,snow);
  box(0,4.56,8.24,2.67,.073,.29,ox);
  box(0,4.61,8.24,2.69,.044,.31,snow);
  box(0,4.34,8.21,2.99,.27,.166,red);
  box(0,4.258,8.28,3.06,.06,.24,ox);
  box(0,4.292,8.38,3.06,.022,.058,snow);
  for(const d of both) {
    box(d*.87,4.405,8.277,.945,.214,.033,coal);
    box(d*1.519,4.24,6.47,.405,.064,2.36,ox);
    box(d*1.52,4.285,6.47,.42,.028,2.35,snow);
    const wind=(x0,x1,y0,y1,z,col)=>face([[d*x0,y0,z-.26*(y0-3.34)],[d*x1,y0,z-.26*(y0-3.34)],
      [d*x1,y1,z-.26*(y1-3.34)],[d*x0,y1,z-.26*(y1-3.34)]],col,[0,0,1]);
    wind(.038,1.33,3.393,4.21,8.51,coal);
    wind(.091,1.27,3.45,4.161,8.522,[0x152431,0x273b49,0x7796a8,0x4a6b82]);
    rod([d*.43,3.42,8.55],[d*1,3.77,8.46],.019,coal);
    rod([d*.64,3.643,8.502],[d*1.19,3.888,8.443],.023,coal);
    for(const z of [6.08,7.02]) {
      box(d*1.566,3.783,z,.027,.966,.93,coal);
      face([[d*1.584,3.36,z-.42],[d*1.584,3.36,z+.42],[d*1.584,4.21,z+.42],[d*1.584,4.21,z-.42]],
        [0x152431,0x273b49,0x7796a8,0x4a6b82],[d,0,0]);
    }
    pipe([[d*1.49,3.41,7.65],[d*1.84,3.56,7.8],[d*1.84,4.03,7.8],[d*1.49,4.15,7.65]],.022,iron);
    box(d*1.84,3.784,7.8,.15,.42,.057,iron);
    for(let j=0;j<7;j++) box(d*1.495,2.15+j*.091,8.86,.04,.058,.76,ox);
    // Reflective nose lines, split around the door.
    face([[d*.08,2.296,10.043],[d*1.013,2.68,10.043],[d*1.013,2.826,10.043],[d*.08,2.446,10.043]],cream,[0,0,1]);
    face([[d*1.013,2.68,10.043],[d*1.482,2.857,9.573],[d*1.482,3.007,9.573],[d*1.013,2.826,10.043]],cream,[d,0,1]);
    box(d*.739,2.353,10.051,.025,.98,.017,ox);
    for(const y of [2.07,2.94]) box(d*.754,y,10.08,.07,.132,.033,alloy);
    for(const z of [5.37,7.72]) box(d*1.568,2.48,z,.018,1.233,.024,ox);
  }

  // Engine access panels, radiator, fans and exhaust.
  box(0,3,-2.29,1.994,2.43,14.64,red);
  hull([row(4.20,.997,-9.61,5.03),row(4.483,.702,-9.61,5.03)],ox);
  box(0,4.504,-2.29,1.39,.074,14.56,0xd2d5d4);
  hull([row(3.4,1.02,-9.7,-5.1),row(3.787,1.51,-9.7,-5.1),row(4.49,1.51,-9.7,-5.1)],red);
  box(0,4.509,-7.4,3.03,.081,4.61,snow);
  box(0,3.132,4.04,2.41,2.663,1.94,ox);
  box(0,4.491,4.04,2.39,.08,1.943,snow);
  for(const d of both) {
    for(let j=0;j<19;j++) {
      const z=-9.3+j*.638;
      box(d*1.005,2.48,z,.016,1.27,.019,ox);
      box(d*1.034,2.57,z+.073,.035,.174,.035,iron);
      box(d*1.009,2.1,z+.28,.018,.12,.48,ox);
      if(j%4===0) box(d*1.023,2.877,z+.18,.017,.071,.14,cream);
    }
    box(d*1.527,4.055,-7.396,.032,.628,4.31,coal);
    for(let j=0;j<7;j++) box(d*1.55,3.796+j*.087,-7.396,.062,.034,4.31,0x554746);
    for(let j=0;j<=8;j++) box(d*1.564,4.055,-9.551+j*.539,.057,.657,.045,ox);
    box(d*1.212,3.805,4.04,.025,.992,1.69,coal);
    for(let j=0;j<16;j++) box(d*1.242,3.36+j*.058,4.04,.042,.018,1.71,0x60544b);
    for(let j=0;j<5;j++) box(d*1.235,2.104+j*.165,4.04,.04,.049,1.64,wine);
    // Side walk and ladders at each end.
    for(let j=0;j<13;j++) {
      const z=-10.24+j*1.255;
      rod([d*1.526,1.747,z],[d*1.555,2.838,z],.024,j===0?cream:ox);
    }
    rod([d*1.555,2.838,-10.22],[d*1.555,2.838,5],.028,red);
    for(const a of both) {
      for(let j=0;j<4;j++) {
        box(d*1.335,.44+j*.37,a*(10.292-j*.225),.631,.117,.36,iron);
        box(d*1.335,.5+j*.37,a*(10.414-j*.225),.619,.023,.106,snow);
      }
      pipe([[d*1.639,.44,a*10.38],[d*1.639,1.62,a*10.38],[d*1.595,2.78,a*9.373],[d*1.546,2.78,a*8.9]],.029,cream);
      pipe([[d*1.091,1.58,a*10.33],[d*1.091,2.726,a*10.417],[d*.922,2.884,a*10.417],
        [d*.813,2.884,a*10.417],[d*.813,1.793,a*10.417]],.028,cream);
    }
  }
  for(const z of [-8.51,-6.31]) {
    rod([0,4.51,z],[0,4.573,z],.936,coal,24,true);
    for(let q=-8;q<=8;q++) box(q*.1,4.591,z,.034,.032,Math.sqrt(.861-q*q*.01)*2,alloy);
  }
  box(0,4.562,-1.08,.77,.28,1.41,iron);
  box(0,4.714,-1.08,.612,.04,1.313,coal);
  for(let j=-1;j<=1;j++) {
    const x=j*.19;
    rod([x,4.62,4.92],[x,4.685,5.354+j*.089],.047,iron,9,true,.099);
  }

  // Plow, air hoses, lamps, and irregular packed snow on the pilot.
  for(const d of both) {
    face([[0,.084,10.956],[d*1.622,.086,10.43],[d*1.474,.857,10.152],[0,.897,10.485]],0x3a3a3d,[0,0,1]);
    rod([0,.106,10.96],[d*1.623,.106,10.43],.052,alloy);
    // Snow lies along the bevel, with a ragged edge on the vertical face.
    let prev;
    for(let j=0;j<=43;j++) {
      const x=1.619*j/43, z=10.97-.321*x;
      const h=.044+rand()*.057+.043*Math.sin(18*x)+.075*rand()**3;
      const next=[[x*d,.091,z+.043],[x*d,.111+h*.57,z+.03],[x*d,.108+h,z-h*.441]];
      if(prev) {
        face([prev[0],next[0],next[1],prev[1]],0xb9c9d5,[0,0,1]);
        face([prev[1],next[1],next[2],prev[2]],snow,[0,0,1]);
      }
      prev=next;
    }
    for(let j=0;j<3;j++) {
      const x=d*(.416+j*.16);
      pipe([[x,1.32,10.479],[x,.641,10.737],[x+d*.072,.473,10.796],[x+d*.14,.48,10.782]],.032,coal);
      box(x+d*.14,.48,10.782,.075,.074,.083,alloy);
    }
    box(d*.848,1.623,10.397,.39,.41,.211,iron);
  }
  box(0,1.207,10.347,2.26,.59,.2,iron);
  box(0,1.67,10.422,1.27,.262,.154,ox);
  box(0,1.826,10.422,1.27,.051,.164,snow);
  box(0,2.883,10.082,.35,.61,.095,wine);
  const lamps=kit();
  for(const [x,y,z,r] of [[0,3.021,10.142,.116],[0,2.749,10.142,.116],[-.848,1.623,10.53,.129],[.848,1.623,10.53,.129]]) {
    rod([x,y,z-.043],[x,y,z+.032],r*1.21,alloy,12,true);
    lamps.rod([x,y,z+.031],[x,y,z+.047],r,0xffffdd,16,true);
  }
  return [k.geometry(),lamps.geometry()];
}

function locomotive(paint,bodyGeo,lampGeo) {
  const group=new T.Group(), glow=flare();
  for(const [x,y,z] of [[0,3.021,10.142],[0,2.749,10.142],[-.848,1.623,10.53],[.848,1.623,10.53]]) {
    {
      const halo=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xffb359,blending:T.AdditiveBlending,
        depthWrite:false,transparent:true,opacity:.84,toneMapped:false}));
      halo.position.set(x,y,z+.155); halo.scale.set(1.62,1.62,1);
      group.add(halo);
    }
  }
  const body=new T.Mesh(bodyGeo,paint);
  body.castShadow=body.receiveShadow=true;
  const leadLights=new T.Mesh(lampGeo,new T.MeshBasicMaterial({color:0xfff6d1,toneMapped:false}));
  group.add(body,leadLights);
  const second=new T.Group();
  second.add(body.clone(),new T.Mesh(leadLights.geometry,new T.MeshBasicMaterial({color:0x727a77})));
  markings(group,'9327'); markings(second,'9654');
  return [group,second];
}

function flare() {
  const img=document.createElement('canvas'); img.width=img.height=96;
  const g=img.getContext('2d'), grad=g.createRadialGradient(48,48,0,48,48,48);
  for(const [stop,a] of [[0,1],[.12,.78],[.23,.38],[.58,.077],[1,0]]) grad.addColorStop(stop,'rgba(255,255,255,'+a+')');
  g.fillStyle=grad; g.fillRect(0,0,96,96);
  return new T.CanvasTexture(img);
}

function freightCar(paint, color, hopper) {
  const k=kit(), {box,rod,hull}=k;
  for(const d of both) {
    bogie(k,6.95*d,false);
    box(0,.925,8.83*d,.33,.29,.99,iron);
    box(0,.925,9.17*d,.38,.34,.21,0x48332b);
    box(d*1.38,1.22,0,.1,.26,17.63,iron);
    for(let j=-8;j<=8;j+=2) box(d*1.454,1.205,j,.018,.065,.22,0xfeb637);
  }
  box(0,1.24,0,2.765,.25,17.54,coal);
  if(hopper) {
    const rect=(w,y,z,l)=>[[-w,y,z-l],[-w,y,z+l],[w,y,z+l],[w,y,z-l]];
    hull([rect(1.32,1.31,0,7.88),rect(1.47,2.22,0,8.6),
      rect(1.47,4.31,0,8.6),rect(.83,4.568,0,8.58)],color);
    for(const z of [-3.54,0,3.54]) {
      hull([rect(.63,.36,z,.59),rect(1.38,1.4,z,1.669)],color);
      box(0,.37,z,1.45,.09,1.24,iron);
    }
    box(0,4.578,0,1.69,.123,17.14,snow);
    box(0,4.692,0,.63,.105,16.84,alloy);
    box(0,4.77,0,.69,.064,16.84,snow);
  } else {
    box(0,2.898,0,2.867,3.091,17.59,color);
    box(0,4.481,0,3.018,.127,17.688,snow);
    for(let j=-7;j<=7;j++) box(0,4.556,j*1.188,2.972,.041,.154,0xc6cbd1);
  }
  for(const d of both) {
    for(let j=-10;j<=10;j++) {
      if(!hopper && Math.abs(j)<3) continue;
      box(1.47*d,2.887,j*.838,.11,2.973,.095,color);
    }
    box(d*1.49,4.305,0,.114,.053,17.34,snow);
    if(!hopper) {
      box(d*1.475,2.923,0,.139,2.873,4.103,color);
      for(let j=-4;j<=4;j++) box(1.547*d,2.92+j*.285,0,.084,.08,4.082,color);
      for(const z of [-2,0,2]) box(1.591*d,2.923,z,.038,2.859,.054,iron);
      box(d*1.564,1.499,0,.093,.079,7.947,iron);
    }
    for(let j=0;j<10;j++) box(d*1.56,1.28+j*.32,7.93*d,.052,.046,.462,iron);
    for(const a of both) rod([d*1.555,1.24,d*7.93+a*.22],[d*1.555,4.33,d*7.93+a*.22],.028,iron,4);
    for(let j=0;j<6;j++) box(d*1.532,2.21+j*.081,6.279*d,.014,.036,.345+Math.sin(j)*.137,cream);
  }
  const wagon=new T.Mesh(k.geometry(),paint);
  wagon.castShadow=wagon.receiveShadow=true;
  return wagon;
}

// Extrude a continuous section over the alignment. The rail head centres
// are 1.51 m apart, giving a clear gauge of 1.435 m between 75 mm heads.
function track(scene,map,baked) {
  const winter=new T.MeshLambertMaterial({vertexColors:true,map});
  const steel=new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.27});
  // Contact shading remains on the track, including when real-time sun
  // shadows are culled outside the camera's high-resolution cascade.
  const lead={value:0};
  for(const mat of [winter,steel]) {
    mat.onBeforeCompile=shader=>{
      shader.uniforms.lead=lead;
      shader.vertexShader='varying vec2 trackUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ntrackUV=uv/vec2(.76,.33);');
      shader.fragmentShader='varying vec2 trackUV; uniform float lead;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float s=lead-trackUV.y;
        float inShadow=smoothstep(-1.,1.95,s)*(1.-smoothstep(637.,640.,s));
        float strength=1.-smoothstep(.84,2.1,abs(trackUV.x));
        diffuseColor.rgb*=1.-.67*inShadow*strength;`);
    };
  }
  for(let i=0;i<30;i++){
    const strip=new T.Mesh(baked[i],i%3===0?winter:steel)
    strip.receiveShadow=true
    scene.add(strip)
  }
  const data=baked[30].attributes.transforms.array
  const ties=new T.InstancedMesh(new T.BoxGeometry(2.66,.084,.219),
    new T.MeshLambertMaterial({color:0x645550}),data.length/16)
  ties.instanceMatrix.array.set(data)
  ties.receiveShadow=true
  scene.add(ties)
  return lead;
}

export function trainGeometry(path){
  const result=[];
  const shade=0x8394a6,rand=randomStream();
  // Reuse frame samples for the snow bed and both rail sections.
  const allFrames=new Map();
  function ribbon(start,end,profile) {
    const pos=[], col=[], index=[], uv=[];
    const count=profile.length, steps=Math.ceil((end-start)/1.45);
    for(let j=0;j<=steps;j++) {
      const s=start+(end-start)*j/steps;
      let frame=allFrames.get(s);
      if(!frame) {
        const pos=path(s), d=path(s+.3).sub(path(s-.3)).normalize();
        frame={pos,rx:d.z,rz:-d.x};
        allFrames.set(s,frame);
      }
      for(let k=0;k<count;k++) {
        const [x,y,tint,jitter=0]=profile[k];
        pos.push(frame.pos.x+x*frame.rx,frame.pos.y+y+(rand()-.5)*jitter,frame.pos.z+x*frame.rz);
        const c=paintColor(tint);
        col.push(c.r,c.g,c.b); uv.push(x*.76,s*.33);
        if(j && k) {
          const a=(j-1)*count+k-1;
          index.push(a,a+count,a+1,a+1,a+count,a+1+count);
        }
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(col,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(index); geometry.computeVertexNormals();
    result.push(geometry);
  }
  const half=[[.36,.192,0xebf2fb,.029],[.624,.155,0xb5c2ce,.031],
    [.71,.098,0x4a4241],[.83,.106,0x473f3d],[.992,.14,shade,.054],
    [1.39,.157,0xe5eff9,.07],[1.686,.143,0xeef4ff,.12],[2.39,-.072,snow,.084]];
  const snowBed=[...half.map(([x,...rest])=>[-x,...rest]).reverse(),[0,.202,snow,.035],...half];
  const rails=[];
  for(const d of both) {
    const x=d*.755;
    rails.push([[x-.0375,.083,0x392928],[x-.0375,railHeight-.009,0x574944],
      [x-.031,railHeight,0xc7c6c0],[x+.031,railHeight,0xbdbbbe],
      [x+.0375,railHeight-.009,0x574944],[x+.0375,.083,0x392928]]);
  }
  for(let start=-1100;start<1500;start+=260) {
    ribbon(start,start+260,snowBed);
    for(const section of rails) ribbon(start,start+260,section);
  }
  const N=4333, ties=new T.InstancedMesh(new T.BoxGeometry(2.66,.084,.219),
    new T.MeshLambertMaterial({color:0x645550}),N);
  const t=new T.Object3D();
  for(let i=0;i<N;i++) {
    const s=-1100+i*.6;
    const tangent=path(s+.2).sub(path(s-.2));
    t.position.copy(path(s)); t.position.y+=.076+rand()*.018;
    t.rotation.y=Math.atan2(tangent.x,tangent.z); t.updateMatrix(); ties.setMatrixAt(i,t.matrix);
  }
  const matrices=new T.BufferGeometry();
  matrices.setAttribute('transforms',new T.BufferAttribute(ties.instanceMatrix.array,16));
  result.push(matrices);

  result.push(...engineBodies());
  const paint=new T.MeshStandardMaterial();
  const cars=[0x943425,0x783729,0xc1b4a4,0x9b9589,0x7e4032,0x414951,0xa14c37,0xa06542];
  cars.forEach((color,j)=>result.push(freightCar(paint,color,j===2||j===3||j===6).geometry));
  return result;
}

export function addTrain(scene,path,uniforms,baked) {
  const map=weathering();
  const lead=track(scene,map,baked);
  const paint=new T.MeshStandardMaterial({vertexColors:true,map,roughness:.66,metalness:.067});
  enamel(paint,uniforms)
  const engines=locomotive(paint,baked[31],baked[32]);
  const cars=baked.slice(33).map(g=>{
    const car=new T.Mesh(g,paint);
    car.castShadow=car.receiveShadow=true;
    return car;
  });
  const consist=engines.concat(Array.from({length:32},(_,j)=>cars[j%cars.length].clone()));
  scene.add(...consist);
  function update(noseS) {
    lead.value=noseS;
    let s=noseS;
    for(let j=0;j<consist.length;j++) {
      const car=consist[j], len=j<2?motorLength:carLength;
      // For each vehicle solve the chord through its two truck pivots.
      const t=j<2?7.7:6.95, mid=s-len/2;
      const front=path(mid+t), rear=path(mid-t);
      car.position.lerpVectors(front,rear,.5);
      car.position.y+=railHeight;
      car.rotation.y=Math.atan2(front.x-rear.x,front.z-rear.z);
      s-=len;
    }
  }
  update.engine=engines[0];
  update(0);
  return update;
}
