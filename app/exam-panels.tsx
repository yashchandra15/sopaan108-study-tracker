'use client'
import {useState,type FormEvent} from 'react'
import {BookOpen,CalendarDays,ExternalLink,Plus,ClipboardList} from 'lucide-react'
import {examProgress,fmt,importExamTopics,missingExamTopics,updatePreparationGoal,examSettingsSchema,type UniversalPlan,type PreparationGoal} from './model'
import {firstPhase,phaseLabel,resourceUrl,examDateNote,type ExamCatalogEntry,type ExamResource,type ExamSettings} from './exams'
import {diffDays} from './study'

type Save=(data:UniversalPlan,message:string)=>void
type Props={exam:ExamCatalogEntry;plan:UniversalPlan;goal:PreparationGoal;today:string}
const pct=(n:number,d:number)=>d?Math.min(100,Math.round(100*n/d)):0
const hours=(minutes:number)=>Number((minutes/60).toFixed(2))
const label=(s:string)=>s.replace(/([a-z0-9])([A-Z])/g,'$1 $2').replaceAll(/[-_]/g,' ').replace(/^./,c=>c.toUpperCase())
function Meter({value,max}:{value:number;max:number}){return <div className="meter" role="progressbar" aria-label="Completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct(value,max)}><i className="bg0" style={{width:pct(value,max)+'%'}}/></div>}
function Countdown({name,date,today}:{name:string;date:string;today:string}){
 const days=diffDays(date,today)
 return <div className="exam-count c3"><CalendarDays/><div><strong>{name}</strong><small>{fmt(date,{day:'numeric',month:'short',year:'numeric'})}</small></div><b>{days>0?days+' days left':days===0?'Today':'Date passed'}</b></div>
}
export function ExamOverview({exam,plan,goal,today,open,topics}:Props&{open:()=>void;topics:()=>void}){
 const p=examProgress(plan,goal)!
 return <section className="panel exam-overview"><div className="between wrap"><h2>{exam.stream} · {goal.examSettings?.year??exam.cycle.label}</h2><button className="link" onClick={open}>Exam details & study plan <ExternalLink/></button></div>
 <div className="exam-countdowns">{Object.entries(p.settings.phaseDates).map(([phase,date])=><Countdown key={phase} name={phaseLabel(phase)} date={date} today={today}/>)}</div>
 <p className="muted exam-note">{examDateNote(exam,goal.examSettings?.year,goal.targetDate)} You can edit dates in Exam details.</p>
 <div className="exam-kpis"><button className="exam-kpi" onClick={topics}><small>Overall syllabus</small><strong>{p.percent}%</strong><span>{p.completed} of {p.total} selected syllabus topics</span><Meter value={p.completed} max={p.total}/></button><button className="exam-kpi" onClick={open}><small>Preparation plan</small><strong>{hours(p.actual)} / {p.targetHours}h</strong><span>{exam.studyPlan.totalHours} hour default · customizable</span><Meter value={p.actual} max={p.targetHours*60}/></button></div>
 </section>
}
function ResourceLink({r}:{r:ExamResource}){
 const url=resourceUrl(r)
 return <div className="exam-resource"><div><strong>{r.title}</strong><small>{[r.phases?.map(phaseLabel).join(' + '),r.sizeMB? r.sizeMB+' MB':'',r.pageCount?r.pageCount+' pages':''].filter(Boolean).join(' · ')}</small></div>{url&&<a className="btn" href={url} target="_blank" rel="noopener noreferrer">{r.fileUrl?'Open file':r.folderUrl?'Open folder':'Open resource'} <ExternalLink/></a>}</div>
}
export function ExamPYQs({exam}:{exam:ExamCatalogEntry}){
 const resources=exam.resources.filter(r=>r.year)
 if(!resources.length)return null
 return <section className="panel exam-section"><div className="between"><h2>Previous-year resources</h2><BookOpen/></div><p className="muted">{exam.tools?.pyqTracking?'Choose the year tab and CS paper/session on the official download page, including its answer key. No question text is copied.':'Choose a year and locate the matching PDF in its shared folder. Individual file URLs are included only where the dataset supplies them.'}</p>{resources.sort((a,b)=>(b.year??0)-(a.year??0)).map(r=><ResourceLink key={r.id} r={r}/>)}</section>
}
export function CutoffChart({exam}:{exam:ExamCatalogEntry}){
 const data=exam.cutoffHistory,phases=Object.keys(data.maxMarks)
 const cats=Array.from(new Set(data.records.flatMap(r=>phases.flatMap(p=>Object.keys((r[p]??{}) as Record<string,number>)))))
 const [phase,setPhase]=useState(phases[0]??''),[category,setCategory]=useState(cats.includes('UR')?'UR':cats[0]??'')
 const max=data.maxMarks[phase]??100
 const rows=data.records.map(r=>({year:r.year,value:(r[phase] as Record<string,number>|undefined)?.[category]})).sort((a,b)=>a.year-b.year)
 if(!rows.length)return null
 return <section className="panel exam-section"><div className="between wrap"><h2>Historical cutoffs</h2><span className="muted">{exam.stream}</span></div><div className="exam-filters"><label>Exam phase<select value={phase} onChange={e=>setPhase(e.target.value)}>{phases.map(p=><option key={p} value={p}>{phaseLabel(p)}</option>)}</select></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{cats.map(c=><option key={c}>{c}</option>)}</select></label></div>
 <div className="exam-cutoff-chart" role="group" aria-label={phaseLabel(phase)+' '+category+' historical cutoff scores out of '+max}>{rows.map(r=><div className="cutoff-row" key={r.year}><b>{r.year}</b><div className="cutoff-track"><i style={{width:pct(r.value??0,max)+'%'}}/></div><strong>{r.value??'—'}</strong></div>)}</div><div className="between"><small className="muted">0</small><small className="muted">Maximum {max} marks</small></div><p className="muted exam-note">{data.note} Reported values are not independently verified.</p>
 <details><summary>View all category scores for {phaseLabel(phase)}</summary><div className="exam-table-wrap"><table><thead><tr><th>Year</th>{cats.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{data.records.map(r=><tr key={r.year}><th>{r.year}</th>{cats.map(c=><td key={c}>{(r[phase] as Record<string,number>|undefined)?.[c]??'—'}</td>)}</tr>)}</tbody></table></div></details></section>
}
function FactList({values}:{values:Record<string,unknown>}){
 return <dl className="exam-facts">{Object.entries(values).map(([k,v])=><div key={k}><dt>{label(k)}</dt><dd>{v===null?'Not specified':typeof v==='boolean'?(v?'Yes':'No'):Array.isArray(v)?v.every(x=>typeof x!=='object')?v.join(', '):v.map((x,i)=><div key={i}>{typeof x==='object'&&x!==null?<FactList values={x as Record<string,unknown>}/>:String(x)}</div>):typeof v==='object'?<FactList values={v as Record<string,unknown>}/>:String(v)}</dd></div>)}</dl>
}
function StudyPlan({exam,plan,goal,saving,save}:{exam:ExamCatalogEntry;plan:UniversalPlan;goal:PreparationGoal;saving:boolean;save:Save}){
 const progress=examProgress(plan,goal)!
 const [draft,setDraft]=useState<ExamSettings>(progress.settings),[error,setError]=useState('')
 const total=progress.subjectRows.reduce((n,r)=>n+(draft.subjectHours[r.subject.id]??0),draft.revisionHours)
 function submit(e:FormEvent){
  e.preventDefault()
  const checked=examSettingsSchema.safeParse(draft)
  if(!checked.success||!total){setError('Enter valid dates and a positive study-hour target.');return}
  const phase=firstPhase(exam)
  setError('')
  save(updatePreparationGoal(plan,goal.id,{...goal,targetDate:phase?checked.data.phaseDates[phase]:goal.targetDate,examSettings:checked.data}),'Study plan updated')
 }
 return <section className="panel exam-section"><div className="between wrap"><h2>{exam.studyPlan.totalHours}-hour preparation plan</h2><strong>{total}h target</strong></div><p className="muted">{exam.studyPlan.note} Use “Log session” to record actual time; checking imported topics does not automatically log study time.</p>
 <form className="exam-plan-form" onSubmit={submit}><fieldset disabled={saving}>
 <h3>Phase dates</h3><div className="exam-form-grid">{Object.entries(draft.phaseDates).map(([phase,date])=><label key={phase}>{phaseLabel(phase)} date<input type="date" required value={date} onChange={e=>setDraft(v=>({...v,phaseDates:{...v.phaseDates,[phase]:e.target.value}}))}/></label>)}</div>
 <h3>Subject hour targets</h3>
 {progress.subjectRows.map(r=><div className="exam-hour-row" key={r.subject.id}><div><b>{r.subject.name}</b><small>{hours(r.actual)}h logged · {r.completed}/{r.total} syllabus topics</small><Meter value={r.actual} max={(draft.subjectHours[r.subject.id]??0)*60}/></div><label>Hours<input type="number" aria-label={r.subject.name+' target hours'} min="0" max="10000" step=".5" required value={draft.subjectHours[r.subject.id]??0} onChange={e=>setDraft(v=>({...v,subjectHours:{...v.subjectHours,[r.subject.id]:Number(e.target.value)}}))}/></label></div>)}
 <div className="exam-hour-row"><div><b>Revision & mocks</b><small>{hours(progress.revisionActual)}h logged</small><Meter value={progress.revisionActual} max={draft.revisionHours*60}/></div><label>Hours<input type="number" min="0" max="10000" step=".5" aria-label="Revision and mock target hours" required value={draft.revisionHours} onChange={e=>setDraft(v=>({...v,revisionHours:Number(e.target.value)}))}/></label></div>
 <div className="between wrap"><span className="muted">{hours(progress.actual)}h total logged · {total}h planned</span><button className="btn primary" type="submit" disabled={saving}>Save preparation plan</button></div>{error&&<p className="err" role="alert">{error}</p>}
 </fieldset></form>
 <p className="muted exam-note">Suggested: {exam.studyPlan.suggestedFullMocks} full mocks after {exam.studyPlan.fullMockStartCompletionPct}% syllabus completion. Revision intervals: {exam.studyPlan.revisionIntervalsDays.map(d=>d?d+' days':'same day').join(', ')}.</p>
 </section>
}
export function ExamDetails({exam,plan,goal,today,saving,save,topics,pyqs}:Props&{saving:boolean;save:Save;topics:()=>void;pyqs:()=>void}){
 const progress=examProgress(plan,goal)!,missing=missingExamTopics(goal,plan.items)
 return <div className="exam-detail-stack">
 <section className="panel exam-section"><div className="between wrap"><h2>{exam.name} · {exam.stream}</h2><span className="tag c3">{goal.examSettings?.year??exam.cycle.label}</span></div><p>{exam.organization} · {exam.post}</p><div className="exam-countdowns">{Object.entries(progress.settings.phaseDates).map(([phase,date])=><Countdown key={phase} name={phaseLabel(phase)} date={date} today={today}/>)}</div><p className="muted exam-note">{exam.tools?.yearSelection?examDateNote(exam,goal.examSettings?.year,goal.targetDate):'Reported dates; verify the official notification.'} This curriculum is for {exam.stream} only.</p>
 <div className="between wrap"><b>{progress.completed} / {progress.total} syllabus topics · {progress.percent}%</b><button className="link" onClick={topics}>Open syllabus <ClipboardList/></button></div><Meter value={progress.completed} max={progress.total}/>
 {missing.length>0&&<button className="btn" disabled={saving} onClick={()=>save(importExamTopics(plan,goal.id),missing.length+' syllabus topics imported')}><Plus/>Restore {missing.length} missing template topics</button>}
 <details><summary>{exam.tools?.yearSelection?'Exam cycle and eligibility':'Recruitment cycle, vacancies and eligibility'}</summary><FactList values={{...exam.cycle,status:label(exam.cycle.status)}}/><h3>Eligibility</h3><FactList values={exam.eligibility}/></details>
 <details><summary>Exam pattern and marks</summary><FactList values={exam.phases}/>{exam.tools?.priorityTopics?<><p className="muted">Official: 15 GA + 13 combined mathematics + 72 core CS. Ranges below are estimates from GeeksforGeeks, not official quotas.</p><div className="exam-table-wrap"><table><thead><tr><th>Subject</th><th>Marks guidance</th></tr></thead><tbody>{exam.subjects.map(s=><tr key={s.id}><th>{s.name}</th><td>{s.weightage?.official?'15 fixed':s.weightage?s.weightage.min+'–'+s.weightage.max+(s.weightage.group==='mathematics'?' combined':''):'—'}</td></tr>)}</tbody></table></div></>:<div className="exam-table-wrap"><table><thead><tr><th>Subject</th><th>Section</th><th>Prelims questions</th><th>Prelims marks</th></tr></thead><tbody>{exam.subjects.map(s=><tr key={s.id}><th>{s.name}</th><td>{label(s.section)}</td><td>{s.prelimsQuestions??'—'}</td><td>{s.prelimsMarks??'—'}</td></tr>)}</tbody></table></div>}</details>
 </section>
 <StudyPlan key={goal.id+JSON.stringify(progress.settings)} exam={exam} plan={plan} goal={goal} saving={saving} save={save}/>
 <CutoffChart key={exam.id} exam={exam}/>
 <section className="panel exam-section"><div className="between wrap"><h2>Study resources</h2><button className="link" onClick={pyqs}>PYQs {exam.resources.filter(x=>x.year).length? '· '+exam.resources.filter(x=>x.year).length+' years':''}</button></div>
 {exam.resources.filter(r=>!r.year).map(r=><ResourceLink key={r.id} r={r}/>)}
 {Object.entries(exam.studyResources).map(([id,values])=><details key={id}><summary>{exam.subjects.find(s=>s.id===id)?.name??id}</summary><ul>{values.map(v=><li key={v}>{v}</li>)}</ul></details>)}</section>
 {!!exam.historicalAnalysis.length&&<section className="panel exam-section"><h2>Historical topic analysis</h2><p className="muted">Reported historical question breakdowns, not future exam predictions.</p>{exam.historicalAnalysis.map(a=><details key={a.year+a.phase+a.subject}><summary>{a.year} · {phaseLabel(a.phase)} · {exam.subjects.find(s=>s.id===a.subject)?.name??a.subject}</summary><div className="exam-table-wrap"><table><thead><tr><th>Topic</th><th>Questions</th></tr></thead><tbody>{Object.entries(a.questions).sort((a,b)=>b[1]-a[1]).map(([name,n])=><tr key={name}><th>{name}</th><td>{n}</td></tr>)}</tbody></table></div></details>)}</section>}
 <section className="panel exam-section"><h2>Source notes</h2><ul>{exam.career.roleSummary.map(r=><li key={r}>{r}</li>)}</ul><p className="muted">{exam.career.salaryNote}</p><p className="muted">Dataset reviewed {fmt(exam.lastReviewed,{day:'numeric',month:'short',year:'numeric'})}. {exam.sourceNotes.join(' ')}</p><div className="exam-source-links">{Object.entries(exam.sources).map(([k,url])=><a key={k} className="link" href={url} target="_blank" rel="noopener noreferrer">{label(k)} <ExternalLink/></a>)}</div></section>
 </div>
}
