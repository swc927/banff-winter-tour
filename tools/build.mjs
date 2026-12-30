import fs from 'node:fs'
import {specimens} from '../src/specimens.js'
import {basename,extname} from 'node:path'
import {bakeStatic} from './bake.mjs'
import { build } from 'esbuild'

fs.mkdirSync('dist', {recursive:true})
const meshes=bakeStatic()
const background=await build({entryPoints:['src/background.js'],format:'iife',
  bundle:true,minify:true,write:false,target:'es2022'})
const worker=JSON.stringify(background.outputFiles[0].text).replace(/<\/script/gi,'<\\/script')
// Keep megabytes of image literals out of the renderer's JavaScript.
// Static keys and sorted output make the standalone file reproducible.
const images={}
const textures={name:'local-textures',setup(build){
  build.onLoad({filter:/\.(png|webp)$/},({path})=>{
    const key=basename(path)
    const url='data:image/'+extname(path).slice(1)+';base64,'+fs.readFileSync(path,'base64')
    if(images[key]&&images[key]!==url)throw Error('Duplicate texture name '+key)
    images[key]=url
    return {contents:'export default window.__atlas['+JSON.stringify(key)+']'}
  })
}}
// Dispatch the terrain while the browser parses the remaining maps and models.
const early=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import {begin} from './src/dispatch.js'
    const rail=new URLSearchParams(location.search).get('view')==='rail'
    window.__advance={rail,result:begin(rail).catch(()=>null)}
  `},format:'iife',bundle:true,minify:true,write:false,plugins:[textures],target:'es2022'
})
const maps=Object.keys(images).sort()
const result = await build({
  entryPoints:['src/main.js'], format:'iife', bundle:true, minify:true, write:false,
  plugins:[textures], legalComments:'inline', target:'es2022'
})
const photos={}
for(const [key] of specimens)
  photos['crop-'+key+'.webp']='data:image/webp;base64,'+fs.readFileSync('art/crops/'+key+'.webp','base64')
for(const crop of ['apple','carrot','squash']){
  images[crop+'.mesh']=fs.readFileSync('models/'+crop+'.mesh','base64')
  images['pick-'+crop+'.webp']='data:image/webp;base64,'+fs.readFileSync('art/pick-'+crop+'.webp','base64')
}
const poster = name => fs.readFileSync('art/'+name+'-poster.webp').toString('base64')
const template = fs.readFileSync('src/page.html','utf8')
  .replace('/*farm styles*/',()=>fs.readFileSync('src/farm-desk.css','utf8')+'\n'+fs.readFileSync('src/range.css','utf8'))
  .replace('LAKE_PREVIEW',()=>poster('lake')).replace('RAIL_PREVIEW',()=>poster('rail'))
const code = result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const license = fs.readFileSync('node_modules/three/LICENSE','utf8')
const runtime=[
  '<script>window.__atlas='+JSON.stringify(images,maps)+';window.__background='+worker+';</script>',
  '<script>'+early.outputFiles[0].text+'</script>',
  '<script>Object.assign(window.__atlas,'+JSON.stringify(images,Object.keys(images).filter(k=>!maps.includes(k)).sort())+')</script>',
  // Decode the large conifer atlas while the parser reads the mesh payload.
  '<script>window.__spruceImage=new Image();window.__spruceImage.src=window.__atlas["spruce.webp"];window.__spruceImage.decode().catch(()=>{})</script>',
  '<script>window.__meshes='+JSON.stringify(meshes)+'</script>',
  // Let terrain and trees start before parsing the close-up photos.
  '<script>Object.assign(window.__atlas,'+JSON.stringify(photos)+')</script>',
  '<script>'+code+'</script>',
  '<!--'+license+'-->'
].join('\n')
const player=template.replace('<!--runtime-->',()=>runtime)
fs.writeFileSync('dist/Banff.html',player)
// All self-contained launch choices share the same player and packaged assets.
fs.writeFileSync('dist/Banff-Fields.html',player.replace('<html lang="en">','<html lang="en" data-open="fields">'))
fs.writeFileSync('dist/Banff-Homestead.html',player.replace('<html lang="en">','<html lang="en" data-open="home">'))
fs.writeFileSync('dist/Banff-Farmland.html',player.replace('<html lang="en">','<html lang="en" data-open="land">'))
console.log('Offline build', (fs.statSync('dist/Banff.html').size/1048576).toFixed(2),'MiB')
