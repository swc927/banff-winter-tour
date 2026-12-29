import * as THREE from 'three'
const τ = Math.PI * 2;
const V = (x,y,z) => new THREE.Vector3(x,y,z);
export function seed(n) {
  return () => ((n = (Math.imul(n,1664525) + 1013904223) >>> 0)/4294967296);
}
export function grow(specimen) {
  const rng=seed(320938+specimen*977), rand=(a,b)=>a+(b-a)*rng();
  // Radius, live crown base, snow interception, whorls, crown taper,
  // bough sag and snow depth. Vary the crown, not only the scale.
  const [radius,base,snow,tiers,taper,sag,depth] = [
    [.149,.108,.79,23,.78,1.05,1.2], // full Engelmann spruce
    [.166,.105,.98,22,.70,1.16,1.6], // deep mantle
    [.098,.235,.44,20,.50,.86,.9],   // narrow subalpine crown
    [.146,.142,.62,22,.56,1.09,1.12],
    [.120,.269,.31,18,.52,.79,.82],  // exposed lodgepole
    [.114,.096,.89,24,.85,1.21,1.41],
    [.175,.129,.94,21,.71,1.01,1.53], // broad, sheltered fir
    [.092,.186,.69,22,.65,.84,.97]
  ][specimen];
  const positions=[], normals=[], uv=[], colors=[], index=[];
  const vertex=(pos,n,x,y,value)=>{
    positions.push(pos.x,pos.y,pos.z);
    normals.push(n.x,n.y,n.z);
    uv.push(x/1536,1-y/1024);
    colors.push(value*.976,value,value*1.025);
  };
  const strip=(cols,rows)=>{
    let start=positions.length/3-rows*cols;
    for(let i=0;i<rows-1;i++) for(let j=0;j<cols-1;j++) {
      const a=start+i*cols+j,b=a+cols;
      index.push(a,a+1,b,b,a+1,b+1);
    }
  };
  const sway=rand(-.023,.023);
  const spine=h=>V(h*(sway+h*.005),h,.0024*Math.sin(h*5));
  const trunkRadius=radius*rand(.057,.079);
  const ring=8;
  for(let i=0; i<15; i++) {
    const h=i/14;
    const diameter=trunkRadius*(1.03-h)**.72*(i===0?1.53:1);
    for(let j=0;j<=ring;j++){
      const a=-τ*j/ring;
      const n=V(Math.cos(a),0,Math.sin(a));
      const pos=spine(h).addScaledVector(n,diameter*(1+.04*Math.sin(a*3+1.4)));
      vertex(pos,n,1234+272*j/ring,i%2?974:30,i<2?.88:.48);
    }
  }
  strip(ring+1,15);

  // Each bough consists of an arched, continuous crown, hanging sprays along
  // the flanks and optional snow pillows with rounded edges above the twigs.
  function branch(h,angle,length,secondary=false) {
    const d=V(Math.cos(angle),0,Math.sin(angle));
    const p=V(-d.z,0,d.x);
    const start=spine(h);
    const drop = sag*rand(.16,.442)*(1.1-.38*h) - .115*Math.pow(h,9);
    const crook = rand(-.2,.2);
    const width = rand(.275,.42);
    const laden = rng()<snow*(.94+.12*h);
    const offset=laden?600:0;
    const light=rand(.91,1.13)*(.73+h*.30);
    const center=t=>{
      const loc=start.clone().addScaledVector(d,length*t).addScaledVector(p,crook*t*t*length);
      loc.y+=length*(-drop*t-.04*Math.sin(Math.PI*t)+.036*t*t*t);
      return loc;
    };
    const rows=secondary?3:4;
    for(let i=0;i<rows;i++){
      const t=i/(rows-1);
      const mid=center(t);
      for(const f of [-1,0,1]){
        const loc=mid.clone().addScaledVector(p,f*width*length);
        loc.y-=Math.abs(f)*length*(.12+.1*t);
        const n=V(0,1,0).addScaledVector(p,f*.8).addScaledVector(d,drop+.16-.33*t).normalize();
        vertex(loc,n,offset+300+f*299,678-675*t,light*(.44+.56*t));
      }
    }
    strip(3,rows);
    // The upright parts of the sprays keep the bough legible from below
    // and allow the shadowed needles to protrude beneath the snow.
    const sprays=secondary?2:7;
    for(let i=0;i<sprays;i++){
      const sign=i%2?1:-1;
      const t=.17+(Math.floor(i/2)+rng()*.7)*1.35/sprays;
      const root=center(t);
      const hang=length*rand(.23,.465);
      const lines=2;
      const tilt=rand(-.5,.5);
      const b=V(d.x,0,d.z).addScaledVector(p,tilt);
      const n=p.clone().multiplyScalar(-1).addScaledVector(d,tilt);
      n.y=-sign*.45;
      n.normalize();
      const covered=rng()<snow*(.4+.37*depth)?600:0;
      for(let k=0;k<lines;k++){
        const f=k/(lines-1);
        for(const side of [-1,1]){
          const loc=root.clone().addScaledVector(p,sign*length*(.067+(.15+.055*side)*Math.sqrt(f)));
          loc.addScaledVector(b,hang*(.51*f+side*.30));
          loc.y-=hang*(.05+f*.98);
          vertex(loc,n,covered+300+299*side,678-f*675,light*(.48+.24*t-.12*f));
        }
      }
      strip(2,lines);
    }
    if(!secondary && laden){
      const begin=rand(.045,.34), end=rand(.66,.98);
      const height=length*rand(.064,.138)*depth;
      const extent=length*rand(.13,.246)*Math.sqrt(depth);
      const shift=rand(-.073,.073);
      for(let i=0;i<5;i++){
        const t=begin+(end-begin)*i/4;
        const mid=center(t).addScaledVector(p,shift*length);
        const scale=[.048,.84,1,.74,.036][i]*rand(.84,1.14);
        for(let j=0;j<4;j++){
          const a=(j/3-.5)*3.57;
          const loc=mid.clone().addScaledVector(p,Math.sin(a)*scale*extent);
          loc.y+=Math.cos(a)*height*scale*rand(.77,1.18)-(.017+.02*t*t)*length;
          const n=p.clone().multiplyScalar(Math.sin(a));
          n.y=Math.cos(a);
          n.addScaledVector(d,drop+(i-2)*.25).normalize();
          vertex(loc,n,38+j*353,735+i*62,light*(.79+.31*t));
        }
      }
      strip(4,5);
    }
  }
  let phase=rand(0,τ);
  for(let tier=0;tier<tiers;tier++) {
    const progress=tier/(tiers-1);
    const h=base+(.99-base)*(progress**.79);
    const whorl=specimen===4?.75+.25*Math.cos(tier*.99):1;
    const reach=radius*whorl*(1-progress*.97)**taper*rand(.8,1.17);
    const count=4+Math.floor(rng()*3);
    for(let j=0;j<count;j++) {
      const y=Math.min(.993,h+rand(-.021,.021)*(1.13-progress*.39));
      const a=phase+τ*j/count+rand(-.44,.44);
      branch(y,a,reach*rand(.69,1.13));
    }
    for(let k=0;k<3;k++)
      branch(h+(.021-progress*.017),phase+rand(0,τ),reach*rand(.38,.76),true);
    phase+=2.39996;
  }
  const geo=new THREE.BufferGeometry();
  for(const [key,data,size] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uv,2]]) {
    geo.setAttribute(key,new THREE.Float32BufferAttribute(data,size));
  }
  geo.setIndex(index);
  geo.computeBoundingBox();
  return geo;
}
