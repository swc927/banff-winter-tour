// Local origin is the centre of the main farm. Keep the stall horses on
// the planked barn floor, in the same coordinate frame as the doorway.
import * as T from 'three'
import {mount} from './mounts.js'
import {bindSkins} from './sculpt.js'

const templates=[]
export function stableAnimals(yard,rail){
  const pen=new T.Group()
  pen.name='Stable horses'
  pen.position.set(-11.65,0,-16.6)
  pen.rotation.y=rail?.17:.225
  yard.add(pen)
  const motions=[]
  const specs=[
    [[-3.799,.055,-.461],1.013,-.475,1.02],
    [[3.815,.055,-4.143],.993,-Math.PI+.526,5.52]
  ]
  for(const [i,[point,height,yaw,phase]] of specs.entries()){
    const coat=rail?i:1-i,cache=templates[coat],made=[]
    bindSkins(cache,()=>mount(pen,point,'horse',coat,height,yaw,[],motions,phase),cache?null:made)
    if(!cache)templates[coat]=made
    pen.children[i].name=i?'Rear stall horse':'Middle stall horse'
  }
  function update(t,wind=0){
    for(const pose of motions)pose(t,wind*.13)
  }
  update.root=pen
  update(0)
  return update
}
