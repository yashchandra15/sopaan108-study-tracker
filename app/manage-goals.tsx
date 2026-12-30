'use client'
import {examFor} from './exams'
import {useState} from 'react'
import {GoalFields} from './goal-fields'
import {upgradeGateGoal,addPreparationGoal,archivePreparationGoal,goalDraftSchema,newGoalDraft,selectPreparationGoal,updatePreparationGoal,type UniversalPlan,type GoalDraft} from './model'
import {Plus,Archive,Check,Pencil} from 'lucide-react'
export function ManageGoals({plan,today,saving,save}:{plan:UniversalPlan,today:string,saving:boolean,save:(plan:UniversalPlan,message:string)=>void}){
 const [editing,setEditing]=useState<number|'new'|null>(null),[draft,setDraft]=useState<GoalDraft>(newGoalDraft('custom')),[error,setError]=useState(''),[confirm,setConfirm]=useState(false)
 const edit=(id:number|'new')=>{const g=plan.goals.find(g=>g.id===id);setEditing(id);setDraft(g?{kind:g.kind,name:g.name,targetDate:g.targetDate,dailyHours:g.dailyHours,subjects:[...g.subjects],examSettings:g.examSettings}:newGoalDraft('custom'));setError('');setConfirm(false)}
 function submit(){
  const checked=goalDraftSchema.safeParse(draft)
  if(!checked.success){setError('Enter a valid name, date, daily target and unique subjects.');return}
  if(editing===null)return
  if(editing==='new'&&plan.goals.length>=100){setError('Goal limit reached. Edit or restore an existing goal.');return}
  if(editing!=='new'&&plan.goals.find(g=>g.id===editing)?.kind!==checked.data.kind&&(examFor(checked.data.kind)||examFor(plan.goals.find(g=>g.id===editing)!.kind))){setError('Add the new exam as a separate preparation goal instead. This preserves your existing syllabus and progress.');return}
  if(editing!=='new'&&!confirm){setError('Confirm the changes to your goal.');return}
  save(editing==='new'?addPreparationGoal(plan,checked.data,today):updatePreparationGoal(plan,editing,checked.data),editing==='new'?'Goal added':'Goal updated')
 }
 return <div className="manage-goals">
 <p className="muted">Switch goals to see their subjects, timetable and progress. Archiving hides a goal but preserves its tasks, habits and history.</p>
 {plan.goals.map(g=><section className="goal-editor" key={g.id}><div className="between wrap"><strong>{g.name}</strong><small className="muted">{g.archived?'Archived':g.id===plan.activeGoalId?'Active':'Available'}</small></div><small>{g.subjects.length} subjects · {g.dailyHours}h/day · {g.targetDate}</small><div className="goal-actions">
 <button type="button" className="btn" disabled={saving} onClick={()=>edit(g.id)}><Pencil/> Edit</button>{g.kind==='gate'&&<button type="button" className="btn" disabled={saving} onClick={()=>{if(window.confirm('Upgrade this goal to the complete GATE CSE reference syllabus? Existing topics, progress, notes, habits and timetable will remain saved.'))save(upgradeGateGoal(plan,g.id),'GATE CSE syllabus upgraded')}}>Upgrade to GATE CSE</button>}
 {g.archived?<button type="button" className="btn" disabled={saving} onClick={()=>save(archivePreparationGoal(plan,g.id,false),'Goal restored')}>Restore</button>:<><button type="button" className="btn" disabled={saving||g.id===plan.activeGoalId} onClick={()=>save(selectPreparationGoal(plan,g.id),'Goal switched')}><Check/> Open</button><button type="button" className="btn" disabled={saving||plan.goals.filter(v=>!v.archived).length===1} onClick={()=>{if(window.confirm('Archive '+g.name+'? Its study history and photos will remain saved.'))save(archivePreparationGoal(plan,g.id,true),'Goal archived')}}><Archive/> Archive</button></>}
 </div></section>)}
 {editing!==null?<section className="goal-editor"><h3>{editing==='new'?'Add preparation goal':'Edit preparation goal'}</h3><GoalFields draft={draft} change={setDraft} allowKind={editing==='new'||!examFor(plan.goals.find(g=>g.id===editing)?.kind??'')} retainSubjects={editing!=='new'}/>
 {editing!=='new'&&<div className="goal-warning"><p>Removed subjects are no longer shown on the dashboard, but existing tasks and history stay available under All topics. The countdown and daily target will update. Existing habit targets and check-ins will stay unchanged. Changing the goal type preserves existing subjects; choose a template only if you want to add those subjects.</p><label className="checklabel"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>I understand the changes.</label></div>}
 {error&&<p className="err" role="alert">{error}</p>}
 <div className="goal-actions"><button type="button" className="btn" disabled={saving} onClick={()=>setEditing(null)}>Cancel</button><button type="button" className="btn primary" disabled={saving} onClick={submit}>{saving?'Saving…':'Save goal'}</button></div></section>:<button type="button" className="btn primary" disabled={saving||plan.goals.length>=100} onClick={()=>edit('new')}><Plus/>Add another goal</button>}
 </div>
}
