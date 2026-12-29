// Run node tools/shade.mjs after changing terrain, sun, atlas or scattering.
// Use the app's own survey worker and the same WebGL upload as the live tour.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {build} from 'esbuild'
import {launchChrome} from './chrome.mjs'

const bundle={format:'iife',bundle:true,minify:true,write:false,target:'es2022'}
const worker=await build({...bundle,entryPoints:['src/background.js']})
// Import only the sun directions. The targets may not exist on first bake.
const light=await build({...bundle,stdin:{resolveDir:process.cwd(),
  contents:"import {sunAt} from './src/land.js';window.sunAt=sunAt"},
  plugins:[{name:'no-textures',setup(b){
    b.onResolve({filter:/\.(png|webp)$/},()=>({path:'image',namespace:'empty'}))
    b.onLoad({filter:/.*/,namespace:'empty'},()=>({contents:"export default ''"}))
  }}]})
function image(file){
  return 'data:image/'+file.split('.').pop()+';base64,'+readFileSync('art/'+file,'base64')
}
const chrome=await launchChrome()
try{
  const page=await chrome.newPage()
  await page.addScriptTag({content:light.outputFiles[0].text})
  await page.evaluate(source=>{
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
    const worker=new Worker(url)
    window.survey=data=>new Promise((resolve,reject)=>{
      worker.onerror=e=>reject(new Error(e.message))
      worker.onmessage=({data:d})=>d.failure?reject(new Error(d.failure)):resolve(d.forest)
      worker.postMessage(data)
    })
    const gl=document.createElement('canvas').getContext('webgl2')
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer())
    window.redChannel=image=>{
      const size=2048
      if(image.width!==size||image.height!==size)throw Error('Wrong canopy dimensions')
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,
        gl.getParameter(gl.TEXTURE_BINDING_2D),0)
      const pixels=new Uint8Array(size*size*4),red=new Uint8Array(size*size)
      gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if(gl.getError()!==gl.NO_ERROR)throw Error('Canopy readback failed')
      for(let i=0;i<red.length;i++)red[i]=pixels[i*4]
      return red
    }
  },worker.outputFiles[0].text)
  for(const name of ['lake','rail']){
    const rail=name==='rail'
    const {count,raw}=await page.evaluate(async data=>{
      data.sun=window.sunAt(data.rail)
      const original=await window.survey({...data,job:'forest'})
      const live=await window.survey({...data,atlas:null,job:'both'})
      if('map' in live)throw Error('Live worker rasterised canopy')
      const arrays=f=>[...f.groups,f.cells,f.near]
      const other=arrays(live)
      for(const [i,a] of arrays(original).entries()){
        const b=other[i]
        if(a.length!==b.length||a.some((v,k)=>v!==b[k]))throw Error('Forest placements changed')
      }
      const red=window.original=window.redChannel(original.map)
      original.map.close()
      let bytes=''
      for(let i=0;i<red.length;i+=16384)bytes+=String.fromCharCode(...red.subarray(i,i+16384))
      return {count:live.groups.reduce((n,g)=>n+g.length/7,0),raw:btoa(bytes)}
    },{rail,far:image(name+'.png'),local:image(name+'-detail.png'),atlas:image('spruce.webp')})
    assert.equal(count,rail?139173:132151)
    const pixels=Buffer.from(raw,'base64')
    assert(pixels.includes(255)&&pixels.some(n=>n<128))
    const png=PNG.sync.write({width:2048,height:2048,data:pixels},
      {colorType:0,inputColorType:0,bitDepth:8,deflateStrategy:0})
    const mismatches=await page.evaluate(async encoded=>{
      const img=new Image()
      img.src='data:image/png;base64,'+encoded
      await img.decode()
      const red=window.redChannel(img)
      let total=0
      for(let i=0;i<red.length;i++)if(red[i]!==window.original[i])total++
      return total
    },png.toString('base64'))
    assert.equal(mismatches,0)
    writeFileSync('art/'+name+'-shade.png',png)
    console.log(name,count,'trees,',png.length,'bytes,',mismatches,'WebGL red-channel differences')
  }
}finally{await chrome.close()}
