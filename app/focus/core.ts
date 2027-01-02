import {catalogue,originalRoom} from './rooms'
import {z} from 'zod'
import {calendarDate,dayBoundary} from "../metrics"
export {percentage} from "../metrics"
import {eligibleDays,blank, scheduled, shift, stamp, monday, type UniversalPlan,type Item} from '../model'

export const minute=60000
export const modes=['Focus','Short break','Long break','Stopwatch'] as const
export type Mode=typeof modes[number]
export const rooms=catalogue.map(room=>room.name)
const roomId=z.number().int().min(0).max(catalogue.length-1)
export const sounds=['Lo-fi','Rain','Thunderstorm','Forest','Ocean','Fireplace','White noise','Brown noise','Pink noise','Library','Cafeteria','Meditation','Binaural 6 Hz','Binaural 10 Hz']
const mix=z.array(z.number().int().min(0).max(100)).length(sounds.length)
const minutes=z.number().int().min(1).max(240)
export const effects=['None','Rain','Snow','Stars','Fireflies','Particles','Clouds','Leaves','Shooting stars','Sunlight'] as const
const percent=z.number().int().min(0).max(100)
const opt=z.boolean().optional()
const clock=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal('')).optional()
export const preferences=z.object({
 rounds:z.number().int().min(1).max(12).optional(),zen:opt,quotes:opt,clockHours:opt,shortcuts:opt,
 accent:z.number().int().min(0).max(8).optional(),effect:z.enum(effects).optional(),intensity:percent.optional(),speed:percent.optional(),
 brightness:percent.optional(),opacity:percent.optional(),blur:percent.optional(),size:percent.optional(),position:z.enum(['Left','Center','Right']).optional(),daylight:opt,
 favouriteRooms:z.array(roomId).max(catalogue.length).optional(),
 defaultRoom:roomId.nullable().optional(),overlay:percent.optional(),roomVersion:z.string().uuid().optional(),
 language:z.enum(['en','hi','ca']).optional(),master:percent.optional(),alarmLevel:percent.optional(),
 tone:z.enum(['Chime','Glass','Soft']).optional(),pauseBreak:opt,fade:opt,station:z.enum(['Midnight','Terrace']).optional(),
 reminderAt:clock,quietFrom:clock,quietUntil:clock,weekdayOnly:opt,mockReminder:opt,revisionReminder:opt,examReminder:opt,streakReminder:opt,reportReminder:opt,
 breakReminder:opt,targetReminder:opt,studyReminder:opt,
 weeklyFreeze:z.array(z.number().int().nonnegative()).max(100).optional(),
 challenges:z.array(z.object({id:z.string().uuid(),track:z.number().int().nonnegative(),name:z.string().trim().min(1).max(70),start:z.string().date(),end:z.string().date(),minutes:z.number().int().min(1).max(525600)}).refine(x=>x.end>=x.start)).max(100).optional(),
 focus:minutes,short:minutes,long:minutes,autoFocus:z.boolean(),autoBreak:z.boolean(),bell:z.boolean(),notify:z.boolean(),
 room:roomId,motion:z.boolean(),lite:z.boolean(),hide:z.boolean(),
 volumes:mix, mixes:z.array(z.object({name:z.string().trim().min(1).max(40),volumes:mix})).max(12),
 targets:z.record(z.string().regex(/^\d+$/),z.object({month:z.number().int().min(1).max(744),freeze:z.number().int().min(0).max(5)}))
})
export type Settings=z.infer<typeof preferences>
const key=z.string().max(100)
const link=z.object({track:z.number().int().nonnegative(),group:z.string().max(85),topic:key,task:key})
export type Link=z.infer<typeof link>
type Context=Link & {title:string,topicName:string,kind:string}
export const emptyLink=(track:number):Link=>({track,group:'',topic:'',task:''})
const id=z.string().uuid()
const resumeSettings=preferences.pick({focus:true,short:true,long:true,room:true,volumes:true,bell:true})
export function sessionSettings(p:Settings){return resumeSettings.parse(p)}
const command=z.discriminatedUnion('type',[
 z.object({type:z.literal('favourite'),room:roomId,value:z.boolean()}),
 z.object({type:z.literal('settings'),patch:preferences.partial()}),
 z.object({type:z.literal('start'),mode:z.enum(modes),link,restore:resumeSettings.optional(),deep:z.boolean().optional(),roomMinutes:z.literal(25).optional()}),
 z.object({type:z.literal('control'),action:z.enum(['pause','resume','reset','finish','skip','expire'])}),
 z.object({type:z.literal('edit'),session:id,prior:id,notes:z.string().max(2000),actual:z.number().int().positive(),link:link.optional()}),
 z.object({type:z.literal('delete'),session:id,prior:id})
])
export const eventSchema=z.object({id,at:z.number().int().positive().safe(),expected:z.union([id,z.literal('')]),command})
export type Event=z.infer<typeof eventSchema>
export type Command=Event['command']
export type Span=[number,number]
export type Run=Context & {restore?:z.infer<typeof resumeSettings>,deep?:boolean,id:string,mode:Mode,planned:number,start:number,since:number,spans:Span[]}
export type Session=Omit<Run,'since'> & {end:number,notes:string,version:string,edited:boolean}
export type State={prefs:Settings,run:Run|null,token:string,phase:Mode,round:number,track:number,last:number,breaks?:Record<string,number>}
export type Snapshot={state:State,rows:Session[],revision:number}
export const initial=():Snapshot=>({rows:[],revision:0,state:{run:null,token:'',phase:'Focus',round:0,last:0,track:-1,prefs:{
 focus:25,short:5,long:15,autoFocus:false,autoBreak:false,bell:true,notify:false,room:originalRoom,motion:true,lite:false,hide:false,
 volumes:sounds.map(()=>0),mixes:[],targets:{}
}}})
export const total=(spans:Span[])=>spans.reduce((n,[a,b])=>n+b-a,0)
export const elapsed=(r:Run,now:number)=>Math.min(r.planned||1440*minute,total(r.spans)+(r.since?Math.max(0,now-r.since):0))
export const complete=(s:Session)=>!s.planned||total(s.spans)>=s.planned
export const pomodoro=(s:Session)=>s.mode==='Focus'&&complete(s)
export const lengthFor=(m:Mode,p:Settings)=>minute*({'Focus':p.focus,'Short break':p.short,'Long break':p.long,Stopwatch:0}[m])
export const isWork=(m:Mode)=>m==='Focus'||m==='Stopwatch'
export const deadline=(r:Run)=>r.since+(r.planned||1440*minute)-total(r.spans)
export const linkOf=(x:Link):Link=>({track:x.track,group:x.group,topic:x.topic,task:x.task})
export function context(plan:UniversalPlan,l:Link):Context{
 const goal=plan.goals.find(g=>g.id===l.track&&!g.archived)
 const items=plan.items.filter(i=>i.track===l.track)
 const task=items.find(i=>i.id===l.task&&scheduled(i))
 const topic=items.find(i=>i.id===l.topic&&i.kind==='Topic')
 if(!goal||(task?.relatedTopicId&&items.some(i=>i.id===task.relatedTopicId&&i.group===l.group)&&task.relatedTopicId!==l.topic)||(l.task&&!task)||(l.topic&&!topic)||[task,topic].some(i=>i&&i.group!==l.group)||
 (task?.kind==='Topic'&&task.id!==l.topic)||(l.group&&!goal.subjects.includes(l.group)&&!items.some(i=>i.group===l.group)))throw Error('Select a current subject and task.')
 return {...linkOf(l),title:task?.title||topic?.title||l.group||goal.name,topicName:topic?.title||'',kind:task?.kind||''}
}
export function taskLink(i:Item):Link{
 return {track:i.track,group:i.group,task:i.id,topic:i.kind==='Topic'?i.id:i.relatedTopicId||i.revisionOf||''}
}
function launch(c:Context,mode:Mode,prefs:Settings,id:string,at:number):Run{
 return {...c,id,mode,planned:lengthFor(mode,prefs),start:at,since:at,spans:[]}
}
function trim(spans:Span[],keep:number):Span[]{
 if(keep>total(spans))throw Error('Recorded time cannot be increased.')
 return spans.flatMap(([a,b]):Span[]=>{const n=Math.min(b-a,keep);keep-=n;return n?[[a,a+n]]:[]})
}
// The same transition executes offline and on the authenticated server. No client totals are trusted.
export function apply(s:Snapshot,e:Event,plan:UniversalPlan):Snapshot{
 const {command:c,at,id}=e
 const state={...s.state},r=state.run
 let rows=s.rows
 if(c.type==='favourite'){
  // Replay individual changes against the latest synchronized list.
  const favourites=new Set(state.prefs.favouriteRooms)
  if(c.value)favourites.add(c.room)
  else favourites.delete(c.room)
  state.prefs={...state.prefs,favouriteRooms:[...favourites]}
 }else if(c.type==='settings'){
  if(r&&c.patch.rounds!==undefined&&c.patch.rounds!==(state.prefs.rounds??4))throw Error('Change the cycle length after this interval.')
  state.prefs={...state.prefs,...c.patch,...(c.patch.room!==undefined?{roomVersion:id}:{})}
  state.round%=state.prefs.rounds??4
 }else if(c.type==='delete'||c.type==='edit'){
  const old=rows.find(x=>x.id===c.session)
  if(!old||old.version!==c.prior)throw Error('This session changed on another device.')
  rows=rows.filter(x=>x.id!==old.id)
  if(c.type==='edit'){
   if(c.link&&old.track!==c.link.track)throw Error('Keep the original goal.')
   const spans=trim(old.spans,c.actual)
   rows.push({...old,...(c.link?context(plan,c.link):{}),spans,end:c.actual===total(old.spans)?old.end:spans[spans.length-1][1],notes:c.notes,version:id,edited:true})
  }
 }else{
  if((e.expected!==state.token&&!(c.type==='start'&&!r&&at>state.last))||at<state.last)throw Error('Timer changed on another device.')
  state.last=at;state.token=id
  if(c.type==='start'){
   if(r)throw Error('Finish the current timer first.')
   if(state.track!==c.link.track)state.round=0
   if(c.restore)state.prefs={...state.prefs,...c.restore,roomVersion:id}
   state.track=c.link.track;state.phase=c.mode
   state.run=launch(context(plan,c.link),c.mode,c.roomMinutes&&c.mode==='Focus'?{...state.prefs,focus:c.roomMinutes}:state.prefs,id,at)
   if(c.deep)state.run.deep=true
  }else{
   if(!r)throw Error('No active timer.')
   const due=!!r.since&&at>=deadline(r)
   if(c.action==='expire'&&!due)throw Error('Timer still running.')
   const end=due?deadline(r):at
   const spans:Span[]=r.since&&end>r.since?[...r.spans,[r.since,end]]:r.spans
   if(!due&&c.action==='pause'){
    if(!r.since||spans.length>1000)throw Error('Unable to pause.')
    state.run={...r,spans,since:0}
   }else if(!due&&c.action==='resume'){
    if(r.since)throw Error('Already running.')
    state.run={...r,since:at}
   }else{
    state.run=null
    if(due||c.action!=='reset'){
     const work=isWork(r.mode)
     if(!work&&total(spans)>0){
      const breaks={...state.breaks}
      for(const [d,ms] of pieces({spans},plan.studyZone)){
       const key=r.track+'|'+d
       breaks[key]=(breaks[key]||0)+ms
      }
      state.breaks=breaks
     }
     if(work&&total(spans)>0){
      if(rows.some(x=>x.id===r.id||x.start<end&&x.end>r.start))throw Error('This time has already been recorded.')
      const {since,...saved}=r
      void since
      rows=[...rows,{...saved,restore:sessionSettings(state.prefs),spans,end,notes:'',edited:false,version:id}]
     }
     if(due&&r.mode==='Focus')state.round=(state.round+1)%(state.prefs.rounds??4)
     state.phase=r.mode==='Focus'&&(due||c.action==='skip')?(due&&!state.round?'Long break':'Short break'):'Focus'
     // Never invent unattended work while a device is asleep.
     if(due&&at-end<15000&&r.mode!=='Stopwatch'&&(work?state.prefs.autoBreak:state.prefs.autoFocus)){
      try{state.run=launch(context(plan,r),state.phase,state.prefs,id,at)}catch{/* archived link */}
     }
    }
   }
  }
 }
 // Leave an active or automatically chained timer alone. Restore the pinned room when idle.
 if(r&&!state.run&&state.prefs.defaultRoom!=null){
  state.prefs={...state.prefs,room:state.prefs.defaultRoom,roomVersion:id}
 }
 return {rows,state,revision:s.revision+1}
}
const dayMs=1440*minute
export const dateOf=calendarDate
export function pieces(s:Pick<Session,"spans">,zone?:string){
 const days=new Map<string,number>()
 for(const [a,b] of s.spans){
  for(let t=a;t<b;){
   const next=dayBoundary(t,b,zone)
   const day=dateOf(t,zone)
   days.set(day,(days.get(day)||0)+next-t);t=next
  }
 }
 return days
}
export function projection(rows:Session[],today=stamp(),zone?:string):Item[]{
 const unique=new Map(rows.map(s=>[s.id,s]))
 return [...unique.values()].flatMap(s=>Array.from(pieces(s,zone)).filter(([d])=>d<=today).map(([d,n])=>({
  ...blank('Session',s.track,d,'focus:'+s.id+':'+d),group:s.group,title:s.title,done:d,relatedTopicId:s.topic||undefined,
  notes:s.notes,actual:n/minute,minutes:s.planned/minute,focusKind:s.kind,focusTopic:s.topicName
 })))
}
export function streaks(dates:string[],today:string,allowance=0,weekly=false){
 if(weekly){
  const weeks=new Set<string>()
  let current=0,best=0,last=''
  function bridge(end:string){
   if(!last)return false
   const gap=(Date.parse(end)-Date.parse(last))/dayMs-1
   if(gap>2)return false
   const keys=Array.from({length:gap},(_,i)=>monday(shift(last,i+1)))
   if(new Set(keys).size!==keys.length||keys.some(k=>weeks.has(k)))return false
   keys.forEach(k=>weeks.add(k))
   return true
  }
  for(const d of [...new Set(dates)].filter(d=>d&&d<=today).sort()){
   current=bridge(d)?current+1:1;last=d;best=Math.max(current,best)
  }
  if(last&&last<today&&!bridge(today))current=0
  return {current,best,used:Number(weeks.has(monday(today)))}
 }
 let current=0,best=0,prev='',used=0
 for(const d of [...new Set(dates)].filter(d=>d&&d<=today).sort()){
  const gap=prev?(Date.parse(d)-Date.parse(prev))/dayMs-1:Infinity
  if(gap+used<=allowance){used+=gap;current++}else{used=0;current=1}
  best=Math.max(best,current);prev=d
 }
 const gap=prev?Math.max(0,(Date.parse(today)-Date.parse(prev))/dayMs-1):0
 if(gap+used>allowance){current=0;used=0}else used+=gap
 return {current,best,used}
}
export function summary(items:Item[],rows:Session[],today:string,allowance=0,weekly=false,minimum=15,zone?:string){
 const days=new Map<string,number>()
 for(const i of items)if(i.done&&i.done<=today&&i.actual>0&&(scheduled(i)||i.kind==='Session'))days.set(i.done,(days.get(i.done)||0)+i.actual)
 const from=monday(today)
 const range=(a:string,b=today)=>Array.from(days).reduce((n,[d,m])=>n+(d>=a&&d<=b?m:0),0)
 const cycles=[...new Map(rows.map(s=>[s.id,s])).values()].filter(s=>pomodoro(s)&&dateOf(s.end,zone)<=today)
 const {dates,remaining}=eligibleDays(items,today,minimum)
 return {days,range,today:days.get(today)||0,week:range(from),prior:range(shift(from,-7),shift(from,-1)),month:range(today.slice(0,7)+'-01'),all:range(''),cycles:cycles.length,todayCycles:cycles.filter(x=>dateOf(x.end,zone)===today).length,remaining,dates,...streaks([...dates],today,allowance,weekly)}
}

export function estimateFinish(now:number,remaining:number,p:Settings,round:number){
 const count=Math.max(0,Math.ceil(remaining/p.focus)-1)
 const longs=Math.floor((round+count)/(p.rounds??4))
 return now+minute*(remaining+(count-longs)*p.short+longs*p.long)
}
export function rewards(rows:Session[],today:string,minimum=15,zone?:string){
 const stats=summary(projection(rows,today,zone),rows,today,0,false,minimum,zone)
 const xp=Math.floor(stats.all)+stats.cycles*5
 return {xp,level:1+Math.floor(xp/500),badges:[
 ['First Focus','1 Pomodoro',stats.cycles>=1],['Deep Thinker','90 min in one session',rows.some(x=>complete(x)&&total(x.spans)>=90*minute)],
 ['Consistent Learner','7 consecutive days',stats.best>=7],['Focus Master','100 Pomodoros',stats.cycles>=100],
 ['Century Club','100 focus hours',stats.all>=6000],['Sopaan Champion','30 consecutive days',stats.best>=30]
 ] as const}
}
