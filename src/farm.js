// These fictional homesteads use metres, ground Y=0, and local +Z toward the yard.
// Static surfaces are batched by finish, including the woodwork and all roof snow.
import * as T from 'three'
import {fitBarn} from './barn.js'
import {fitKitchen} from './kitchen.js'

function stream(s){
  return ()=>((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296
}

let timberMap
export function timberGrain(){
  if(timberMap)return timberMap
  const random=stream(718), w=256, h=256, pixels=new Uint8Array(w*h*4)
  const fibre=Array.from({length:w},()=>random()*.23+random()*.08)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const bend=3*Math.sin(i*.038+Math.sin(j*.02454))+
      9*Math.exp(-((i-117)**2/330+(j-111)**2/640))-
      7*Math.exp(-((i-214)**2/400+(j-203)**2/2000))
    const a=(i+bend+w)%w,n=4*(j*w+i)
    const band=fibre[Math.floor(a)]*(1.-a%1)+fibre[(Math.floor(a)+1)%w]*(a%1)
    const colour=255*(.946-band+.069*random()+.04*Math.sin(a*.58))
    pixels[n]=pixels[n+1]=pixels[n+2]=Math.min(255,colour);pixels[n+3]=255
  }
  const tex=new T.DataTexture(pixels,w,h)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.anisotropy=2;tex.needsUpdate=true
  timberMap=tex
  return tex
}

function batch(group,name,material,casts=true){
  const points=[],normals=[],uv=[],colours=[],index=[]
  function face(vertices,colour,lighting=1,coords){
    const [a,b,c]=vertices
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2]
    const dx=c[0]-a[0],dy=c[1]-a[1],dz=c[2]-a[2]
    const nx=v*dz-w*dy,ny=w*dx-u*dz,nz=u*dy-v*dx
    const inv=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
    const offset=points.length/3
    for(let i=0;i<vertices.length;i++){
      const q=vertices[i],g=typeof lighting==='number'?lighting:lighting[i]
      points.push(q[0],q[1],q[2])
      normals.push(nx*inv,ny*inv,nz*inv)
      colours.push(colour.r*g,colour.g*g,colour.b*g)
      if(coords)uv.push(...coords[i])
      else uv.push((Math.abs(nx)>Math.abs(nz)?q[2]:q[0])*.7,
        (Math.abs(ny)*inv>.85?q[2]:q[1])*.35)
    }
    for(let i=1;i<vertices.length-1;i++)index.push(offset,offset+i,offset+i+1)
  }
  function finish(geometry){
    const geo=geometry||new T.BufferGeometry()
    if(!geometry){
    for(const [key,arr,size] of [['position',points,3],['normal',normals,3],['color',colours,3],['uv',uv,2]])
      geo.setAttribute(key,new T.Float32BufferAttribute(arr,size))
    geo.setIndex(index)
    }
    const part=new T.Mesh(geo,material)
    part.name=name;part.castShadow=part.receiveShadow=casts
    group.add(part)
  }
  return {face,finish}
}

export function addFarm(group,rail,uniforms,baked){
  const random=stream(rail?319:245), two=[-1,1], colours=new Map()
  const paint=(c,l=1)=>{
    if(!colours.has(c))colours.set(c,new T.Color(c))
    const base=colours.get(c)
    return l===1?base:base.clone().multiplyScalar(l)
  }
  const wood=batch(group,'Hand-sawn siding and timber',new T.MeshLambertMaterial({
    map:timberGrain(),vertexColors:true,side:T.DoubleSide
  }))
  const metal=batch(group,'Stone, iron and eaves',new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.63,metalness:.095
  }))
  const powder=batch(group,'Snow pillows',new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.67
  }))
  const light=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const windows=batch(group,'Cabin window light',light,false)
  const awning=0x353940, iron=0x2a2c2c, bone=0xeee2c9, snow=0xf4faff
  const chestnut=rail?0x894629:0x693c28, soot=0x3c3029
  if(baked){
    const surfaces=[wood,metal,powder,windows]
    surfaces.forEach((set,k)=>set.finish(baked[k]))
    return liveFarm(group,light,baked[4],baked[5],uniforms)
  }
  const smoke=[], glow=[]
  const spots=[], weights=[], indices=[]
  let ox=0,oz=0,co=1,si=0
  function place(x,z,a){
    ox=x;oz=z;co=Math.cos(a);si=Math.sin(a)
  }
  const P=(x,y,z)=>[ox+x*co+z*si,y,oz+z*co-x*si]
  function poly(vertices,c,l=1,store=wood,tex){
    store.face(vertices.map(([x,y,z])=>P(x,y,z)),paint(c),l,tex)
  }
  function rect(x,y,z,w,h,d,c,l=1,store=wood){
    const a=x-w/2,b=y-h/2,f=z-d/2,A=x+w/2,B=y+h/2,F=z+d/2
    const v=[P(a,b,f),P(A,b,f),P(A,B,f),P(a,B,f),P(a,b,F),P(A,b,F),P(A,B,F),P(a,B,F)]
    const col=paint(c,l)
    const sideways=store===wood&&w>2*h?[[0,0],[0,w*.35],[h*.76,w*.35],[h*.76,0]]:null
    store.face([v[4],v[5],v[6],v[7]],col,1,sideways)
    store.face([v[1],v[0],v[3],v[2]],col,1,sideways)
    store.face([v[0],v[4],v[7],v[3]],col,.91)
    store.face([v[5],v[1],v[2],v[6]],col,.95)
    store.face([v[7],v[6],v[2],v[3]],col)
    store.face([v[0],v[1],v[5],v[4]],col,.62)
  }
  // A rectangular beam in the gable plane, extruded in depth.
  function rake(a,b,z,size,depth,c,l=1,store=wood){
    const x=b[0]-a[0],y=b[1]-a[1],k=size*.5/Math.hypot(x,y)
    const A=[a[0]+y*k,a[1]-x*k],B=[b[0]+y*k,b[1]-x*k]
    const C=[b[0]-y*k,b[1]+x*k],D=[a[0]-y*k,a[1]+x*k]
    const ring=[A,B,C,D],f=z+depth*.5,r=z-depth*.5
    poly(ring.map(q=>[...q,f]),c,l,store)
    poly([D,C,B,A].map(q=>[...q,r]),c,l*.84,store)
    for(let i=0;i<4;i++){
      const p=ring[i],q=ring[(i+1)%4]
      poly([[...p,r],[...q,r],[...q,f],[...p,f]],c,l*(i===0?.62:1),store)
    }
  }
  function footprint(x,z,w,d,amount=.42){
    const k=spots.length/3
    for(const layer of [.0,.78,1.]){
      const r=layer||.0001
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12
        spots.push(...P(x+w*r*Math.cos(a),.027,z+d*r*Math.sin(a)))
        weights.push(.04,.08,.13,amount*(layer===1?0:layer?.58:1))
      }
    }
    for(let i=0;i<48;i++){
      const next=i%24===23?i-23:i+1
      indices.push(k+i,k+next,k+i+24,k+next,k+next+24,k+i+24)
    }
  }
  function drift(x,y,z,width,height,depth){
    const m=11,ring=[]
    for(const f of [0,.43,.76,.985]){
      const row=[]
      for(let i=0;i<m;i++){
        const a=i/m*Math.PI*2, r=Math.sqrt(1-f*f)*(.94+random()*.11)
        row.push([x+Math.cos(a)*r*width,y+height*f,z+Math.sin(a)*r*depth])
      }
      if(ring.length){
        const prev=ring.at(-1)
        for(let i=0;i<m;i++){
          const j=(i+1)%m
          poly([prev[i],row[i],row[j],prev[j]],snow,[.8+.15*f,.83+.17*f,.83+.17*f,.8+.15*f],powder)
        }
      }
      ring.push(row)
    }
    poly(ring.at(-1).reverse(),snow,1,powder)
  }

  // Lapped snow slab with a round, irregular lower edge. Joints between
  // roof boards remain visible beneath the front lip and at the eaves.
  function roofPlane(a,b,z,depth,thick,trim=chestnut){
    rake(a,b,z,.18,depth,awning,1,metal)
    const side=Math.sign(b[0]-a[0]), dx=b[0]-a[0],dy=b[1]-a[1]
    const total=Math.hypot(dx,dy),ux=-dy/total*side,uy=Math.abs(dx)/total
    const sample=(t,h,v)=>[a[0]+dx*t+ux*h,a[1]+dy*t+uy*h,z+depth*v]
    for(const sign of two){
      rake(a,b,z+sign*depth*.5,.26,.17,trim,.88)
      for(let i=1;i<total/.255;i++){
        const t=i*.255/total
        const p=sample(t,-.094,.5*sign)
        rect(...p,.044,.075,.215,soot,.82)
      }
    }
    for(let j=-depth*.5+.21;j<depth*.5;j+=.78){
      rake(a,b,z+j,.25,.116,chestnut,.7)
    }
    const m=Math.ceil(depth/.53), rows=[]
    for(const [t,h] of [[0,.65],[.12,1.06],[.4,1],[.79,.97],[.98,.93],[1.018,.7],[1.016,.21],[1,.03]]){
      const row=[]
      for(let j=0;j<=m;j++){
        const v=j/m-.5
        row.push(sample(t+(t>.98?.013*(random()-.46):0),.09+thick*(h+.07*random()),v*(1+.18/depth)))
      }
      if(rows.length){
        const prev=rows.at(-1)
        for(let j=0;j<m;j++){
          const face=[prev[j],row[j],row[j+1],prev[j+1]]
          poly(side>0?face.reverse():face,snow,.78+.21*h,powder)
        }
        for(const j of [0,m]){
          const p=prev[j],q=row[j]
          poly([p,q,[q[0],q[1]-.23*h-.08,q[2]],[p[0],p[1]-.23*h-.08,p[2]]],0xe5f0fb,.9,powder)
        }
      }
      rows.push(row)
    }
  }
  // Snow bridges the two sloping caps so the ridge never exposes a
  // dark strip when looking down from above. Also used over the barn hips.
  function cornice(x,y,z,d,width,height){
    const profile=[[-1,.11],[-.79,.57],[-.44,.89],[-.1,1],[.24,.962],[.63,.81],[.95,.43],[1,.08]]
    const m=Math.ceil(d/.65)
    let last
    for(let j=0;j<=m;j++){
      const row=profile.map(([u,v])=>[x+width*u,y+height*(v+.037*Math.sin(1.246*j+u)),z+(d+.19)*(j/m-.5)])
      if(last)for(let i=0;i+1<row.length;i++){
        poly([last[i],row[i],row[i+1],last[i+1]],snow,1,powder)
      }
      if(j===0||j===m)poly(j===0?row:row.slice().reverse(),snow,.88,powder)
      last=row
    }
  }
  function pane(x,y,z,w,h,casement,lit=true){
    const glaze=lit?0xffb750:0x527085
    const tint=.48+.50*random()
    rect(x,y,z+.046,w+.24,h+.26,.13,soot,.65)
    rect(x,y,z+.121,w+.075,h+.08,.046,iron,1,metal)
    const c=lit?windows:metal
    const a=x-w*.5,b=x+w*.5,m=y-h*.5,n=y+h*.5,d=z+.149
    poly([[a,m,d],[b,m,d],[b,n,d],[a,n,d]],glaze,[tint*.46,tint*.58,tint,tint*.85],c)
    if(lit){
      // Pleated curtains gather at the sill. Dark rebate shadows remain
      // visible under the muntins when a reflection sweeps across the pane.
      for(const side of two){
        const u=side<0?a:b
        for(let j=0;j<7;j++){
          const k=-side*j/7,v=-side*(j+1)/7
          poly([[u+k*w*.106,m,d+.005],[u+v*w*.106,m,d+.005],
            [u+v*w*.183,n,d+.005],[u+k*w*.183,n,d+.005]],
            0xd37b44,[.41,.69,.88,1.02].map(l=>l*(j%2?.77:1.14)),windows)
        }
        const s=side<0?m:n
        poly([[a,s,d+.006],[b,s,d+.006],[b,s-side*.037,d+.006],[a,s-side*.037,d+.006]],
          0xab5229,.62,windows)
      }
    }
    for(const side of two){
      rect(x+side*(w/2+.04),y,z+.183,.083,h+.175,.12,casement)
      rect(x,y+side*(h/2+.049),z+.182,w+.16,.101,.14,casement)
    }
    rect(x,y,z+.197,.049,h,.065,casement,.95)
    rect(x,y+.08*h,z+.195,w,.046,.069,casement,.95)
    rect(x,m-.104,z+.228,w+.34,.12,.29,casement,.72)
    rect(x,m-.01,z+.31,w+.29,.083,.17,snow,1,powder)
    if(w>1.3){
      for(const s of two)rect(x+s*w*.25,y,z+.194,.036,h,.06,casement,.85)
    }
  }
  function lamp(x,y,z){
    rect(x,y+.12,z,.081,.13,.32,iron,1,metal)
    rect(x,y,z+.15,.15,.28,.15,0xffda80,1.9,windows)
    for(const side of two){
      rect(x,y+side*.155,z+.15,.22,.055,.215,iron,1,metal)
      rect(x+side*.072,y,z+.222,.018,.3,.014,iron,1,metal)
    }
    glow.push(P(x,y,z+.29))
  }
  function stack(x,y,z){
    rect(x,y-1.52,z,.85,3.04,.85,0x725f51,.85,metal)
    for(let i=0;i<12;i++){
      const r=i%2?.34:.52
      for(const sign of two){
        for(const [dx,w] of [[-.46+r/2,r-.015],[r/2,.91-r]]){
          rect(dx+x,y-i*.212-.106,z+sign*.427,w,.201,.066,0x9b6f54,.72+random()*.34,metal)
        }
        rect(x+sign*.431,y-i*.212-.106,z,.053,.201,.77,0x845c45,.78+random()*.26,metal)
      }
    }
    rect(x,y,z,1.08,.182,1.06,0x605958,1,metal)
    rect(x,y+.14,z,1.01,.13,1.04,snow,1,powder)
    rect(x,y+.24,z,.58,.27,.58,iron,1,metal)
    smoke.push(P(x,y+.38,z))
  }
  // Gambrel barn. Boards on the two gables terminate at the roof profile.
  function barn(){
    place(-11.65,-16.6,rail?.17:.225)
    const w=5.7,d=6.08,c=rail?0xab342a:0x395754,white=0xf1e4cf
    const profile=u=>u<4.08?9.02-u*.36:7.55-(u-4.08)*1.978
    footprint(0,0,8.0,8.65,.66)
    // Terminate gable boards above a real opening. Behind the siding the
    // wall returns around the two jambs, with no volume across the aisle.
    const opening=w*8/22
    rect(0,2.06,-d+.07,w*2,4.25,.117,soot)
    rect(0,4.062,d-.076,w*2,.647,.105,soot)
    for(const side of two)rect(side*(w+opening)/2,2.052,d-.079,w-opening,4.19,.116,soot)
    fitBarn({rect,rake,poly,metal,windows,glow:(...v)=>glow.push(P(...v)),random:stream(rail?4561:9182),rail})
    for(const s of two){
      for(let j=0;j<47;j++){
        const z=d*(2*(j+.5)/47-1)
        rect(s*(w+.008),2.21,z,.084,4.35,d*2/47-.007,c,.81+random()*.32)
      }
      for(let j=0;j<44;j++){
        const l=w*(j/22-1),r=l+w/22-.005,y=s*d
        const base=s>0&&j>=14&&j<30?3.72:.12
        const cap=profile(Math.abs(l))
        poly([[l,base,y+.012*s],[r,base,y+.012*s],[r,profile(Math.abs(r)),y+.012*s],[l,cap,y+.012*s]],
          c,.78+random()*.34)
        rect(l,(base+cap)*.5,y+.042*s,.042,cap-base,.079,c,.83)
      }
      for(const side of two)rect(s*(w-.045),2.2,side*d,.24,4.44,.27,white)
      if(s<0)rect(0,.155,-d,11.56,.33,.23,0x776457,.77,metal)
      else for(const side of two)rect(side*3.945,.155,d,3.67,.33,.23,0x776457,.77,metal)
      rect(0,4.07,d*s,11.48,.14,.22,white)
      rect(s*w,.15,0,.2,.33,2*d,0x766457,.74,metal)
      const corner=[4.23*s,7.67],eave=[6.075*s,4.01]
      roofPlane([0,9.2],corner,0,13.52,.4,white)
      roofPlane(corner,eave,0,13.52,.20,white)
      // Sliding doors are parked outward on the iron track. Their lower
      // guides and diagonal braces sit outside the walking clearance.
      const shift=2.071,doorX=k=>s*(shift+k)
      rect(doorX(1.126),1.895,d+.17,2.236,3.72,.14,0x622b1f)
      for(let j=0;j<11;j++)rect(doorX(.11+j*.2),1.87,d+.25,.19,3.7,.068,c,.73+random()*.18)
      for(const h of [.19,3.65])rect(doorX(1.125),h,d+.3,2.26,.15,.09,white)
      for(const x of [.084,2.17])rect(doorX(x),1.91,d+.3,.15,3.64,.09,white)
      for(const e of two)rake([doorX(.127),1.91+1.67*e],[doorX(2.13),1.91-1.67*e],
        d+.315,.114,.102,white)
      for(const x of [.232,2]){
        rect(doorX(x),3.814,d+.381,.085,.382,.047,iron,1,metal)
        rect(doorX(x),3.997,d+.426,.179,.129,.055,iron,.98,metal)
        for(const y of [.212,3.628,3.966])rect(doorX(x),y,d+.451,.05,.041,.023,0xa3927e,.85,metal)
      }
      rect(doorX(.184),1.604,d+.391,.101,.429,.054,iron,.87,metal)
      for(const h of [1.435,1.771])rect(doorX(.184),h,d+.444,.053,.044,.111,iron,1,metal)
      rect(doorX(.184),1.603,d+.482,.042,.366,.041,0xa2916d,1.04,metal)
      pane(4.966*s,2.15,d,.857,1.09,white,false)
      rect(s*2.096,1.93,d-.123,.192,3.86,.46,chestnut)
      lamp(s*4.966,3.35,d+.175)
    }
    cornice(0,9.231,0,13.52,.43,.474)
    for(const sign of two)cornice(sign*4.335,7.658,0,13.52,.37,.351)
    rect(0,3.864,d-.087,4.38,.294,.382,chestnut)
    rect(0,3.97,d+.35,8.64,.112,.114,iron,1,metal)
    rect(0,4.146,d+.25,7.91,.115,.29,snow,1,powder)
    rect(0,5.82,d+.108,2.91,2.69,.13,0x2e1b15,.62)
    for(let i=-6;i<=6;i++)rect(i*.213,5.838,d+.181,.203,2.451,.041,soot,.6+.19*Math.sin(i*3.4))
    for(let i=0;i<61;i++){
      const x=1.16*Math.cos(i*4.872),y=4.92+.243*Math.sin(1.74*i)
      poly([[x-.124,y,d+.498],[x,y+.017,d+.501],[x+.12,y+.085*Math.cos(i*2.7),d+.507]],
        i%4===2?0xe7bc75:0xb27f3a)
    }
    for(const sign of two){
      rect(1.465*sign,5.82,d+.173,.14,2.81,.206,white)
      rect(0,5.82+1.33*sign,d+.17,3.03,.151,.201,white)
      rect(sign*.66,4.925,d+.215,1.283,.7,.55,0xb9934b,.67)
      for(const x of [.29,.97])rect(sign*x,4.94,d+.503,.032,.696,.021,0x493e21)
    }
    rect(0,7.38,d+.68,.19,.17,1.52,soot)
    rect(0,7.02,d+1.294,.03,.73,.038,iron,1,metal)
    // Ventilated ridge cupola and standing seam cap.
    rect(0,9.97,-.6,1.61,1.47,1.61,c)
    for(const s of two){
      rect(0,10.05,-.6+s*.813,1.22,1.01,.053,soot,.68)
      rect(s*.813,10.05,-.6,.053,1.01,1.22,soot,.68)
      for(let j=0;j<6;j++){
        rect(0,9.59+j*.165,-.6+s*.85,1.221,.085,.08,bone)
        rect(s*.85,9.59+j*.165,-.6,.08,.085,1.221,bone)
      }
      roofPlane([0,11.45],[1.1*s,10.57],-.6,2.17,.19,bone)
    }
    cornice(0,11.452,-.6,2.17,.275,.309)
    for(const s of two){
      place(-11.65+s*w*Math.cos(rail?.17:.225),-16.6-s*w*Math.sin(rail?.17:.225),(rail?.17:.225)+s*Math.PI/2)
      for(let i=-1;i<=1;i++)pane(i*3.2,2.31,.025,1.48,1.05,white,i===0)
    }
  }
  // End-grain disks set inside the bark. Alternate row offsets let split
  // billets rest in the spaces between the logs below them.
  function woodshed(x,d,w){
    const r=.091,n=Math.floor(w/(2*r))
    const end=stream(1618)
    rect(x,.18,d+.61,w+.24,.13,.79,chestnut,.76)
    for(const side of two){
      rect(x+side*(w*.5+.085),.563,d+.888,.086,.873,.082,soot)
      rect(x+side*(w*.5+.085),.563,d+.326,.086,.873,.082,soot)
    }
    for(let j=0;j<4;j++){
      const k=n-j%2
      for(let i=0;i<k;i++){
        const u=x+(i-(k-1)*.5)*2*r,y=.335+j*.154
        const a=end(),t=d+.867+.101*end(),size=r*(.935+.077*end())
        const ring=Array.from({length:9},(_,h)=>{
          const q=h*2*Math.PI/9+a,v=size*(.906+.14*end())
          return [u+Math.cos(q)*v,y+Math.sin(q)*v,t]
        })
        for(let h=0;h<9;h++){
          const f=ring[h],b=ring[(h+1)%9]
          poly([f,b,[b[0],b[1],d+.26],[f[0],f[1],d+.26]],soot,.72+.34*end())
        }
        poly(ring,end()>.5?0xb87945:0xca995b,.85+.23*end())
        poly([[u,y,t+.002],[u+.014,y+.013,t+.002],
          [u+.064*Math.sin(a*6),y+.061*Math.cos(a*6),t+.002]],soot,.76)
      }
    }
    rect(x,.978,d+.611,w+.29,.116,.845,chestnut)
    rect(x,1.052,d+.629,w+.324,.071,.879,snow,.96,powder)
  }
  function house(cottage){
    const [x,z,a]=cottage?[20,-6.6,rail?-.55:-.69]:[4.76,-16.1,rail?-.17:-.117]
    const w=cottage?3.79:5.14,d=cottage?4.05:4.9,h=cottage?3.2:4.9
    const high=h+(cottage?2.99:3.56),slope=(high-h)/w
    const colour=cottage?(rail?0x75402b:0x587069):(rail?0xa15f39:0x9a4f35)
    const trim=cottage?0xdec9aa:0xd5b18c
    place(x,z,a)
    footprint(0,0,w*1.52,d*1.56,.68)
    if(cottage){
      rect(0,h*.5,0,w*2,h,d*2,soot)
      rect(0,.22,0,w*2+.27,.54,d*2+.27,0x786859,1,metal)
    }else{
      // The upper storey stays solid. The main floor wraps a walkable room.
      rect(0,(h+3.2)*.5,0,w*2,h-3.2,d*2,soot)
      rect(0,.17,0,w*2+.27,.54,d*2+.27,0x786859,1,metal)
      rect(0,1.78,-d+.095,w*2,2.84,.151,soot)
      for(const q of two){
        rect(q*(w-.095),1.77,0,.151,2.86,d*2,soot)
        rect(q*(w+1.08)/2,1.77,d-.095,w-1.08,2.86,.151,soot)
      }
      rect(0,3.14,d-.095,2.18,.49,.152,soot)
    }
    for(const s of two){
      for(let i=0;i<Math.floor(w*2.36);i++){
        const l=-w+i*.84
        const tint=.63+random()*.43
        if(cottage||s<0||Math.abs(l+.4)>1.5)
          rect(l+.4,.24,s*(d+.13),.81,.47,.068,0x947f6d,tint,metal)
      }
      // Lapped horizontal siding, corner end grain and gable battens.
      for(let j=.59;j<h+.05;j+=.196){
        const tone=.76+random()*.3
        if(cottage||s<0||j>=3)rect(0,j,d*s,w*2+.08,.188,.146,colour,tone)
        else for(const q of two)rect(q*(w+.04+1.08)/2,j,d,w+.04-1.08,.188,.146,colour,tone)
        rect(s*w,j,0,.136,.188,d*2+.06,colour,.74+random()*.3)
      }
      const k=cottage?24:32
      for(let j=0;j<k;j++){
        const l=(2*j/k-1)*w,r=l+2*w/k-.005
        const y=s*(d+.02)
        poly([[l,h-.07,y],[r,h-.07,y],[r,high-slope*Math.abs(r),y],[l,high-slope*Math.abs(l),y]],
          colour,.75+random()*.26)
      }
      rect(0,h,s*d,w*2+.36,.18,.282,chestnut)
      for(const f of two)rect(s*w,h*.5,f*d,.24,h,.25,chestnut)
      roofPlane([0,high+.19],[s*(w+.86),h+.19-slope*.86],0,2*d+1.96,.41,trim)
      rake([0,high-.11],[s*(w+.76),h-.11-slope*.76],d+.78,.25,.24,chestnut,.79)
      rect(s*(w-.41),h+.07,0,.226,.27,2*d+2.19,chestnut,.83)
      const win=s*w*.617
      pane(win,1.93,d+.06,1.76,1.52,trim,true)
      const shutter=cottage?0x683a2d:rail?0x324c42:0x3a4646
      // Hinged shutters, exposed louvres and iron strap hinges.
      for(const side of two){
        const p=win+side*1.213
        rect(p,1.936,d+.154,.394,1.628,.129,shutter)
        for(const k of two)rect(p+k*.171,1.936,d+.239,.059,1.614,.067,shutter,1.14)
        for(let j=0;j<12;j++){
          const y=1.344+j*.108
          poly([[p-.142,y,d+.276],[p+.142,y,d+.276],[p+.142,y+.103,d+.218],[p-.142,y+.103,d+.218]],
            shutter,1.19)
        }
        for(const k of two){
          rect(p,1.94+k*.661,d+.254,.39,.063,.049,iron,.96,metal)
          rect(p+side*.116,1.94+k*.661,d+.289,.021,.022,.021,0xa4885e,1,metal)
        }
      }
      rect(win,2.842,d+.253,2.157,.094,.318,chestnut,.85)
      rect(win,2.927,d+.259,2.202,.082,.358,snow,.94,powder)
      if(!cottage)pane(s*1.84,4.336,d+.086,1.37,1.64,trim,true)
      // An iron shoe and wooden knees carry the outermost roof rafters.
      rect((w+.14)*s,h-.586,d+.187,.151,.911,.183,chestnut)
      rake([(w+.145)*s,h-.826],[(w+.741)*s,h-.332],d+.181,.101,.117,chestnut,.89)
      rect((w+.144)*s,h-.944,d+.193,.166,.097,.193,iron,1,metal)
      drift(s*(w+.174),-.11,d-.53,1.09,.72,2.05)
      drift(s*3.12,-.09,d+.45,1.72,.55,.75)
    }
    cornice(0,high+.192,0,2*d+1.96,.55,.483)
    if(cottage)pane(0,4.141,d+.05,1.74,1.35,trim,true)
    else{
      rect(0,3.17,d+.73,8.61,.21,1.81,chestnut)
      rect(0,3.318,d+.73,8.63,.142,1.82,snow,1,powder)
      for(let j=-16;j<=16;j++)rect(j*.252,3.746,d+1.547,.063,.806,.079,chestnut)
      for(const y of [3.471,4.185])rect(0,y,d+1.533,8.43,.129,.121,chestnut)
      rect(0,4.28,d+1.538,8.49,.093,.146,snow,1,powder)
      for(const s of two){
        for(const p of [1.31,3.99]){
          rect(s*p,1.689,d+1.48,.178,3.23,.181,chestnut)
          rake([s*p,2.3],[s*(p+(p>3?-1:1)*.8),3.11],d+1.48,.123,.125,chestnut)
        }
        rect(s*4.064,3.757,d+1.52,.173,.914,.17,chestnut)
        rect(s*4.07,4.189,d+.845,.129,.11,1.44,chestnut)
      }
    }
    // Delicate icicles collect only under the shaded outer eaves.
    for(const side of two){
      for(let i=0;i<23;i++){
        const x=(w+.874)*side,y=h+.061-slope*.86
        const z=d+.935-(2*d+1.8)*Math.abs(Math.sin(i*1.89))
        const len=.121+.208*(.47+.51*Math.sin(1.857*i+.34))**2
        poly([[x,y,z-.043],[x,y,z+.044],[x+.01*side,y-len,z]],0xe1f6ff,.92,powder)
        poly([[x-.032,y,z],[x+.032,y,z],[x+.01*side,y-len,z]],0xdaf2fa,1,powder)
      }
    }
    if(cottage){
      // Boarded porch, raised threshold, stable door and hardware.
      rect(0,.199,d+.836,2.62,.385,1.766,chestnut,.84)
      rect(0,.425,d+.871,2.67,.103,1.769,snow,1,powder)
      rect(0,.116,d+1.897,2.18,.228,.416,soot)
      rect(0,.248,d+1.897,2.24,.072,.416,snow,1,powder)
      rect(0,1.58,d+.143,1.36,2.334,.177,trim)
      rect(0,1.576,d+.245,1.09,2.157,.129,0x885035)
      pane(0,2.068,d+.285,.655,.694,chestnut,true)
      rect(.42,1.373,d+.365,.085,.126,.107,iron,1,metal)
      rect(.376,1.385,d+.436,.175,.039,.046,0xc79146,.96,metal)
      const door=0x935139
      for(const s of two){
        rect(.222*s,1.056,d+.326,.4,.85,.054,soot,.8)
        rect(.222*s,1.056,d+.354,.351,.811,.036,door,.86)
        rect(.222*s,1.056,d+.382,.267,.71,.034,door,1.12)
        rect(-.532,1.108+.366*s,d+.327,.082,.176,.055,iron,.98,metal)
        rect(1.201*s,.612,d+.897,.119,.117,1.324,chestnut,.84)
        for(let j=0;j<5;j++)rect(1.201*s,.931,d+.366+j*.27,.079,.89,.081,trim,.88)
        rect(1.201*s,1.401,d+.886,.203,.111,1.45,chestnut)
        rect(1.201*s,1.477,d+.886,.205,.067,1.48,snow,.94,powder)
      }
      rect(0,.489,d+.702,1.243,.029,.649,0x58452d,.88)
      for(let i=-8;i<=8;i++)rect(i*.064,.511,d+.702,.035,.015,.584,0x8b6634)
      lamp(-.916,2.37,d+.21)
    }else{
      random() // Keep the cottage and yard stream stable after removing the old door pane.
      fitKitchen({rect,rake,poly,metal,windows,glow:(...v)=>glow.push(P(...v)),random:stream(rail?123:234),rail})
      lamp(-1.352,2.37,d+.21)
    }
    woodshed((cottage?-1:1)*w*.605,d,cottage?1.285:1.468)
    stack(-w*.491,high+.71,-1.236)
    for(const s of two){
      place(x+w*s*Math.cos(a),z-w*s*Math.sin(a),a+s*Math.PI/2)
      for(let j=-1;j<=1;j++){
        pane(j*d*.611,1.976,.064,1.396,1.28,trim,j!==0||rail)
        if(!cottage)pane(j*d*.611,4.036,.064,1.25,1.059,trim,j!==-1)
      }
    }
    place(x,z,a+Math.PI)
    for(const s of two)pane(1.88*s,1.912,d+.06,1.79,1.462,trim,false)
  }
  function palisade(x1,z1,x2,z2,levels=3){
    const distance=Math.hypot(x2-x1,z2-z1),n=Math.ceil(distance/2.91),w=distance/n
    place(x1,z1,Math.atan2(z1-z2,x2-x1))
    for(let j=0;j<=n;j++){
      const h=1.287+random()*.123
      rect(w*j,h*.5-.068,0,.162,h+.139,.162,0x806147,.77+random()*.28)
      rect(w*j,h+.039,0,.19,.088,.19,snow,1,powder)
      footprint(w*j,0,.367,.359,.35)
      if(j===n)break
      for(let k=0;k<levels;k++){
        const y=1.082-k*.318
        rect(w*(j+.5),y,.123,w+.01,.154,.074,0x917152,.68+random()*.29)
        rect(w*(j+.5),y+.103,.123,w,.054,.091,snow,.97,powder)
      }
    }
  }
  function hay(x,z,a){
    place(x,z,a)
    footprint(0,0,1.79,1.58,.44)
    for(const [y,z0] of [[.38,.472],[.38,-.472],[1.104,0]]){
      rect(0,y,z0,1.819,.722,.935,0xc99a53,.91)
      for(const side of two){
        rect(side*.518,y,z0,.041,.728,.945,0x745138)
        for(let i=0;i<38;i++){
          const u=(random()-.5)*1.56,v=y+(random()-.5)*.676
          rake([u-.103,v],[u+.103,v+.09*(random()-.5)],z0+side*.47,.018,.015,
            random()>.5?0xd7b666:0x875124)
        }
      }
      rect(0,y+.398,z0,1.835,.097,.938,snow,.96,powder)
    }
    drift(0,-.07,1.06,1.236,.396,.48)
  }
  barn();house(false);house(true)
  palisade(-28,-24,-28,18)
  palisade(-28,18,-17,16)
  palisade(-17,16,-14,-6)
  palisade(-14,-6,-25,-6)
  palisade(28,-22,28,18)
  palisade(28,18,17,15)
  palisade(17,15,13,4)
  palisade(15,-22,26,-22)
  palisade(-26,-24,-20,-24)
  hay(-17.7,-3.98,.27)
  hay(-20.1,-3.63,-.04)
  hay(19.56,3.43,-.45)
  for(const [x,z] of [[-14.7,.41],[18.3,12.1],[22.9,-17.4],[-24.6,15.8]]){
    place(x,z,random()*.5)
    drift(0,-.103,0,1.439,.6,2.47)
  }
  for(const component of [wood,metal,powder,windows])component.finish()
  const contact=new T.BufferGeometry()
  contact.setIndex(indices)
  contact.setAttribute('position',new T.Float32BufferAttribute(spots,3))
  contact.setAttribute('color',new T.Float32BufferAttribute(weights,4))
  return liveFarm(group,light,contact,chimneyGeometry(smoke,glow,random),uniforms)
}

function liveFarm(group,light,contact,haze,uniforms){
  const occlusion=new T.Mesh(contact,new T.MeshBasicMaterial({
    transparent:true,vertexColors:true,depthWrite:false,side:T.DoubleSide
  }))
  occlusion.renderOrder=1;group.add(occlusion)
  const smokeUpdate=chimneys(group,haze,uniforms)
  return (t,dusk,wind)=>{
    light.color.setRGB(.89+1.09*dusk,.736+.56*dusk,.517+.172*dusk)
    smokeUpdate(t,dusk,wind)
  }
}

// A single draw combines billboards lifted by chimney draft and small glows.
// Individual eddies drift farther downwind as each puff cools and expands.
function chimneyGeometry(chimneys,lamps,random){
  const geom=new T.BufferGeometry(),coords=[],uv=[],index=[],id=[]
  function add(point,r){
    const o=coords.length/3
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      coords.push(...point);uv.push(a,b);id.push(r)
    }
    index.push(o,o+1,o+2,o,o+2,o+3)
  }
  for(const p of chimneys)for(let i=0;i<23;i++)add(p,(i+random()*.45)/23)
  for(const p of lamps)add(p,-1)
  geom.setIndex(index)
  geom.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geom.setAttribute('phase',new T.Float32BufferAttribute(id,1))
  return geom
}
function chimneys(group,geom,uniforms){
  const u={tick:{value:0},tint:{value:0},breeze:{value:0},grain:uniforms.grain}
  const mat=new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute float phase;
      uniform float tick,breeze;
      varying vec2 q;
      varying float strength;
      void main(){
        vec3 p=position;
        q=uv;
        float size=.67;
        strength=-1.;
        if(phase>=0.){
          float a=fract(phase+tick*.119);
          float swirl=sin(phase*46.+p.x*3.1+tick*.55);
          p+=vec3((a*a*12.+a*3.5)*breeze+.64*swirl*a,
            a*7.4+.5*a*sin(tick*1.13+phase*25.),
            -.22*breeze*15.*a*a+a*.73*cos(phase*57.+tick*.34));
          size=.285+a*(2.76+swirl*.413);
          strength=.399*pow(1.-a,1.85);
          q+=vec2(.041*swirl,.035*sin(phase*18.+tick));
        }
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=uv*size;
        gl_Position=projectionMatrix*mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D grain;
      uniform float tint,tick;
      varying vec2 q;
      varying float strength;
      void main(){
        #include <logdepthbuf_fragment>
        float radius=length(q);
        if(radius>=1.)discard;
        if(strength<0.){
          gl_FragColor=vec4(1.,.669,.222,(.57+.43*tint)*pow(1.-radius,4.));
        }else{
          float wisps=texture2D(grain,q*.11+vec2(-tick*.019,tick*.005)).r;
          gl_FragColor=vec4(mix(vec3(.89,.922,.944),vec3(.789,.751,.719),tint),
            strength*(1.-smoothstep(.05,1.,radius))*(.47+1.1*wisps));
        }
      }`
  })
  const haze=new T.Mesh(geom,mat)
  haze.name='Woodsmoke and porch light';haze.frustumCulled=false;haze.renderOrder=4
  group.add(haze)
  return (t,dusk,wind)=>{
    u.tick.value=t;u.tint.value=dusk;u.breeze.value=wind
  }
}
