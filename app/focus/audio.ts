import {sounds,type Settings} from './core'
let ctx:AudioContext|undefined
export function unlock(){
 ctx??=new AudioContext()
 if(ctx.state==='suspended')void ctx.resume()
 return ctx
}
export function chime(prefs?:Settings){
 try{
  const c=unlock(),at=c.currentTime
  for(const f of prefs?.tone==='Glass'?[880,1320]:prefs?.tone==='Soft'?[440]:[660,990]){
   const osc=c.createOscillator(),level=c.createGain()
   osc.frequency.value=f;osc.connect(level).connect(c.destination)
   level.gain.setValueAtTime(Math.max(.0001,.001*(prefs?.alarmLevel??80)),at);level.gain.exponentialRampToValueAtTime(.0001,at+1.8)
   osc.start();osc.stop(at+2)
  }
 }catch{/* visual notice remains available */}
}
const files=['lofi','rain','storm','forest','ocean','fire','','','','library','cafe','meditate']
function source(c:AudioContext,k:number,gain:GainNode,onError:()=>void,station:Settings['station']){
 if(files[k]){
  const media=new Audio('/focus/'+(k===0&&station==='Terrace'?'terrace':files[k])+'.mp3')
  media.loop=true
  const node=c.createMediaElementSource(media)
  node.connect(gain)
  void media.play().catch(err=>{if(err.name!=='AbortError')onError()})
  return ()=>{media.pause();node.disconnect();media.removeAttribute('src');media.load()}
 }
 if(k>=12){
  const stereo=c.createChannelMerger(2)
  stereo.connect(gain)
  const waves=[180,k===12?186:190].map((freq,i)=>{
   const osc=c.createOscillator();osc.frequency.value=freq;osc.connect(stereo,0,i);osc.start();return osc
  })
  return ()=>{waves.forEach(o=>o.stop());stereo.disconnect()}
 }
 const noise=c.createBuffer(1,c.sampleRate*5,c.sampleRate),samples=noise.getChannelData(0)
 let brown=0,a=0,b=0,d=0
 for(let i=0;i<samples.length;i++){
  const w=Math.random()*2-1
  brown=(brown+.02*w)/1.02
  a=.99765*a+w*.099046;b=.963*b+w*.2965164;d=.57*d+w*1.0526913
  samples[i]=k===6?w*.28:k===7?brown*2:(a+b+d+w*.1848)*.085
 }
 const node=c.createBufferSource();node.buffer=noise;node.loop=true;node.connect(gain);node.start()
 return ()=>{node.stop();node.disconnect()}
}
export function mixer(){
 const playing=new Map<number,{gain:GainNode,stop:()=>void}>()
 let last:Settings['station'],fade=false
 function clear(k:number){
  const node=playing.get(k);if(!node)return
  playing.delete(k)
  const end=()=>{node.stop();node.gain.disconnect()}
  if(fade){node.gain.gain.setTargetAtTime(0,node.gain.context.currentTime,.12);setTimeout(end,650)}else end()
 }
 return {
  update(volumes:number[],onError:()=>void,prefs:Settings){
   fade=prefs.fade!==false
   if(last!==prefs.station){clear(0);last=prefs.station}
   const c=unlock()
   const scale=Math.max(1,volumes.reduce((a,b)=>a+b,0)/120)
   sounds.forEach((_,k)=>{
    if(!volumes[k])return clear(k)
    if(!playing.has(k)){
     const gain=c.createGain();gain.gain.value=0;gain.connect(c.destination)
     playing.set(k,{gain,stop:source(c,k,gain,()=>{clear(k);onError()},prefs.station)})
    }
    playing.get(k)!.gain.gain.setTargetAtTime(volumes[k]/100*(k>=12?.08:k>=6&&k<=8?.38:1)/scale*((prefs.master??100)/100),c.currentTime,fade?.12:.01)
   })
  },
  stop(){playing.forEach((_,k)=>clear(k))}
 }
}
