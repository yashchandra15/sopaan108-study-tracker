import {z} from 'zod'
import {blank, scheduled, shift, stamp, monday, type UniversalPlan,type Item} from '../model'

export const minute=60000
export const modes=['Focus','Short break','Long break','Stopwatch'] as const
export type Mode=typeof modes[number]
export const rooms=['Japanese Zen Garden','Cozy Library','Rainy Night','Mountain Retreat','Space Station','Cyberpunk City','Forest Cabin','Beach Sunset','Himalayan Meditation Room','Minimal Workspace']
export const sounds=['Lo-fi','Rain','Thunderstorm','Forest','Ocean','Fireplace','White noise','Brown noise','Pink noise','Library','Cafeteria','Meditation','Binaural 6 Hz','Binaural 10 Hz']
const mix=z.array(z.number().int().min(0).max(100)).length(sounds.length)
const minutes=z.number().int().min(1).max(240)
const preferences=z.object({
 focus:minutes,short:minutes,long:minutes,autoFocus:z.boolean(),autoBreak:z.boolean(),bell:z.boolean(),notify:z.boolean(),
 room:z.number().int().min(0).max(9),motion:z.boolean(),lite:z.boolean(),hide:z.boolean(),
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
const command=z.discriminatedUnion('type',[
 z.object({type:z.literal('settings'),patch:preferences.partial()}),
 z.object({type:z.literal('start'),mode:z.enum(modes),link}),
 z.object({type:z.literal('control'),action:z.enum(['pause','resume','reset','finish','skip','expire'])}),
 z.object({type:z.literal('edit'),session:id,prior:id,notes:z.string().max(2000),actual:z.number().int().positive(),link:link.optional()}),
 z.object({type:z.literal('delete'),session:id,prior:id})
])
export const eventSchema=z.object({id,at:z.number().int().positive().safe(),expected:z.union([id,z.literal('')]),command})
export type Event=z.infer<typeof eventSchema>
export type Command=Event['command']
export type Span=[number,number]
export type Run=Context & {id:string,mode:Mode,planned:number,start:number,since:number,spans:Span[]}
export type Session=Omit<Run,'since'> & {end:number,notes:string,version:string,edited:boolean}
export type State={prefs:Settings,run:Run|null,token:string,phase:Mode,round:number,track:number,last:number}
export type Snapshot={state:State,rows:Session[],revision:number}
export const initial=():Snapshot=>({rows:[],revision:0,state:{run:null,token:'',phase:'Focus',round:0,last:0,track:-1,prefs:{
 focus:25,short:5,long:15,autoFocus:false,autoBreak:false,bell:true,notify:false,room:3,motion:true,lite:false,hide:false,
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
 if(c.type==='settings'){
  state.prefs={...state.prefs,...c.patch}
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
   state.track=c.link.track;state.phase=c.mode
   state.run=launch(context(plan,c.link),c.mode,state.prefs,id,at)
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
     if(work&&total(spans)>0){
      if(rows.some(x=>x.id===r.id||x.start<end&&x.end>r.start))throw Error('This time has already been recorded.')
      const {since,...saved}=r
      void since
      rows=[...rows,{...saved,spans,end,notes:'',edited:false,version:id}]
     }
     if(due&&r.mode==='Focus')state.round=(state.round+1)%4
     state.phase=r.mode==='Focus'&&(due||c.action==='skip')?(due&&!state.round?'Long break':'Short break'):'Focus'
     // Never invent unattended work while a device is asleep.
     if(due&&at-end<15000&&r.mode!=='Stopwatch'&&(work?state.prefs.autoBreak:state.prefs.autoFocus)){
      try{state.run=launch(context(plan,r),state.phase,state.prefs,id,at)}catch{/* archived link */}
     }
    }
   }
  }
 }
 return {rows,state,revision:s.revision+1}
}
const offset=330*minute,dayMs=1440*minute
export const dateOf=(ms:number)=>new Date(ms+offset).toISOString().slice(0,10)
export function pieces(s:Session){
 const days=new Map<string,number>()
 for(const [a,b] of s.spans){
  for(let t=a;t<b;){
   const next=Math.min(b,(Math.floor((t+offset)/dayMs)+1)*dayMs-offset)
   const day=dateOf(t)
   days.set(day,(days.get(day)||0)+next-t);t=next
  }
 }
 return days
}
export function projection(rows:Session[],today=stamp()):Item[]{
 return rows.flatMap(s=>Array.from(pieces(s)).filter(([d])=>d<=today).map(([d,n])=>({
  ...blank('Session',s.track,d,'focus:'+s.id+':'+d),group:s.group,title:s.title,done:d,relatedTopicId:s.topic||undefined,
  notes:s.notes,actual:n/minute,minutes:s.planned/minute,focusKind:s.kind,focusTopic:s.topicName
 })))
}
export function streaks(dates:string[],today:string,allowance=0){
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
export function summary(items:Item[],rows:Session[],today:string,allowance=0){
 const days=new Map<string,number>()
 for(const i of items)if(i.done&&i.done<=today&&i.actual>0&&(scheduled(i)||i.kind==='Session'))days.set(i.done,(days.get(i.done)||0)+i.actual)
 const from=monday(today)
 const range=(a:string,b=today)=>Array.from(days).reduce((n,[d,m])=>n+(d>=a&&d<=b?m:0),0)
 const cycles=rows.filter(pomodoro)
 return {days,range,today:days.get(today)||0,week:range(from),prior:range(shift(from,-7),shift(from,-1)),month:range(today.slice(0,7)+'-01'),all:range(''),cycles:cycles.length,todayCycles:cycles.filter(x=>dateOf(x.end)===today).length,...streaks([...days.keys()],today,allowance)}
}
export const percentage=(n:number,goal:number)=>goal>0?Math.round(n/goal*1000)/10:0
export function rewards(rows:Session[],today:string){
 const stats=summary(projection(rows,today),rows,today)
 const xp=Math.floor(stats.all)+stats.cycles*5
 return {xp,level:1+Math.floor(xp/500),badges:[
 ['First Focus','1 Pomodoro',stats.cycles>=1],['Deep Thinker','90 min in one session',rows.some(x=>complete(x)&&total(x.spans)>=90*minute)],
 ['Consistent Learner','7 consecutive days',stats.best>=7],['Focus Master','100 Pomodoros',stats.cycles>=100],
 ['Century Club','100 focus hours',stats.all>=6000],['Sopaan Champion','30 consecutive days',stats.best>=30]
 ] as const}
}
