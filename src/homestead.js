// One household across the two valleys. Only a deliberate sleep advances time.
// Keep saves independent of cameras, scene graphs, browser clocks and DOM state.
import {crops,estates} from './acreage.js'
import {grid,pickCount,pickOne,subtractPicks} from './picking.js'
import {gardenTotal,yardIds} from './yard-ids.js'

export const rules={wage:8,petCost:1,bond:5,hearts:8,date:3,marry:6,wedding:24,kids:2}
export const dogName='Pip'
const terms={
  kale:[0,1,4],savoy:[5,2,18],red:[6,2,20],lettuce:[2,1,7],
  carrot:[3,2,14],leek:[4,2,16],beet:[4,2,17],chard:[3,1,9],
  squash:[10,3,34],sunflower:[7,3,29],grain:[2,1,7],lavender:[8,3,31]
}
export const seeds=crops.map(([type,name])=>{
  const [cost,days,price]=terms[type]
  return {name,cost,days,price}
})
export const animals=[
  {name:'Hen',baby:'Chick',days:1,cost:12,feed:1,product:'Eggs',price:5},
  {name:'Sheep',baby:'Lamb',days:2,cost:28,feed:2,product:'Wool',price:10},
  {name:'Cow',baby:'Calf',days:3,cost:45,feed:3,product:'Milk',price:15}
]
export const people=[
  {name:'Asha',age:28,job:'Greenhouse grower',likes:3,valley:0},
  {name:'Eli',age:31,job:'Baker',likes:10,valley:0},
  {name:'June',age:34,job:'Shepherd',likes:4,valley:1},
  {name:'Noah',age:27,job:'Beekeeper',likes:9,valley:1}
]
const stories=[
  ['Come in from the cold. I grow lettuce under glass.',
   'I label my seedlings with old ice pop sticks.',
   'My gran taught me to save seed. I still use her tins.',
   'There’s a seat by the stove if you’d like to stay.',
   'I saved a packet of my best lettuce seed for you.',
   'One day I’ll run a seed library for both valleys.',
   'I finally built that library. Will you sign the first card?',
   'Your name is still on the very first card.'],
  ['I bake for the morning train. Do you grow wheat?',
   'The whistle tells me when to take the rolls out.',
   'My first loaf was so hard we used it as a doorstop.',
   'Try this one. The crust should crackle as it cools.',
   'You can take a little starter home if you like.',
   'I miss the little night markets we had by the lake.',
   'I booked a stall for next winter. Help me name it?',
   'There’s always an extra bun on the rack for you.'],
  ['I’m taking the flock uphill. The lambs love carrots.',
   'That brown ewe answers to a whistle and very little else.',
   'I can spin a skein of wool on the train ride home.',
   'Feel that yarn. I dyed it with onion skins.',
   'I’m knitting a scarf in all the colours of the railway.',
   'My brother taught me the pattern before he moved away.',
   'I finished it. Try it on before the next snowfall.',
   'You always know which gate my flock will head for.'],
  ['I keep bees by the orchard. Have you seen the sunflowers?',
   'The hives sound like a distant train on a warm day.',
   'I used to be scared of bees. It took me a whole summer.',
   'Taste this honey. There’s a trace of apple blossom.',
   'I’m pouring the last of the wax into little candles.',
   'I want to light the whole footpath for the winter fair.',
   'Come help me light the first candle at the orchard.',
   'I kept one of those orchard candles for you.']
]
const outings=['the lake at dusk','the bakery after closing','the pasture lookout','the orchard trail']
const children=['Wren','Finn']
const starter=[9,8]
const married=[
  'I left you a flower from the greenhouse.',
  'There’s a warm loaf on our windowsill.',
  'Let’s watch the lambs together before supper.',
  'I saved a jar of honey for our breakfast.'
]
export function childStage(kid){
  return ['Baby','Toddler','Child','Teen'][Math.floor(kid.growth/2)]
}

export function createGame(){
  return {
    version:1,day:1,coins:30,worked:false,fields:[{},{}],yards:[{},{}],
    picks:[{},{}],infill:[{},{}],bedPicks:[{},{}],gathered:seeds.map(()=>0),
    farms:starter.map(crop=>({
      beds:[null,null,null,{crop,growth:seeds[crop].days,watered:false}],
      animals:animals.map(()=>null)
    })),
    stock:seeds.map(()=>0),pet:{fed:false,bond:0},
    friends:people.map(()=>({hearts:0,talked:false,gifted:false})),
    dating:-1,dateDay:0,spouse:-1,kids:[]
  }
}

const index=(i,items)=>Number.isInteger(i)&&i>=0&&i<items.length

// Reject malformed saves rather than merging untrusted properties into a game.
// Reconstruct each field so imported arrays cannot alias live state.
export function loadGame(input){
  const valid=ok=>{if(!ok)throw Error('Invalid farm save. Choose a Banff farm save file.')}
  let g=input
  if(typeof input==='string'){
    valid(input.length<=786432)
    try{g=JSON.parse(input)}catch{valid(false)}
  }
  function shape(x,keys){
    valid(x&&typeof x==='object'&&!Array.isArray(x))
    const wanted=keys.split(' ')
    valid(Object.keys(x).length===wanted.length&&wanted.every(k=>Object.hasOwn(x,k)))
  }
  function number(n,max,min=0){
    valid(Number.isSafeInteger(n)&&n>=min&&n<=max)
    return n
  }
  function flag(v){valid(typeof v==='boolean');return v}
  function list(a,length,read){
    valid(Array.isArray(a)&&a.length===length)
    return Array.from({length},(_,i)=>read(a[i],i))
  }
  // The original v1 save omits both sparse ledgers. Missing quarters retain
  // their original crop. An explicit null denotes a harvested, empty plot.
  const expanded=g&&Object.hasOwn(g,'fields')
  const individual=g&&Object.hasOwn(g,'picks')
  valid(!individual||expanded)
  shape(g,'version day coins worked farms stock pet friends dating dateDay spouse kids'+(expanded?' fields yards':'')+
    (individual?' picks infill bedPicks gathered':''))
  valid(g.version===1)
  const save=createGame()
  const day=save.day=number(g.day,10000000,1)
  save.worked=flag(g.worked)
  // A new household inherits one mature gift bed in each valley.
  const giftValue=starter.reduce((sum,crop)=>sum+seeds[crop].price,0)
  // Bound stock and ripe beds together. Picking or selling cannot turn a
  // previously accepted save into a file that fails to load on the next visit.
  const plots=save.farms.length*save.farms[0].beds.length
  const maximumIncome=plots*Math.max(...seeds.map(s=>s.price))+
    save.farms.length*animals.reduce((sum,a)=>sum+a.price,0)+rules.wage+2
  let limit=save.coins+giftValue+maximumIncome*(day-1)+(save.worked?rules.wage:0)
  const ripe=seeds.map(()=>0),extra=seeds.map(()=>0)
  let growing=0
  function readLand(raw,v,fields){
    valid(raw&&typeof raw==='object'&&!Array.isArray(raw))
    const result={}
    for(const [id,b] of Object.entries(raw)){
      const target=fields?fieldTarget(v,Number(id)):chores[v].get(id)
      valid(target&&String(target.id)===id)
      if(!fields&&target.kind!=='garden'){
        valid(b===true)
        result[id]=true
        continue
      }
      growing++
      if(target.seed>=0){
        extra[target.seed]++
        limit+=seeds[target.seed].price
      }else limit+=target.value
      if(b===null){result[id]=null;continue}
      shape(b,'crop growth watered')
      const crop=number(b.crop,seeds.length-1),days=seeds[crop].days
      const growth=number(b.growth,Math.min(day-1,days)),watered=flag(b.watered)
      valid(growth<days||!watered)
      if(growth===days)ripe[crop]++
      result[id]={crop,growth,watered}
    }
    if(!fields)for(const a of chores[v].values())if(a.kind==='fruit')
      limit+=(day-1+Number(!!raw[a.id]))*a.value
    return result
  }
  if(expanded){
    save.fields=list(g.fields,2,(raw,v)=>readLand(raw,v,true))
    save.yards=list(g.yards,2,(raw,v)=>readLand(raw,v,false))
    limit+=growing*(day-1)*Math.max(...seeds.map(s=>s.price))
  }
  let goods=0
  save.farms=list(g.farms,2,(f,valley)=>{
    shape(f,'beds animals')
    const beds=list(f.beds,4,(b,i)=>{
      if(b===null)return null
      shape(b,'crop growth watered')
      const crop=number(b.crop,seeds.length-1),days=seeds[crop].days
      const growth=number(b.growth,days),watered=flag(b.watered)
      valid(growth<day||(i===3&&crop===starter[valley]&&growth===days))
      valid(growth<days||!watered)
      if(growth===days)ripe[crop]++
      return {crop,growth,watered}
    })
    const herd=list(f.animals,animals.length,(a,i)=>{
      if(a===null)return null
      shape(a,'growth fed ready')
      const days=animals[i].days,growth=number(a.growth,Math.min(day-1,days))
      const fed=flag(a.fed),ready=flag(a.ready)
      valid(!ready||(!fed&&growth===days))
      if(ready)goods+=animals[i].price
      return {growth,fed,ready}
    })
    return {beds,animals:herd}
  })
  if(individual){
    // Bind progress to real, ripe plant locations. A saved action in flight
    // contains only completed pulls. Never deserialize a pending reward.
    const sparse=(raw,read)=>list(raw,2,(obj,v)=>{
      valid(obj&&typeof obj==='object'&&!Array.isArray(obj))
      return Object.fromEntries(Object.entries(obj).map(([id,b])=>[id,read(v,id,b)]))
    })
    const field=(v,id)=>{
      const target=fieldTarget(v,+id)
      valid(target&&String(target.id)===id)
      const bed=planting(save,v,target)
      valid(bed&&bed.growth===seeds[bed.crop].days)
      return bed.crop
    }
    const possible=seeds.map(()=>0)
    for(const v of [0,1]){
      // The initial harvest can only come from a starter bed, a cleared
      // section or marked locations. Count the old variety after replanting.
      const key=starter[v],bed=save.farms[v].beds[3]
      if(bed?.crop!==key||bed.growth<seeds[key].days)possible[key]+=key===8?4:6
      for(const id of Object.keys(save.fields[v])){
        const {seed}=fieldTarget(v,+id)
        possible[seed]+=pickCount(v,+id,seed).total
      }
      for(const id of Object.keys(save.yards[v])){
        const t=chores[v].get(id)
        if(t.kind==='garden'&&t.seed>=0)possible[t.seed]+=gardenTotal(id,t.seed,true)
      }
    }
    save.picks=sparse(g.picks,(v,id,bits)=>{
      const {picked,remaining}=pickCount(v,+id,field(v,id),bits)
      valid(picked>0&&(remaining||Object.hasOwn(g.infill[v],id)))
      possible[field(v,id)]+=picked
      return bits
    })
    save.infill=sparse(g.infill,(v,id,a)=>{
      shape(a,'bits growth watered')
      const key=field(v,id),bits=save.picks[v][id]
      valid(bits&&pickCount(v,+id,key,a.bits).picked>0)
      subtractPicks(v,+id,key,bits,a.bits)
      return {bits:a.bits,growth:number(a.growth,Math.min(day-1,seeds[key].days-1)),watered:flag(a.watered)}
    })
    save.bedPicks=sparse(g.bedPicks,(v,id,mask)=>{
      const {total}=bedCount(save,v,id)
      valid(total>0)
      number(mask,2**total-2,1)
      const t=chores[v].get(id),n=countMask(mask)
      if(t?.value&&save.yards[v][id]===undefined)limit+=t.value*n
      else{
        const b=t?planting(save,v,t):save.farms[v].beds[+id[4]]
        possible[b.crop]+=n
      }
      return mask
    })
    // The original allowance covers the final item in each finished bed.
    // Earlier items are recorded separately, including ones sold or gifted.
    // Regrown gaps no longer need location bits. Account for their yield
    // even if the entire original section now looks untouched again.
    save.gathered=list(g.gathered,seeds.length,(n,i)=>{
      const cycles=Math.floor((day-1)/seeds[i].days)
      if(n>possible[i]&&cycles){
        let spaces=plots*6+16*25
        for(const {plots} of estates)for(const plot of plots)for(let q=0;q<4;q++){
          const {rows,span}=grid(plot,q,i)
          spaces+=rows*span
        }
        possible[i]+=cycles*spaces
      }
      extra[i]+=number(n,possible[i])
      limit+=n*seeds[i].price
      return n
    })
    for(const v of [0,1])for(const t of chores[v].values()){
      if(t.kind==='fruit')limit+=(19*(day-1+Number(!!save.yards[v][t.id])))*t.value
      if(t.kind==='garden'&&t.seed<0&&Object.hasOwn(save.yards[v],t.id))
        limit+=(gardenTotal(t.id,t.seed,true)-1)*t.value
    }
  }
  save.coins=number(g.coins,limit)
  save.stock=list(g.stock,seeds.length,(n,i)=>{
    number(n,(plots+growing)*(day-1)+extra[i]+Number(starter.includes(i))-ripe[i])
    ripe[i]+=n
    return n
  })
  valid(ripe.reduce((a,b)=>a+b,0)<=(plots+growing)*(day-1)+starter.length+extra.reduce((a,b)=>a+b,0))
  valid(save.coins+goods+ripe.reduce((sum,n,i)=>sum+n*seeds[i].price,0)<=limit)
  shape(g.pet,'bond fed')
  save.pet={bond:number(g.pet.bond,Math.min(day,rules.bond)),fed:flag(g.pet.fed)}
  valid(!save.pet.fed||save.pet.bond>0)
  save.friends=list(g.friends,people.length,f=>{
    shape(f,'hearts talked gifted')
    const talked=flag(f.talked),gifted=flag(f.gifted)
    const hearts=number(f.hearts,Math.min(rules.hearts,2*(day-1)+talked+gifted))
    valid((!talked||hearts>0)&&(!gifted||hearts>=2))
    return {hearts,talked,gifted}
  })
  save.dating=number(g.dating,people.length-1,-1)
  save.dateDay=number(g.dateDay,day)
  save.spouse=number(g.spouse,people.length-1,-1)
  if(save.dating>=0)valid(save.dateDay>0&&save.spouse<0&&save.friends[save.dating].hearts>=rules.date)
  else valid(save.dateDay===0)
  if(save.spouse>=0)valid(save.friends[save.spouse].hearts>=rules.marry)
  valid(Array.isArray(g.kids)&&g.kids.length<=rules.kids)
  if(g.kids.length)valid(save.spouse>=0&&save.friends[save.spouse].hearts===rules.hearts)
  save.kids=list(g.kids,g.kids.length,(k,i)=>{
    shape(k,'name growth cared')
    valid(k.name===children[i])
    return {name:children[i],growth:number(k.growth,Math.min(day-1,6)),cared:flag(k.cared)}
  })
  if(save.kids.length>1)valid(save.kids[0].growth>=2)
  return save
}

// Use the same rules for button availability and actual transactions.
export function status(g,valley,action,i=0,choice=0){
  if(!index(valley,g.farms))return 'Choose a valley'
  const f=g.farms[valley],cost=n=>g.coins<n?'Need '+(n-g.coins)+' more coin'+(n-g.coins===1?'':'s'):''
  const b=index(i,f.beds)?f.beds[i]:undefined
  const a=index(i,animals)?f.animals[i]:undefined
  const friend=index(i,people)?g.friends[i]:null
  switch(action){
    case 'sleep':return g.day>=10000000?'Last day':''
    case 'work':return g.worked?'Job done today':''
    case 'pet':return g.pet.fed?'Fed today':cost(rules.petCost)
    case 'plant':
      if(b===undefined||!index(choice,seeds))return 'Choose a bed and seeds'
      return b?'Bed occupied':cost(seeds[choice].cost)
    case 'water':
    case 'harvest':
      if(!b)return 'Plant seeds first'
      if(action==='water')return b.growth===seeds[b.crop].days?'Ready to harvest':b.watered?'Watered today':''
      return b.growth===seeds[b.crop].days?'':b.watered?'Growing overnight':'Needs water'
    case 'sell':return index(i,seeds)&&g.stock[i]?'':'No harvest in stock'
    case 'buy':return a===undefined?'Choose an animal':a?'Already here':cost(animals[i].cost)
    case 'feed':return !a?'Buy an animal first':a.ready?'Sell produce first':a.fed?'Fed today':cost(animals[i].feed)
    case 'collect':return a?.ready?'':a?.fed?'Check tomorrow':a?'Needs feed':'Buy an animal first'
    case 'talk':
    case 'gift':
    case 'date':
    case 'part':
    case 'marry':{
      if(!friend)return 'Choose a neighbour'
      const fav=people[i].likes
      if(action==='talk')return friend.talked?'Talked today':''
      if(action==='gift')return friend.gifted?'Gift given today':!friend.hearts?'Say hello first':
        friend.hearts>=rules.hearts?'Full hearts':!g.stock[fav]?'Bring '+seeds[fav].name:''
      if(g.spouse!==-1)return 'Already married'
      if(action==='part')return i===g.dating?'':'Not dating'
      if(action==='date')return g.dating!==-1?'Already dating':friend.hearts<rules.date?'Need '+rules.date+' hearts':''
      return g.dating!==i?'Date first':g.dateDay===g.day?'Ask tomorrow':
        friend.hearts<rules.marry?'Need '+rules.marry+' hearts':cost(rules.wedding)
    }
    case 'child':return g.spouse<0?'Marry first':g.kids.length>=rules.kids?'Family complete':
      g.friends[g.spouse].hearts<rules.hearts?'Need '+rules.hearts+' hearts':
      g.kids.length&&g.kids[0].growth<2?'Raise a toddler first':''
    case 'care':return !index(i,g.kids)?'Choose a child':g.kids[i].cared?'Cared for today':''
    default:return 'Unknown action'
  }
}

function sleep(g){
  let harvest=0,products=0
  for(const farm of g.farms){
    for(const b of farm.beds)if(b?.watered){
      b.watered=false
      if(++b.growth===seeds[b.crop].days)harvest++
    }
    farm.animals.forEach((a,i)=>{
      if(!a?.fed)return
      a.fed=false
      a.growth=Math.min(animals[i].days,a.growth+1)
      if(a.growth===animals[i].days){a.ready=true;products++}
    })
  }
  for(const v of [0,1]){
    for(const [id,target] of chores[v])if(target.kind!=='garden'){
      delete g.yards[v][id]
      delete g.bedPicks[v][id]
    }
    for(const [id,a] of Object.entries(g.infill[v])){
      if(!a.watered)continue
      a.watered=false
      const key=planting(g,v,fieldTarget(v,+id)).crop
      if(++a.growth===seeds[key].days){
        const next=subtractPicks(v,+id,key,g.picks[v][id],a.bits)
        if(next.picked)g.picks[v][id]=next.bits
        else delete g.picks[v][id]
        delete g.infill[v][id]
        harvest++
      }
    }
    for(const b of [...Object.values(g.fields[v]),...Object.values(g.yards[v])]){
      if(!b?.watered)continue
      b.watered=false
      if(++b.growth===seeds[b.crop].days)harvest++
    }
  }
  const changes=[]
  if(harvest)changes.push(harvest+(harvest===1?' bed ripe':' beds ripe'))
  if(products)changes.push(products+(products===1?' product ready':' products ready'))
  if(g.pet.fed&&g.pet.bond>=3){
    g.coins+=2
    changes.push(dogName+' herded sheep for 2 coins')
  }
  g.pet.fed=false
  for(const friend of g.friends)friend.talked=friend.gifted=false
  for(const k of g.kids)if(k.cared){
    k.cared=false
    if(k.growth<6&&++k.growth%2===0)changes.push(k.name+' · '+childStage(k))
  }
  g.day++
  g.worked=false
  return 'Day '+g.day+(changes.length?' · '+changes.join(' · '):' · A fresh morning')
}

export function act(g,valley,action,i=0,choice){
  if(action==='plant'&&choice===undefined)choice=0
  const reason=status(g,valley,action,i,choice)
  if(reason)return {ok:false,message:reason}
  const farm=g.farms[valley]
  let message
  switch(action){
    case 'sleep':message=sleep(g);break
    case 'work':
      g.worked=true;g.coins+=rules.wage
      message=(valley?'Loaded the freight wagon':'Stacked firewood by the lake')+' · +'+rules.wage+' coins'
      break
    case 'plant':
      g.coins-=seeds[choice].cost
      farm.beds[i]={crop:choice,growth:0,watered:false}
      message=seeds[choice].name+' sown. Water this bed to grow.'
      break
    case 'water':
      farm.beds[i].watered=true;message='Watered. Choose Next day to grow your crop.'
      break
    case 'harvest':{
      const {crop}=farm.beds[i]
      const next=pickBed(g,valley,'home'+i,choice)
      if(!next)return {ok:false,message:'Already picked'}
      if(!next.remaining)farm.beds[i]=null
      message=store(g,crop,next)
      break
    }
    case 'sell':
      g.coins+=g.stock[i]*seeds[i].price
      message='Sold '+seeds[i].name+' · +'+g.stock[i]*seeds[i].price+' coins'
      g.stock[i]=0
      break
    case 'buy':
      g.coins-=animals[i].cost
      farm.animals[i]={growth:0,fed:false,ready:false}
      message=animals[i].baby+' joined the farm. Feed daily.'
      break
    case 'feed':
      g.coins-=animals[i].feed
      farm.animals[i].fed=true
      message='Fed your '+(farm.animals[i].growth<animals[i].days?animals[i].baby:animals[i].name).toLowerCase()+'. Check tomorrow.'
      break
    case 'collect':
      farm.animals[i].ready=false
      g.coins+=animals[i].price
      message=animals[i].product+' sold · +'+animals[i].price+' coins'
      break
    case 'pet':
      g.coins-=rules.petCost
      g.pet.bond=Math.min(rules.bond,g.pet.bond+1)
      g.pet.fed=true
      message=dogName+(g.pet.bond>=3?' will help round up sheep tonight.':' nudges your hand for a scratch.')
      break
    case 'talk':{
      const f=g.friends[i],level=f.hearts
      f.talked=true
      f.hearts=Math.min(rules.hearts,level+1)
      const line=g.spouse===i&&g.day%2===0?married[i]:
        level===rules.hearts?stories[i][3+g.day%5]:stories[i][level]
      message=people[i].name+' · “'+line+'”'
      break
    }
    case 'gift':
      g.stock[people[i].likes]--
      g.friends[i].gifted=true;g.friends[i].hearts++
      message=people[i].name+' · “You remembered my favourite. Thank you!”'
      break
    case 'date':
      g.dating=i;g.dateDay=g.day
      message=people[i].name+' · “Yes! Let’s walk to '+outings[i]+' together.”'
      break
    case 'part':
      g.dating=-1;g.dateDay=0
      message=people[i].name+' · “Let’s stay friends.”'
      break
    case 'marry':
      g.coins-=rules.wedding;g.spouse=i;g.dating=-1;g.dateDay=0
      message=people[i].name+' · “Yes, I’ll marry you!” You exchange vows beside the lake.'
      break
    case 'child':{
      const name=children[g.kids.length]
      g.kids.push({name,growth:0,cared:false})
      message=people[g.spouse].name+' and you welcomed '+name+' into your family.'
      break
    }
    case 'care':{
      const kid=g.kids[i]
      kid.cared=true
      message=['You sing a lullaby to ','You read a picture book to ','You plant a seedling with ','You mend the fence with '][Math.floor(kid.growth/2)]+kid.name+'.'
      break
    }
  }
  return {ok:true,message}
}

const chores=[0,1].map(v=>new Map(yardIds(!!v).map(a=>[a.id,a])))
export function fieldTarget(v,id){
  if(!Number.isInteger(id)||id<0)return
  const plot=estates[v]?.plots[Math.floor(id/4)]
  if(plot)return {kind:'field',id,seed:plot.key,name:'Field '+(plot.index+1)+' · '+'ABCD'[id%4]}
}
export function planting(game,v,target){
  const entry=(target.kind==='field'?game.fields:game.yards)[v][target.id]
  if(entry!==undefined)return entry
  const crop=target.seed
  return {crop,growth:seeds[crop]?.days??1,watered:false}
}

function countMask(mask){
  let n=0
  for(;mask;mask&=mask-1)n++
  return n
}
export function bedCount(game,v,id){
  const target=chores[v].get(id),home=/^home[0-3]$/.test(id)
  const b=home?game.farms[v].beds[+id[4]]:target?.kind==='garden'?planting(game,v,target):null
  const ripe=b&&(b.crop<0||b.growth===seeds[b.crop].days)
  const total=target?.kind==='fruit'&&!game.yards[v][id]?20:
    !ripe?0:home?(b.crop===8?4:6):gardenTotal(id,b.crop,game.yards[v][id]===undefined)
  const mask=game.bedPicks[v][id]??0,picked=countMask(mask)
  return {total,mask,picked,remaining:total-picked}
}
function pickBed(game,v,id,slot){
  const {mask,total,picked,remaining}=bedCount(game,v,id)
  if(slot===undefined)slot=31-Math.clz32(~mask&(mask+1))
  if(!Number.isInteger(slot)||slot<0||slot>=total||(mask&(1<<slot)))return null
  if(remaining===1)delete game.bedPicks[v][id]
  else game.bedPicks[v][id]=mask|(1<<slot)
  return {slot,total,picked:picked+1,remaining:remaining-1}
}
function store(game,crop,next){
  game.stock[crop]++
  if(next.remaining||next.regrowing)game.gathered[crop]++
  return seeds[crop].name+' · +1 in basket · '+next.remaining+' left'
}

// Replant just the empty spots with the same crop. Changing the variety
// requires finishing the section so unpicked plants cannot be overwritten.
export function gapAction(game,v,where,commit=false){
  const t=where?.kind==='field'&&fieldTarget(v,where.id)
  if(!t||!game.picks[v][t.id])return
  const b=planting(game,v,t),s=seeds[b.crop],a=game.infill[v][t.id]
  const price=a?0:s.cost,ok=!a?.watered&&game.coins>=price
  const label=a?a.watered?'Growing overnight':'Water seedlings':'Sow gaps · '+(price||'free')
  const description=a?s.name+' · '+a.growth+' / '+s.days+' days':s.name+' seeds'
  const result={ok,action:a?'water':'plant',label,description}
  if(commit&&ok){
    game.coins-=price
    if(a)a.watered=true
    else game.infill[v][t.id]={bits:game.picks[v][t.id],growth:0,watered:false}
    result.message=a?'Seedlings watered. Choose Next day to grow.':s.name+' sown in the gaps.'
  }
  return result
}

// Resolve the action again at the current position before changing a save.
// Only canonical plot and yard definitions supply prices and starter crops.
export function landAction(game,v,where,seed=0,commit=false,slot){
  const target=where?.kind==='field'?fieldTarget(v,where.id):chores[v]?.get(where?.id)
  if(!target||target.kind!==where.kind)return null
  const {kind,id,name}=target
  const land=kind==='field'?game.fields[v]:game.yards[v]
  function offer(action,label,description,price,effect){
    const short=game.coins<price
    const ok=!!action&&!short
    const result={ok,action,label,description:short?'Need '+(price-game.coins)+' more coins':description,name}
    if(ok&&commit){
      game.coins-=price
      result.message=effect()
    }
    return result
  }
  if(kind==='garden'||kind==='field'){
    const b=planting(game,v,target)
    if(!b){
      if(!index(seed,seeds))return null
      const s=seeds[seed]
      return offer('plant','Plant seeds',s.days+' watered day'+(s.days===1?'':'s')+' · sells for '+s.price,s.cost,()=>{
        land[id]={crop:seed,growth:0,watered:false}
        return s.name+' sown. Water the soil.'
      })
    }
    const s=seeds[b.crop],crop=s?.name??target.produce??name
    if(!s||b.growth===s.days){
      const field=kind==='field',bits=field?game.picks[v][id]:undefined
      const count=field?pickCount(v,id,b.crop,bits):bedCount(game,v,id)
      if(!count.remaining)return gapAction(game,v,target,commit)
      const next=!commit?null:field?pickOne(v,id,b.crop,bits,slot):pickBed(game,v,id,slot)
      if(commit&&!next)return offer('','Picked','Already picked',0)
      return offer('harvest','Pick one',crop+' · '+count.remaining+' of '+count.total+' left',0,()=>{
        next.regrowing=field&&!!game.infill[v][id]
        if(field){
          if(next.remaining||next.regrowing)game.picks[v][id]=next.bits
          else delete game.picks[v][id]
        }
        if(!next.remaining&&!next.regrowing)land[id]=null
        if(!s){game.coins+=target.value;return crop+' sold · +'+target.value+' coins'}
        return store(game,b.crop,next)
      })
    }
    const progress=crop+' · '+b.growth+' / '+s.days+' days'
    if(b.watered)return offer('','Watered today',progress+' · grows overnight',0)
    return offer('water','Water',progress,0,()=>{b.watered=true;return crop+' watered. Choose Next day to grow.'})
  }
  if(land[id])return offer('',kind==='talk'?'Talked today':kind==='fruit'?'Picked today':'Fed today','Come back tomorrow',0)
  if(kind==='talk')return offer('talk','Talk','Farm worker',0,()=>{
    land[id]=true
    return Array.isArray(target.line)?target.line[(game.day-1)%target.line.length]:target.line
  })
  if(kind==='fruit'){
    const count=bedCount(game,v,id)
    const next=commit&&pickBed(game,v,id,slot)
    if(commit&&!next)return offer('','Picked','Try another tree',0)
    return offer('harvest','Pick apple',count.remaining+' left · '+target.value+' coins each',0,()=>{
      if(!next.remaining)land[id]=true
      game.coins+=target.value
      return 'Apple sold · +'+target.value+' coins'
    })
  }
  if(kind==='feed')return offer('feed','Feed · 1 coin','Help with the daily feed',1,()=>{
    land[id]=true
    return name+' fed. Thank you for helping!'
  })
}
