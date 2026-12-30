// Every quarter must be reachable, independent of its neighbours, and remain
// playable after saving, a change of valley and a household day transition.
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {estates} from '../src/acreage.js'
import {visitor} from '../src/visit.js'
import {createGame,act,loadGame,seeds,landAction,fieldTarget,planting,bedCount,gapAction} from '../src/homestead.js'
import {hash,grid,pickOne,pickCount,isPicked} from '../src/picking.js'
import {yardIds} from '../src/yard-ids.js'
import {landAt,landing} from '../src/range.js'

const legacy=createGame()
for(const key of ['picks','bedPicks','gathered','infill'])delete legacy[key]
assert.deepEqual(loadGame(JSON.stringify(legacy)),createGame())
delete legacy.fields
delete legacy.yards
assert.deepEqual(loadGame(JSON.stringify(legacy)),createGame())
for(const day of [1,2]){
  const edited=createGame()
  edited.day=day
  edited.gathered[8]=edited.stock[8]=day===1?48:3000000
  assert.throws(()=>loadGame(edited))
}
const incomplete=createGame()
delete incomplete.fields
delete incomplete.yards
assert.throws(()=>loadGame(incomplete))
// A ripe field counts toward inventory before it is picked.
const duplicate=createGame()
duplicate.day=2
duplicate.fields[0][0]={crop:0,growth:1,watered:false}
duplicate.stock[0]=9
assert.throws(()=>loadGame(duplicate))

// A later picking must not grow back when an earlier sowing ripens.
for(const v of [0,1]){
  let g=createGame()
  const t=fieldTarget(v,0),key=t.seed
  const first=pickOne(v,0,key),next=pickOne(v,0,key,first.bits)
  assert(landAction(g,v,t,0,true,first.slot).ok)
  assert(!landAction(g,v,t,0,true,first.slot).ok)
  assert.equal(g.stock[key],1)
  assert(gapAction(g,v,t,true).ok)
  assert(landAction(g,v,t,0,true,next.slot).ok)
  for(let d=0;d<seeds[key].days;d++){
    assert(gapAction(g,v,t,true).ok)
    assert(!gapAction(g,v,t,true).ok)
    g=loadGame(JSON.stringify(g))
    assert(act(g,v,'sleep').ok)
  }
  assert.equal(g.infill[v][0],undefined)
  assert(!isPicked(v,0,key,g.picks[v][0],first.slot))
  assert(isPicked(v,0,key,g.picks[v][0],next.slot))
  assert.equal(g.stock[key],2)
  const invalid=loadGame(g)
  invalid.infill[v][0]={bits:first.bits,growth:0,watered:false}
  assert.throws(()=>loadGame(invalid))
}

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
      assert.equal(game.fields[v][id],undefined)
      assert.equal(pickCount(v,id,p.key,game.picks[v][id]).picked,1)
      assert.equal(landAction(game,v,target).action,'harvest')
      assert.equal(landAction(game,v,other).action,'harvest')
      assert.equal(Boolean(game.picks[v][other.id]),!!(q%2))
    }
  }
  player.stop()
}
assert.equal(entries.length,412)
assert.equal(sumstock(),412)
const restore=()=>{
  const json=JSON.stringify(game)
  assert(Buffer.byteLength(json)<786432)
  const fresh=loadGame(json)
  assert.deepEqual(fresh,game)
  game=fresh
  return json.length
}
const partialSize=restore()
const firstPicks=loadGame(game)
for(const [v,t] of entries)assert(gapAction(game,v,t,true).ok||game.coins<seeds[t.seed].cost)
restore()
game=firstPicks
// Build a last-root fixture independently from each planted row. There
// is no shortcut in the player for clearing a section or earning stock.
function lastRoot(v,t){
  const {id}=t,{crop}=planting(game,v,t),p=estates[v].plots[id>>2]
  const {rows,span}=grid(p,id%4,crop)
  const mask=new Uint8Array(Math.ceil(rows*span/8))
  let last
  for(let i=0;i<rows;i++)for(let k=0;k<span;k++){
    if(hash((i+1)*(id&1?1:-1),id&2?k:-1-k,p.index)<.018)continue
    if(last!==undefined)mask[last>>3]|=1<<(last&7)
    last=i*span+k
  }
  game.picks[v][id]=btoa(String.fromCharCode(...mask))
  assert.equal(pickCount(v,id,crop,game.picks[v][id]).remaining,1)
  assert(landAction(game,v,t,0,true,last).ok)
  assert.equal(game.fields[v][id],null)
  assert.equal(game.picks[v][id],undefined)
}
for(const [v,t] of entries)lastRoot(v,t)
assert.equal(sumstock(),824)
restore()
for(const [v,t] of entries){
  change(v,t,'plant')
  change(v,t,'water')
  assert.equal(landAction(game,v,t,0,true).ok,false)
}
const size=restore()
assert(act(game,0,'sleep').ok)
for(const [v,t] of entries)lastRoot(v,t)
assert.equal(sumstock(),1236)
for(const [i,n] of game.stock.entries())if(n)assert(act(game,0,'sell',i).ok)
restore()
for(const [i,[v,t]] of entries.entries())change(v,t,'plant',i%seeds.length)
for(let d=0;d<3;d++){
  for(const [v,t] of entries)if(landAction(game,v,t).action==='water')change(v,t,'water')
  assert(act(game,1,'sleep').ok)
  restore()
}
for(const [v,t] of entries)lastRoot(v,t)
for(const v of [0,1])for(const t of yardIds(!!v)){
  if(t.kind==='garden'||t.kind==='fruit'){
    const {total}=bedCount(game,v,t.id)
    for(let i=0;i<total;i++){
      change(v,t,'harvest')
      if(i===0)restore()
    }
  }else change(v,t,t.kind)
  if(t.kind==='garden')change(v,t,'plant',3)
  else assert(!landAction(game,v,t,0,true).ok)
}
restore()
assert(act(game,1,'sleep').ok)
restore()
for(const edit of [
  g=>g.fields[0][172]=null,g=>g.fields[1]['01']=null,g=>g.yards[0].apples=true,
  g=>g.yards[1].pigs=2,g=>g.yards[0].unknown=true,g=>g.yards[0].peppers.watered='true',
  g=>g.fields[0][0]={crop:0,growth:1,watered:true},g=>delete g.yards,
  g=>g.picks[0][0]='?',g=>g.picks[1][240]='AA==',g=>g.infill[1][0]={},
  g=>g.bedPicks[1].apples=1<<20,g=>g.bedPicks[1].pigs=1,g=>g.bedPicks[0].peppers=-1,
  g=>g.gathered[0]=-1,g=>delete g.bedPicks
]){
  const changed=loadGame(game)
  edit(changed)
  assert.throws(()=>loadGame(changed))
}
assert.equal(fieldTarget(0,172),undefined)
console.log('PASS 412 landings, all crops, 39 yard actions, legacy save, malformed saves and saves of',size,partialSize,'bytes')
