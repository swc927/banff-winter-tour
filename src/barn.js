// Metres in the gambrel barn, +Z towards the open double doorway. Three
// clear bays line either side of the visitor aisle. Use the farm batches so
// the joinery, furnishings and straw add no extra draw calls at runtime.
export function fitBarn({rect,rake,poly,metal,windows,glow,random,rail}){
  const sides=[-1,1], pi=Math.PI, cos=Math.cos,sin=Math.sin
  const oak=rail?0xab6940:0xa56c43, end=0x784a2c, dark=0x49301e, board=0xbf8f5e
  const old=rail?0x8b4330:0x536c60,iron=0x383331,zinc=0x939698,brass=0xc38940
  const bays=[3.54,-.18,-3.9]
  const tint=()=>.77+.29*random()
  // Lathed open metal surfaces. Negative slopes also give lanterns and
  // milk cans their folded rims without needing a separate mesh per part.
  function round(x,y,z,profile,c,light=1,store=metal,n=12){
    let last
    for(const [h,r] of profile){
      const ring=Array.from({length:n},(_,i)=>[x+r*cos(i*2*pi/n),y+h,z+r*sin(i*2*pi/n)])
      if(last)for(let i=0;i<n;i++){
        const j=(i+1)%n
        poly([last[i],ring[i],ring[j],last[j]],c,light,store)
      }
      last=ring
    }
  }
  function can(x,y,z,scale){
    const v=scale
    round(x,y,z,[[0,.17],[.055,.185],[.51,.178],[.611,.109],[.665,.109],
      [.677,.139],[.713,.132],[.715,.001]].map(([h,r])=>[h*v,r*v]),zinc,.87)
    for(const h of [.067,.5,.648]){
      const r=v*(h<.51?.189:.12)
      round(x,y+v*h,z,[[0,r],[.025*v,r]],iron,1,metal,10)
    }
    for(const side of sides)rect(x+side*.178*v,y+.549*v,z,.045,.057,.108,iron,1,metal)
    rect(x,y+v*.75,z,.102,.049,.036,brass,.85,metal)
  }
  function shade(z){
    const h=3.06
    rect(0,3.665,z,.026,.748,.026,iron,.93,metal)
    round(0,h,z,[[.095,.084],[.115,.238],[.14,.24],[.21,.092],[.28,.062],[.309,.043]],old,1.3)
    round(0,h,z,[[-.113,.013],[-.066,.081],[.029,.079],[.12,.038]],0xffcc75,2.2,windows)
    for(const s of sides)rect(s*.084,h,z,.012,.216,.016,brass,.86,metal)
    glow(0,h,z)
  }
  // The side walls have a second, rough-sawn skin and insulated casements.
  for(const side of sides){
    const x=side*5.56
    for(let i=0;i<17;i++){
      const y=.195+i*.248
      rect(side*5.616,y,0,.085,.242,12.17,i%4?end:dark,tint()*(y<.8?.5:.84))
    }
    for(const z of [-3.2,0,3.2]){
      const upper=2.86,lower=1.77
      for(const sign of sides){
        rect(x,2.31,z+sign*.773,.127,1.24,.097,board,.82)
        rect(x,sign>0?upper:lower,z,.19,.107,1.68,board,.84)
      }
      // Skylight on frosted panes remains cool behind the lamp shades.
      for(const k of [-1,0,1]){
        const f=z+k*.486,a=f-.243,b=f+.243
        poly([[x,lower,a],[x,lower,b],[x,upper,b],[x,upper,a]],
          0xaeccdf,[.58,.56,.99,.96],windows)
        if(k!==1)rect(x-side*.043,2.31,b,.044,1.07,.043,dark,.97)
      }
      rect(x-side*.046,2.31,z,.045,.041,1.49,dark)
    }
    rect(side*5.12,4.33,0,.209,.207,12.11,end,.83)
    rect(2.074*side,4.363,0,.205,.214,11.95,end,.86)
    rect(side*3.57,7.48,0,.19,.18,12.12,end,.72)
    rect(side*1.79,8.23,0,.163,.149,12.13,end,.73)
  }
  rect(0,8.845,0,.243,.251,12.13,dark)
  // Continuous plank floor. Worn patches follow the centre path and the
  // boards nearest the doorway pick up the light reflected by the snow.
  rect(0,.016,0,11.29,.062,12.25,dark,.6)
  for(let i=0;i<39;i++){
    const x=(i-19)*.287
    let z=-6.09
    for(const b of [-2.82+random()*2.11,1.39+random()*1.86,6.13]){
      const k=Math.abs(x),wear=k<1.78?1.09:k<2.19?.74:.88
      const inside=tint()*wear*(b>6?1.12:.85)
      const col=i%5===1?0xa8805c:0x9c7451
      const f=x-.141,g=x+.141,h=.055,a=z+.005
      poly([[f,h,a],[f,h,b],[g,h,b],[g,h,a]],col,
        [.76*inside,inside,inside*.97,inside*.8],undefined,
        [[0,0],[0,(b-a)*.34],[.248,(b-a)*.34],[.248,0]])
      z=b
    }
  }
  rect(0,.038,6.147,4.11,.049,.066,iron,1,metal)
  // Straw is laid across the floor and heaped loose behind stall gates.
  function straw(x,y,z,w,d,n){
    for(let i=0;i<n;i++){
      const a=random()*pi,dx=cos(a),dz=sin(a),u=x+(random()-.5)*w,v=z+(random()-.5)*d
      const r=.006+.005*random(),l=.037+.16*random(),h=y+.006+random()*.019
      const blade=[[u-dx*l,h,v-dz*l],[u+dz*r,h+.009,v-dx*r],
        [u+dx*l,h+.012*random(),v+dz*l],[u-dz*r,h+.011,v+dx*r]]
      poly(blade,i%4===1?0xbe8939:0xd3ae6c,.62+random()*.5)
    }
  }
  straw(0,.057,.45,3.91,10.87,215)
  for(const side of sides)straw(side*1.86,.058,-.13,.73,10.52,225)
  // Knee braces rise from the gate posts to each tie beam. Above the
  // visitor the four trusses follow the actual two pitches of the roof.
  for(const z of [-5.76,-2.04,1.68,5.4]){
    rect(0,4.12,z,11.27,.282,.27,oak,.9)
    rect(0,7.136,z,8.05,.179,.17,end)
    rect(0,6.54,z,.172,4.584,.179,oak,.8)
    for(const side of sides){
      const x=2.074*side
      rect(x,2.04,z,.254,4.06,.268,oak,tint())
      rect(x,.241,z,.289,.37,.303,iron,1,metal)
      rect(x,3.906,z,.295,.093,.297,iron,1,metal)
      rake([x,3.01],[x+1.43*side,4.031],z,.183,.19,oak,.86)
      rake([x,3.263],[x-.785*side,4.031],z,.151,.169,board,.79)
      rake([0,8.85],[4.02*side,7.36],z,.19,.215,oak,.79)
      rake([4.02*side,7.36],[5.44*side,4.16],z,.19,.215,oak,.79)
      rake([0,4.21],[3.43*side,7.13],z,.132,.139,oak,.68)
      rect(3.445*side,5.618,z,.165,2.959,.177,oak,.85)
      for(const y of [.177,.298,3.89])rect(x-side*.153,y,z,.038,.046,.043,brass,.76,metal)
      rect(side*3.86,.186,z,3.44,.254,.125,dark)
      for(const y of [.54,.94,1.32])rect(side*3.86,y,z,3.44,.177,.077,board,tint())
    }
  }
  function bale(x,y,z,w,d,h){
    rect(x,y+h*.5,z,w,h,d,0xc99749,tint())
    for(const sign of sides){
      rect(x+w*sign*.237,y+h*.5,z,.026,h+.009,d+.007,0x5d4822)
      rect(x,y+h*.5,z+sign*d*.217,w+.008,h+.015,.031,0x725423)
    }
    for(let j=0;j<36;j++){
      const t=x+(random()-.5)*(w-.194),k=y+.064+random()*(h-.116)
      const v=z+d*.5+.005+random()*.003
      poly([[t-.087,k,v],[t,k+.021,v],[t+.096,k-.036+.06*random(),v]],j%3?0xeac977:0x92541f)
    }
    straw(x,y+h,z,w*.86,d*.83,32)
  }
  for(const [i,z] of bays.entries()){
    shade(z)
    for(const s of sides){
      const x=2.115*s
      const occupied=(s===-1&&i===1)||(s===1&&i===2)
      const grille=!(s===1&&i===0)
      rect(x,.24,z,.142,.314,3.492,dark)
      rect(x,1.273,z,.163,.147,3.497,oak,.98)
      rect(x,1.169,z,.173,.027,3.497,iron,.91,metal)
      // Slatted half gates, recessed iron latch bars and through bolts.
      for(let k=0;k<14;k++){
        const a=z+(k-6.5)*.246
        rect(x,.755,a,.098,.951,.24,k%5?old:oak,tint())
        if(grille&&(!occupied||k===0||k===13)){
          rect(x,1.855,a,.031,1.122,.031,zinc,.72,metal)
        }
      }
      if(grille)rect(x,2.422,z,.124,.128,3.5,oak,.87)
      if(occupied){
        // The viewing opening is wider than a horse's full head sweep.
        // A rolled brass cap protects the exposed top of the stable gate.
        rect(x,1.352,z,.139,.019,3.13,0xd59d50,1.22,metal)
        for(const q of sides){
          rect(x,1.857,z+q*1.427,.091,1.085,.069,oak)
          rect(x,2.331,z+q*1.427,.116,.048,.088,brass,1.14,metal)
        }
      }
      for(const q of sides){
        rect(x-.031*s,.755,z+1.584*q,.137,1.036,.15,oak,.96)
        rect(x-.123*s,.961,z+1.495*q,.044,.131,.38,iron,.93,metal)
        for(const v of [1.379,1.627])rect(x-.148*s,.961,z+v*q,.018,.032,.032,brass,.94,metal)
      }
      if(occupied){
        straw(s*3.98,.06,z,2.722,3.19,289)
      }else if(s===1&&i===0){
        can(2.857,.064,z+.08,1.23)
        can(3.32,.064,z+.18,1.17)
        bale(3.93,.072,z-.826,1.74,.865,.68)
        bale(3.09,.756,z-.826,1.215,.735,.572)
      }else{
        for(let j=0;j<3;j++)bale(s*4.78,.066,z+.897*(j-1),1.295,.883,.74)
        if(i===2)bale(s*4.78,.822,z+.486,1.292,.876,.74)
      }
      straw(s*3.15,.064,z,1.547,3.165,87)
    }
  }
  // Rear tack bench, shelf, milk cans and a timber ladder to the hayloft.
  for(let k=0;k<20;k++)rect(0,.16+k*.209,-5.982,11.244,.205,.118,k%6===0?dark:end,tint())
  rect(0,3.683,-5.372,10.91,.191,1.303,oak,.9)
  for(let i=0;i<5;i++)bale((i-2)*1.74,3.811,-5.453,1.715,.962,.79)
  for(const x of [-.38,1.94]){
    for(const z of [-5.811,-5.151])rect(x,.504,z,.135,.93,.116,oak)
    rake([x,.59],[x+.317,.982],-5.159,.071,.088,board)
  }
  rect(.777,1.04,-5.465,2.843,.137,.877,board,.91)
  rect(.78,1.95,-5.691,2.837,.088,.436,oak)
  for(const i of [-1,0,1])can(.74+i*.543,1.119,-5.454,.911+i*.04)
  for(const s of sides)rect(-1.441+.33*s,1.931,-5.116,.087,3.817,.085,board)
  for(let i=0;i<11;i++)rect(-1.441,.275+i*.339,-5.12,.717,.066,.076,oak)
  // Two crossed long-handled implements above the worktop.
  for(const s of sides){
    rake([.741+1.02*s,2.14],[.741-1.03*s,3.176],-5.846,.041,.045,board)
    const x=.741-1.03*s
    if(s>0){
      rake([x+.075,3.045],[x+.193,3.28],-5.801,.053,.047,iron,.99,metal)
      for(let k=-1;k<=1;k++)rake([x+.132+k*.06,3.165+k*.128],[x-.149+k*.06,3.304+k*.128],
        -5.81,.021,.024,zinc,.95,metal)
    }else{
      rake([x-.066,3.132],[x+.273,3.304],-5.822,.244,.039,zinc,.78,metal)
    }
  }
}
