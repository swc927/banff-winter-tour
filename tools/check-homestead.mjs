// Standalone simulation checks. Run from the project root with Node.
import assert from 'node:assert/strict'
import {act,animals,childStage,createGame,loadGame,people,rules,seeds,status} from '../src/homestead.js'
import {crops} from '../src/acreage.js'

let checks=0
function attempt(ok,g,valley,action,i,choice){
  const before=JSON.stringify(g),args=[valley,action,i,choice]
  const reason=status(g,...args)
  assert.equal(JSON.stringify(g),before,'Button availability changed the game')
  assert.equal(!reason,ok,action+' '+i+' '+reason)
  const result=act(g,...args)
  assert.equal(result.ok,ok,action+' '+result.message)
  assert(result.message)
  if(!ok){
    assert.equal(reason,result.message)
    assert.equal(JSON.stringify(g),before,'A rejected action changed the game')
  }
  assert.deepEqual(loadGame(JSON.stringify(g)),g,'Save failed after '+action)
  checks++
}
const doIt=(...args)=>attempt(true,...args)
const deny=(...args)=>attempt(false,...args)
const sleep=g=>doIt(g,0,'sleep')

assert.deepEqual(seeds.map(s=>s.name),crops.map(c=>c[1]))
assert.equal(seeds.length,12)
assert.equal(animals.length,3)
assert.equal(people.length,4)
assert(people.every(p=>p.age>=18&&seeds[p.likes]))
const opening=createGame()
assert.deepEqual(opening,createGame())
assert.equal(opening.day,1)
for(const v of [0,1]){
  assert.deepEqual(opening.farms[v].beds.slice(0,3),[null,null,null])
  assert.equal(opening.farms[v].beds[3].crop,v===0?9:8)
  doIt(opening,v,'harvest',3)
  assert(opening.farms[v].beds[3])
  assert.equal(opening.bedPicks[v].home3,1)
  assert.equal(act(opening,v,'harvest',3,0).ok,false)
}
doIt(opening,0,'talk',3)
doIt(opening,1,'gift',3)
deny(opening,1,'sell',9)
doIt(opening,0,'sell',8)
assert.equal(opening.coins,30+seeds[8].price)
doIt(opening,1,'work')
deny(opening,0,'work')
assert.equal(opening.coins,30+seeds[8].price+rules.wage)
for(const [i,seed] of seeds.entries()){
  const g=createGame()
  for(const v of [0,1]){
    doIt(g,v,'plant',0,i)
    deny(g,v,'plant',0,i)
    deny(g,v,'harvest',0)
  }
  assert.equal(g.coins,30-2*seed.cost)
  sleep(g)
  assert.equal(g.farms[0].beds[0].growth,0)
  for(let j=0;j<seed.days;j++){
    for(const v of [0,1]){
      doIt(g,v,'water',0)
      deny(g,v,'water',0)
      deny(g,v,'harvest',0)
    }
    sleep(g)
    for(const f of g.farms)assert.equal(f.beds[0].growth,j+1)
  }
  for(const v of [0,1]){
    deny(g,v,'water',0)
    const n=i===8?4:6
    for(let slot=n-1;slot>=0;slot--){
      doIt(g,v,'harvest',0,slot)
      assert.equal(!!g.farms[v].beds[0],slot!==0)
    }
    deny(g,v,'harvest',0)
  }
  const total=i===8?8:12
  assert.equal(g.stock[i],total)
  doIt(g,1,'sell',i)
  deny(g,0,'sell',i)
  assert.equal(g.coins,30+total*seed.price-2*seed.cost)
  assert(g.coins>30)
}
const broke=createGame()
for(let i=0;i<3;i++)doIt(broke,1,'plant',i,8)
assert.equal(broke.coins,0)
deny(broke,0,'buy',0)
deny(broke,0,'pet')
doIt(broke,0,'plant',0,0)
doIt(broke,0,'water',0)
sleep(broke)
doIt(broke,0,'harvest',0)
doIt(broke,1,'sell',0)
assert(broke.coins>0)
console.log('PASS both valleys, all seeds, growth, market, starting crops and recovery from zero coins')

for(const [i,species] of animals.entries()){
  const g=createGame(),v=i%2
  doIt(g,0,'harvest',3)
  doIt(g,1,'sell',9)
  doIt(g,1,'harvest',3)
  doIt(g,0,'sell',8)
  const balance=g.coins
  deny(g,v,'collect',i)
  deny(g,v,'feed',i)
  doIt(g,v,'buy',i)
  deny(g,v,'buy',i)
  assert.equal(g.farms[1-v].animals[i],null)
  sleep(g)
  const a=g.farms[v].animals[i]
  assert.equal(a.growth,0)
  for(let j=0;j<species.days;j++){
    deny(g,v,'collect',i)
    doIt(g,v,'feed',i)
    deny(g,v,'feed',i)
    deny(g,v,'collect',i)
    sleep(g)
    assert.equal(a.growth,j+1)
  }
  assert(a.ready)
  deny(g,v,'feed',i)
  sleep(g)
  doIt(g,v,'collect',i)
  deny(g,v,'collect',i)
  doIt(g,v,'feed',i)
  sleep(g)
  doIt(g,v,'collect',i)
  assert.equal(g.coins,balance-species.cost+2*species.price-(species.days+1)*species.feed)
}
const pet=createGame()
for(let j=1;j<=7;j++){
  const n=pet.coins
  doIt(pet,0,'pet')
  deny(pet,1,'pet')
  assert.equal(pet.pet.bond,Math.min(j,5))
  sleep(pet)
  assert.equal(pet.coins,n-rules.petCost+(j>=3?2:0))
}
console.log('PASS young and adult livestock, daily feed, retained goods, payouts and pet bonding')

for(const [i,person] of people.entries()){
  const g=createGame()
  deny(g,0,'child')
  deny(g,0,'gift',i)
  deny(g,0,'date',i)
  deny(g,0,'marry',i)
  doIt(g,1,'plant',0,person.likes)
  doIt(g,1,'work')
  for(let day=1;day<=3;day++){
    doIt(g,0,'talk',i)
    deny(g,1,'talk',i)
    if(day<=seeds[person.likes].days)doIt(g,1,'water',0)
    if(day===3)break
    sleep(g)
  }
  doIt(g,0,'date',i)
  doIt(g,0,'part',i)
  doIt(g,1,'date',i)
  deny(g,0,'date',(i+1)%4)
  deny(g,1,'marry',i)
  sleep(g)
  doIt(g,1,'harvest',0)
  doIt(g,0,'gift',i)
  assert.equal(g.stock[person.likes],0)
  deny(g,1,'gift',i)
  doIt(g,0,'talk',i)
  assert.equal(g.friends[i].hearts,5)
  deny(g,1,'marry',i)
  sleep(g)
  doIt(g,1,'talk',i)
  deny(g,1,'marry',(i+1)%4)
  const balance=g.coins
  doIt(g,0,'marry',i)
  assert.equal(g.coins,balance-rules.wedding)
  assert.equal(g.spouse,i)
  assert.equal(g.dating,-1)
  deny(g,1,'marry',i)
  deny(g,1,'part',i)
  deny(g,1,'date',(i+1)%4)
  deny(g,0,'child')
  for(let j=0;j<2;j++){sleep(g);doIt(g,1,'talk',i)}
  doIt(g,0,'child')
  deny(g,1,'child')
  sleep(g)
  assert.equal(g.kids[0].growth,0)
  for(let j=0;j<10;j++){
    if(j===2)doIt(g,1,'child')
    deny(g,0,'child')
    for(const [k,kid] of g.kids.entries()){
      assert.equal(childStage(kid),['Baby','Toddler','Child','Teen'][Math.min(3,Math.floor(j/2)-k)])
      doIt(g,0,'care',k)
      deny(g,1,'care',k)
    }
    sleep(g)
  }
  assert(g.kids.every(k=>childStage(k)==='Teen'))
}
console.log('PASS all adult partners, courtship, marriage, two children and four life stages')

const save=createGame()
for(const args of [[0,'work'],[0,'talk',1],[1,'buy',0],[1,'feed',0],[1,'plant',2,2],[1,'water',2]])
  doIt(save,...args)
const copy=loadGame(save)
sleep(copy)
assert.equal(save.day,1)
assert(save.farms[1].beds[2].watered)
sleep(save)
assert.deepEqual(save,copy)
for(const mutate of [
  x=>x.day=0,x=>x.coins=-5,x=>x.coins=Infinity,x=>x.version=2,x=>x.stock.push(9),
  x=>x.stock[0]='12',x=>x.farms[0].beds[3].crop=12,x=>x.farms[1].beds[2].growth=8,
  x=>x.farms[1].animals[0].fed=true,x=>x.farms[1].animals[0].growth=-1,
  x=>x.pet.bond=99,x=>x.friends[0].hearts=9,x=>x.spouse=0,x=>x.kids=[{name:'?',growth:0,cared:true}],
  x=>x.worked=1,x=>x.farms[0].beds.length=3,x=>x.extra=1
]){
  const g=loadGame(save)
  mutate(g)
  assert.throws(()=>loadGame(g))
}
const duplicate=createGame()
duplicate.stock[9]=1
assert.throws(()=>loadGame(duplicate))
duplicate.stock[9]=0
duplicate.coins+=seeds[9].price
assert.throws(()=>loadGame(duplicate))
for(const bad of ['null','[]','{}','x'.repeat(65537),'{','{"__proto__":{}}'])assert.throws(()=>loadGame(bad))
for(const args of [[-1,'sleep'],[1,'nonsense'],[0,'sell',-1],[1,'plant',0,12],[1,'talk','constructor'],
   [1,'plant',NaN],[0,'feed',1.5],[1,'gift',null],[1,'care',0]])deny(save,...args)
console.log('PASS save isolation, deterministic resumption and invalid input handling')
console.log(checks,'action checks with portable save round trips')
