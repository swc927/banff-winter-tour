// Compact middle-distance plants. Preserve the shape, stem arrangement and
// colour of the full mesh at the same rotation, even when viewed from above.
import * as T from 'three'

const {sin,cos,PI,sqrt}=Math,turn=2*PI,golden=2.399963
export function clump(type,tint,h){
  const positions=[],colors=[],indices=[],color=new T.Color()
  function vertex(x,y,z,c,gain=1){
    const i=positions.length/3
    positions.push(x,h*y,z)
    color.set(c)
    colors.push(color.r*gain,color.g*gain,color.b*gain)
    return i
  }
  function disk(a,r,side,y,c,gain=1,x=0,z=0){
    return vertex(x+r*cos(a)-side*sin(a),y,z+r*sin(a)+side*cos(a),c,gain)
  }
  function leaf(x,z,y,a,length,rise,w,arch,c,foot,fold=true){
    // Carry the coloured petiole and asymmetric leaf roll into the
    // middle rows without adding a second mesh or any texture fetch.
    const roll=sin(2.86*a+3*y)
    const vein=type==='chard'?(roll>0?0xf3ad25:0xe95221):type==='beet'?0xa62944:c
    const root=foot??vertex(x,y,z,vein,vein===c?.46:.77)
    const tip=disk(a,length,.18*w*roll,y+rise,c,1.09+.069*roll,x,z)
    const l=disk(a,.41*length,-w,y+.48*rise+arch+.043*roll,c,.79+.08*roll,x,z)
    const r=disk(a,.46*length,w,y+.53*rise+arch*.72-.033*roll,c,1.04-.09*roll,x,z)
    if(type==='squash'){
      // Round the lobes and keep a narrow petiole down to the vine.
      const base=disk(a,.07*length,0,y,c,.71,x,z)
      const edge=disk(a,.75*length,-w*.73,y+rise*.77+arch*.73,c,.86,x,z)
      const lip=disk(a,.78*length,w*.68,y+rise*.8+arch*.53,c,.93,x,z)
      const rib=disk(a,.48*length,0,y+rise*.45+arch+.037,c,1.14,x,z)
      const stem=disk(a,.06*length,.023,y,c,.66,x,z)
      indices.push(root,stem,base,base,r,rib,base,rib,l,l,rib,edge,edge,rib,tip,tip,rib,lip,lip,rib,r)
      return
    }
    if(length<.227||!fold){
      indices.push(root,r,l,l,r,tip)
      return
    }
    // A fold keeps the blade visible in both profile and plan view.
    const ridge=disk(a,.58*length,0,y+.53*rise+arch+.045,c,.98,x,z)
    indices.push(root,r,ridge,root,ridge,l,l,ridge,tip,ridge,r,tip)
  }
  // Staggered rings give an enclosed rounded head with smooth normals.
  function bulb(x,z,r,y0,y1,c,n){
    const lo=vertex(x,y0,z,c,.39),hi=vertex(x,y1,z,c,1.17)
    const lower=[],upper=[]
    for(let i=0;i<n;i++){
      const a=i*turn/n
      lower.push(disk(a,.93*r,0,y0+(y1-y0)*.34,c,.74,x,z))
      upper.push(disk(a+PI/n,.894*r,0,y0+(y1-y0)*.735,c,1.08,x,z))
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      indices.push(lo,lower[i],lower[j],lower[i],upper[i],lower[j],
        lower[j],upper[i],upper[j],upper[i],hi,upper[j])
    }
  }
  if(type==='red'||type==='savoy'){
    const red=type==='red'
    // The outer wrappers carry most of the silhouette. Curl the margins
    // up beside the head and vary their tips at the same heights as the
    // larger mesh. The small core peeks through the gaps between leaves.
    bulb(0,0,.146,.235,1,red?0x783954:0x749849,5)
    for(let i=0;i<7;i++){
      const k=i/6,a=i*golden+.11*sin(3.1*i)
      const tone=red?(i<4?0x364a49:0x584258):(i<4?0x355e39:0x4d803d)
      const reach=.36-.105*k+.022*sin(4*i),w=.174-.039*k
      const y=.38+.49*k+.12*sin(5*i),arch=.213-.136*k
      const base=disk(a,.034,0,.02+.016*i,tone,.35)
      const left=disk(a,.51*reach,-w,.57*y+arch,tone,.8)
      const right=disk(a,.48*reach,w,.54*y+arch+.06,tone,.68)
      const rib=disk(a,.61*reach,0,.56*y+.55*arch,tone,.78)
      const edge=disk(a,.91*reach,-.74*w,y+.032,tone,1.1)
      const tip=disk(a,reach,.026,y-.088,tone,.92)
      const roll=disk(a,.83*reach,.81*w,y+.066,tone,1.08)
      indices.push(base,right,rib,base,rib,left,left,rib,edge,edge,rib,tip,tip,rib,roll,roll,rib,right)
    }
  }else if(type==='squash'){
    bulb(-.186,.153,.231,-.054,.846,0xe86e18,11)
    bulb(.236,-.042,.164,-.038,.558,0xf78c19,9)
    for(let j=0;j<4;j++){
      const a=turn*(j+.54)/4
      for(const s of [-1,1]){
        const r=.383+.066*s
        leaf(r*cos(a+s*.13),r*sin(a+s*.13),.51+.11*cos(j+.7*s),a+.822*s,.291,-.213,.176,.134,s>0?0x49852c:0x306b34,
          disk(a,r*.97,0,0,0x48652e,.48),false)
      }
    }
  }else if(type==='sunflower'){
    const green=0x56812a
    // A curved stalk beneath a tilted, dark seed head and yellow rays.
    for(let i=0;i<2;i++){
      const a=PI*.5*i
      const root=s=>disk(a,.018*s,0,0,green,.57)
      const bend=s=>disk(a,.016*s,0,.57,green,.84,.036,.027)
      const neck=s=>disk(a,.014*s,0,.899,green,.96,-.04,.176)
      const l=root(-1),r=root(1),m=bend(-1),n=bend(1),t=neck(1),u=neck(-1)
      indices.push(l,r,n,n,m,l,m,n,t,t,u,m)
    }
    for(let i=0;i<11;i++){
      const y=.132+.066*i,w=1.06-.004*i*i
      const upper=Math.max(0,(y-.57)/.329),lower=Math.min(1,y/.57)
      leaf(.036*lower-.076*upper,.027*lower+.149*upper,y,golden*i+.16,.081+.271*w,-.045+.006*i,.13*w,.079,i%2?0x549129:0x397632,
        undefined,i%2===0)
    }
    const head=(a,r,offset,c,g)=>vertex(-.04+r*cos(a),.89+.973*r*sin(a)/h,.162-.21*r*sin(a)+offset,c,g)
    // Keep the yellow petals behind the disk. The olive calyx is visible
    // instead of the brown florets when the route passes behind a flower.
    const back=head(0,0,-.024,0x617f31,.72)
    for(let i=0;i<7;i++){
      const a=turn*i/7
      indices.push(back,head(a,.125,-.01,0x708c39,.88),head(a+turn/7,.125,-.01,0x708c39,.94))
    }
    const hub=head(0,0,.06,0x704324,.98)
    for(let i=0;i<11;i++){
      const a=turn*i/11
      indices.push(hub,head(a,.107,.023,0x492115,1),head(a+turn/11,.107,.023,0x492115,1))
      const inner=head(a,.074,.009,0xe37d0a,.83)
      const p=head(a-.419,.166,.011,0xffc01e,.95)
      const q=head(a+.419,.166,.011,0xffc01e,.99)
      const end=head(a,.208+.013*sin(i*2),-.014+.024*sin(i*2.9),0xffd12e,1.16)
      indices.push(inner,p,q,q,p,end)
    }
  }else if(type==='grain'||type==='lavender'){
    const wheat=type==='grain'
    const n=11
    for(let j=0;j<n;j++){
      const a=j*golden,r=sqrt(j/n)*(wheat?.304:.279)
      const y=wheat?.9+.1*cos(j*4.21):1-.73*r+.092*sin(j*2.31)
      const foot=wheat?r*.82:r*.16,w=wheat?.019:.036
      const end=wheat?.828:.729,stem=wheat?0xc69737:0x67865d
      const b=wheat?.028:.032
      indices.push(disk(a,foot,-w,0,stem,.46),disk(a,foot,w,0,stem,.68),disk(a,r,0,y*end,stem,1.17))
      if(!wheat){
        const low=disk(a,r*.23,-.03,.018,stem,.48)
        indices.push(low,disk(a,.53*r,.054,.194,0x698c69,.94),disk(a,.112+.39*r,0,.46,0x839a79,1.04))
      }else if(j%2===0){
        const flag=(l,w,k)=>disk(a,.94*r+l,w,y*k,0xdfb846)
        indices.push(flag(0,0,.47),flag(.09,.018,.68),flag(.168,0,.72))
      }
      const side0=disk(a,r,-b,y*(end+.057),tint,.94)
      const side1=disk(a,r+.019,b,y*(end+.082),tint,1.22)
      const base=disk(a,r*.93,0,y*(end-.041),tint,.64)
      const top=disk(a,r+.049,0,y,wheat?0xf2c261:0xb781ed,1.18)
      const back=disk(a,r-.018,0,y*(end+.17),tint,.83)
      indices.push(base,side1,side0,side0,side1,top,base,back,side1,side1,back,top)
    }
  }else if(type==='leek'){
    for(let i=0;i<13;i++){
      const a=i*PI+.87*sin(i*3.8)+.2
      const r=.337-.022*i,tip=.159+.07*i,w=.036
      const l=disk(a,.021,-w,0,0xd4db92,.74),m=disk(a,.021,w,0,0xbac56e,.64)
      const j=disk(a,r*.38,-w,.41+.035*i,tint,.79)
      const k=disk(a,r*.52,w,.49+.024*i,0x337861,.95)
      indices.push(l,m,j,m,k,j,j,k,disk(a,r,0,tip,0x439170,1.12))
    }
  }else if(type==='carrot'){
    for(const s of [-1,1]){
      const x=.135*s,z=.047*s
      for(let j=0;j<6;j++){
        const a=j*golden+.16,r=.211-.023*j,y=.51+.097*j
        const l=disk(a,r*.67,-.055,y*.76,0x467831,.85,x,z)
        const m=disk(a,r*.64,.055,y*.83,0x497726,1,x,z)
        indices.push(vertex(x,0,z,0x688c39,.36),l,m,m,l,disk(a,r*1.26,0,y,0x629337,1.11,x,z))
      }
    }
  }else{
    const kale=type==='kale',lettuce=type==='lettuce',beet=type==='beet'
    if(beet)bulb(0,0,.075,0,.32,0x8c253d,3)
    const count=beet?10:13
    if(kale){
      const stalk=vertex(0,.22,0,0x53823c)
      for(let j=0;j<2;j++)indices.push(stalk,disk(j*PI/2,-.032,0,0,tint,.47),disk(j*PI/2,.032,0,0,tint,.47))
    }
    for(let j=0;j<count;j++){
      const t=j/(count-1),a=j*golden
      const start=kale?.087:beet?.19:0
      const tone=beet?0x4d652d:kale?(j<5?0x285438:0x4c7740):
        lettuce?(j<5?0x548621:0x95b73a):j%2?0x276a33:0x498335
      const taper=(beet||type==='chard')?.71:lettuce?.64:.81
      const reach=(lettuce?.363:beet?.267:.322)*(1-taper*t)
      const y=(beet?.31:type==='chard'?.46:.113)
      leaf(0,0,start,a,reach,y+(1-y-start)*t,(beet?.091:.128)-.054*t*t,.13*(1-t),tone)
    }
  }
  // The acreage data provides the canopy height at every level of detail.
  let top=0
  for(let i=1;i<positions.length;i+=3)top=Math.max(top,positions[i])
  for(let i=1;i<positions.length;i+=3)positions[i]*=h/top
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
