// Run the same walk controller and encounter logic as the browser. Distances
// below are in site coordinates (or local door coordinates for buildings).
import assert from 'node:assert/strict'
import {Group,Scene,PerspectiveCamera,Vector2,Vector3} from 'three'
import {yardIds,gardenBeds} from '../src/yard-ids.js'
import {yardTargets,yardSync} from '../src/chores.js'
import {visitor,destinations} from '../src/visit.js'
import {tendGarden} from '../src/garden.js'
import {stableAnimals} from '../src/stalls.js'
import {addLife} from '../src/life.js'
import {addFields} from '../src/holdings.js'
import {createGame,loadGame,landAction,act,seeds,bedCount} from '../src/homestead.js'

const approach={
  horse:[[-4.86,6],[-4.86,2.84]],cattle:[[4.13,5],[4.13,2.67]],sheep:[[-.76,1.8]],
  collie:[[-3.25,5.02]],carrier:[[0,4.81]],handler:[[2.17,5],[2.17,2.45]],
  'barn-left':[[0,.36]],'barn-right':[[0,-2.85]],goats:[[0,2.38]],
  hens:[[-1.65,2.88]],rooster:[[-.17,1.89]],geese:[[1.64,2.14]],
  rabbits:[[0,2.23]],pigs:[[-1.33,4.31]],apples:[[0,6.67],[4.81,6.64]]
}
for(const bed of gardenBeds)approach[bed.id]=[[0,bed.z],[bed.side*.29,bed.z]]
const dt=1/60,keys=new Set(),stick=new Vector2()
const cam=new PerspectiveCamera(55,16/9,.025,250)
const walker=visitor()
for(const rail of [false,true]){
  const v=+rail,game=createGame(),scene=new Scene(),yard=new Group(),patch=new Group()
  scene.add(yard)
  const world={scene,shape:{yard:new Vector3()},holdings:addFields(scene,rail),lamps:{
    yard,garden:tendGarden(patch,rail,()=>{})
  }}
  const tick=addLife(yard,rail)
  const stable=stableAnimals(yard,rail)
  for(const h of world.holdings)h.prepare()
  const rooms=destinations(rail)
  const count=()=>patch.children.flatMap(m=>[m,...m.children]).filter(m=>m.isInstancedMesh&&m.visible).reduce((n,m)=>n+m.count,0)
  assert.equal(count(),154)
  let frames=0
  for(const def of yardIds(rail)){
    const {id,kind,site}=def
    const door=kind==='garden'?'garden':id.startsWith('barn-')?'barn':'yard'
    const {local}=rooms[door]
    walker.start(world,rail,world.holdings[site-1],door)
    assert(!yardTargets(world,rail,site,walker.state()).length,id+' actionable at spawn')
    for(const [x,z] of approach[id]){
      for(let i=0;i<900;i++){
        const p=walker.state()
        const [u,w]=local(p.x,p.z)
        const d=Math.hypot(x-u,z-w)
        if(d<.04)break
        assert(i<899,id+' blocked at '+[u,w]+' toward '+[x,z])
        tick(frames++*dt,0,.6)
        stick.set((x-u)/d,(z-w)/d)
        walker.advance(dt,keys,stick,true)
      }
    }
    walker.pose(cam,.6,1,dt)
    const where=walker.state()
    const nearby=yardTargets(world,rail,site,where)
    const all=yardTargets(world,rail,site,where,true)
    assert.deepEqual(nearby.map(t=>t.id),all.filter(t=>t.inRange).map(t=>t.id))
    for(let i=1;i<all.length;i++)assert(all[i-1].distance<=all[i].distance)
    const t=nearby.find(t=>t.id===id)
    assert(t,id+' outside reach at '+[where.x,where.z])
    if(kind==='garden'){
      const {total}=bedCount(game,v,id)
      stick.set(0,0)
      for(let slot=0;slot<total;slot++){
        const p=walker.state(),garden=world.lamps.garden
        const root=garden.nearest(id,p.x,p.z)
        const start=count()
        assert(root)
        let complete=false
        assert(walker.pick({...root,kind,lift:n=>garden.lift(root,n),commit(){
          const result=landAction(game,v,t,0,true,root.slot)
          assert(result.ok&&result.message)
          yardSync(world,rail,game)
          return true
        },finish:ok=>{complete=ok}}))
        for(let step=0;step<300&&walker.picking();step++){
          walker.advance(1/30,keys,stick,true)
          walker.pose(cam,.6,1,1/30)
        }
        assert(complete,id+' not reachable, root '+root.slot)
        const clearVines=slot+1===total&&['tomatoes','peppers'].includes(id)
        assert.equal(count(),start-1-(clearVines?8:0))
        assert.deepEqual(loadGame(game),game)
      }
      assert.equal(game.yards[v][id],null)
    }else{
      const total=kind==='fruit'?bedCount(game,v,id).total:1
      for(let i=0;i<total;i++){
        const result=landAction(game,v,t,0,true,i)
        assert(result.ok&&result.message,id+' '+result.message)
        yardSync(world,rail,game)
      }
      assert(!landAction(game,v,t,0,true).ok)
      if(kind!=='talk')assert(scene.getObjectByName('Daily basket · '+id).visible)
    }
    if(kind==='feed'||kind==='talk'){
      t.response()
      const start=performance.now()
      assert(world.lamps.reaction,id+' missing reaction')
      const pose=()=>{
        tick(2,0,.6);stable(2,.6)
        if(site)world.holdings[site-1].update(2,.6,0,cam.position,true)
      }
      const heads=[]
      scene.traverse(n=>{if(/head$/i.test(n.name))heads.push(n)})
      const angles=()=>heads.map(n=>n.quaternion.toArray())
      pose()
      const baseline=angles()
      for(let i=0;i<3;i++){
        pose()
        world.lamps.reaction(walker.root,start+330*i)
        assert(world.lamps.reaction,id+' lost visitor')
      }
      assert.notDeepEqual(angles(),baseline,id+' did not react')
      pose()
      world.lamps.reaction(walker.root,start+3001)
      assert.equal(world.lamps.reaction,null)
      assert.deepEqual(angles(),baseline,id+' drifted')
    }
    walker.stop()
  }
  assert.equal(count(),0)
  assert.deepEqual(loadGame(JSON.stringify(game)),game)
  const gardens=yardIds(rail).filter(t=>t.kind==='garden')
  for(const t of gardens){
    assert(landAction(game,v,t,0,true).ok)
    assert(landAction(game,v,t,0,true).ok)
  }
  yardSync(world,rail,game)
  assert(count()>0)
  assert(act(game,v,'sleep').ok)
  yardSync(world,rail,game)
  for(const t of yardIds(rail)){
    if(t.kind==='garden')assert.equal(landAction(game,v,t).action,'harvest')
    else if(t.kind!=='talk')assert(!scene.getObjectByName('Daily basket · '+t.id).visible)
  }
  for(const [crop,seed] of seeds.entries()){
    for(const t of gardens)game.yards[v][t.id]={crop,growth:seed.days,watered:false}
    yardSync(world,rail,game)
    for(const {id} of gardens){
      const row=patch.getObjectByName('Sown · '+id)
      assert(row.visible&&row.count>0&&row.count<=row.instanceMatrix.count)
      row.computeBoundingSphere()
      assert(Number.isFinite(row.boundingSphere.radius))
    }
  }
  yardSync(world,rail,createGame())
  assert.equal(count(),154)
  console.log(rail?'Train':'Lake',yardIds(rail).length,'interactions on foot,',frames,'steps, 8 beds and 12 varieties')
}
