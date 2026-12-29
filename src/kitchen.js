// Main chalet in house space (+Z is the porch). Everything shares the yard's
// wood, metal and lamp batches. The two dining / hearth areas flank a clear
// 2.7 m path running the full length of the house, with a 2 m entrance.
export function fitKitchen({rect,rake,poly,metal,windows,glow,random,rail}){
  const sides=[-1,1], {cos,sin,PI}=Math
  const tint=()=>.82+random()*.27
  const pine=0xb98250, oak=0x925a33, dark=0x5b3622, linen=0xe4d7b7
  const sage=rail?0x667662:0x365458, brick=rail?0x844024:0x8c3431
  const iron=0x27262a, copper=0xc8743d, brass=0xd79f4c, china=0xece6ce
  const box=(x,y,z,w,h,d,c,l=1)=>rect(x,y,z,w,h,d,c,l,metal)
  function turn(x,y,z,shape,c,scale=1,batch=metal,n=10){
    let last
    for(const [dy,r] of shape){
      const ring=Array.from({length:n},(_,i)=>[x+r*scale*cos(i*2*PI/n),y+dy*scale,z+r*scale*sin(i*2*PI/n)])
      if(last)for(let i=0;i<n;i++){
        const j=(i+1)%n
        poly([last[i],ring[i],ring[j],last[j]],c,1,batch)
      }
      last=ring
    }
  }
  // Two broad treads and a boarded landing. The paired doors open outwards
  // and rest beside the rails, leaving the porch and the rug unobstructed.
  for(let i=0;i<2;i++){
    const z=7.305-i*.43,h=i?.317:.158
    rect(0,h/2,z,2.54,h,.43,dark)
    rect(0,h-.026,z,2.61,.052,.434,pine)
  }
  rect(0,.212,5.79,2.62,.424,1.73,dark)
  for(let i=0;i<10;i++)rect(0,.447,4.76+i*.2,2.7,.056,.195,pine,tint())
  for(const s of sides){
    rect(s*1.08,1.677,4.882,.16,2.41,.516,pine)
    rect(1.2*s,.91,5.72,.084,.88,1.45,sage)
    rect(1.2*s,1.356,5.72,.183,.084,1.48,oak)
    rect(s*1.112,1.67,5.654,.084,2.35,1,sage)
    for(const z of [5.425,5.888])for(const y of [1.132,2.207]){
      rect(s*1.062,y,z,.031,.969,.369,dark)
      rect(s*1.047,y,z,.027,.931,.332,sage,1.23)
    }
    for(const y of [.79,2.49])box(s*1.034,y,5.307,.027,.069,.379,iron)
    box(s*1.032,1.47,6.092,.057,.219,.064,brass)
    box(s*1.015,1.486,6.024,.03,.034,.177,brass)
  }
  rect(0,2.961,4.88,2.41,.162,.535,pine)
  // Heart pine strips and dark mortised beams.
  rect(0,.458,0,9.95,.028,9.51,dark,.66)
  function floorShade(x,z){
    const depth=(u,v,w,d)=>Math.max(0,Math.abs(x-u)-w,Math.abs(z-v)-d)
    const a=Math.min(depth(2.76,.48,1.04,1.03),depth(-2.66,1.502,.36,.68),
      depth(-4.029,1.735,.59,1.36),depth(-4.32,-1.27,.81,1.14),
      depth(Math.sign(x)*3.089,4.14,1.1,.319),4.92-Math.abs(x),z+4.12,4.75-z)
    return .46+.54*Math.min(1,Math.max(0,a)*1.84)
  }
  for(let i=0;i<44;i++){
    const x=(i-21.5)*.226
    let z=-4.75
    for(const end of [-2.5+random()*1.95,.98+random()*1.94,4.66]){
      const shade=(Math.abs(x)<1.2?.96:.72)*tint()
      // Interpolate contact occlusion at the furniture and room edges.
      const n=Math.ceil((end-z)/.41)
      for(let k=0;k<n;k++){
        const v=z+(end-z)*k/n,a=z+(end-z)*(k+1)/n-(k===n-1?.005:0)
        const q=[[x-.111,.475,v],[x-.111,.475,a],[x+.111,.475,a],[x+.111,.475,v]]
        poly(q,pine,q.map(([u,,f])=>shade*floorShade(u,f)))
      }
      z=end
    }
    rect(x,3.23,0,.222,.069,9.48,pine,tint()*.73)
  }
  for(let j=-3;j<=3;j++)rect(0,3.12,j*1.384,10,.16,.181,dark)
  // Tongue and groove wainscot around the room. Split front panels at
  // the jambs. The room-side casements line up with the exterior glazing.
  for(const s of sides){
    function lining(x,z,w,d){
      rect(x,1.831,z,w,2.72,d,0xe2c79c,.91)
      const along=w>d
      for(const y of [.546,1.151,3.016])rect(x,y,z,along?w:.153,.114,along?.153:d,dark)
      for(let i=0;i<5;i++)rect(x,.651+i*.102,z,along?w:.12,.098,along?.12:d,oak,tint())
    }
    lining(s*4.95,0,.065,9.47)
    lining(s*3.016,4.705,3.852,.062)
    if(s===1)lining(0,-4.705,9.9,.062)
    for(let j=-1;j<=1;j++)windowFrame(s*4.865,1.976,j*2.994,1.396,1.28,true)
    windowFrame(3.171*s,1.93,4.627,1.76,1.52)
    windowFrame(1.88*s,1.912,-4.627,1.79,1.462)
  }
  function windowFrame(x,y,z,w,h,side=false){
    const q=side?-Math.sign(x):-Math.sign(z)
    const point=(u,v,k)=>side?[x+k*q,y+v,z+u]:[x+u,y+v,z+k*q]
    function rail(u,v,k,a,b,d,c){rect(...point(u,v,k),side?d:a,b,side?a:d,c)}
    const a=w/2,b=h/2
    const glass=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v])=>point(u,v,0))
    poly(glass,0xcae2f4,[.48,.52,1.28,1.23],windows)
    for(const s of sides){
      rail(s*(a+.039),0,.018,.101,h+.152,.116,oak)
      rail(0,s*(b+.041),.032,w+.274,.091,s===1?.122:.208,pine)
      rail(s*a/3,0,.025,.041,h,.062,linen)
      // Gathered fabric folds narrow where the curtains are tied.
      for(let j=0;j<5;j++){
        const f=(k,v)=>point(s*(a+.05-k*v),0,.115+.018*(k%2))
        const bands=[[b+.078,.064],[-b*.31,.027],[-b-.032,.051]]
        for(let k=0;k<2;k++){
          const curtain=[[j,k],[j+1,k],[j+1,k+1],[j,k+1]].map(([i,t])=>{
            const p=f(i,bands[t][1]);p[1]+=bands[t][0];return p
          })
          poly(curtain,j===3?brick:linen,j%2?.72:1)
        }
      }
    }
    rail(0,.021,.029,w,.047,.066,linen)
    rail(0,b+.116,.11,w+.358,.048,.045,dark)
  }
  // Woven wool runner with selvage stripes and a stepped lozenge pattern.
  function rug(x,z,w,d,c){
    const flat=(u,v,a,b,col,h)=>poly([[u-a,h,v-b],[u-a,h,v+b],[u+a,h,v+b],[u+a,h,v-b]],col)
    flat(x,z,w,d,c,.478)
    for(const s of sides){
      flat(x+s*(w-.08),z,.029,d-.05,linen,.481)
      flat(x,z+s*(d-.08),w-.055,.029,linen,.481)
      flat(x+s*(w-.145),z,.016,d-.13,sage,.482)
      for(let k=-8;k<=8;k++)flat(x+k*w*.11,z+s*d,.018,.043,linen,.479)
    }
    const n=Math.floor(2*d/.74)
    for(let j=0;j<n;j++){
      const v=z+(2*j-n+1)*(d-.225)/n
      for(const [r,h,col] of [[1,.483,pine],[.81,.486,sage],[.39,.489,linen],[.26,.492,c]]){
        const a=w*.62*r,b=.318*r
        poly([[x-a,h,v],[x,h,v+b],[x+a,h,v],[x,h,v-b]],col)
      }
    }
  }
  rug(0,.25,.879,3.855,brick)
  rug(-3.14,1.681,1.599,1.376,sage)
  // Spun enamel pendants, each centred on its corresponding point light.
  for(const [x,y,z] of [[-2.7,2.73,1.43],[2.76,2.73,.48],[0,2.84,-2.4]]){
    box(x,(3.2+y)/2,z,.024,3.2-y,.024,iron)
    turn(x,y,z,[[.039,.29],[.067,.291],[.126,.174],[.2,.086],[.251,.067],[.257,.005]],sage,1,metal,16)
    turn(x,y,z,[[.029,.289],[.055,.294]],brass,1,metal,16)
    turn(x,y,z,[[-.094,.01],[-.065,.066],[.012,.084],[.112,.039]],0xffda88,1.24,windows)
    glow(x,y,z)
  }
  function crock(x,y,z,c,h=.21){
    turn(x,y,z,[[0,.31],[.09,.39],[.69,.43],[.81,.295],[.881,.309],[.9,.06]],c,h)
    turn(x,y,z,[[.877,.33],[.968,.31],[1,.004]],brass,h)
    turn(x,y,z,[[.23,.409],[.513,.431]],linen,h)
  }
  function bowl(x,y,z,r,c){
    turn(x,y,z,[[0,.01],[.036,.59],[.24,.806],[.571,1],[.62,.941],[.38,.723],[.17,.015]],c,r,metal,14)
    turn(x,y,z,[[.516,.979],[.552,1.01]],brass,r,metal,14)
  }
  function produce(x,y,z,r,wicker){
    if(wicker){
      for(let j=0;j<6;j++)turn(x,y,z,[[j*.127,.731+j*.04],[j*.127+.113,.794+j*.04]],j%2?pine:oak,r,metal,14)
      for(let i=0;i<14;i++){
        const a=i*PI/7
        poly([[x+r*.72*cos(a),y,z+r*.72*sin(a)],[x+r*.72*cos(a+.071),y,z+r*.72*sin(a+.071)],
          [x+r*cos(a+.071),y+r*.754,z+r*sin(a+.071)],[x+r*cos(a),y+r*.754,z+r*sin(a)]],0x704121)
      }
    }else bowl(x,y,z,r,china)
    const base=y+r*(wicker?.788:.59)
    for(let i=0;i<10;i++){
      const a=i*PI*.285,k=i<7?.7:.314
      const u=x+r*k*cos(a),v=z+r*k*sin(a),b=base+r*(i<7?random()*.173:.48)
      const col=[0xab2720,0xb7ab48,0xd77722,0x8e211a,0xdf9d2d][i%5]
      turn(u,b,v,[[-.87,.19],[-.68,.68],[.11,1],[.66,.87],[.92,.53],[.71,.01]],col,r*.312,metal,8)
      rake([u,b+r*.266],[u+.009,b+r*.356],v,.008,.007,dark)
      poly([[u,b+r*.315,v],[u+r*.11,b+r*.415,v+.027],[u+r*.24,b+r*.391,v],[u+r*.089,b+r*.296,v-.016]],0x4d702c)
    }
  }
  function cup(x,y,z,col){
    turn(x,y,z,[[0,.041],[.023,.053],[.11,.059],[.113,.052],[.082,.049]],col)
    turn(x,y,z,[[.086,.052],[.086,.001]],dark)
    for(const h of [.024,.087])box(x+.069,y+h,z,.047,.013,.016,col)
    box(x+.087,y+.057,z,.014,.064,.016,col)
  }
  function herbs(x,y,z){
    turn(x,y,z,[[0,.073],[.141,.11],[.152,.124],[.178,.124],[.182,.094],[.175,.01]],0xac5031)
    turn(x,y,z,[[.184,.103],[.184,.002]],dark)
    for(let k=0;k<7;k++){
      const a=2.398*k,h=.147+.224*random(),r=.069+.131*random()
      const pt=(d,b,t)=>[x+cos(a)*r*d-sin(a)*b,y+.156+h*t,z+sin(a)*r*d+cos(a)*b]
      const col=k%2?0x476c35:0x6e9544
      poly([pt(.05,-.009,0),pt(.05,.009,0),pt(.91,.003,1),pt(.91,-.003,1)],col)
      for(let j=0;j<5;j++){
        const s=j%2?1:-1,t=.23+j*.142
        const a=pt(t,0,t),b=pt(t+.13,.037*s,t+.139),c=pt(t+.33,.09*s,t+.117)
        poly([a,pt(t,.052*s,t+.127),c,b],col,.83)
        poly([a,b,c,pt(t+.245,.022*s,t+.122)],col,1.16)
      }
    }
  }
  herbs(-2.771,1.343,-4.416)
  herbs(.876,1.343,-4.418)
  herbs(2.877,1.343,-4.391)
  herbs(2.821,1.29,1.062)
  // Rear dresser, porcelain sink and taps, jars of preserves and tureens.
  // The forward edge of every fitting on this wall stays behind z = -4.11.
  rect(0,.882,-4.424,9.24,.787,.449,dark)
  for(let j=-7;j<=7;j++){
    const x=j*.613
    rect(x,.907,-4.178,.602,.696,.059,sage,tint())
    rect(x,.873,-4.159,.495,.511,.037,dark)
    rect(x,.873,-4.146,.454,.465,.026,sage,1.22)
    box(x+.184,1.186,-4.124,.045,.046,.025,brass)
  }
  rect(0,1.295,-4.398,9.35,.095,.561,pine)
  for(let i=-1;i<=1;i++){
    const x=i*3.776
    for(const s of sides){
      rect(x+s*.668,2.048,-4.505,.068,1.351,.301,oak)
      rake([x+s*.514,2.687],[x+s*.678,2.53],-4.337,.074,.062,dark)
    }
    for(let j=0;j<4;j++){
      const y=1.659+j*.334
      rect(x,y,-4.486,1.429,.048,.335,pine)
      if(j===3)continue
      for(let k=0;k<5;k++){
        const u=x+(k-2)*.245
        const c=[0xb85825,0x893529,0x828442,china,0x8c5425,sage][(k+j+2)%6]
        if(i===1&&j===1&&k%2===1)cup(u,y+.024,-4.442,sage)
        else if(i===-1&&j===0)for(let m=0;m<4;m++)bowl(u,y+.024+m*.026,-4.467,.09,sage)
        else if(j===1&&i===0)cup(u,y+.024,-4.442,k%2?brick:china)
        else if(j===2&&k%2===1)for(let m=0;m<3;m++)bowl(u,y+.024+m*.033,-4.47,.118,china)
        else crock(u,y+.024,-4.45,c,.17+random()*.091)
      }
    }
    if(i!==0)produce(x,1.344,-4.371,.229,true)
    else{
      // Glazed Delft tile accent below the central shelves.
      for(let j=-3;j<=3;j++){
        const a=j*.172,y=1.516,z=-4.639
        box(a,y,z,.166,.164,.017,china)
        poly([[a-.055,y,z+.014],[a,y-.055,z+.014],[a+.055,y,z+.014],[a,y+.055,z+.014]],sage)
      }
    }
  }
  box(-1.88,1.284,-4.383,.884,.217,.536,china)
  box(-1.88,1.396,-4.374,.725,.012,.372,0x606364)
  box(-1.88,1.404,-4.372,.654,.006,.29,0x879fa2)
  for(const s of sides){
    box(-1.88+s*.193,1.451,-4.57,.042,.138,.044,brass)
    box(-1.88+s*.193,1.513,-4.57,.13,.028,.049,brass)
  }
  box(-1.88,1.54,-4.579,.049,.304,.05,brass)
  box(-1.88,1.693,-4.482,.049,.044,.241,brass)
  box(-1.88,1.647,-4.376,.049,.089,.043,brass)
  rect(1.967,1.366,-4.366,.73,.044,.43,oak)
  for(let j=0;j<5;j++)turn(1.77+j*.091,1.458,-4.37,[[-.095,.03],[.029,.1],[.074,.081],[.089,.008]],j===4?linen:0xc7873e,.97-j*.058)
  // Blue-black iron range on a tiled hearth, with a firebox and flue.
  for(let i=0;i<4;i++)for(let j=0;j<6;j++)box(-4.68+i*.416,.504,-2.31+j*.416,.408,.056,.408,0x736357,tint())
  box(-4.861,1.717,-1.494,.17,2.395,1.21,0x967965)
  for(let j=0;j<15;j++)for(let i=0;i<4+j%2;i++){
    const v=-2.094+i*.3-(j%2)*.15,lo=Math.max(-2.094,v),hi=Math.min(-.894,v+.299)
    box(-4.807,.619+j*.158,(lo+hi)*.5,.14,.15,hi-lo-.008,0x9c4c30,tint())
  }
  for(const s of sides)for(const q of sides)box(-4.329+s*.31,.659,-1.27+q*.654,.111,.27,.117,iron)
  box(-4.329,1.064,-1.27,.795,.723,1.561,iron)
  for(const h of [.766,1.356])box(-4.329,h,-1.27,.868,.047,1.614,0x515051)
  for(const h of [.812,1.309])box(-3.899,h,-1.27,.036,.039,1.442,brass)
  for(const s of sides){
    const z=-1.27+s*.336
    box(-3.919,1.063,z,.06,.428,.652,0x464140)
    box(-3.882,1.063,z,.041,.377,.606,iron)
    box(-3.849,1.061,z+s*.223,.06,.146,.039,brass)
    if(s===1){
      rect(-3.852,1.061,z-.04,.027,.291,.416,0xda4921,.95,windows)
      for(let i=0;i<6;i++){
        const v=z-.203+i*.065
        poly([[-3.832,.927,v],[-3.832,.927,v+.081],[-3.832,1.04+random()*.165,v+.028]],0xffbb38,1.46,windows)
        box(-3.815,1.064,v,.015,.331,.019,iron)
      }
    }else{
      for(let i=-1;i<=1;i++)box(-3.857,1.06+i*.053,z,.02,.017,.237,0x766a58)
    }
  }
  glow(-3.826,1.07,-.934)
  turn(-4.554,0,-1.27,[[1.389,.173],[1.49,.153],[1.555,.125],[3.2,.125]],iron,1,metal,14)
  for(const y of [1.52,2.23,2.984])turn(-4.554,y,-1.27,[[0,.143],[.044,.143]],0x635955)
  for(const s of sides){
    const z=-1.27+s*.419,x=-4.222
    turn(x,1.417,z,[[0,.203],[.032,.208],[.045,.01]],0x52494a)
    turn(x,1.462,z,[[0,.117],[.032,.148],[.18,.159],[.193,.169],[.209,.166],[.219,.14],[.255,.012]],s<0?copper:china,1,metal,16)
    turn(x,1.716,z,[[0,.032],[.052,.042],[.064,.001]],iron)
    for(const q of sides)box(x,1.61,z+q*.184,.056,.038,.075,brass)
  }
  // Dining table, turned chairs and mismatched breakfast place settings.
  const tx=2.76,tz=.48
  for(const s of sides)for(const q of sides){
    const x=tx+s*.435,z=tz+.913*q
    turn(x,.475,z,[[0,.06],[.091,.052],[.163,.072],[.229,.039],[.451,.067],[.527,.055],[.642,.084],[.764,.08]],oak)
    const u=tx+s*.821,v=tz+.536*q
    for(const f of sides)for(const t of sides){
      const b=u+s*f*.194
      rect(b,f<0?.717:.993,v+.216*t,.052,f<0?.482:1.033,.052,oak)
    }
    rect(u,.938,v,.47,.071,.516,pine)
    rect(u,.983,v,.423,.036,.458,brick)
    rect(u+s*.194,1.484,v,.066,.128,.513,oak)
    for(let k=-2;k<=2;k++)rect(u+s*.196,1.206,v+.074*k,.024,.494,.028,pine)
  }
  rect(tx,1.157,tz,1.047,.147,2.07,oak)
  for(let j=-2;j<=2;j++)rect(tx+j*.226,1.242,tz,.222,.068,2.34,pine,tint())
  box(tx,1.28,tz,.386,.008,2.346,linen)
  for(const q of sides){
    box(tx,1.151,tz+q*1.178,.386,.277,.015,linen)
    box(tx,1.036,tz+q*1.188,.386,.019,.015,brick)
    for(const s of sides){
      const u=tx+s*.337,v=tz+q*.536
      box(u,1.284,v,.393,.009,.566,sage)
      bowl(u,1.289,v,.141,china)
      cup(u-.097*s,1.289,v-.197*s,china)
      for(const f of sides){
        const z=v+f*.176
        box(u+.061*s,1.301,z,.147,.012,.021,0xb3aca1)
        box(u-.032*s,1.301,z,.075,.014,.033,0xe8e3d9)
      }
    }
  }
  produce(tx,1.29,tz,.234,false)
  crock(tx,1.29,tz+.863,sage,.242)
  crock(tx,1.29,tz-.836,brick,.14)
  // Deep upholstered settle with plaid throw and a reading table.
  function cushion(x,y,z,w,h,d,col){
    const contour=[[-.86,-1],[.86,-1],[1,-.84],[1,.84],[.86,1],[-.86,1],[-1,.84],[-1,-.84]]
    let last
    for(const [a,b] of [[-.5,.89],[-.28,1],[.27,1],[.5,.91]]){
      const ring=contour.map(([u,v])=>[x+u*w*.5*b,y+a*h,z+v*d*.5*b])
      if(last)for(let j=0;j<8;j++)poly([last[j],ring[j],ring[(j+1)%8],last[(j+1)%8]],col,.88+a*.16,metal)
      last=ring
    }
    poly(last.reverse(),col,1.03,metal)
  }
  rect(-4.029,.735,1.735,1.035,.198,2.691,oak)
  for(const s of sides){
    for(const t of sides)rect(-4.028+t*.433,.613,1.735+s*1.183,.106,.264,.104,dark)
    cushion(-4.029,1.017,1.735+s*1.242,1.116,.591,.219,brick)
  }
  cushion(-4.489,1.162,1.735,.293,.882,2.56,brick)
  for(let i=-1;i<=1;i++){
    cushion(-3.947,.928,1.735+i*.743,.931,.243,.736,brick)
    cushion(-4.243,1.281,1.735+i*.74,.243,.555,.753,brick)
    if(i)cushion(-4.017,1.265,1.735+i*.892,.214,.424,.431,i>0?linen:sage)
  }
  for(let i=-4;i<=4;i++){
    const z=1.735+i*.058,c=i%2?linen:0x9d6b38
    box(-3.818,1.055,z,.665,.014,.059,c)
    box(-3.474,.906,z,.024,.315,.058,c)
    box(-3.458,.782,z,.012,.019,.058,brick)
  }
  for(const s of sides)for(const t of sides)rect(-2.659+s*.288,.687,1.502+t*.578,.075,.423,.073,oak)
  rect(-2.659,.942,1.502,.768,.086,1.353,pine)
  for(let i=0;i<3;i++){
    rect(-2.68,.995+i*.047,1.233,.273,.041,.374,linen)
    rect(-2.68,1.017+i*.047,1.233,.288,.012,.381,i%2?brick:sage)
  }
  cup(-2.656,.985,1.844,brick)
  // Bench by the entrance, woven baskets and iron coat hooks.
  for(const s of sides){
    const x=s*3.089
    rect(x,.922,4.136,2.151,.089,.532,oak)
    for(const q of sides)rect(x+q*.847,.686,4.136,.102,.422,.439,dark)
    produce(x-.542,.968,4.107,.235,true)
    rect(x+.43,1.034,4.13,.697,.131,.385,sage)
    rect(s*1.728,2.437,4.569,.736,.127,.098,oak)
    for(let j=-1;j<=1;j++)box(s*1.728+j*.23,2.446,4.476,.035,.088,.121,brass)
    for(let j=0;j<7;j++){
      const edge=(i,y,w)=>[s*1.728+(i-3.5)*w,y,4.416+(i%2)*.02]
      poly([edge(j,1.526,.057),edge(j+1,1.526,.057),edge(j+1,2.456,.011),edge(j,2.456,.011)],j===1?linen:brick,tint())
    }
  }
}
