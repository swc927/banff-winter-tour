// Representative winter visitors. Coordinates within a lot are along its
// long axis (u) and across its aisle (v), all dimensions in metres.
import * as T from 'three';

export function parkingGeometry(ground) {
  const solids=[], shades=[], alpha=[], indices=[];
  let seed=1593;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const unitBox=new T.BoxGeometry(), wheel=new T.CylinderGeometry(1,1,1,14).rotateZ(Math.PI/2);
  const color=new T.Color(), p=new T.Vector3();
  const cos=Math.cos, sin=Math.sin;
  const tire=0x21232b, trim=0x383e47, ice=0xe8f1fc;

  function lot(X,Z,a,length,width,cars) {
    const world=(u,v)=>[X+u*cos(a)+v*sin(a),Z-u*sin(a)+v*cos(a)];
    function point(u,v,h) {
      const [x,z]=world(u,v);
      return [x,ground(x,z)+h,z];
    }
    function vertex(q,c) {
      solids.push(...q);
      shades.push(...color.setHex(c).toArray());
    }
    function tint(q,opacity) {
      const n=alpha.length/4;
      alpha.push(q[0],q[1],q[2],opacity);
      return n;
    }
    function step(i,stride) {
      indices.push(i,i+stride,i+1, i+1,i+stride,i+stride+1);
    }
    // Shallow irregular snow ridges pushed out to the long sides.
    for(const s of [-1,1]) {
      const n=Math.ceil(length*.7);
      let previous;
      for(let i=0;i<=n;i++) {
        const t=i/n,u=(t-.5)*(length-2);
        const h=(.52+.16*sin(u*1.3)+.29*random())*Math.min(1,t*7,(1-t)*7);
        const v=width/2-.87+.22*sin(u*2);
        const row=[[-1.2,-.2],[-.45,.74],[0,1],[.42,.84],[1.4,-.2]]
          .map(([x,y])=>point(u,(v+x)*s,h*y-.045));
        if(previous) for(let j=0;j<4;j++){
          const r=[previous[j],previous[j+1],row[j+1],row[j]];
          if(s<0) r.reverse();
          for(const k of [0,1,2,0,2,3]) vertex(r[k],j===0?0xd9e6f3:ice);
        }
        previous=row;
      }
    }
    // Compacted snow. The paired wheel marks curve into occupied spaces.
    function tracks(path,n,opacity) {
      for(const side of [-1,1]) for(let i=0;i<=n;i++) {
        const t=i/n, [u,v]=path(t), [u1,v1]=path(t+.001);
        const angle=Math.atan2(v1-v,u1-u);
        const fade=Math.min(1,t*6,(1-t)*8)*(.74+.26*random())*opacity;
        for(const edge of [-1,0,1]) {
          const d=side*.77+edge*.21;
          const j=tint(point(u-d*sin(angle),v+d*cos(angle),.024),edge?0:fade);
          if(i&&edge!==-1) step(j-4,3);
        }
      }
    }
    for(const s of [-1,1]) tracks(t=>[(t-.5)*length,s*1.25+.33*sin(7*t+s)],Math.ceil(length),.16);

    // A small set of silhouettes for hatchbacks, saloons and ski wagons.
    for(const [u,side,paint,style,load,rack] of cars) {
      const v=side*(width/2-4.35+random()*.4), [cx,cy,cz]=point(u,v,-.025);
      const heading=a+(random()-.5)*.13+(side<0?0:Math.PI)+(random()<.28?Math.PI:0);
      const C=cos(heading), S=sin(heading);
      const wide=style===2?.965:.90, front=style===0?-2.06:-2.31;
      const back=style===1?2.34:style===2?2.37:2.02;
      const roof=style===0?1.49:style===1?1.42:1.77;
      const rear=style===1?1.01:back-.51;
      const belt=style===2?1.10:.95;
      const dx=ground(cx+C,cz-S)-cy-.025, dz=ground(cx+S,cz+C)-cy-.025;
      const local=(x,y,z)=>[cx+x*C+z*S,cy+y+dx*x+dz*z,cz-x*S+z*C];
      const add=(x,y,z,c)=>vertex(local(x,y,z),c);
      const box=(x,y,z,w,h,l,c,geo=unitBox)=>{
        const pos=geo.attributes.position;
        for(const j of geo.index.array) {
          p.fromBufferAttribute(pos,j);
          add(p.x*w+x,p.y*h+y,p.z*l+z,c);
        }
      };
      // Chamfered cross sections taper into the bonnet, glass and roof.
      const ring=(w,y,f,b,r)=>[
        [-w+r,y,f],[w-r,y,f],[w,y,f+r],[w,y,b-r],
        [w-r,y,b],[-w+r,y,b],[-w,y,b-r],[-w,y,f+r]
      ];
      function shell(base,top,c,cap=c) {
        for(let i=0;i<8;i++){
          const j=(i+1)%8;
          for(const q of [base[i],top[i],top[j],top[j],base[j],base[i]]) add(...q,c);
        }
        for(let i=2;i<8;i++) for(const q of [top[0],top[i],top[i-1]]) add(...q,cap);
      }
      const sill=ring(wide,.45,front,back,.22);
      const shoulder=ring(wide,.83,front,back,.21);
      const hood=ring(wide-.06,belt,front+.12,back-.12,.16);
      shell(ring(wide-.085,.23,front+.06,back-.06,.16),sill,trim);
      shell(sill,shoulder,paint);
      shell(shoulder,hood,paint);
      const skirt=ring(wide-.082,belt,-1.30,style===1?1.84:back-.16,.12);
      const upper=ring(wide-.22,roof,-.55,rear,.12);
      shell(skirt,upper,style===1?0x405972:0x354d61,paint);
      for(const s of [-1,1]) {
        const post=(bottom,top,w,c)=>{
          const quad=[bottom,[bottom[0],bottom[1],bottom[2]+w],[top[0],top[1],top[2]+w],top];
          if(s>0) quad.reverse();
          for(const i of [0,1,2,0,2,3]) add(...quad[i],c);
        };
        for(const [f,z,w,c] of [[-1.19,-.44,.077,paint],[.16,.16,.086,tire],[skirt[3][2]-.14, rear-.26,.16,paint]])
          post([s*(wide-.076),belt,f],[s*(wide-.214),roof,z],w,c);
        box(s*(wide+.065),belt+.09,-.97,.23,.113,.158,paint);
        for(const z of [-.12,style===1?.91:1.21]) box(s*wide,.81,z,.035,.044,.21,0xadb5b8);
        box(.52*s,.744,front,.36,.145,.04,0xd5dfe4);
        box(.55*s,.743,back,.325,.151,.041,0xa2362d);
        for(const z of [front+.8,back-.79]) {
          const R=style===2?.372:.331, x=s*(wide-.052);
          box(x,R,z,.24,R,R,tire,wheel);
          box(x+s*.124,R,z,.012,R*.65,R*.65,0x9ca6b2,wheel);
          box(x+s*.133,R,z,.012,R*.43,R*.43,trim,wheel);
          for(let k=0;k<5;k++){
            const angle=k*Math.PI*.4;
            box(x+s*.142,R+cos(angle)*R*.40,z+sin(angle)*R*.40,.009,.056,.056,0x939fab);
          }
        }
      }
      box(0,.68,front,.67,.196,.03,tire);
      box(0,.56,back,.38,.144,.03,0xc6cdd2);
      shell(ring(wide-.205,roof-.037,-.595,rear+.039,.14),ring(wide-.237,roof+.034,-.55,rear,.16),paint);
      if(load>.12) {
        const f=-.50+random()*.21, b=rear-.04;
        const drift=(ring,scale)=>ring.map(([x,y,z],j)=>[
          x*(1-scale*(1+sin(z*11+j*7))),
          y+.008*cos(j*9), z+.042*sin(x*7+j*4)
        ]);
        shell(drift(ring(wide-.247,roof+.028,f,b,.22),.075),
          drift(ring(wide-.33,roof+.047+.115*load,f+.14,b-.13,.20),.091),ice);
        if(load>.41) shell(drift(ring(wide-.15,belt-.01,front+.24,-1.16,.16),.083),
          drift(ring(wide-.21,belt+.084*load,front+.35,-1.32,.16),.075),ice);
      }
      if(rack) {
        for(const z of [-.28,.93]) box(0,roof+.139,z,1.46,.066,.09,tire);
        shell(ring(.43,roof+.15,-.79,1.53,.19),ring(.37,roof+.40,-.43,1.33,.22),trim,0x68798a);
      }
      // Soft underbody occlusion in addition to directional shadows.
      for(let i=0;i<=6;i++) for(let j=0;j<=6;j++) {
        const x=(i-3)*.49, z=(j-3)*(back-front+1.2)/6;
        const [X,,Z]=local(x,0,z);
        const opacity=[0,.32,.65,.67,.65,.32,0];
        const k=tint([X,ground(X,Z)+.032,Z],opacity[i]*opacity[j]*1.8);
        if(i&&j) step(k-8,7);
      }
      const turn=u>0?-1:1;
      tracks(t=>[u+turn*5*(1-sin(t*Math.PI/2)),side*1.28+(v-side*1.28)*(1-cos(t*Math.PI/2))],14,.19);
    }
  }
  lot(55,338,.73,66,20,[
    [-22,-1,0x475869,2,.89,false],[-18.6,-1,0x953933,0,.33,false],
    [-5,1,0xc8c8bd,2,.43,true],[1.7,1,0x384344,1,.91,false],
    [11,-1,0x395778,2,.06,true],[14.55,-1,0xa5adb2,0,.93,false],[23,1,0x605850,2,.67,false]
  ]);
  lot(-40,366,.50,48,22,[[-8.3,1,0x2d4540,2,.78,true],[7,-1,0x815039,1,.94,false]]);
  unitBox.dispose(); wheel.dispose();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(solids,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  geo.computeVertexNormals();

  const marks=new T.BufferGeometry(), positions=[], colors=[];
  for(let i=0;i<alpha.length;i+=4) {
    positions.push(alpha[i],alpha[i+1],alpha[i+2]);
    colors.push(.065,.099,.145,alpha[i+3]);
  }
  marks.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  marks.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  marks.setIndex(indices);
  return [geo,marks]
}

export function addParking(scene,[geo,marks]) {
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}));
  mesh.name='Vehicles and ploughed snow';
  mesh.castShadow=mesh.receiveShadow=true;
  const tracks=new T.Mesh(marks,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
  }));
  tracks.name='Winter tyre tracks and contact shadows';
  scene.add(mesh,tracks);
}
