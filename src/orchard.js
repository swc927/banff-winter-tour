import {produceMesh} from './produce.js'

// The first apple rests in the packing crate, one more hangs from each
// low bough. All share one scan. Only load them on entering Frost Orchard.
export function orchard(holding){
  const group=holding.detail
  const fruit=group.parent.userData.apples.map(([x,grip,z],slot)=>{
    const model=produceMesh('apple')
    model.rotation.y=slot*2.4
    model.position.set(x,grip,z)
    group.add(model)
    return {x,y:0,z,grip,slot,model,crop:'apple'}
  })
  let moving
  function lift(plant,t){
    if(moving)moving.model.position.y=moving.grip
    moving=plant
    if(plant)plant.model.position.y=plant.grip+(plant.slot?-.07:.07)*t
  }
  function nearest(id,x,z){
    let best,d=Infinity
    for(const a of fruit){
      const r=Math.hypot(x-a.x,z-a.z)
      if(a.model.visible&&r<d){d=r;best=a}
    }
    return d<=3.4?best:null
  }
  function sync(game){
    const bits=game.bedPicks[1].apples||0
    for(const a of fruit)a.model.visible=!game.yards[1].apples&&!(bits&(1<<a.slot))
  }
  return {nearest,lift,sync}
}
