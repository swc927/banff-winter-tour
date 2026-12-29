import {survey} from './survey.js'

self.onmessage=async({data})=>{
  try{
    const result=await survey(data)
    const {position,normal,aux,index,outer,inner,forest}=result
    const arrays=position?[position,normal,aux,index,...outer,...inner]:[]
    if(forest)arrays.push(...forest.groups,forest.cells,forest.near)
    const transfer=arrays.map(a=>a.buffer)
    if(forest?.map)transfer.push(forest.map)
    self.postMessage(result,transfer)
  }catch(e){self.postMessage({failure:String(e)})}
}
