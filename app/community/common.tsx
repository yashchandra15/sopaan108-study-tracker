'use client'
import {useState} from 'react'
import {Award,Camera,Flag,ShieldCheck} from 'lucide-react'
import {duration,type PreparationGoal} from '../model'
import {badges,quantity,cohortLabel,variants,type Change,type Person,type Row,type Snapshot} from './model'
export const time=(ms:number)=>duration(ms/60000)
export const when=(date:number|string)=>new Date(date).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})
export function Avatar({person}:{person:{name:string,photo:string}}){
 return <span aria-hidden className="sc-avatar" style={person.photo?{backgroundImage:'url("'+person.photo+'")'}:undefined}>{!person.photo&&person.name.trim().slice(0,2).toUpperCase()}</span>
}
export function Identity({person,online}:{person:Person,online?:boolean}){
 return <div className="sc-id"><Avatar person={person}/><div><strong>{person.name}</strong><small>@{person.handle}{online?' · Online':''}</small></div></div>
}
export function Photo({initial=''}:{initial?:string}){
 const [photo,set]=useState(initial),[error,fail]=useState('')
 return <div className="fw-line"><Avatar person={{name:'+',photo}}/><input type="hidden" name="photo" value={photo}/>
 <label className="sc-image"><Camera/> Choose image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
  const file=e.target.files?.[0];e.target.value=''
  if(!file)return
  try{
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>4000000)throw Error()
   const img=await createImageBitmap(file),side=Math.min(img.width,img.height)
   const canvas=document.createElement('canvas');canvas.width=canvas.height=88
   canvas.getContext('2d')!.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,88,88);img.close()
   set(canvas.toDataURL('image/jpeg',.72));fail('')
  }catch{fail('Choose a JPEG, PNG or WebP image up to 4 MB.')}
 }}/></label>{photo&&<button type="button" className="link" onClick={()=>set('')}>Remove photo</button>}{error&&<small role="alert">{error}</small>}</div>
}
export function ProfileEditor({data,goal,change,close,busy}:{data:Snapshot,goal:PreparationGoal,change:Change,close:()=>void,busy:boolean}){
 const me=data.profile,reg=data.entry,v=variants[goal.kind]
 return <form className="panel" onSubmit={async e=>{
  e.preventDefault()
  const f=new FormData(e.currentTarget)
  if(await change({op:'profile',handle:f.get('handle'),name:f.get('name'),photo:f.get('photo'),bio:f.get('bio'),variant:f.get('variant')||'',ranked:f.has('ranked'),discoverable:f.has('discoverable'),hours:f.has('hours'),online:f.has('online'),subject:f.has('subject'),friendsOnly:f.has('friendsOnly'),alerts:f.has('alerts')}))close()
 }}>
 <div className="fw-line"><h2>{reg?'Profile & privacy':'Join Sopaan Community'}</h2><ShieldCheck/></div>
 <p>{cohortLabel(goal)} · Your profile settings apply across goals. Rank Board participation is separate for each exam and off by default. You can use your planner without joining.</p>
 <Photo initial={me?.photo}/>
 <div className="fw-pair"><label>Username<input name="handle" readOnly={!!me} required minLength={3} maxLength={24} pattern="[a-zA-Z][a-zA-Z0-9_]{2,23}" defaultValue={me?.handle} placeholder="e.g. focused_learner"/><small>Permanent · 3–24 letters, digits or underscores. Start with a letter.</small></label>
 <label>Display name<input name="name" required maxLength={42} defaultValue={me?.display_name} placeholder="Use a name you’re comfortable sharing"/></label></div>
 {v&&<label>{v[0]}<input name="variant" readOnly={!!reg} required minLength={2} maxLength={42} defaultValue={reg?.variant||v[1]} placeholder={goal.kind==='banking'?'e.g. IBPS PO':'Exact exam and stream'}/><small>Use the same spelling as your circle. This selection stays with this goal and exam year.</small></label>}
 <label>About me<textarea name="bio" rows={2} defaultValue={me?.bio} maxLength={180}/></label>
 <div className="fw-pair">{([['discoverable','Make my profile searchable in my exam',me?.discoverable],['ranked','Join this exam’s Rank Board',reg?.ranked],['hours','Share timer hours, streaks and achievements',me?.share_hours],['online','Show online and focus status',me?.share_online],['subject','Show subject and task titles in rooms',me?.share_subject],['friendsOnly','Limit shared details to buddies and hide from search',me?.friends_only],['alerts','Show achievement notices in the app',me?.alerts]] as const).map(([key,label,on])=><label className="fw-check" key={key}><input type="checkbox" name={key} defaultChecked={!!on}/>{label}</label>)}</div>
 <p>Rankings need both participation and shared hours. Buddy-only visibility overrides search and hides you from the public exam board. Private profiles can participate with buddies and circle members. Your username and role are visible in circles you join. Task sharing requires online status. Leave private information out of shared fields.</p>
 <div className="fw-line">{reg&&<button type="button" className="btn" onClick={close}>Cancel</button>}<button disabled={busy} className="btn primary">{reg?'Save preferences':'Create community profile'}</button></div>
 </form>
}
export function Report({change,handle,circle}:{change:Change,handle?:string,circle?:string}){
 return <button className="link" onClick={()=>{const reason=prompt('Describe the issue for the Sopaan108 administrators. Leave out private information.');if(reason?.trim())void change({op:'report',reason:reason.slice(0,400),handle,circle})}}><Flag/>Report</button>
}
export function RecordCard({row,compare}:{row:Row,compare?:Row|null}){
 const awards=badges(row)
 return <div className="sc-facts"><Identity person={row} online={row.active}/>{row.bio&&<p>{row.bio}</p>}
 <div className="fw-values">{Object.entries({'Best day':time(row.record),'Longest streak':quantity(row.best,'day'),'This week':time(row.week),'This month':time(row.month),'All Pomodoros':row.pomodoros}).map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
 {compare&&!row.mine&&<p>Your week · {time(compare.week)} across {quantity(compare.weekDays,'day')}. Their week · {time(row.week)} across {quantity(row.weekDays,'day')}.</p>}
 <div className="sc-tags">{awards.map(label=><span key={label}><Award/>{label}</span>)}</div></div>
}
