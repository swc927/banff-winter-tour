// Stable save keys. Keep this module independent of the renderer.
const gardens=[
  ['tomatoes','Tomatoes',-1,12],['peppers','Peppers',-1,12],
  ['cabbage','Cabbage',1],['carrots','Carrots',4],
  ['lettuce','Lettuce',3],['basil','Basil',-1,9],
  ['kale-west','Kale',0],['kale-east','Kale',0]
]
const feed=(id,name,site=0)=>({id,name,site,kind:'feed'})
function targets(rail){
  return [
    ...gardens.map(([id,produce,seed,value],i)=>({site:0,id,kind:'garden',produce,
      name:(i>5?'Outside':'Greenhouse')+(i%2?' east':' west')+(i>5?'':' '+(3-Math.floor(i/2))),
      seed:i===2&&rail?2:seed,value})),
    feed('horse','Pasture horse'),feed('cattle','Cows'),feed('sheep','Sheep'),
    feed('collie','Farm dog'),feed('barn-left','Middle stall horse'),feed('barn-right','Rear stall horse'),
    {id:'carrier',kind:'talk',site:0,name:rail?'Lars':'Ben',
      line:rail?[
        'I heard the freight whistle. There’s still time to pick apples before it gets dark.',
        'I leave the garden tap dripping on nights like this. Frozen pipes once cost me a whole crop.',
        'The grain wagon’s in from the prairie. Have you seen the little ones at Cedar Ridge?'
      ]:[
        'I save the outer leaves for the goats up at Spruce Dairy.',
        'Grandad built that greenhouse. The brass watering can was his too.',
        'When the hens stop laying I check under the shed. There’s always a hidden nest.'
      ]},
    {id:'handler',kind:'talk',site:0,name:rail?'Tess':'Ivy',
      line:rail?[
        'You can hear the horses stamping in the barn. Take them some oats.',
        'I’ve packed the last of the apples in straw. A good crop this year.',
        'Our old mare knows the train timetable. She’s always at the gate before the first whistle.'
      ]:[
        'The sheep are eating well today. Have you checked the beds outside the greenhouse?',
        'Listen for the geese at Pine Hollow. They always announce visitors.',
        'I mended the barn door yesterday. The wind used to rattle it all night.'
      ]},
    ...(rail?[feed('pigs','Pigs',1),feed('rabbits','Rabbits',2),
      {id:'apples',name:'Apples',site:2,kind:'fruit',value:10}]:
      [feed('goats','Goats',1),feed('hens','Hens',2),feed('rooster','Rooster',2),feed('geese','Geese',2)])
  ]
}
const places=[targets(false),targets(true)]
export const yardIds=rail=>places[+rail]

// The printed stakes and the walking actions use the same greenhouse frame.
// Each side starts at the back wall and ends with a raised box in the snow.
export const gardenBeds=gardens.map(([id],i)=>{
  const side=i%2?1:-1,row=Math.floor(i/2)
  const [start,end]=[[-3.14,-.24],[-.24,1.54],[1.54,3.56],[4.96,7.16]][row]
  const outdoor=row===3
  return {id,side,row,start,end,outdoor,x:side*(outdoor?2.26:1.93),z:(start+end)*.5,
    width:outdoor?1.43:1.53,y:outdoor?.48:.79}
})

// Original greenhouse stock includes two cultivars per tomato, pepper and
// cabbage bed. New sowings follow a regular grid scaled to each seed type.
// Three ripe fruits on each of eight original vines per bed.
const originalPlants={tomatoes:24,peppers:24,cabbage:9,carrots:25,lettuce:12,basil:20,
  'kale-west':12,'kale-east':12}
export function gardenTotal(id,crop,original){
  const b=gardenBeds.find(b=>b.id===id)
  if(!b)throw Error('Unknown garden bed')
  if(original)return originalPlants[id]
  return crop===8?Math.round((b.end-b.start)/1.25):2*Math.round((b.end-b.start)/.61)
}
