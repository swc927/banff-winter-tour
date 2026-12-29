import lake from '../art/lake.png'
import shore from '../art/lake-detail.png'
import valley from '../art/rail.png'
import river from '../art/rail-detail.png'

export const inputs=rail=>({rail,far:rail?valley:lake,local:rail?river:shore})
export async function begin(rail){
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return null
  const data=inputs(rail)
  const url=URL.createObjectURL(new Blob([window.__background],{type:'text/javascript'}))
  const workers=[]
  function run(job){
    return new Promise((resolve,reject)=>{
      const worker=new Worker(url)
      workers.push(worker)
      worker.onmessage=({data:result})=>result.failure?reject(new Error(result.failure)):resolve(result)
      worker.onerror=e=>{e.preventDefault();reject(new Error(e.message))}
      worker.postMessage({...data,job})
    })
  }
  try{
    // Each worker reads the exact same elevations. Smaller machines can do
    // the two passes together and keep just one temporary set of samples.
    if(navigator.hardwareConcurrency<6)return await run('both')
    const [grid,trees]=await Promise.all([run('terrain'),run('forest')])
    return Object.assign(grid,trees)
  }catch(e){
    console.warn('Preparing the landscape locally',e.message)
    return null
  }finally{
    for(const worker of workers)worker.terminate()
    URL.revokeObjectURL(url)
  }
}
