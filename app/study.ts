import {shift,at,mistakeTags,legacyTargetDate,mockSummary,type Item} from './model'

export const examDefault=legacyTargetDate
export const intervals=[1,3,7,21]
export const suggested=(base:string)=>intervals.map(n=>shift(base,n))
export const diffDays=(date:string,today:string)=>(at(date).getTime()-at(today).getTime())/86400000

export function scorePercent(input:string){
 const m=input.trim().match(/^(\d+(?:\.\d+)?)\s*(?:%|\/\s*(\d+(?:\.\d+)?))?$/)
 if(!m)return null
 const earned=Number(m[1]),max=Number(m[2]??100)
 return max>0&&earned<=max?Math.round(earned/max*1000)/10:null
}
export function results(items:Item[]){
 const scores:{i:Item,pct:number}[]=[]
 const map=new Map<string,{name:string,counts:number[],total:number}>()
 for(const i of items){
  if(i.kind!=='Mock test'||!i.done)continue
  const pct=i.mockRows&&mockSummary(i.mockRows).valid?mockSummary(i.mockRows).score:scorePercent(i.score)
  if(pct!==null)scores.push({i,pct})
  for(const m of i.mistakes||[]){
   const name=m.subject.trim(), key=name.toLowerCase()
   const subject=map.get(key)??{name,counts:mistakeTags.map(()=>0),total:0}
   subject.counts[mistakeTags.indexOf(m.tag)]+=m.count
   subject.total+=m.count
   map.set(key,subject)
  }
 }
 scores.sort((a,b)=>a.i.done.localeCompare(b.i.done))
 return {scores,weak:[...map.values()].sort((a,b)=>b.total-a.total)}
}

export function reminders(items:Item[]){
 return items.flatMap(i=>{
  if(i.done)return []
  const planned=i.kind==='Revision'||i.kind==='Mock test'
  const dates=planned&&i.date?[i.date]:[]
  if(i.deadline&&!dates.includes(i.deadline))dates.push(i.deadline)
  return dates.map(date=>({i,date,label:planned&&date===i.date?i.kind:'Deadline'}))
 }).sort((a,b)=>a.date.localeCompare(b.date)||a.i.time.localeCompare(b.i.time))
}

export function calendar(events:ReturnType<typeof reminders>,today:string){
 const compact=(s:string)=>s.replaceAll('-','')
 const escape=(s:string)=>s.replaceAll('\\','\\\\').replace(/[\r\n]+/g,'\\n').replace(/[,;]/g,c=>'\\'+c)
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sopaan108//Study planner//EN','CALSCALE:GREGORIAN']
 const now=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
 for(const {i,date,label} of events.filter(r=>r.date>=today)){
  const local=new Date(date+'T'+(label!=='Deadline'&&i.time||'09:00')+':00+05:30')
  const start=local.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
  const title=escape(label+' · '+i.title)
  lines.push('BEGIN:VEVENT','UID:'+escape(i.id)+'-'+compact(date)+'@sopaan108','DTSTAMP:'+now,'DTSTART:'+start,'DURATION:PT15M','SUMMARY:'+title,'BEGIN:VALARM','TRIGGER:-PT15M','ACTION:DISPLAY','DESCRIPTION:'+title,'END:VALARM','END:VEVENT')
 }
 lines.push('END:VCALENDAR')
 return lines.map(s=>{
  let n=0,out=''
  for(const c of s){
   const bytes=new TextEncoder().encode(c).length
   if(n+bytes>74){out+='\r\n ';n=1}
   n+=bytes;out+=c
  }
  return out
 }).join('\r\n')+'\r\n'
}
