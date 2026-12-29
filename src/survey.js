import {district,field,terrain} from './elevation.js'
import {scatterForest} from './scatter.js'

async function readImage(src){
  if(typeof document==='undefined'){
    const url=src.slice(src.indexOf(',')+1)
    const raw=Uint8Array.fromBase64?Uint8Array.fromBase64(url):Uint8Array.from(atob(url),v=>v.charCodeAt(0))
    return createImageBitmap(new Blob([raw],{type:src.slice(5,src.indexOf(';'))}))
  }
  const img=new Image()
  img.src=src;await img.decode()
  return img
}
async function readGrid(src,step){
  const img=await readImage(src)
  const surface=typeof OffscreenCanvas==='undefined'?document.createElement('canvas'):new OffscreenCanvas(1025,1025)
  surface.width=surface.height=1025
  const ctx=surface.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(img,0,0)
  img.close?.()
  return field(ctx.getImageData(0,0,1025,1025).data,step)
}
export async function survey({rail,far,local,atlas,sun,job}){
  const [outer,inner,pines]=await Promise.all([readGrid(far,32),readGrid(local,2),job!=='terrain'&&atlas?readImage(atlas):null])
  const area=district(rail,outer,inner)
  const result={}
  if(job!=='forest'){
    const grid=terrain(rail,area)
    Object.assign(result,{outer:outer.values,inner:inner.values,position:grid.attributes.position.array,
      normal:grid.attributes.normal.array,aux:grid.attributes.aux.array,index:grid.index.array})
  }
  if(job!=='terrain'){
    result.forest=scatterForest(area,pines,sun,rail)
    pines?.close?.()
  }
  return result
}
