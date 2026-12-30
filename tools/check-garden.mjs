// Check the physical greenhouse without a browser. Chrome tests exercise the
// printed signs and light response, which depend on the browser canvas.
import * as T from 'three'
import assert from 'node:assert/strict'
import {garden} from '../src/garden.js'
import {plantCrops} from '../src/crops.js'

const library=new Map()
for(const rail of [false,true]){
  const yard=new T.Group(),glass=new T.MeshBasicMaterial()
  garden(yard,rail,glass)
  const patch=yard.getObjectByName('Winter kitchen garden')
  const panes=patch.children.find(o=>o.material===glass)
  let count=0
  const m=new T.Matrix4(),v=new T.Vector3()
  for(let i=0;i<panes.count;i++){
    panes.getMatrixAt(i,m)
    if(Math.abs(m.elements[13]-3.25)>.0001)continue
    for(const side of [-.5,.5])for(const end of [-.5,.5]){
      v.set(side,end,0).applyMatrix4(m)
      assert(Math.abs(v.y-(3.89-1.28*Math.abs(v.x)/3.1))<.0001)
      assert(Math.abs(v.z)<4.11)
    }
    count++
  }
  assert.equal(count,16)
  const crops=new T.Group()
  plantCrops(crops,rail)
  const quantities={}
  for(const plant of crops.children){
    const kind=plant.name.split(' · ')[1]
    if(rail)assert.equal(plant.geometry,library.get(kind))
    else library.set(kind,plant.geometry)
    quantities[kind]=plant.count
    const fruit=plant.getObjectByName('Ripe · '+kind)
    if(['tomato','plum','pepper','gold'].includes(kind)){
      assert.equal(fruit.count,plant.count*3)
      assert.equal(fruit.material,plant.material)
      if(rail)assert.equal(fruit.geometry,library.get(fruit.name))
      else library.set(fruit.name,fruit.geometry)
    }else assert(!fruit)
    for(let i=0;i<plant.count;i++){
      plant.getMatrixAt(i,m)
      assert(m.elements.every(Number.isFinite))
      v.setFromMatrixPosition(m)
      assert(Math.abs(v.x)>1.1,'Root in the aisle')
      if(kind==='kale')assert(v.z>4.8&&v.z<7.3)
      else assert(Math.abs(v.z)<3.5)
      if(fruit)for(let j=0;j<3;j++){
        fruit.getMatrixAt(3*i+j,m)
        const p=new T.Vector3().setFromMatrixPosition(m)
        assert(p.y>v.y+.11&&p.y<v.y+.91)
        assert(Math.hypot(p.x-v.x,p.z-v.z)<.31,'Detached fruit')
      }
    }
  }
  assert.equal(quantities.red+quantities.savoy,9)
  const {red,savoy,...rest}=quantities
  assert.deepEqual(rest,{tomato:4,plum:4,pepper:4,gold:4,lettuce:12,kale:24,carrot:25,basil:20})
  console.log(rail?'Train':'Lake','16 roof panes, 106 plants and 48 ripe fruit positions passed')
}
