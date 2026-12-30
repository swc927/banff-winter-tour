import {createGame,act} from '../src/homestead.js'

// Reproduce a developed farm through ordinary choices without loading or
// writing the user's game. Capture mode alone receives this demonstration.
function example(){
  const state=createGame()
  const choose=(action,i=0,seed=0,v=0)=>{
    const result=act(state,v,action,i,seed)
    if(!result.ok)throw Error(result.message)
  }
  for(let i=0;i<10;i++){choose('work');choose('sleep')}
  for(let v=0;v<2;v++){
    for(const [i,c] of [2,8,6].entries())choose('plant',i,c,v)
    choose('buy',0,0,v)
  }
  for(let day=1;day<=15;day++){
    choose('work');choose('talk')
    for(let v=0;v<2;v++){
      const farm=state.farms[v]
      for(let i=0;i<3;i++)if(day<=(i===1?3:2))choose('water',i,0,v)
      for(const [j,a] of farm.animals.entries())if(a){
        if(a.ready)choose('collect',j,0,v)
        choose('feed',j,0,v)
      }
    }
    if(day===3)choose('date')
    if(day===6)choose('marry')
    if(day===8||day===13)choose('child')
    state.kids.forEach((_,i)=>choose('care',i))
    if(day===5)choose('buy',1)
    if(day===10)choose('buy',2)
    choose('pet');choose('sleep')
  }
  return state
}
const state=example()
const home=section=>({section,state})
// Route, action time, speed, dusk, farm mode, wind, still name,
// optional camera time, farm index close-up, walking destination and eye view.
export const shots=[
  ['lake',2,1,.16,false,1,'farmland',0,0,0,'air'],
  ['lake',5,1,.25,false,1,'my-farm',0,0,0,'home',home('overview')],
  ['lake',1,1,.28,false,2,'my-beds',0,0,0,'home',home('bed')],
  ['lake',3,1,.15,false,1,'pumpkins',4,8,0,'rows'],
  ['lake',3,1,.12,false,1,'squash-detail',0,8,0,'rows','plant'],
  ['lake',5,1,.15,false,1,'red-cabbage',5,2,0,'rows','side'],
  ['lake',1,1,.10,false,1,'lettuce-detail',0,3,0,'rows','plant'],
  ['lake',2,1,.26,false,1,'my-dog',0,0,0,'home',home('dog')],
  ['lake',1,1,.28,false,1,'our-family',0,0,0,'home',home('family')],
  ['lake',0,1.64,.30,false,1,'lake'],
  ['lake',3.7,1,.21,true,1,'lake-farm',1.15],
  ['lake',1.7,1,.16,true,1,'collie',.08,0,4],
  ['lake',6.7,1,.13,true,1,'horse',.7,0,3],
  ['lake',4,1,.16,true,1,'barn-door',2.68,0,0,'barn'],
  ['lake',8,1,.2,true,1,'stable',6.1,0,0,'barn','stalls'],
  ['lake',2,1,.22,true,1,'farmhouse',1.52,0,0,'house'],
  ['lake',6,1,.38,true,1,'kitchen',4.23,0,0,'house','kitchen'],
  ['lake',3,1,.13,false,1,'lavender',5,11,0,'rows'],
  ['lake',.44,1,.16,true,1,'dairy',1.5,1],
  ['lake',4.64,1,.14,true,1,'goat',.21,1,1],
  ['lake',2.12,1,.15,true,1,'poultry',3.66,2],
  ['lake',3.63,1,.12,true,1,'rooster',1.25,2,1],
  ['rail',4.9,1,.19,false,1,'rail'],
  ['rail',2,1,.33,false,1,'valley-fields',0,0,0,'air'],
  ['rail',1,1,.36,false,1,'farm-stand',0,0,0,'home',home('market')],
  ['rail',3,1,.24,false,2,'carrots',0,4,0,'rows','plant'],
  ['rail',3,1,.33,false,1,'sunflowers',4,9,0,'rows'],
  ['rail',3,1,.31,false,1,'sunflower-detail',0,9,0,'rows','plant'],
  ['rail',3,1,.24,false,1,'savoy',5,1,0,'rows','side'],
  ['rail',4,1,.22,false,1,'savoy-detail',0,1,0,'rows','plant'],
  ['rail',20.6,1,.44,true,1,'walk',15.9],
  ['rail',9.15,1,.34,true,1,'carry',0,0,2],
  ['rail',1.12,1,.31,true,1,'hay',0,0,1],
  ['rail',1.86,1,.38,true,1,'cow',.31,0,5],
  ['rail',2,1,.51,true,1,'glasshouse',2.86,0,0,'garden'],
  ['rail',6,1,.39,true,1,'harvest',4.8,0,0,'garden','crops'],
  ['rail',4.2,1,.34,true,1,'pig-yard',2.5,1],
  ['rail',3.05,1,.42,true,1,'piglet',.53,1,2],
  ['rail',2.47,1,.48,true,1,'orchard',1.97,2],
  ['rail',.7,1,.39,true,1,'rabbit',.46,2,2],
  ['rail',3,1,.42,false,1,'wheat',5,10,0,'rows'],
  ['rail',35.1,1,.98,false,2,'dusk']
]
