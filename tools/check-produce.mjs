// Parse the shipped game meshes independently of WebGL and the importer.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

for(const [type,n,triangles] of [['apple',4019,7012],['carrot',2123,4040],['squash',2796,5000]]){
  const data=readFileSync('models/'+type+'.mesh')
  assert.equal(data.readUInt16LE(),n)
  const first=2+16*n
  assert.equal(data.length,first+6*triangles)
  for(let i=2;i<first;i+=16){
    const [x,y,z,a,b,c,u,v]=Array.from({length:8},(_,k)=>data.readInt16LE(i+2*k)/32767)
    assert(Math.hypot(x,y,z)<.31,type+' size')
    assert(Math.abs(Math.hypot(a,b,c)-1)<.001,type+' normal')
    assert(u>=0&&v>=0,type+' UV')
  }
  for(let i=first;i<data.length;i+=2)assert(data.readUInt16LE(i)<n)
  const color=readFileSync('art/pick-'+type+'.webp')
  assert.equal(color.toString('ascii',8,12),'WEBP')
  console.log(type,n,'vertices',triangles,'triangles',color.length,'texture bytes')
}
