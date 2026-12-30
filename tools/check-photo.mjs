// Check the embedded surface sources and the UVs consumed by the shader.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Group,ShaderLib} from 'three'
import {plantLibrary} from '../src/field-plants.js'
import {plantCrops} from '../src/crops.js'

const files={
  leaf:'746e793ad9d8f30399c246e91f5c9bd1e5673f6847e16016eea88bda71a9cd90',
  flower:'f45658579673bc57195ad792097164e1abcd2a16bd1fb1f245f32fba31a3edb6',
  root:'89eb1ea63211f4a58caf27be846e99da73be095f34aa906a1034afc697e3d001',
  skin:'18e4c4e4a78b08f3288351869a2d8edbba481b0d1345b7a1a72a7d6a9bf65196'
}
for(const [name,hash] of Object.entries(files)){
  const data=fs.readFileSync('art/'+name+'_scan.webp')
  assert.equal(createHash('sha256').update(data).digest('hex'),hash,name)
}

const checked=new Set()
function verify(name,{geometry,material}){
  const {uv,vein,position}=geometry.attributes
  assert(uv.normalized&&uv.count===position.count)
  const modes=new Set()
  for(let i=0;i<uv.count;i++){
    const part=vein.getZ(i)
    if(part===0||part===-7)continue // stems, supports and earth
    assert(uv.getX(i)>0&&uv.getY(i)>0&&uv.getX(i)<1&&uv.getY(i)<1,name)
    modes.add(part)
  }
  assert([...modes].some(part=>part>0),name+' lacks mapped leaves')
  const required={sunflower:-4,lavender:-6,beet:-8,carrot:-8,squash:-2,
    grain:-5,tomato:-1,plum:-1,pepper:-1,gold:-1}
  if(name in required)assert(modes.has(required[name]),name+' lacks mapped produce')
  if(checked.has(material))return
  checked.add(material)
  const shader={...ShaderLib.standard,uniforms:{}}
  material.onBeforeCompile(shader)
  assert(shader.vertexShader.includes('surface=uv'))
  for(const part of Object.keys(files)){
    assert(shader.uniforms[part+'Scan'])
    assert(shader.fragmentShader.includes('texture2D('+part+'Scan,surface)'))
  }
}
for(const variant of [0,1,2,4,5,6]){
  const rows=Object.entries(plantLibrary(variant))
  assert.equal(rows.length,12)
  for(const [name,mesh] of rows)verify(name,mesh)
}
const group=new Group()
plantCrops(group,false)
assert.equal(group.children.length,10)
for(const plant of group.children)verify(plant.name.split(' · ')[1],plant)
assert.equal(checked.size,2)
console.log('Four verified surface maps on 72 field meshes and 10 greenhouse meshes')
