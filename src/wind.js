// A continuous gust envelope shared by drifting snow and weighted branch tips.
export const gust=t=>.86+.26*Math.sin(.69*t)+.115*Math.sin(1.82*t+.21)+.14*Math.sin(.296*t+1.1)
export const travel=t=>4.7*(.86*t+.26*(1-Math.cos(.69*t))/.69+.115*(Math.cos(.21)-Math.cos(1.82*t+.21))/1.82+.14*(Math.cos(1.1)-Math.cos(.296*t+1.1))/.296)

// Wind is a local non-musical noise field. It starts only with a user gesture.
export function windSound(){
  let context,volume,breeze
  async function start(){
    if(!context){
      context=new AudioContext()
      const seconds=13,rate=context.sampleRate
      const source=context.createBufferSource(),noise=context.createBuffer(2,seconds*rate,rate)
      for(let i=0;i<2;i++){
        const p=noise.getChannelData(i)
        for(let j=0;j<p.length;j++)p[j]=Math.random()*2-1
      }
      source.buffer=noise;source.loop=true
      volume=context.createGain();volume.gain.value=0;volume.connect(context.destination)
      const low=context.createBiquadFilter()
      low.type='lowpass';low.frequency.value=225;low.Q.value=.52
      breeze=context.createBiquadFilter();breeze.type='bandpass'
      breeze.frequency.value=530;breeze.Q.value=.84
      const tops=context.createGain();tops.gain.value=.24
      source.connect(low).connect(volume)
      source.connect(breeze).connect(tops).connect(volume)
      source.start()
    }
    await context.resume()
  }
  function set(intensity){
    if(!context)return
    volume.gain.setTargetAtTime(Math.min(.65,.38*intensity),context.currentTime,.23)
    breeze.frequency.setTargetAtTime(340+220*intensity,context.currentTime,.34)
  }
  return {start,set}
}
