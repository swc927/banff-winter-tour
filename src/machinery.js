// Farm equipment faces +Z. Assemble once per finish and reuse the geometry
// between placements. Only the sail wheel rotates independently.
import * as T from 'three'
import {timberGrain} from './farm.js'
import {randomSource} from './elevation.js'

const {PI,sin,cos}=Math,side=[-1,1],half=PI/2,tau=PI*2
const iron=0x393e41,steel=0x939ea1,black=0x171b22,silver=0xd0d4ce
const pine=0xbe8652,oak=0x926139,umber=0x5d402b,milk=0xf4edce
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,8,5)
const up=new T.Vector3(0,1,0)
const vector=(...p)=>new T.Vector3(...p)
const rotation=(a=0,b=0,c=0)=>new T.Quaternion().setFromEuler(new T.Euler(a,b,c))
const rods=new Map()

function builder(group,material,name){
  const p=[],n=[],c=[],uv=[],idx=[]
  const v=new T.Vector3(),rgb=new T.Color(),q=new T.Quaternion()
  const add=(geo,x,y,z,w,h,d,tint,rot)=>{
    const {position,normal}=geo.attributes,base=p.length/3
    rgb.set(tint)
    q.copy(rot||identity)
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).set(v.x*w,v.y*h,v.z*d).applyQuaternion(q)
      p.push(v.x+x,v.y+y,v.z+z)
      uv.push((v.x+v.z+x+z)*.53,(v.y+y)*.44)
      v.fromBufferAttribute(normal,i).set(v.x/w,v.y/h,v.z/d).normalize().applyQuaternion(q)
      n.push(v.x,v.y,v.z)
      c.push(rgb.r,rgb.g,rgb.b)
    }
    for(const k of geo.index.array)idx.push(k+base)
  }
  const identity=new T.Quaternion()
  const box=(...args)=>add(cube,...args)
  const oval=(...args)=>add(sphere,...args)
  function beam(a,b,w,tint,r=0,d=w){
    const v=vector(...b).sub(vector(...a))
    const [x,y,z]=a.map((u,i)=>(u+b[i])/2)
    if(r&&!rods.has(r))rods.set(r,new T.CylinderGeometry(.5,.5,1,r))
    add(r?rods.get(r):cube,x,y,z,w,v.length(),d,tint,
      new T.Quaternion().setFromUnitVectors(up,v.normalize()))
  }
  function face(points,tint){
    const base=p.length/3
    rgb.set(tint)
    const [a,b,d]=points.map(pt=>vector(...pt))
    v.crossVectors(b.sub(a),d.sub(a)).normalize()
    for(const pt of points){
      p.push(...pt);c.push(rgb.r,rgb.g,rgb.b)
      n.push(v.x,v.y,v.z);uv.push(pt[0]+pt[2],pt[1])
    }
    for(let j=2;j<points.length;j++)idx.push(base,base+j-1,base+j)
  }
  function end(){
    const geo=new T.BufferGeometry()
    for(const [key,data,size] of [['position',p,3],['normal',n,3],['color',c,3],['uv',uv,2]])
      geo.setAttribute(key,new T.Float32BufferAttribute(data,size))
    geo.setIndex(idx)
    const part=new T.Mesh(geo,material)
    part.name=name
    part.castShadow=part.receiveShadow=!material.transparent
    group.add(part)
    return part
  }
  return {add,box,oval,beam,face,end}
}

// Layer sun glints and a broad sky reflection over the visible cab interior.
function cabGlass(u){
  const pane=new T.MeshPhongMaterial({color:0x527586,transparent:true,depthWrite:false,
    specular:0xfcf6e2,shininess:118,side:T.DoubleSide,opacity:.46})
  pane.forceSinglePass=true
  pane.onBeforeCompile=s=>{
    s.uniforms.evening=u.dusk||{value:0}
    s.fragmentShader='uniform float evening;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 view=normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-view,normal),viewMatrix);
      float rim=pow(1.-clamp(abs(dot(view,normal)),0.,1.),3.);
      float sky=smoothstep(-.1,.52,ray.y);
      outgoingLight+=mix(vec3(.078,.1,.14),vec3(.35,.47,.59),sky)
        *(.48+rim)*(1.-.64*evening);
      diffuseColor.a+=rim*.42;
      #include <opaque_fragment>`)
  }
  return pane
}

function tractor(group,rail,metal,rubber,glass){
  const red=rail?0xc03b25:0x147369,accent=rail?0xf1bf70:0xd6c08c
  const frame=builder(group,metal,'Enamel, grille and wheel hubs')
  const tires=builder(group,rubber,'Chevron tyre treads')
  const windows=builder(group,glass,'Smoked safety glass')
  const {add,box,oval,beam}=frame
  // Section through the sidewall and rounded shoulder of a pneumatic tyre.
  const section=[[.46,-.49],[.66,-.54],[.86,-.52],[.92,-.44],[.946,-.25],
    [.95,.25],[.92,.44],[.86,.52],[.66,.54],[.46,.49],[.46,-.49]]
  const tire=new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),32)
  const wheelQ=rotation(0,0,half)
  for(const [z,r,w,span] of [[-1.19,.94,.57,1.014],[1.38,.66,.411,.963]]){
    const y=r-.023
    beam([-span,y,z],[span,y,z],.206,iron,12)
    for(const s of side){
      const x=span*s
      tires.add(tire,x,y,z,r,w,r,0x252628,wheelQ)
      for(let i=0;i<23;i++)for(const b of side){
        const a=tau*(i+.22*b)/23
        const rot=rotation(a,b*.51,0)
        tires.box(x+b*w*.236,y+.965*r*cos(a),z+.965*r*sin(a),
          w*.57,r*.081,r*.092,i%5===2?0x38342c:0x303033,rot)
      }
      const disc=(a,b,t,c)=>beam([x+s*w*a,y,z],[x+s*w*b,y,z],t*r,c,24)
      disc(-.53,.49,.967,milk)
      disc(.49,.506,.826,iron)
      disc(.506,.526,.756,accent)
      disc(.526,.585,.421,steel)
      disc(.585,.66,.247,iron)
      for(let i=0;i<8;i++){
        const a=i*PI*.25
        const hub=i%2===0?.31:.32
        const v=y+r*hub*cos(a),k=z+r*hub*sin(a)
        beam([x+s*w*.519,v,k],[x+s*w*.587,v,k],.046,silver,6)
      }
      // Folded mudguards and rear stop lights.
      if(r>.8){
        box(s,1.957,z,.715,.11,1.31,red)
        for(const b of side)box(s,1.77,z+b*.894,.709,.088,.66,red,rotation(b*.615))
        box(s,1.711,-2.229,.26,.137,.119,black)
        box(s,1.718,-2.297,.218,.091,.029,0xe03814)
      }
    }
  }
  box(0,.722,-.17,1.09,.434,3.96,iron)
  box(0,1.08,-.795,1.514,.442,1.93,red)
  box(0,1.13,1.079,1.13,.692,2.24,red)
  box(0,1.488,1.057,1.211,.067,2.363,accent)
  box(0,1.611,1.041,1.213,.19,2.372,red)
  box(0,1.742,1.053,.981,.116,2.254,red)
  for(const s of side){
    box(s*.54,1.729,1.052,.167,.082,2.261,red,rotation(0,0,-s*.604))
    box(.57*s,1.254,1.608,.029,.326,.869,black)
    for(let i=0;i<10;i++)box(.591*s,1.249,1.235+i*.08,.023,.29,.027,iron,rotation(-.204))
    box(s*.63,1.243,.542,.134,.295,.64,iron)
    box(s*.411,1.591,2.244,.334,.148,.081,black)
    box(s*.411,1.588,2.291,.311,.113,.028,0xd9ebf2)
  }
  box(0,1.161,2.211,1.032,.581,.085,black)
  for(let i=-10;i<=10;i++)box(i*.046,1.158,2.261,.018,.549,.019,0x606164)
  box(0,1.177,2.273,1.041,.041,.027,steel)
  box(0,.669,2.222,1.19,.353,.486,iron)
  for(let i=-5;i<=5;i++)box(i*.093,.718,2.42,.078,.368,.292,0x474b4e)
  // Exhaust, air intake and three-point hitch.
  beam([.52,1.714,.735],[.52,2.978,.735],.092,black,12)
  beam([.52,1.854,.735],[.52,2.555,.735],.148,iron,14)
  beam([.52,2.978,.735],[.52,3.075,.81],.092,iron,12)
  beam([-.41,1.677,.87],[-.41,2.165,.87],.096,iron,10)
  oval(-.41,2.167,.87,.109,.065,.109,black)
  for(const s of side){
    beam([s*.46,.677,-1.34],[s*.41,.357,-2.38],.091,iron)
    beam([s*.459,1.28,-1.64],[s*.41,.422,-2.164],.057,steel,8)
    box(s*.835,.912,.21,.366,.069,.46,iron)
    box(s*.859,.634,.21,.366,.069,.46,steel)
    beam([s*.776,1.225,.21],[s*.776,.611,.21],.063,iron)
  }
  beam([-.45,.351,-2.38],[.45,.351,-2.38],.079,iron)
  // Actual seat, wheel and instrument panel visible through the glazing.
  box(0,1.382,-.987,.32,.513,.414,black)
  box(0,1.699,-.961,.673,.157,.616,0x58443a)
  box(0,2.044,-1.267,.671,.773,.138,0x483835,rotation(-.17))
  box(0,1.481,.083,1.355,.45,.252,iron)
  beam([0,1.51,.111],[0,1.94,-.309],.068,black,10)
  add(new T.TorusGeometry(.214,.022,6,16),0,1.94,-.309,1,1,1,black,rotation(.806))
  beam([-.211,1.94,-.309],[.211,1.94,-.309],.033,black)
  box(0,1.974,-1.733,1.59,.155,.068,black)
  for(const s of side){
    const a=[s*.789,1.337,.291],b=[s*.751,3.046,.116]
    const d=[s*.789,1.337,-1.777],e=[s*.751,3.046,-1.68]
    beam(a,b,.079,black);beam(d,e,.08,black)
    beam(a,d,.076,black);beam(b,e,.081,black)
    beam([s*.78,1.378,-.693],[s*.754,3.038,-.705],.051,black)
    windows.face([a,b,e,d],0xffffff)
    box(s*.789,2.033,-.569,.058,.047,.184,iron)
    beam([s*.756,2.786,.15],[s*1.152,2.751,.343],.039,black,7)
    box(s*1.149,2.632,.353,.167,.304,.091,black)
    box(s*1.149,2.632,.304,.132,.269,.013,steel)
    box(s*.601,3.032,.256,.249,.119,.113,black)
    box(s*.601,3.031,.32,.217,.087,.026,milk)
  }
  for(const [a,b] of [[.291,.116],[-1.777,-1.68]]){
    windows.face([[-.789,1.337,a],[.789,1.337,a],[.751,3.046,b],[-.751,3.046,b]],0xffffff)
  }
  beam([-.3,3.016,.143],[.109,1.94,.256],.021,black)
  beam([-.183,1.942,.267],[.488,1.89,.267],.032,black)
  box(0,3.111,-.802,1.887,.17,2.131,red)
  box(0,3.21,-.82,1.732,.09,1.968,milk)
  beam([.56,3.21,-1.41],[.56,3.33,-1.41],.177,black,12)
  beam([.56,3.33,-1.41],[.56,3.485,-1.41],.147,0xe2871c,12)
  frame.end();tires.end();windows.end()
}

function shelter(group,rail,metal,timber,produce){
  const wood=builder(group,timber,'Post and beam market shelter')
  const roof=builder(group,metal,'Standing seam roof and iron straps')
  const fruit=builder(group,produce,'Harvest boxes')
  const colour=builder(group,produce,'Distant harvest')
  const {box,beam}=wood,random=randomSource(rail?934:511)
  const green=rail?0x435449:0x994b35
  const stain=()=>[0xa87950,0x906240,0x9c6840,0xa16b3a][random()*4|0]
  for(const z of [-2.26,2.26]){
    for(const x of [-4.27,0,4.27]){
      box(x,1.501,z,.209,3.069,.209,oak)
      roof.box(x,-.062,z,.295,1.01,.295,iron)
      for(const s of side){
        if(Math.abs(x+s*1.03)<4.4)beam([x,2.03,z],[x+s*1.03,2.942,z],.127,pine)
        roof.box(x,2.725,z+s*.109,.215,.448,.032,iron)
        for(const y of [2.59,2.817])roof.oval(x,y,z+s*.132,.032,.031,.021,steel)
      }
    }
    box(0,2.945,z,8.98,.253,.229,oak)
  }
  // Siding stops below the eaves for cross-ventilation.
  for(let j=0;j<12;j++){
    box(0,.166+j*.195,-2.379,8.736,.186,.069,stain())
    if(j<5)for(const s of side)box(s*4.395,.166+j*.195,0,.077,.186,4.707,stain())
  }
  for(const s of side)beam([0,.303,-2.248],[s*4.194,2.659,-2.248],.142,oak)
  for(let i=-5;i<=5;i++){
    const x=.881*i
    box(x,3.01,0,.133,.184,5.178,oak)
    for(const s of side)beam([x,4.14,0],[x,2.886,s*2.719],.142,oak)
    if(i%2===0||Math.abs(i)===5)box(x,3.58,0,.152,1.078,.135,pine)
  }
  for(const s of side){
    const a=rotation(s*Math.atan2(1.25,2.72))
    roof.box(0,3.667,s*1.36,9.455,.103,3.004,green,a)
    for(let i=-11;i<=11;i++)roof.box(i*.413,3.731,s*1.39,.029,.062,2.992,green,a)
    box(0,2.9,s*2.698,9.469,.228,.11,milk)
    for(const x of [-4.73,4.73])box(x,3.641,s*1.361,.074,.23,3.023,milk,a)
    roof.box(0,4.332,s*.113,9.511,.062,.257,iron,a)
  }
  // Plank counters stand just inside the eaves, with an open centre aisle.
  const baskets=[0xcc3a21,0x719844,0xe38625,0x7a3554,0x93b346]
  function crate(x,y,z,k){
    box(x,y+.082,z,1.079,.133,.702,umber)
    for(const s of side){
      for(let i=0;i<3;i++){
        box(x,y+.057+.119*i,z+s*.358,1.145,.098,.042,pine)
        box(x+s*.552,y+.057+.119*i,z,.051,.098,.679,pine)
      }
      for(const b of side)box(x+s*.491,y+.192,z+b*.303,.076,.391,.076,oak)
    }
    colour.box(x,y+.339,z,.988,.171,.592,baskets[k])
    // Lobed gourds, red and green cabbages, small tomatoes.
    const many=k===0,cols=many?7:4,rows=many?4:2
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const cx=x+((i+.5)/cols-.5)*.975+.046*(random()-.5)
      const cz=z+((j+.5)/rows-.5)*.594+.049*(random()-.5)
      const h=y+.307+random()*.069,r=(many?.071:.135)*(.88+.18*random())
      const tint=new T.Color(baskets[k]).multiplyScalar(.61+.47*random())
      fruit.oval(cx,h,cz,r,.89*r,r,tint)
      if(k===2){
        for(let f=0;f<5;f++){
          const a=f*tau/5
          fruit.oval(cx+r*.473*cos(a),h,cz+r*.473*sin(a),r*.624,r*.825,r*.624,tint)
        }
      }
      fruit.box(cx,h+r*.916,cz,.023,.069,.021,k===2?0x635538:0x4b642e,rotation(random()*.32))
      if(!many&&k!==2)for(const s of side){
        const c=tint.clone().multiplyScalar(.57+s*.115)
        fruit.oval(cx+r*.688*s,h-r*.136,cz,.041,r*.86,r*.828,c,rotation(.32,0,-s*.388))
      }
    }
  }
  for(const s of side){
    for(const z of [-1.75,1.592]){
      const x=s*2.29
      for(const end of side)for(const b of side)box(x+end*1.584,.202,z+b*.322,.107,1.444,.112,oak)
      for(const b of side)box(x,.721,z+b*.323,3.523,.173,.079,stain())
      for(let j=-2;j<=2;j++)box(x,.905,z+j*.179,3.656,.101,.175,stain())
      for(let j=0;j<3;j++)crate(x+1.188*(j-1),.956,z,(j+(s===1?2:0)+(z<0?1:0))%5)
    }
    // Raised pallet feet reach down to the sloping track.
    box(3.413*s,.154,.035,1.244,.097,.846,pine)
    for(const end of side)box(3.413*s+end*.473,-.053,.035,.166,.364,.747,oak)
    for(let j=0;j<2;j++)crate(3.413*s,.204+.4*j,.035,j+1)
  }
  wood.end();roof.end()
  // Below a few pixels per vegetable, preserve the colour of each crate.
  const lod=new T.LOD()
  lod.addLevel(fruit.end(),0)
  lod.addLevel(colour.end(),102)
  group.add(lod)
}

function windpump(group,metal){
  const mast=builder(group,metal,'Windpump lattice tower')
  const {beam,box}=mast
  const width=y=>1.512-.141*y
  for(const a of side)for(const b of side){
    const foot=y=>[a*width(y),y,b*width(y)]
    box(a*1.5,-.069,b*1.5,.373,.81,.373,0x92918c)
    beam(foot(.11),foot(8.343),.106,iron)
    for(let i=0;i<5;i++){
      const y=.39+i*1.597,w=width(y),k=y+1.597
      const target=t=>[b*width(t),t,-a*width(t)]
      beam(foot(y),target(y),.056,steel)
      beam(foot(y),target(k),.042,iron)
      beam(foot(k),target(y),.033,steel)
    }
  }
  beam([0,0,0],[0,9.087,0],.148,steel,10)
  box(0,8.306,0,1.039,.18,1.044,iron)
  beam([0,8.89,-.415],[0,8.89,1.15],.315,iron,16)
  for(const s of side)beam([0,8.87,-.173],[0,8.88+s*.677,-2.477],.054,iron)
  mast.face([[0,8.488,-1.412],[0,8.161,-2.536],[0,9.611,-2.536],[0,9.27,-1.412]],0xbb3732)
  mast.end()
  const sail=builder(group,metal,'Pump wheel')
  const polar=(a,r,z=0)=>[r*sin(a),r*cos(a),z]
  for(let j=0;j<18;j++){
    const a=tau*j/18,b=a+tau/18
    for(const r of [.886,2.179])sail.beam(polar(a,r,-.107),polar(b,r,-.107),.036,iron)
    if(j%2===0)sail.beam([0,0,-.14],polar(a,2.205,-.107),.041,steel)
    // Fixed pitch and folded leading edge distinguish individual vanes.
    for(const [lo,hi,c] of [[.824,2.099,silver],[2.099,2.314,0xad3926]]){
      sail.face([polar(a-.114,lo,-.102),polar(a+.152,lo,.076),
        polar(a+.152,hi,.096),polar(a-.114,hi,-.096)],c)
    }
  }
  sail.beam([0,0,-.146],[0,0,.133],.519,iron,18)
  sail.oval(0,0,.124,.207,.207,.108,0x9d3425)
  const wheel=sail.end()
  wheel.position.set(0,8.89,1.16)
}

// Contact shade follows actual field elevations. Near the wheels it is
// darkest at the tread, with a softer patch under the engine and cab.
function footing(part,kind,x,y,z,a,height,mat){
  const c=cos(a),s=sin(a)
  const level=(u,v)=>height?height(x+c*u+s*v,z+c*v-s*u)-y:0
  const coords=[],rgba=[],indices=[]
  function patch(u,v,width,depth,opacity){
    const base=coords.length/3
    for(const radius of [.0001,.52,1]){
      for(let k=0;k<18;k++){
        const j=coords.length/3
        const l=u+cos(k*tau/18)*width*radius,b=v+sin(k*tau/18)*depth*radius
        coords.push(l,level(l,b)+.023,b)
        rgba.push(.034,.025,.018,opacity*(1-radius*radius))
        if(j-base>=18){
          const next=j+(k===17?-17:1)
          indices.push(j,j-18,next,next,j-18,next-18)
        }
      }
    }
  }
  if(kind==='tractor'){
    // Fit a plane to the four contact points. Keep the machine rigid.
    const back=side.map(i=>level(i*1.014,-1.19))
    const front=side.map(i=>level(i*.963,1.38))
    const slopeX=(back[1]-back[0]+front[1]-front[0])/3.954
    const slopeZ=(front[0]+front[1]-back[0]-back[1])/5.14
    const rise=(front[0]+front[1]+back[0]+back[1])*.25-.095*slopeZ
    for(const mesh of part.children){
      mesh.rotation.set(-Math.atan(slopeZ),0,Math.atan(slopeX),'YXZ')
      mesh.position.y+=rise
    }
    for(const i of side){
      patch(i*1.014,-1.19,.515,.75,.69)
      patch(i*.963,1.38,.411,.572,.67)
    }
    patch(0,0,1.34,2.65,.37)
  }else if(kind==='shed'){
    for(const u of [-4.27,0,4.27])for(const v of side)patch(u,2.26*v,.55,.55,.47)
    for(const u of side)for(const v of side)patch(2.29*u,1.65*v,2.16,.966,.35)
  }else for(const u of side)for(const v of side)patch(1.5*u,1.5*v,.64,.64,.41)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  g.setIndex(indices)
  const mesh=new T.Mesh(g,mat)
  mesh.name='Contact shade'
  part.add(mesh)
}

export function farmKit(scene,rail,u={},ground){
  const models=new Map(),spinners=[]
  const standard=(roughness,metalness=0)=>new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness,metalness})
  const metal=standard(.43,.23),rubber=standard(.87),glass=cabGlass(u)
  const timber=new T.MeshLambertMaterial({map:timberGrain(),vertexColors:true})
  const produce=new T.MeshLambertMaterial({vertexColors:true})
  const shade=new T.MeshBasicMaterial({vertexColors:true,transparent:true,
    side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
  function add(kind,x,y,z,yaw=0){
    if(!models.has(kind)){
      const group=new T.Group()
      if(kind==='tractor')tractor(group,rail,metal,rubber,glass)
      else if(kind==='shed')shelter(group,rail,metal,timber,produce)
      else if(kind==='windmill')windpump(group,metal)
      else throw Error('Unknown field equipment '+kind)
      group.name=kind
      models.set(kind,group)
    }
    const part=models.get(kind).clone()
    part.position.set(x,y,z)
    part.rotation.y=yaw
    footing(part,kind,x,y,z,yaw,ground,shade)
    if(kind==='windmill')spinners.push([part.getObjectByName('Pump wheel'),sin(x+z)])
    scene.add(part)
    return part
  }
  function update(time,wind=1){
    const travel=u.drift?.value??time*wind*4.7
    for(const [wheel,phase] of spinners)wheel.rotation.z=phase+travel*(.327+.028*phase)
  }
  return {add,update}
}
