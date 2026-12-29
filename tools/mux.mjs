// A local stereo wind bed with slower bass gusts and a quieter, higher hiss.
import {spawnSync} from 'node:child_process'
export function mux(fps,duration){
  const channel=(n,seed)=>[
    'anoisesrc=color=white:sample_rate=48000:seed='+seed+':duration='+duration+',asplit=2[b'+n+'][h'+n+']',
    '[b'+n+']lowpass=f=254,highpass=f=61,volume=0.41[lo'+n+']',
    '[h'+n+']bandpass=f=680:width_type=q:w=1.1,volume=0.078[hi'+n+']',
    '[lo'+n+'][hi'+n+']amix=inputs=2:normalize=0,aformat=sample_fmts=fltp:channel_layouts=mono[ch'+n+']'
  ].join(';')
  const graph=[channel(0,687),channel(1,343),
    "[ch0][ch1]join=inputs=2:channel_layout=stereo,volume='0.72+0.21*sin(0.69*t)+0.11*sin(1.82*t)+0.12*sin(0.296*t+1.1)':eval=frame,afade=t=in:d=0.6,afade=t=out:st="+(duration-.9)+":d=0.9[wind]"].join(';')
  const result=spawnSync('ffmpeg',['-v','error','-y','-r',String(fps),'-i','dist/Banff.h264',
    '-filter_complex',graph,'-map','0:v','-map','[wind]','-c:v','copy','-c:a','aac','-b:a','160k',
    '-movflags','+faststart','dist/Banff.mp4'],{stdio:'inherit'})
  if(result.status!==0)throw Error('Video packaging failed')
}
