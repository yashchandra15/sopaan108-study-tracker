'use client'
import {useState} from 'react'
import {goalItems,selectedGoal,shift,fmt,errors,type ErrorCard,type UniversalPlan} from './model'
import type {Actions} from './focus/records'
import {intervals} from './study'
import {quantity} from './metrics'

const fields=['subject','topic','question','answer','correct','explanation','notes'] as const
const labels=['Subject','Topic','Question','Your answer','Correct answer','Explanation','Personal notes']
const empty=(today:string):ErrorCard=>({id:'',date:today,subject:'',topic:'',question:'',answer:'',correct:'',explanation:'',notes:'',category:errors[0],star:false,stage:0,understood:false})
export function Notebook({plan,today,save,saving}:{plan:UniversalPlan,today:string,save:Actions['savePlan'],saving:boolean}){
 const g=selectedGoal(plan),cards=g.notebook||[],items=goalItems(plan)
 const [draft,edit]=useState<ErrorCard>(),[query,search]=useState(''),[filter,set]=useState('All'),[retry,attempt]=useState(''),[limit,more]=useState(20)
 const due=(c:ErrorCard)=>c.understood?'':shift(c.date,intervals[c.stage])
 const pending=cards.filter(c=>due(c)&&due(c)<=today)
 const list=cards.filter(c=>(filter==='All'||filter===c.category||filter==='Bookmarked'&&c.star||filter==='Due'&&pending.includes(c)||filter==='Understood'&&c.understood)&&fields.some(k=>c[k].toLowerCase().includes(query.toLowerCase())))
 const sources=items.filter(i=>i.done&&i.done<=today&&(i.kind==='PYQ'||i.kind==='Mock test')).flatMap(i=>{
 const count=i.pyq?.incorrect??i.mockRows?.reduce((a,r)=>a+r.incorrect,0)??i.mistakes?.reduce((a,r)=>a+r.count,0)??0
 const left=count-cards.filter(c=>c.source===i.id).length
 return left>0?[{i,left}]:[]
 })
 function store(c:ErrorCard){
 const notebook=c.id?cards.map(x=>x.id===c.id?c:x):[{...c,id:crypto.randomUUID()},...cards]
 save({...plan,goals:plan.goals.map(x=>x.id===g.id?{...x,notebook}:x)},'Notebook saved',()=>{edit(undefined);attempt('')})
 }
 return <div className="companion">
 <section className="panel"><div className="flexline"><h2>{g.name} · {quantity(cards.length,'mistake')}</h2><button className="btn primary" onClick={()=>edit(empty(today))}>Add mistake</button></div>
 <p>{pending.length} due · {cards.filter(c=>c.understood).length} understood · Review after 1, 3, 7 and 21 days.</p>
 {errors.map(k=>{const n=cards.filter(c=>c.category===k).length;return n?<span key={k}>{k} · {n}　</span>:null})}
 {!!sources.length&&<details><summary>Review incorrect answers from {quantity(sources.length,'practice record')}</summary><p>Practice stores totals and mistake notes. Add the question and answer to retry it.</p>
 {sources.map(({i,left})=><button className="due-item flexline" key={i.id} onClick={()=>edit({...empty(i.done),date:i.done,source:i.id,subject:i.mistakes?.[0]?.subject||i.group,topic:i.title,notes:i.pyq?.mistakeNotes||i.notes})}>{i.title} · {left} left to record</button>)}</details>}
 </section>
 {draft&&<form className="panel pile" onSubmit={e=>{e.preventDefault();store(draft)}}>
 <div className="pairing">{fields.map((key,n)=><label key={key}>{labels[n]}<textarea required={['question','correct','subject'].includes(key)} maxLength={key==='subject'||key==='topic'?140:5000} value={draft[key]} onChange={e=>edit({...draft,[key]:e.target.value})}/></label>)}</div>
 <label>Category<select value={draft.category} onChange={e=>edit({...draft,category:e.target.value as ErrorCard['category']})}>{errors.map(k=><option key={k}>{k}</option>)}</select></label>
 <label>Date<input type="date" required max={today} value={draft.date} onChange={e=>edit({...draft,date:e.target.value})}/></label>
 <div className="flexline"><button type="submit" className="btn primary" disabled={saving}>Save mistake</button><button type="button" className="link" onClick={()=>edit(undefined)}>Cancel</button></div></form>}
 <section className="panel"><div className="flexline"><input type="search" aria-label="Search mistakes" placeholder="Search mistakes" value={query} onChange={e=>search(e.target.value)}/><select aria-label="Mistake filter" value={filter} onChange={e=>set(e.target.value)}>{['All','Bookmarked','Due','Understood',...errors].map(k=><option key={k}>{k}</option>)}</select></div>
 {!list.length&&<p>No matching mistakes yet.</p>}
 {list.slice(0,limit).map(c=><article className="backlog-item" key={c.id}><small>{fmt(c.date)} · {c.subject} · {c.topic} · {c.category}</small>
 <h3>{c.question}</h3><p>{c.understood?'Understood':'Review '+fmt(due(c))+(pending.includes(c)?' · Due':'')}</p>
 <div className="flexline"><button className="link" onClick={()=>attempt(retry===c.id?'':c.id)}>Retry question</button>
 <button className="link" aria-pressed={c.star} onClick={()=>store({...c,star:!c.star})}>{c.star?'★ Bookmarked':'☆ Bookmark'}</button>
 <button className="link" onClick={()=>edit(c)}>Edit</button>
 <button className="link" onClick={()=>store({...c,understood:!c.understood})}>{c.understood?'Review again':'Mark understood'}</button></div>
 {retry===c.id&&<><textarea aria-label="Retry answer" placeholder="Try again before revealing the answer"/>
 <details><summary>Compare answers</summary><p>Original · {c.answer}</p><p>Correct · {c.correct}</p><p>{c.explanation}</p><p>{c.notes}</p>
 <button className="btn" onClick={()=>store({...c,stage:Math.min(3,c.stage+1),understood:c.stage===3})}>Reviewed successfully</button></details></>}</article>)}
 {list.length>limit&&<button className="link" onClick={()=>more(limit+20)}>Show more</button>}</section></div>
}
