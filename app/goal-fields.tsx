'use client'
import {useState} from 'react'
import {examFor,defaultExamSettings,examDateNote} from './exams'
import {Plus,X} from 'lucide-react'
import {goalKinds,goalNames,goalTemplates,newGoalDraft,type GoalDraft,type GoalKind} from './model'

export function GoalFields({draft,change,allowKind=true,retainSubjects=false,onKindChange}:{draft:GoalDraft,change:(draft:GoalDraft)=>void,allowKind?:boolean,retainSubjects?:boolean,onKindChange?:(kind:GoalKind)=>void}){
 const [subject,setSubject]=useState('')
 const [message,setMessage]=useState('')
 const patch=(p:Partial<GoalDraft>)=>change({...draft,...p})
 const add=()=>{
  const value=subject.trim()
  if(!value)return
  if(draft.subjects.some(s=>s.toLowerCase()===value.toLowerCase())){setMessage('This subject is already selected.');return}
  if(draft.subjects.length>=1000){setMessage('You can add up to 1000 subjects per goal.');return}
  patch({subjects:[...draft.subjects,value]});setSubject('');setMessage('')
 }
 const suggestions=goalTemplates[draft.kind],exam=examFor(draft.kind)
 const mergeTemplate=(list:string[])=>[...draft.subjects,...list.filter(s=>!draft.subjects.some(v=>v.toLowerCase()===s.toLowerCase()))].slice(0,1000)
 return <div className="goal-fields">
 {allowKind&&<label>Exam type<select value={draft.kind} onChange={e=>{const kind=e.target.value as GoalKind;if(onKindChange){onKindChange(kind);setSubject('');setMessage('');return}const next=newGoalDraft(kind);change({...next,targetDate:next.targetDate||draft.targetDate,dailyHours:draft.dailyHours,...(retainSubjects?{subjects:draft.subjects,name:draft.name}: {})});setMessage('')}}>{goalKinds.map(k=><option key={k} value={k}>{k==='gate'?'GATE (basic / custom paper)':goalNames[k]}</option>)}</select></label>}
 {exam?.tools?.yearSelection&&<><label>Target exam year<input type="number" min="2027" max="2200" step="1" required value={draft.examSettings?.year??2027} onChange={e=>{const year=Number(e.target.value),dates=exam.cycles?.[String(year)]?.dates??[];patch({name:exam.name+' '+year,targetDate:dates[0]??'',examSettings:{...defaultExamSettings(exam),...draft.examSettings,phaseDates:dates[0]?{exam:dates[0]}:{},year}})}}/></label>{(exam.cycles?.[String(draft.examSettings?.year??2027)]?.dates??[]).length>0&&<label>Official tentative session<select value={exam.cycles?.[String(draft.examSettings?.year??2027)]?.dates.includes(draft.targetDate)?draft.targetDate:''} onChange={e=>patch({targetDate:e.target.value})}><option value="">Manual date</option>{exam.cycles?.[String(draft.examSettings?.year??2027)]?.dates.map(d=><option key={d} value={d}>{d} {d.endsWith('06')?'(CS1 / CS2)':'(CS3)'}</option>)}</select></label>}</>}
 <label>Goal display name<input value={draft.name} onChange={e=>patch({name:e.target.value})} required maxLength={60} placeholder="e.g. History entrance exam"/><small className="muted">Custom label only. The exam type above determines your syllabus and resources.</small></label>
 <div className="pair goal-pair"><label>{exam?"First exam phase / target date":"Target date"}<input type="date" required value={draft.targetDate} onChange={e=>patch({targetDate:e.target.value})}/></label><label>Daily study target (hours)<input type="number" required min=".5" max="24" step=".5" value={draft.dailyHours||''} onChange={e=>patch({dailyHours:Number(e.target.value)})}/></label></div>
 {draft.dailyHours>16&&<p role="status">Your personal goal keeps all recorded time. Competitive rankings and targets count up to 16 hours per day. Leave time for sleep and breaks.</p>}
 {exam&&<p className="muted">{exam.stream} · {exam.subjects.reduce((n,s)=>n+s.topics.length,0)} syllabus topics in the complete template. {examDateNote(exam,draft.examSettings?.year,draft.targetDate)} All selected subjects are imported automatically.</p>}
 <div className="goal-subjects"><div className="between wrap"><strong>Selected subjects / categories</strong>{suggestions.length>0&&<button type="button" className="link" onClick={()=>patch({subjects:mergeTemplate(suggestions)})}>Use recommended template</button>}</div>
 {draft.kind==='gate'&&<small className="muted">Suggested template is for GATE CSE. Edit it for your own paper.</small>}
 {draft.kind==='custom'&&<label>Optional recommended template<select value="" onChange={e=>{const k=e.target.value as GoalKind;if(k)patch({subjects:mergeTemplate(goalTemplates[k])})}}><option value="">Start empty / choose template</option>{goalKinds.filter(k=>goalTemplates[k].length>0).map(k=><option key={k} value={k}>{k==='gate'?'GATE (basic / custom paper)':goalNames[k]}</option>)}</select></label>}
 <div className="subject-chips">{draft.subjects.map(s=><span key={s}>{s}<button type="button" aria-label={'Remove subject '+s} onClick={()=>patch({subjects:draft.subjects.filter(v=>v!==s)})}><X/></button></span>)}</div>
 {!draft.subjects.length&&<p className="muted">Start with no subjects, or add your own below.</p>}
 <div className="subject-add"><input aria-label="New subject or category" maxLength={85} value={subject} placeholder="Subject or preparation category" onChange={e=>setSubject(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();add()}}}/><button type="button" className="btn" onClick={add}><Plus/> Add</button></div>
 {message&&<small role="status">{message}</small>}
 </div></div>
}
