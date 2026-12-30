// Every quarter must be reachable, independent of its neighbours, and remain
// playable after saving, a change of valley and a household day transition.
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {estates} from '../src/acreage.js'
import {visitor} from '../src/visit.js'
import {createGame,act,loadGame,seeds,landAction,fieldTarget} from '../src/homestead.js'
import {yardIds} from '../src/yard-ids.js'
import {landAt,landing} from '../src/range.js'

const legacy=createGame()
delete legacy.fields
delete legacy.yards
assert.deepEqual(loadGame(JSON.stringify(legacy)),createGame())
// A ripe field counts toward inventory before it is picked.
const duplicate=createGame()
duplicate.day=2
duplicate.fields[0][0]={crop:0,growth:1,watered:false}
duplicate.stock[0]=9
assert.throws(()=>loadGame(duplicate))
let game=createGame()
const change=(v,target,op,seed=0)=>{
  const result=landAction(game,v,target,seed,true)
  assert(result.ok,result.description)
  assert.equal(result.action,op)
}
const player=visitor()
const entries=[],sumstock=()=>game.stock.reduce((a,b)=>a+b,0)
for(const [v,estate] of estates.entries()){
  const world={scene:new Scene(),shape:{yard:new Vector3(),surface:()=>0},harvest:{estate}}
  for(const p of estate.plots){
    player.start(world,!!v,null,'rows',p)
    for(let q=0;q<4;q++){
      const id=4*p.index+q
      const {plot,x,z,yaw}=landing(v,id)
      assert.equal(plot,p)
      assert(player.position(x,z,yaw))
      const [target,other]=landAt(v,player.state())
      assert.equal(target.id,id)
      assert.equal(other.id,id^1)
      entries.push([v,target])
      change(v,target,'harvest')
      assert.equal(game.fields[v][id],null)
      assert.equal(landAction(game,v,target).action,'plant')
      assert.equal(landAction(game,v,other).action,q%2?'plant':'harvest')
    }
  }
  player.stop()
}
assert.equal(entries.length,412)
assert.equal(sumstock(),412)
const restore=()=>{
  const json=JSON.stringify(game)
  assert(Buffer.byteLength(json)<65536)
  const fresh=loadGame(json)
  assert.deepEqual(fresh,game)
  game=fresh
  return json.length
}
restore()
for(const [v,t] of entries){
  change(v,t,'plant')
  change(v,t,'water')
  assert.equal(landAction(game,v,t,0,true).ok,false)
}
const size=restore()
assert(act(game,0,'sleep').ok)
for(const [v,t] of entries)change(v,t,'harvest')
assert.equal(sumstock(),824)
for(const [i,n] of game.stock.entries())if(n)assert(act(game,0,'sell',i).ok)
restore()
for(const [i,[v,t]] of entries.entries())change(v,t,'plant',i%seeds.length)
for(let d=0;d<3;d++){
  for(const [v,t] of entries)if(landAction(game,v,t).action==='water')change(v,t,'water')
  assert(act(game,1,'sleep').ok)
  restore()
}
for(const [v,t] of entries)change(v,t,'harvest')
for(const v of [0,1])for(const t of yardIds(!!v)){
  change(v,t,t.kind==='garden'||t.kind==='fruit'?'harvest':t.kind)
  if(t.kind==='garden')change(v,t,'plant',3)
  else assert(!landAction(game,v,t,0,true).ok)
}
restore()
assert(act(game,1,'sleep').ok)
restore()
for(const edit of [
  g=>g.fields[0][172]=null,g=>g.fields[1]['01']=null,g=>g.yards[0].apples=true,
  g=>g.yards[1].pigs=2,g=>g.yards[0].unknown=true,g=>g.yards[0].peppers.watered='true',
  g=>g.fields[0][0]={crop:0,growth:1,watered:true},g=>delete g.yards
]){
  const changed=loadGame(game)
  edit(changed)
  assert.throws(()=>loadGame(changed))
}
assert.equal(fieldTarget(0,172),undefined)
console.log('PASS 412 landings, all crops, 39 yard actions, legacy save, malformed saves and full save of',size,'bytes')
