'use client'
import {useEffect,useRef,useState} from 'react'
import {GoalFields} from './goal-fields'
import {upgradeGateGoal,addPreparationGoal,archivePreparationGoal,draftForExamChange,goalDraftSchema,goalNames,newGoalDraft,selectPreparationGoal,updatePreparationGoal,type UniversalPlan,type GoalDraft,type GoalKind} from './model'
import {Plus,Archive,Check,Pencil,ArrowRightLeft} from 'lucide-react'
export function ManageGoals({plan,today,saving,save}:{plan:UniversalPlan,today:string,saving:boolean,save:(plan:UniversalPlan,message:string)=>void}){
 const [editing,setEditing]=useState<number|'new'|null>(null),[draft,setDraft]=useState<GoalDraft>(newGoalDraft('custom')),[error,setError]=useState(''),[confirm,setConfirm]=useState(false),[switchFrom,setSwitchFrom]=useState<number|null>(null)
 const editor=useRef<HTMLElement>(null)
 const source=plan.goals.find(g=>g.id===switchFrom)
 const existing=editing==='new'&&draft.kind!=='custom'?plan.goals.filter(g=>g.kind===draft.kind):[]
 useEffect(()=>{if(editing!==null)editor.current?.scrollIntoView({block:'start',behavior:'instant'})},[editing])
 const edit=(id:number|'new')=>{const g=plan.goals.find(g=>g.id===id);setEditing(id);setDraft(g?{kind:g.kind,name:g.name,targetDate:g.targetDate,dailyHours:g.dailyHours,subjects:[...g.subjects],examSettings:g.examSettings}:newGoalDraft('custom'));setError('');setConfirm(false);setSwitchFrom(null)}
 function changeExam(kind:GoalKind){
  if(kind===draft.kind)return
  // A different exam must have its own track and catalog. Do not overwrite the old goal or its progress.
  if(editing!==null&&editing!=='new')setSwitchFrom(editing)
  setDraft(draftForExamChange(draft,kind));setEditing('new');setConfirm(false);setError('')
 }
 function submit(){
  const checked=goalDraftSchema.safeParse(draft)
  if(!checked.success){setError('Enter a valid name, date, daily target and unique subjects.');return}
  if(editing===null)return
  if(editing==='new'&&plan.goals.length>=100){setError('Goal limit reached. Open or restore an existing goal.');return}
  if(editing!=='new'&&plan.goals.find(g=>g.id===editing)?.kind!==checked.data.kind){setError('Choose a different exam from the Exam type menu to keep your existing progress.');return}
  if(editing!=='new'&&!confirm){setError('Confirm the changes to your goal.');return}
  save(editing==='new'?addPreparationGoal(plan,checked.data,today):updatePreparationGoal(plan,editing,checked.data),editing==='new'?'New goal opened · previous progress preserved':'Goal updated')
 }
 function open(id:number){
  const next=plan.goals.find(g=>g.id===id)?.archived?archivePreparationGoal(plan,id,false):plan
  save(selectPreparationGoal(next,id),'Goal opened')
 }
 return <div className="manage-goals">
 <p className="muted">Select an exam type to load its syllabus, or open a saved goal. Changing a display name does not change your exam. Archiving preserves all study history.</p>
 {editing!==null&&<section className="goal-editor" ref={editor}><h3>{source?'Change preparation exam':editing==='new'?'Add preparation goal':'Edit preparation goal'}</h3>
 {source&&<div className="goal-warning" role="status"><strong>{source.name} will be kept</strong><p>Saving creates a separate goal with the new exam&apos;s syllabus and opens it. All previous subjects, study sessions, habits and progress remain available.</p></div>}
 <GoalFields draft={draft} change={setDraft} onKindChange={changeExam}/>
 {!!existing.length&&<div className="goal-warning"><strong>Already have this exam?</strong><p>Open an existing goal to continue your progress, or create another for a different attempt.</p>{existing.map(g=><button key={g.id} type="button" className="btn" disabled={saving} onClick={()=>open(g.id)}>{g.archived?'Restore & open':'Open'} {g.name}</button>)}</div>}
 {editing!=='new'&&<div className="goal-warning"><p>Removed subjects are no longer shown on the dashboard, but existing tasks and history stay available under All topics. The countdown and daily target will update. Existing habit targets and check-ins will stay unchanged.</p><label className="checklabel"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>I understand the changes.</label></div>}
 {error&&<p className="err" role="alert">{error}</p>}
 <div className="goal-actions"><button type="button" className="btn" disabled={saving} onClick={()=>{setEditing(null);setSwitchFrom(null);setError('')}}>Cancel</button><button type="button" className="btn primary" disabled={saving} onClick={submit}>{saving?'Saving…':editing==='new'?'Save & open exam':'Save goal'}</button></div></section>}
 {plan.goals.map(g=><section className="goal-editor" key={g.id}><div className="between wrap"><strong>{g.name}</strong><small className="muted">{g.archived?'Archived':g.id===plan.activeGoalId?'Active':'Available'}</small></div><small className="muted">Exam type: {g.kind==='gate'?'GATE (basic / custom paper)':goalNames[g.kind]}</small><small>{g.subjects.length} subjects · {g.dailyHours}h/day · {g.targetDate}</small><div className="goal-actions">
 <button type="button" className="btn" disabled={saving} onClick={()=>edit(g.id)}><Pencil/> Edit</button>{g.kind==='gate'&&<button type="button" className="btn" disabled={saving} onClick={()=>{if(window.confirm('Upgrade this goal to the complete GATE CSE reference syllabus? Existing topics, progress, notes, habits and timetable will remain saved.'))save(upgradeGateGoal(plan,g.id),'GATE CSE syllabus upgraded')}}>Upgrade to GATE CSE</button>}
 {g.archived?<button type="button" className="btn" disabled={saving} onClick={()=>save(archivePreparationGoal(plan,g.id,false),'Goal restored')}>Restore</button>:<><button type="button" className="btn" disabled={saving||g.id===plan.activeGoalId} onClick={()=>open(g.id)}><Check/> Open</button><button type="button" className="btn" disabled={saving||plan.goals.filter(v=>!v.archived).length===1} onClick={()=>{if(window.confirm('Archive '+g.name+'? Its study history and photos will remain saved.'))save(archivePreparationGoal(plan,g.id,true),'Goal archived')}}><Archive/> Archive</button></>}
 </div></section>)}
 {editing===null&&<div className="goal-actions"><button type="button" className="btn primary" disabled={saving||plan.goals.length>=100} onClick={()=>edit('new')}><Plus/> Add another exam</button><button type="button" className="btn" disabled={saving} onClick={()=>edit(plan.activeGoalId)}><ArrowRightLeft/> Change current exam</button></div>}
 </div>
}
