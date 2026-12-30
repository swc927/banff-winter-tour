import * as THREE from 'three'
const τ=Math.PI*2
const V=(x,y,z)=>new THREE.Vector3(x,y,z)
const {min,max,cos,sin,round}=Math
export function seed(n) {
  return () => ((n = (Math.imul(n,1664525) + 1013904223) >>> 0)/4294967296)
}

// Radii and heights are fractions of mature height. The same models are
// used to bake the far silhouettes and to draw the near, moving crowns.
const forms=[
  // radius, live base, snow catch, whorls, taper, sag, snow depth
  [.152,.115,.69,24,.73,.91,1.05], // spruce, exposed shoulders
  [.178,.087,.91,21,.76,1.23,1.44], // low sheltered tree
  [.113,.269,.47,22,.36,.60,.76],  // tall forest pine
  [.135,.181,.52,23,.61,.88,.93],  // open-grown spruce
  [.127,.341,.38,21,.31,.41,.67],  // wind-bent lodgepole
  [.125,.083,.88,26,.69,1.12,1.25], // narrow spire
  [.182,.139,.84,20,.67,1,1.25],    // broad fir
  [.121,.188,.64,24,.58,.82,.92]
]
export function grow(specimen) {
  const rng=seed(320938+specimen*977),rand=(a,b)=>a+(b-a)*rng()
  const [radius,base,snow,tiers,taper,sag,depth]=forms[specimen]
  const pine=specimen===2||specimen===4
  const positions=[],normals=[],uv=[],colors=[],index=[]
  function vertex(pos,n,x,y,light){
    positions.push(pos.x,pos.y,pos.z)
    normals.push(round(n.x*32767),round(n.y*32767),round(n.z*32767))
    uv.push(round(x/1536*65535),round((1-y/1024)*65535))
    const tone=min(249,round(235*light))
    colors.push(round(tone*.976),tone,round(tone*1.024))
  }
  function strip(cols,rows){
    const start=positions.length/3-rows*cols
    for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){
      const a=start+i*cols+j,b=a+cols
      index.push(a,a+1,b,b,a+1,b+1)
    }
  }

  const sway=rand(-.028,.028),phase=rand(0,τ)
  const spine=h=>V(h*(sway+.011*sin(4*h+phase)),h,h*.012*sin(4.7*h+phase))
  const girth=rand(.0073,.0098)
  // Flared buttress roots, bark ridges and a gently wandering leader.
  for(let i=0;i<20;i++){
    const h=i===0?0:(i-.66)/18.34
    const size=girth*(1.022-h)**.77
    for(let j=0;j<=10;j++){
      const a=-τ*j/10
      const n=V(cos(a),0,sin(a))
      const ridge=.55+.45*sin(a*3+1.4)
      const trunk=size*(1+.085*ridge+(i<2?(.21+.69*ridge)*(1-i*.74):0))
      vertex(spine(h).addScaledVector(n,trunk),n,1216+307*j/10,i%2?1018:4,.84-.18*h)
    }
  }
  strip(11,20)
  // Old shaded branches die from the base upwards. Leave broken spurs
  // on the exposed trunk, some with the last bare fork still attached.
  function spur(start,end,width){
    const axis=end.clone().sub(start).normalize()
    const a=V(axis.z,0,-axis.x).normalize()
    const b=axis.clone().cross(a)
    for(const t of [0,1])for(let j=0;j<=3;j++){
      const n=a.clone().multiplyScalar(cos(τ*j/3)).addScaledVector(b,sin(τ*j/3))
      vertex(start.clone().lerp(end,t).addScaledVector(n,width*(1-t*.79)),n,1220+94*j,270+t*425,.69)
    }
    strip(4,2)
  }
  for(let i=0;i<base*103;i++){
    const h=rand(.04,base+.015),a=phase+2.39996*i
    const root=spine(h),len=rand(.012,pine?.062:.045)
    const end=root.clone().add(V(len*cos(a),len*rand(-.55,.31),len*sin(a)))
    spur(root,end,.0018)
    if(i%3===1)spur(root.clone().lerp(end,.62),end.clone().add(V(.013*sin(a),-.008,-.013*cos(a))),.00086)
  }

  function branch(h,angle,length,load,small){
    const d=V(cos(angle),0,sin(angle)),p=V(-d.z,0,d.x)
    const start=spine(h)
    const loaded=rng()<load
    const weight=loaded?depth:.23
    const drop=sag*rand(.18,.396)*(1.08-.45*h)+.104*weight-.21*h**6-(pine?.083:0)
    const crook=rand(-.245,.245),width=rand(.263,.418)
    const light=rand(.86,1.16)*(.79+h*.27)
    const turnUp=rand(.047,.166)*(pine?1.48:1)
    function point(t){
      const v=start.clone().addScaledVector(d,length*t).addScaledVector(p,crook*t*t*length)
      v.y+=length*(-drop*t-.053*sin(Math.PI*t)+turnUp*t*t*t)
      return v
    }
    const rows=small?3:4
    const mirror=rng()<.5?-1:1
    for(let i=0;i<rows;i++){
      const t=i/(rows-1),mid=point(t)
      for(const f of [-1,0,1]){
        const loc=mid.clone().addScaledVector(p,f*width*length)
        loc.y-=Math.abs(f)*length*(.055+.09*t)*sag
        const n=V(0,1,0).addScaledVector(p,f*.84).addScaledVector(d,drop+.13-.43*t*t).normalize()
        vertex(loc,n,(loaded?900:300)+mirror*f*299,679-676*t,light*(.49+.55*t))
      }
    }
    strip(3,rows)
    // A second spray rolls around the axis. It gives the needles depth
    // at eye height as well as from the air. Pine forks turn upwards.
    if(!small){
      const roll=mirror*(pine?.87:1.02)
      const normal=p.clone().multiplyScalar(-sin(roll))
      normal.y=cos(roll)
      const x=loaded&&h>.21?900:300
      for(let j=0;j<3;j++){
        const t=.08+j*.459
        for(const sign of [-1,1]){
          const offset=(sign*.76+(pine?.12:-.22)*mirror)*width*length
          const loc=point(t).addScaledVector(p,offset*cos(roll))
          loc.y+=sin(roll)*offset
          vertex(loc,normal,x+sign*299,679-338*j,light*(.59+.34*t))
        }
      }
      strip(2,3)
    }
    // Alternating lateral branchlets leave gaps between the forks. Their
    // rooted ends sit on the main axis, and the tips twist down and out.
    const sprays=small?2:pine?5:7
    for(let i=0;i<sprays;i++){
      const side=i%2?1:-1
      const t=.11+(i+rng()*.91)*.77/sprays
      const root=point(t)
      const hang=length*rand(.21,.44)*(1-.25*t)
      const tangent=d.clone().multiplyScalar(rand(.29,.92)).addScaledVector(p,side*rand(.42,1.03))
      tangent.y=(pine&&i%3===0?1:-1)*(sag*rand(.62,1.25)+weight*.15)
      const cross=d.clone().addScaledVector(p,side*rand(-.69,-.2))
      cross.y=rand(-.24,.21)
      const n=cross.clone().cross(tangent).normalize()
      const tip=i>3&&rng()<.61
      const covered=!tip&&loaded&&rng()<.58
      const span=hang*(tip?.238:rand(.29,.48))
      for(const f of [0,1])for(const sign of [-1,1]){
        const loc=root.clone().addScaledVector(tangent,hang*f).addScaledVector(cross,sign*span)
        vertex(loc,n,tip?1035+76*sign:(covered?900:300)+299*sign,
          tip?1018-312*f:679-676*f,light*(.65+.19*t-.12*f))
      }
      strip(2,2)
    }
    // Snow rounds over the fork rather than filling the whole crown.
    // Offset ridges follow the drooping branch, breaking before the bud.
    if(small||!loaded||rng()>.68*depth)return
    const begin=rand(.09,.44),end=min(.933,begin+rand(.28,.67))
    const height=length*rand(.029,.077)*depth,extent=length*rand(.08,.18)*Math.sqrt(depth)
    const shift=rand(-.067,.067),ridge=rand(-.11,.11)
    for(let i=0;i<5;i++){
      const t=begin+(end-begin)*i/4,mid=point(t).addScaledVector(p,(shift+t*ridge)*length)
      const scale=[.015,.73,1,.62,.01][i]*rand(.74,1.18)
      for(let j=0;j<4;j++){
        const a=(j/3-.5)*3.87
        const loc=mid.clone().addScaledVector(p,sin(a)*scale*extent)
        loc.y+=cos(a)*height*scale*rand(.82,1.27)-.008*length
        const n=p.clone().multiplyScalar(sin(a))
        n.y=cos(a)
        n.addScaledVector(d,drop+(i-2)*.21).normalize()
        vertex(loc,n,12+j*276,714+i*71,light*(.8+.32*t))
      }
    }
    strip(4,5)
  }
  for(let tier=0;tier<tiers;tier++){
    const progress=tier/(tiers-1)
    const h=base+(.989-base)*(progress**.884)
    const whorl=pine?.92+.16*cos(tier*1.27):.98+.085*sin(tier*.94)
    const leader=pine?1-.83*progress**11:1
    const reach=leader*radius*whorl*(1-progress*.978)**(taper*.89)*rand(.81,1.10)
    const count=4+Math.floor(rng()*3)
    const angle=phase+2.39996*tier
    for(let j=0;j<count;j++){
      const y=min(.995,h+rand(-.021,.021)*(1.07-progress*.49))
      const a=angle+τ*j/count+rand(-.43,.43)
      const lee=cos(a-phase)
      if(rng()<(pine?.134:.053)*(1.13-.75*progress))continue
      const span=min(.197,reach*rand(.72,1.13)*(1+.14*lee))
      branch(y,a,span,snow*(.85+.26*lee+.24*progress),false)
    }
    for(let j=0;j<(pine?2:3);j++)
      branch(h+.021-.017*progress,angle+rand(0,τ),reach*rand(.49,.83),snow*.77,true)
  }

  // The last year's shoots surround the exposed bud at the tip.
  for(let j=0;j<4;j++){
    const a=phase+j*τ/4
    for(const t of [0,1])for(const sign of [-1,1]){
      const at=spine(.966+.034*t)
      at.x+=sign*.005*cos(a)+.0018*t*sin(a)
      at.z+=sign*.005*sin(a)-.0018*t*cos(a)
      vertex(at,V(-sin(a),.3,cos(a)).normalize(),1035+76*sign,1018-312*t,.96)
    }
    strip(2,2)
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geo.setAttribute('normal',new THREE.Int16BufferAttribute(normals,3,true))
  geo.setAttribute('color',new THREE.Uint8BufferAttribute(colors,3,true))
  geo.setAttribute('uv',new THREE.Uint16BufferAttribute(uv,2,true))
  geo.setIndex(index)
  geo.computeBoundingBox()
  return geo
}
