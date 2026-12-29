'use client'
import {useState} from 'react'
import {onboardingSchema,type PrimaryGoal} from './model'

export function readGoal(form:FormData){
 const kind=String(form.get('primaryGoal'))
 return onboardingSchema.safeParse({primaryGoal:kind==='custom'?{kind,name:String(form.get('customGoal')).trim()}:{kind},examDate:form.get('examDate')})
}
export function GoalFields({goal,date,settings=false}:{goal?:PrimaryGoal,date:string,settings?:boolean}){
 const [kind,setKind]=useState<PrimaryGoal['kind']>(goal?.kind??'gate')
 const [name,setName]=useState(goal?.kind==='custom'?goal.name:'')
 const [target,setTarget]=useState(date)
 const changed=settings&&(kind!==goal?.kind||target!==date||(kind==='custom'&&name.trim()!==(goal?.kind==='custom'?goal.name:'')))
 return <div className="goal-fields">
 <label>Preparation goal<select name="primaryGoal" value={kind} onChange={e=>setKind(e.target.value as PrimaryGoal['kind'])}><option value="gate">GATE</option><option value="placements">Placements</option><option value="coding">Coding practice</option><option value="custom">Another exam</option></select></label>
 {kind==='custom'&&<label>Exam name<input name="customGoal" value={name} onChange={e=>setName(e.target.value)} required maxLength={60} placeholder="e.g. CAT"/></label>}
 <label>Target date<input name="examDate" type="date" required value={target} onChange={e=>setTarget(e.target.value)}/></label>
 {!settings?<p className="muted">{kind==='custom'?'Start with an empty subject list and add your own topics.':'We’ll add editable suggested topics for your goal. You can still use the other preparation tracks.'}</p>:changed?<div className="goal-warning">
 <p>Changing your goal or date updates the countdown and default track. Your existing tasks, completion history, revisions, habits and photos will stay as they are.</p>
 {kind!=='custom'&&<label className="checklabel"><input type="checkbox" name="addTopics"/>Add missing suggested topics for the selected goal</label>}
 <label className="checklabel"><input type="checkbox" required name="confirmGoal"/>I understand the change</label>
 </div>:null}
 </div>
}
