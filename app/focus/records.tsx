'use client'
import {useState,useEffect} from 'react'
import {Play,Plus,Check} from 'lucide-react'
import {blank,duration,fmt,goalItems,scheduled,selectedGoal,type Item,type UniversalPlan} from '../model'
import {translate} from './locale'
import {complete,estimateFinish,pomodoro,type Settings,dateOf,emptyLink,linkOf,minute,taskLink,total,type Link,type Session} from './core'
import {details,taskMinutes,type ReportProps} from './stats'

export function Picker({plan,value,onChange,disabled=false,prefs}:{prefs?:Settings,plan:UniversalPlan,value:Link,onChange:(l:Link)=>void,disabled?:boolean}){
 const t=translate(prefs||{} as Settings)
 const tasks=goalItems(plan).filter(scheduled)
 const subjects=[...new Set([...selectedGoal(plan).subjects,...tasks.map(i=>i.group).filter(Boolean)])]
 const list=tasks.filter(i=>!value.group||i.group===value.group)
 function choose(id:string,topic=false){
  const i=tasks.find(x=>x.id===id)
  if(!i)return onChange({...value,task:'',topic:topic?'':value.topic})
  const l=taskLink(i)
  if(l.topic&&!tasks.some(x=>x.id===l.topic&&x.group===i.group))l.topic=''
  onChange({...l,task:topic?'':id,topic:l.topic||(value.group===l.group?value.topic:'')})
 }
 return <fieldset className="fw-picker" disabled={disabled}><label>{t('Subject')}<select value={value.group} onChange={e=>onChange({...emptyLink(value.track),group:e.target.value})}><option value="">{t('All subjects')}</option>{subjects.map(s=><option key={s}>{s}</option>)}</select></label>
 <label>{t('Topic')}<select value={value.topic} onChange={e=>choose(e.target.value,true)}><option value="">{t('Any topic')}</option>{list.filter(i=>i.kind==='Topic').map(i=><option value={i.id} key={i.id}>{i.title}</option>)}</select></label>
 <label>{t('Task')}<select value={value.task} onChange={e=>choose(e.target.value)}><option value="">{t('No task')}</option>{list.filter(i=>!value.topic||i.id===value.topic||i.kind!=='Topic'&&(!i.relatedTopicId||i.relatedTopicId===value.topic)).map(i=><option value={i.id} key={i.id}>{i.done?'✓ ':''}{i.title}</option>)}</select></label></fieldset>
}
export type Actions={savePlan:(plan:UniversalPlan,message:string,after?:()=>void)=>void,open:(link:Link)=>void,toggle:(item:Item)=>void,show:(item:Item)=>void,store:(i:Item,msg?:string)=>void,saving:boolean}
export function Tasks(props:ReportProps&Actions&{link:Link,small?:boolean}){
 const {today,focus,small,link}=props,{goal,items,rows}=details(props)
 const [status,filter]=useState('Pending'),[q,search]=useState(''),[parent,choose]=useState('')
 const [tag,label]=useState(''),[now,time]=useState(0)
 const {prefs,round}=focus.data.state,t=translate(prefs)
 useEffect(()=>{const update=()=>time(Date.now());update();const id=setInterval(update,30000);return ()=>clearInterval(id)},[])
 const list=items.filter(scheduled),root=list.find(i=>i.id===parent)
 const ordered=props.plan.goals.find(g=>g.id===goal.id)?.taskOrder||[]
 function move(id:string,before:string){
  if(!id||id===before||!list.some(i=>i.id===id))return
  const order=visible.map(x=>x.id),from=order.indexOf(id),to=order.indexOf(before)
  if(from<0||to<0)return
  order.splice(from,1);order.splice(to,0,id)
  props.savePlan({...props.plan,goals:props.plan.goals.map(g=>g.id===goal.id?{...g,taskOrder:[...order,...ordered.filter(k=>!order.includes(k))]}:g)},'Order updated')
 }
 const rank=(id:string)=>ordered.includes(id)?ordered.indexOf(id):ordered.length
 const visible=list.filter(i=>(status==='Completed'?!!i.done:!i.done)&&(!tag||i.labels?.some(l=>l.name===tag))&&[i.group,i.title,i.notes,...(i.labels||[]).map(l=>l.name)].join(' ').toLowerCase().includes(q.toLowerCase())&&(!small||!link.group||link.group===i.group))
 .sort((a,b)=>(small?Number(b.id===link.task)-Number(a.id===link.task):0)||rank(a.id)-rank(b.id)||Number(b.priority==='High')-Number(a.priority==='High')||(a.deadline||a.date||'z').localeCompare(b.deadline||b.date||'z'))
 const length=focus.data.state.prefs.focus
 return <section className="panel"><div className="fw-line"><h2>{t(small?'Up next':'Focus tasks')}</h2><small>{visible.length} {status.toLowerCase()}</small></div>
 {!small&&<>{list.some(i=>i.template)&&<div className="fw-line"><b>Use template</b>{list.filter(i=>i.template).map(i=><button key={i.id} className="btn" onClick={()=>props.store({...i,id:crypto.randomUUID(),date:today,parentId:undefined,done:'',actual:0,deadline:'',template:false},'Created from template')}>+ {i.title}</button>)}</div>}<form className="fw-stack" onSubmit={e=>{
  e.preventDefault();const f=new FormData(e.currentTarget),n=Number(f.get('cycles')),group=String(f.get('group')),title=String(f.get('title')).trim()
  if(!title)return
  props.store({...blank('Task',goal.id,today,crypto.randomUUID()),title,priority:f.get('priority') as Item['priority'],group:root?root.group:group,parentId:root?.id,relatedTopicId:root?(root.kind==='Topic'?root.id:root.relatedTopicId):String(f.get('topic'))||undefined,deadline:String(f.get('due')),minutes:n*length,pomodoros:n},'Task added')
  e.currentTarget.reset();choose('')
 }}>
 <label>{t('New task')}<input required name="title" maxLength={140} placeholder="What will you work on?"/></label>
 <label>Parent task<select value={parent} onChange={e=>choose(e.target.value)}><option value="">Standalone task</option>{list.filter(i=>!i.done).map(i=><option value={i.id} key={i.id}>{i.title}</option>)}</select></label>
 {!root&&<TaskSubject goal={goal} items={list} link={link}/>}
 <div className="fw-picker"><label>Priority<select name="priority"><option>Normal</option><option>High</option><option>Low</option></select></label><label>Deadline<input name="due" type="date"/></label><label>Pomodoros<input name="cycles" type="number" min={1} max={Math.min(96,Math.floor(1440/length))} defaultValue={1} required/></label></div>
 <button className="btn primary" disabled={props.saving}><Plus/>Add {root?'subtask':'task'}</button></form>
 <p>Open a task to edit its labels, repeat schedule or template. Drag tasks or use the arrows to reorder.</p>
 <div className="fw-line"><select aria-label="Label filter" value={tag} onChange={e=>label(e.target.value)}><option value="">All labels</option>{[...new Set(list.flatMap(i=>i.labels?.map(l=>l.name)||[]))].map(name=><option key={name}>{name}</option>)}</select><input aria-label="Search tasks" placeholder="Search tasks" value={q} onChange={e=>search(e.target.value)}/><select aria-label="Task status" value={status} onChange={e=>filter(e.target.value)}><option>Pending</option><option>Completed</option></select></div></>}
 <div className="fw-list">{visible.slice(0,small?3:undefined).map((i,idx)=>{
  const n=taskMinutes(i,rows)+i.actual+items.filter(x=>x.kind==='Session'&&x.relatedTopicId===i.id&&!x.id.startsWith('focus:')).reduce((a,x)=>a+x.actual,0)
  const blocked=!!i.date&&i.date>today
  const count=rows.filter(x=>pomodoro(x)&&(x.task===i.id||x.topic===i.id)).length
  const finish=estimateFinish(now,Math.max(0,i.minutes-n),prefs,round)
  return <div className="fw-task" key={i.id} draggable={!small&&!props.saving} onDragStart={e=>e.dataTransfer.setData('text/plain',i.id)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(e.dataTransfer.getData('text/plain'),i.id)}}>
  {!small&&<div className="pw-order"><button aria-label={'Move up '+i.title} disabled={idx===0||props.saving} onClick={()=>move(i.id,visible[idx-1].id)}>↑</button><button aria-label={'Move down '+i.title} disabled={idx===visible.length-1||props.saving} onClick={()=>move(i.id,visible[idx+1].id)}>↓</button></div>}<button className="checkbox" disabled={props.saving||blocked} aria-label={'Complete '+i.title} aria-pressed={!!i.done} onClick={()=>props.toggle(i)}>{i.done&&<Check/>}</button>
  <button onClick={()=>props.show(i)}>{i.parentId&&<small>↳ {list.find(x=>x.id===i.parentId)?.title||'Subtask'}</small>}<b>{i.title}</b><small>{i.group} · {duration(n)} / {duration(i.minutes)}  · {count}{i.pomodoros?' / '+i.pomodoros:''} rounds</small>
  {!!now&&!small&&!i.done&&!blocked&&n<i.minutes&&!focus.data.state.run&&<small>Start now · finish around {new Date(finish).toLocaleString('en-IN',{timeZone:props.plan.studyZone||'Asia/Kolkata',hour:'numeric',minute:'2-digit',day:'numeric',month:'short'})} {props.plan.studyZone||'Asia/Kolkata'}, including breaks</small>}
  {i.labels?.map(l=><small key={l.name}><i className="pw-dot" style={{background:l.color}}/> {l.name}</small>)}{i.repeat&&i.repeat!=='Never'&&<small>{i.repeat}</small>}{(i.priority==='High'||i.deadline||blocked)&&<small className={i.deadline&&i.deadline<today?'fw-hot':''}>{i.priority==='High'?'High priority · ':''}{i.deadline?'Due '+fmt(i.deadline):blocked?'Planned '+fmt(i.date):''}</small>}</button>
  <button className="icon" disabled={!!focus.data.state.run} aria-label={'Focus on '+i.title} onClick={()=>props.open(taskLink(i))}><Play/></button></div>
 })}{!visible.length&&<p>No matching tasks.</p>}</div></section>
}
function TaskSubject({goal,items,link}:{goal:ReturnType<typeof selectedGoal>,items:Item[],link:Link}){
 const [group,set]=useState(link.group)
 return <div className="fw-pair"><label>Subject<select name="group" value={group} onChange={e=>set(e.target.value)}><option value="">General</option>{goal.subjects.map(s=><option key={s}>{s}</option>)}</select></label><label>Topic<select key={group} defaultValue={link.topic} name="topic"><option value="">Optional</option>{items.filter(x=>x.kind==='Topic'&&x.group===group).map(i=><option value={i.id} key={i.id}>{i.title}</option>)}</select></label></div>
}
function record(s:Session){
 const time=(ms:number)=>new Date(ms+330*minute).toISOString().slice(0,19).replace('T',' ')
 return {id:s.id,startIST:time(s.start),endIST:time(s.end),focusSeconds:total(s.spans)/1000,plannedMinutes:s.planned/minute,pauseSeconds:(s.end-s.start-total(s.spans))/1000,goal:s.track,subject:s.group,topic:s.topicName,task:s.title,status:complete(s)?'Completed':'Interrupted',notes:s.notes,source:s.mode+(s.edited?' · edited':'')}
}
export function download(rows:Session[],format:'csv'|'json'){
 const records=rows.map(record)
 if(!records.length)return
 const escape=(v:unknown)=>'"'+String(v).replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"'
 const data=format==='json'?JSON.stringify(records,null,2):[Object.keys(records[0]).join(','),...records.map(r=>Object.values(r).map(escape).join(','))].join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:format==='csv'?'text/csv':'application/json'}));a.download='Sopaan108-focus.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export function History(props:ReportProps&{small?:boolean}){
 const {plan,focus,small}=props,{rows}=details(props)
 const [q,search]=useState(''),[status,filter]=useState('All'),[day,set]=useState(''),[editing,edit]=useState(''),[selected,pick]=useState<Link>()
 const list=rows.filter(s=>(!day||dateOf(s.end,plan.studyZone)===day)&&(status==='All'||record(s).status===status)&&[s.title,s.group,s.topicName,s.notes,s.mode].join(' ').toLowerCase().includes(q.toLowerCase())).sort((a,b)=>b.end-a.end)
 return <section className="panel"><h2>{translate(focus.data.state.prefs)(small?'Recent sessions':'Session history')}</h2>
 {!small&&<div className="fw-line"><input value={q} aria-label="Find session" placeholder="Search sessions" onChange={e=>search(e.target.value)}/><input aria-label="End date" type="date" value={day} onChange={e=>set(e.target.value)}/><select aria-label="Session status" value={status} onChange={e=>filter(e.target.value)}><option>All</option><option>Completed</option><option>Interrupted</option></select><button className="btn" disabled={!list.length} onClick={()=>download(list,'csv')}>CSV</button><button className="btn" disabled={!list.length} onClick={()=>download(list,'json')}>JSON</button></div>}
 {!list.length&&<p>{rows.length?'No sessions match.':'Saved focus sessions will appear here.'}</p>}
 {list.slice(0,small?3:undefined).map(s=>{
 const r=record(s),actual=total(s.spans)
 return <div key={s.id} className="fw-record"><div className="fw-line"><b>{s.title}</b><strong>{duration(actual/minute)}</strong></div><small>{[s.group,s.topicName!==s.title?s.topicName:'',r.status,r.source].filter(Boolean).join(' · ')}</small><small>{r.startIST} – {r.endIST.slice(0,10)===r.startIST.slice(0,10)?r.endIST.slice(11):r.endIST} IST</small>
 {!small&&<><small>{s.planned?duration(s.planned/minute)+' planned':'Open ended'} · {duration(r.pauseSeconds/60)} paused</small><p>{s.notes}</p>
 {editing===s.id?<form className="fw-stack" onSubmit={e=>{
  e.preventDefault();const form=new FormData(e.currentTarget)
  void focus.send({type:'edit',session:s.id,prior:s.version,actual:Math.round(Number(form.get('seconds'))*1000),notes:String(form.get('notes')),link:selected});edit('')
 }}><Picker plan={plan} value={selected||linkOf(s)} onChange={pick}/><label>Trim active seconds from the end by lowering this total<input type="number" min=".001" step=".001" name="seconds" required max={actual/1000} defaultValue={actual/1000}/></label><label>Notes<textarea name="notes" maxLength={2000} defaultValue={s.notes}/></label><div className="fw-line"><button className="btn primary">Save changes</button><button type="button" onClick={()=>edit('')}>Cancel</button></div></form>:<div className="fw-line"><button className="link" onClick={()=>{edit(s.id);pick(undefined)}}>Edit</button><button onClick={()=>{if(confirm('Delete this session and remove its study time?'))void focus.send({type:'delete',session:s.id,prior:s.version})}}>Delete</button></div>}</>}
 </div>
 })}</section>
}
