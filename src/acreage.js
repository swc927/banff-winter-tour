// All coordinates in metres, in the same horizontal frame as the survey.
// Each band has its own headlands, parcel lengths and planting direction.
export const crops=[
  ['kale','Kale',0x568468,.56],['savoy','Savoy cabbage',0x87ab4d,.43],
  ['red','Red cabbage',0x884765,.42],['lettuce','Lettuce',0xa0ba40,.33],
  ['carrot','Carrots',0x659235,.45],['leek','Leeks',0x579275,.61],
  ['beet','Beetroot',0x93494c,.39],['chard','Rainbow chard',0x708a35,.55],
  ['squash','Pumpkins',0x7e9634,.47],['sunflower','Sunflowers',0xf1ac24,1.68],
  ['grain','Wheat',0xd69b44,.89],['lavender','Lavender',0x8661a4,.49]
]
const lakeside=[
  [260,660,62,588,0],
  [117,260,350,556,1],
  [424,660,-228,62,2],
  [165,260,70,119,3],
  [172,260,190,270,4]
]
const valley=[
  [196,660,-110,366,0],
  [27,76,-58,208,1],
  [35,628,-494,-332,2],
  [196,628,-332,-110,3],
  [112,196,-323,-75,4]
]
const {abs,sin,cos,max,min}=Math
const fade=x=>{x=min(1,max(0,x));return x*x*(3-2*x)}
export function distanceToBlock(x,z,b){
  return max(b[0]-x,x-b[1],b[2]-z,z-b[3])
}
export function farmland(rail){
  const blocks=rail?valley:lakeside,plots=[],props=[]
  const [x0,x1,z0,z1]=blocks[0],hub=Math.round((x0+x1)*.5)
  const cross=rail?128:325
  // Leave one wide, continuous avenue running downhill to the packing sheds.
  const west=hub-11,east=hub+11
  let index=0
  function band(left,right,start,end,cuts,types,sideways=''){
    const bounds=[left,...cuts,right]
    for(let j=0;j<types.length;j++){
      const key=types[j],type=crops[key][0],turn=sideways.includes(String(j))
      const a=bounds[j]+3,b=bounds[j+1]-3,c=start+3,d=end-3
      const x=Math.round((a+b)/2),z=Math.round((c+d)/2)
      const span=turn?d-c:b-a,length=turn?b-a:d-c
      const step=type==='squash'?1.55:.88
      plots.push({a,b,c,d,x,z,type,key,turn,span,length,index:index++,step,
        along:type==='squash'?1.6:type==='grain'?.62:.74,
        area:(b-a)*(d-c)-4*length})
    }
  }
  if(!rail){
    band(x0,west,z0,151,[350],[9,4])
    band(east,x1,z0,151,[548,593],[10,0,3],'12')
    band(x0,west,151,251,[317,376],[3,6,5],'01')
    band(east,x1,151,251,[573],[11,1])
    band(x0,west,251,cross-6,[348,404],[10,2,1])
    band(east,x1,251,cross-6,[534,613],[9,3,6],'2')
    band(x0,west,cross+6,442,[332,396],[5,0,8],'0')
    band(east,x1,cross+6,442,[531,587],[2,4,10],'2')
    band(x0,west,442,519,[371],[11,7],'1')
    band(east,x1,442,519,[568],[1,5],'01')
    band(x0,west,519,z1,[341],[1,9])
    band(east,x1,519,z1,[538,605],[8,7,0])
    band(117,260,350,457,[192],[3,2])
    band(117,260,457,556,[177],[6,10],'01')
    band(424,660,-228,-94,[526],[10,0],'0')
    band(424,660,-94,62,[485,564],[11,3,9])
    band(165,260,70,119,[],[7],'0')
    band(172,260,190,270,[212],[4,1])
  }else{
    band(x0,west,z0,-29,[302,355],[11,1,7],'2')
    band(east,x1,z0,-29,[499,562],[10,2,0])
    band(x0,west,-29,47,[279,371],[9,10,6],'0')
    band(east,x1,-29,47,[528,591],[5,11,4],'012')
    band(x0,west,47,cross-6,[251,346],[2,3,0])
    band(east,x1,47,cross-6,[531,586],[8,1,7])
    band(x0,west,cross+6,217,[303,370],[4,7,9])
    band(east,x1,cross+6,217,[516,594],[11,10,6],'2')
    band(x0,west,217,292,[284,362],[1,2,5],'12')
    band(east,x1,217,292,[537],[0,3],'1')
    band(x0,west,292,z1,[300],[10,8])
    band(east,x1,292,z1,[500,556],[4,9,2])
    for(let i=0;i<4;i++)band(27,76,-58+i*66,8+i*66,[],[[3,11,9,5][i]])
    band(35,628,-494,-411,[134,266,350,494],[9,3,11,10,0],'24')
    band(35,628,-411,-332,[109,216,338,580],[2,5,8,1,6],'03')
    band(196,628,-332,-216,[259,394,483,553],[4,10,9,7,0],'1')
    band(196,628,-216,-110,[267,351,419,528],[1,3,2,11,5])
    band(112,196,-323,-197,[],[7],'0')
    band(112,196,-197,-75,[],[10])
  }
  for(const [kind,x,z,angle] of [
    ['shed',6,24,-1.57],['shed',6,36,-1.57],['tractor',-6,19,.28],
    ['windmill',-7,-18,1.22],['tractor',5,-60,-.2],
    ['windmill',7,149,.7],['shed',-6,-133,1.57],['tractor',-6,-122,2.83]
  ])props.push({kind,x:hub+x,z:cross+z,angle})
  const area=plots.reduce((s,p)=>s+p.area,0)
  const stops=crops.map(([type])=>plots.filter(p=>p.type===type).sort((p,q)=>
    (p.turn-q.turn)*1000+Math.hypot(p.x-hub,p.z-cross)-Math.hypot(q.x-hub,q.z-cross))[0])
  return {rail,blocks,plots,stops,hub,cross,area,props}
}
export const estates=[farmland(false),farmland(true)]
// Smooth the survey into large cultivable slopes. Outside the blocks blend back
// into the original elevations, keeping clear of the three working yards.
export function grade(rail,x,z,h){
  if(x<0||x>705||z< -540||z>626)return h
  const {blocks}=estates[+rail]
  let k=0
  for(const b of blocks){
    const w=rail?(b[4]===1?11:b[4]===4?12:35):(b[4]===0?13:b[4]===1?19:10)
    const d=distanceToBlock(x,z,b)
    if(d<w)k=max(k,1-fade(d/w))
  }
  if(k===0)return h
  let y
  if(rail){
    const high=42.2-.005*(x-420)+.034*(z-140)
    const base=max(.38,2.71+.021*(x-332)+.012*(z+497))
    y=base+(high-base)*fade((z+386)/372)*fade((x-46)/171)
    y+=1.12*sin(x*.037+z*.017)*cos(z*.035)+.44*sin(z*.07-x*.025)
  }else{
    y=11.1+.015*(x-270)+.018*max(-90,z-270)+1.27*sin(x*.031+z*.016)+.76*cos(z*.047-x*.014)
  }
  return h+(y-h)*k
}
