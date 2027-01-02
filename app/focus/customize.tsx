'use client'
import {useEffect,useState,type CSSProperties} from 'react'
import {effects,type Settings} from './core'
import {chime} from './audio'
import {translate} from './locale'
import type {Focus} from './sync'
import {type Item,type PreparationGoal} from '../model'
import {remindersAt} from './reminders'
export const accents=[
 ['Sopaan Orange','#ff986e','#b73d17'],['Ocean Blue','#6ec6ff','#185cac'],['Emerald Green','#5de4b4','#007458'],
 ['Royal Purple','#bb9bff','#6237aa'],['Rose Pink','#ff96c2','#ac2059'],['Golden Yellow','#ffdb62','#8c5d00'],
 ['Cyan','#65eaf7','#026b82'],['Crimson Red','#ff7b88','#bc233d'],['Lavender','#dbbdff','#724596']
]
export function appearance(p:Settings){
 const [,light,dark]=accents[p.accent??0]
 return {'--pw-light':light,'--pw-dark':dark,'--pw-size':.72+(p.size??50)*.0056,'--pw-position':p.position==='Left'?'flex-start':p.position==='Right'?'flex-end':'center'} as CSSProperties
}
export function Effects({prefs:p}:{prefs:Settings}){
 if(!p.effect||p.effect==='None'||p.lite||!p.motion)return null
 const n=p.effect==='Sunlight'?1:p.effect==='Clouds'?5:Math.ceil((p.intensity??44)*.7)
 return <div className="pw-effects" data-effect={p.effect} aria-hidden="true">{Array.from({length:n},(_,i)=><i key={i} style={{left:(i*61.83)%104+'%',top:(i*43.2)%100+'%',animationDelay:-(i%23)*.67+'s',animationDuration:(p.effect==='Rain'?.8:p.effect==='Clouds'?25:6)*(1+i%5/5)*100/(45+(p.speed??55))+'s',opacity:(p.intensity??44)/100}}/>)}</div>
}
type Props={prefs:Settings,change:(p:Partial<Settings>)=>void}
export function Range({prefs,change,name,title,base=50}:Props&{name:'master'|'alarmLevel'|'intensity'|'speed'|'brightness'|'overlay'|'blur'|'opacity'|'size',title:string,base?:number}){
 const [moving,set]=useState<number>()
 const value=moving??prefs[name]??base
 return <label>{title} · {value}%<input type="range" min={0} max={100} value={value} onChange={e=>set(Number(e.target.value))} onPointerUp={e=>{change({[name]:Number(e.currentTarget.value)});set(undefined)}} onKeyUp={e=>{change({[name]:Number(e.currentTarget.value)});set(undefined)}} onBlur={()=>{if(moving!==undefined){change({[name]:moving});set(undefined)}}}/></label>
}
export function AppearancePanel(props:Props){
 const {prefs:p,change}=props
 return <details className="pw-drawer"><summary>{translate(p)('Appearance')}</summary><div className="fw-stack">
 <div className="pw-palette">{accents.map(([name,value],k)=><button key={name} title={name} aria-label={name} aria-pressed={(p.accent??0)===k} style={{background:value}} onClick={()=>change({accent:k})}>{(p.accent??0)===k?'✓':''}</button>)}</div>
 <div className="fw-pair">
 <label>Visual effect<select value={p.effect??'None'} onChange={e=>change({effect:e.target.value as Settings['effect']})}>{effects.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Clock position<select value={p.position??'Center'} onChange={e=>change({position:e.target.value as Settings['position']})}><option>Left</option><option>Center</option><option>Right</option></select></label>
 <Range {...props} name="intensity" title="Effect intensity" base={44}/><Range {...props} name="speed" title="Effect speed" base={55}/>
 <Range {...props} name="brightness" title="Brightness" base={70}/><Range {...props} name="opacity" title="Room opacity" base={100}/>
 <Range {...props} name="blur" title="Soft focus (blur)" base={0}/><Range {...props} name="overlay" title="Dark overlay" base={0}/><Range {...props} name="size" title="Clock size"/>
 </div>
 <label className="fw-check"><input type="checkbox" checked={!!p.daylight} onChange={e=>change({daylight:e.target.checked})}/>Dim room at night (6 pm to 6 am IST)</label>
 </div></details>
}
export function MoreSettings({focus}:{focus:Focus}){
 const p=focus.data.state.prefs
 const change=(patch:Partial<Settings>)=>void focus.send({type:'settings',patch})
 return <><div className="fw-pair">
 <label>Timer language · भाषा · Idioma<select value={p.language??'en'} onChange={e=>change({language:e.target.value as Settings['language']})}><option value="en">English</option><option value="hi">हिन्दी</option><option value="ca">Català</option></select></label>
 <label>Rounds before long break<select disabled={!!focus.data.state.run} value={p.rounds??4} onChange={e=>change({rounds:+e.target.value})}>{Array.from({length:12},(_,i)=><option key={i}>{i+1}</option>)}</select></label>
 <label>Alarm<select value={p.tone??'Chime'} onChange={e=>change({tone:e.target.value as Settings['tone']})}><option>Chime</option><option>Glass</option><option>Soft</option></select></label>
 <Range prefs={p} change={change} name="alarmLevel" base={80} title="Alarm volume"/>
 </div><button className="btn" onClick={()=>chime(p)}>Preview alarm</button>
 {([['zen','Collapse panels during focus',true],['quotes','Motivational lines',true],['clockHours','Show hours, minutes and seconds',false],['shortcuts','Keyboard shortcuts',true],['fade','Fade local audio in and out',true],['pauseBreak','Pause audio during breaks',false],['breakReminder','Break ending notifications',true],['targetReminder','Incomplete daily goal',false],['revisionReminder','Revision and notebook reviews',false],['mockReminder','Upcoming mocks',false],['examReminder','Exam deadlines',false],['streakReminder','Streak reminder',false],['reportReminder','Weekly report on Mondays',false],['weekdayOnly','Weekdays only',false],['studyReminder','Scheduled task reminders',false]] as const).map(([k,label,base])=><label key={k} className="fw-check"><input type="checkbox" checked={p[k]??base} onChange={e=>change({[k]:e.target.checked})}/>{label}</label>)}
 <div className="fw-pair">{([['reminderAt','Daily reminder time'],['quietFrom','Quiet hours from'],['quietUntil','Quiet hours until']] as const).map(([key,label])=><label key={key}>{label}<input type="time" value={p[key]??(key==='reminderAt'?'18:00':'')} onChange={e=>change({[key]:e.target.value||undefined})}/></label>)}</div>
 <p>Set both quiet times to mute reminders overnight. Times use your personal calendar. Timed tasks alert at their scheduled time.</p>
 <p>Reminders run while the app is open. Enable browser notifications for desktop alerts.</p><AppearancePanel prefs={p} change={change}/></>
}
export function useReminders(focus:Focus,items:Item[],today:string,left:number,goal:PreparationGoal,remaining:number,zone='Asia/Kolkata'){
 const {owner,tell}=focus,p=focus.data.state.prefs
 useEffect(()=>{
  if(!focus.ready||![p.studyReminder,p.targetReminder,p.revisionReminder,p.mockReminder,p.examReminder,p.streakReminder,p.reportReminder].some(Boolean))return
  const clock=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:zone})
  let alive=true
  function check(){
   const time=clock.format(Date.now())
   const alerts=remindersAt(p,items,goal,today,time,left,remaining)
   if(!alerts.length)return
   const key='s108.reminder.'+owner+'.'+goal.id
   function deliver(){
    if(!alive)return
    try{
     if(localStorage.getItem(key)===today+time)return
     localStorage.setItem(key,today+time)
    }catch{return}
    const body=alerts.join(' · ');tell(body)
    if(p.notify&&'Notification' in window&&Notification.permission==='granted'){
     try{new Notification('Sopaan108',{body,tag:key})}catch{/* in-app message */}
    }
   }
   if(navigator.locks)void navigator.locks.request(key,deliver)
   else deliver()
  }
  const task=setInterval(check,20000);check();return ()=>{alive=false;clearInterval(task)}
 },[items,p,owner,tell,left,today,goal,remaining,zone,focus.ready])
}
