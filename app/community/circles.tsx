'use client'
import {useState} from 'react'
import {Copy,Lock,Globe2} from 'lucide-react'
import {Avatar,Identity,Photo,Report,time,when} from './common'
import {Activity,InviteBuddy,RankTable} from './board'
import {Meter} from '../focus/stats'
import {quantity,type Circle,type Context,type Person,type Room} from './model'

function Editor({ctx,circle}:{ctx:Context,circle?:Circle}){
 return <details className="sc-fold"><summary>{circle?'Edit circle & weekly target':'Create a Study Circle'}</summary>
 <form className="fw-stack" onSubmit={async e=>{
  e.preventDefault()
  const form=e.currentTarget,f=new FormData(form)
  if(await ctx.change({op:circle?'update':'create',circle:circle?.id,name:f.get('name'),description:f.get('description'),photo:f.get('photo'),private:f.get('private')==='private',hours:Number(f.get('hours'))})){
   form.reset();form.closest('details')?.removeAttribute('open')
  }
 }}>
 <Photo initial={circle?.photo}/>
 <label>Circle name<input required name="name" maxLength={52} defaultValue={circle?.name}/></label>
 <label>Description<textarea name="description" maxLength={260} defaultValue={circle?.description}/></label>
 <div className="fw-pair"><label>Access<select name="private" defaultValue={circle&&!circle.private?'public':'private'}><option value="private">Private · by invitation</option><option value="public">Public · anyone in this exam</option></select></label>
 <label>Weekly group hours<input name="hours" type="number" min={1} max={10000} required defaultValue={circle?.hours||10}/></label></div>
 <button className="btn primary" disabled={ctx.busy}>{circle?'Save circle':'Create circle'}</button>
 </form></details>
}
export function Search({query,update,students=false}:{query:string,update:(q:string)=>void,students?:boolean}){
 return <form className="fw-line" onSubmit={e=>{e.preventDefault();update(String(new FormData(e.currentTarget).get('query')).trim())}}>
 <input id={students?'buddy-search':undefined} name="query" placeholder={students?'Username or display name':'Search public circles'} aria-label={students?'Search students':'Find a circle'} maxLength={60} defaultValue={query}/>
 <button className="btn">Search</button>{query&&<button type="reset" className="link" onClick={()=>update('')}>Clear</button>}</form>
}
function Invitation({ctx,c}:{ctx:Context,c:Circle}){
 const [message,set]=useState(''),code=ctx.data.room?.code
 if(!code)return <button className="btn" onClick={()=>ctx.change({op:'rotate',circle:c.id})}>Issue a new code</button>
 return <div className="fw-stack"><div className="fw-line"><b>{code}</b><button className="btn" onClick={async()=>{
 const url=location.origin+'/join#'+code
 try{await navigator.clipboard.writeText(url);set('Invitation link copied.')}catch{set(url)}
 }}><Copy/> Copy invite link</button>
 <button className="link" onClick={()=>{if(confirm('Replace the code and invalidate old links?'))void ctx.change({op:'rotate',circle:c.id})}}>Rotate code</button></div>
 <small>{message||'Links and codes expire in 30 days. Share only with intended members.'}</small></div>
}
// An admin can be the only visible member without being the only member.
// Use the server count for that decision and offer only visible successors.
export function leaveOptions(circle:Circle,room:Room){
 const others=room.members.filter(m=>!m.mine)
 if(room.role!=='admin'||others.some(m=>m.role==='admin'))return {action:'leave' as const}
 if(circle.members===1)return {action:'delete' as const}
 return {action:'transfer' as const,choices:others.filter(m=>m.role==='member'||m.role==='moderator')}
}
function LeaveCircle({ctx,c}:{ctx:Context,c:Circle}){
 const [open,setOpen]=useState(false)
 const options=leaveOptions(c,ctx.data.room!)
 if(!open)return <button disabled={ctx.busy} className="link" onClick={()=>setOpen(true)}>Leave circle</button>
 const cancel=<button type="button" className="btn" disabled={ctx.busy} onClick={()=>setOpen(false)}>Cancel</button>
 if(options.action==='transfer')return <form key="transfer" className="sc-tile" onSubmit={async e=>{
  e.preventDefault()
  const handle=String(new FormData(e.currentTarget).get('successor')||'')
  if(!options.choices.some(m=>m.handle===handle))return
  if(!confirm('Make @'+handle+' the admin of '+c.name+'? You will become a member and can then leave.'))return
  if(await ctx.change({op:'transfer',circle:c.id,handle}))setOpen(false)
 }}>
  <b>You’re the only admin of {c.name}.</b>
  {options.choices.length?<><p>Transfer administration first. Once the new admin is confirmed, choose Leave circle again to leave as a member.</p>
   <label>New admin<select required name="successor" defaultValue="">
    <option disabled value="">Choose a member</option>
    {options.choices.map(m=><option key={m.handle} value={m.handle}>@{m.handle} · {m.role}</option>)}
   </select></label>
   <div className="fw-line">{cancel}<button disabled={ctx.busy} className="btn primary">Transfer admin</button></div></>:
  <><p>There are other members, but no eligible successor is visible. Refresh the circle or invite another member before leaving.</p>{cancel}</>}
 </form>
 const solo=options.action==='delete'
 return <div className="sc-tile" role="group" aria-label="Confirm leaving circle" key={options.action}>
  <b>{solo?'Delete '+c.name+'?':'Leave '+c.name+'?'}</b>
  <p>{solo?'You’re the only member. Leaving permanently deletes this circle, its announcements, challenges and invite links. Your personal study history stays intact.':'You will lose access to this circle and its focus room.'}</p>
  <div className="fw-line">{cancel}<button className="btn danger" disabled={ctx.busy} onClick={()=>ctx.change({op:'leave',circle:c.id})}>{solo?'Delete circle and leave':'Confirm leave'}</button></div>
 </div>
}
function Management({ctx,c}:{ctx:Context,c:Circle}){
 const room=ctx.data.room!,admin=room.role==='admin',mod=admin||room.role==='moderator'
 const act=(op:string,handle?:string)=>ctx.change({op,circle:c.id,handle})
 return <>
 <section className="panel"><div className="fw-line"><Avatar person={c}/><span><h2>{c.name}</h2><small>{c.private?'Private':'Public'} · {room.role} · {quantity(c.members,'member')}</small></span><button className="btn primary" onClick={()=>ctx.select(c.id,16)}>Focus Together</button></div>
 <p>{c.description}</p><Meter name="Shared progress this week" value={ctx.data.board.weekly/60000} max={c.hours*60}/>
 <div className="fw-line"><small>This month · {time(ctx.data.board.monthly)} from visible participants</small><button className="link" onClick={()=>ctx.select(c.id,18)}>Group challenges</button></div>
 {admin&&<Editor ctx={ctx} circle={c}/>}
 {mod&&<Invitation ctx={ctx} c={c}/>}
 <div className="fw-line"><button className="btn" onClick={()=>act('mute')}>{c.muted?'Unmute':'Mute'} announcements</button>
 {!admin&&<Report change={ctx.change} circle={c.id}/>}
 {!admin&&<button className="link" onClick={()=>{if(confirm('Leave and hide this circle?'))void act('hide')}}>Block circle</button>}
 <LeaveCircle key={room.role} ctx={ctx} c={c}/></div></section>
 <div className="fw-pair"><section className="panel"><h2>Announcements</h2>
 {mod&&<form className="fw-stack" onSubmit={async e=>{
  e.preventDefault();const f=e.currentTarget
  if(await ctx.change({op:'post',circle:c.id,body:new FormData(f).get('body')}))f.reset()
 }}><label>Message<textarea name="body" required maxLength={600}/></label><button disabled={ctx.busy} className="btn">Post announcement</button></form>}
 {!room.posts.length&&<p>No announcements yet.</p>}{room.posts.map(n=><div key={n.handle+n.posted}><small>@{n.handle} · {when(n.posted)}</small><p>{n.body}</p></div>)}</section>
 <section className="panel"><h2>Members</h2><div className="sc-members">{room.members.map(m=><div className="sc-person" key={m.handle}><Identity person={m} online={m.online}/><small>{m.role}</small>
 {!m.mine&&<div className="sc-actions">
 {m.role!=='banned'&&!ctx.data.friends.some(f=>f.handle===m.handle)&&<button onClick={()=>ctx.change({op:'request',handle:m.handle})}>Add buddy</button>}
 {admin&&m.role!=='banned'&&<><button onClick={()=>act(m.role==='member'?'promote':'demote',m.handle)}>{m.role==='member'?'Make moderator':'Make member'}</button>
 <button onClick={()=>{if(confirm('Transfer administration to @'+m.handle+'?'))void act('transfer',m.handle)}}>Transfer admin</button></>}
 {(admin||mod&&m.role==='member')&&<><button onClick={()=>{if(confirm('Update access for @'+m.handle+'?'))void act('remove',m.handle)}}>{m.role==='banned'?'Lift ban':'Remove'}</button>
 {m.role!=='banned'&&<button onClick={()=>{if(confirm('Ban @'+m.handle+' from this circle?'))void act('ban',m.handle)}}>Ban</button>}</>}
 <Report change={ctx.change} handle={m.handle}/><button onClick={()=>{if(confirm('Block @'+m.handle+' and remove any friendship?'))void ctx.change({op:'block',handle:m.handle})}}>Block</button>
 </div>}</div>)}</div>
 <button className="link" onClick={()=>ctx.go(17)}>Invite study buddies</button></section></div>
 <section className="panel"><h2>Circle Rank Board</h2><RankTable board={ctx.data.board} invite={<InviteBuddy go={ctx.go}/>}/></section><Activity board={ctx.data.board}/></>
}
export function Circles({ctx,code,clear,query,update}:{ctx:Context,code:string,clear:()=>void,query:string,update:(v:string)=>void}){
 const {data,circle,change}=ctx
 return <>
 <section className="panel"><div className="fw-line"><h2>Study Circles</h2><small>Same exam, stream and target year</small></div>
 <form className="fw-line" onSubmit={async e=>{
  e.preventDefault();const f=e.currentTarget
  if(await change({op:'join',code:new FormData(f).get('code')})){clear();f.reset()}
 }}><input key={code} defaultValue={code} name="code" required minLength={16} maxLength={16} aria-label="Joining code" placeholder="16-character invitation code"/>
 <button disabled={ctx.busy} className="btn primary">Join by code</button>{code&&<button type="button" className="link" onClick={clear}>Dismiss invitation</button>}</form>
 <Editor ctx={ctx}/>
 <Search key={query} query={query} update={update}/>
 <div className="sc-grid">{data.circles.map(c=><div className="sc-tile" key={c.id}><div className="fw-line"><Avatar person={c}/><span><b>{c.name}</b><small>{quantity(c.members,'member')} · {c.hours}h goal</small></span>{c.private?<Lock/>:<Globe2/>}</div>
 <p>{c.description}</p>{c.role&&c.starts&&c.starts>data.now&&<b className="sc-live">Round scheduled · {when(c.starts)}</b>}
 <div className="sc-actions">{c.role?<button onClick={()=>ctx.select(c.id)}>{circle?.id===c.id?'Selected · '+c.role:'Open circle'}</button>:<>
 <button onClick={()=>change({op:'join',circle:c.id})}>{c.offered?'Accept invite':'Join circle'}</button>
 {c.offered?<button onClick={()=>change({op:'dismiss',circle:c.id})}>Decline</button>:<><button onClick={()=>change({op:'hide',circle:c.id})}>Block</button><Report change={change} circle={c.id}/></>}</>}</div></div>)}</div>
 {!data.circles.length&&<p>No matching circles yet. Create one or enter an invitation code.</p>}
 {data.hidden.map((id,i)=><button key={id} className="link" onClick={()=>change({op:'unhide',circle:id})}>Unblock circle {i+1} · {id.slice(0,6)}</button>)}</section>
 {circle&&data.room&&<Management ctx={ctx} c={circle} key={circle.id}/>}</>
}
import {buddyLists,studentKey} from './model'
export function Buddies({ctx,query,update}:{ctx:Context,query:string,update:(q:string)=>void}){
 const {data,change}=ctx
 const {matches,others}=buddyLists(data,query.replace(/^@/,'').trim().length>=2)
 function card(p:Person){
  const f=data.friends.find(x=>studentKey(x)===studentKey(p)),shared=f?.sharing
  function act(op:string){return change({op,handle:p.handle})}
  return <div key={p.handle} className="sc-tile"><Identity person={p} online={f?.online}/><p>{p.bio}</p>
  <div className="sc-actions">{!f?<button onClick={()=>act('request')}>Add Buddy</button>:<>
  <strong>{f.accepted?'Already Buddies':f.incoming?'Incoming request':'Request Sent'}</strong>
  {!f.accepted&&f.incoming&&<button onClick={()=>act('accept')}>Accept Request</button>}
  <button onClick={()=>{if(!f.accepted||confirm("Remove this buddy?"))void act("removeFriend")}}>{f.accepted?'Remove buddy':f.incoming?'Decline':'Cancel request'}</button></>}
  <Report change={change} handle={p.handle}/>
  <button onClick={()=>{if(confirm('Block @'+p.handle+' and remove any friendship?'))void act('block')}}>Block</button></div>
  {f?.accepted&&f.same&&shared&&<>
   {shared.cheer&&<p>🌟 Your buddy is cheering you on today!</p>}
   <div className="sc-actions">
    {shared.hours!=null&&<span>Today · {time(shared.hours)}</span>}
    {shared.target!=null&&<span>Daily goal · {time(shared.target)}</span>}
    {shared.percent!=null&&<span>{shared.percent}% complete</span>}
    {shared.weekly!=null&&<span>Weekly goal · {time(shared.weekly)}</span>}
    {shared.status!=null&&<span>{shared.status?'Focusing':'Away from timer'}</span>}
    {shared.streak!=null&&<span>Streak · {quantity(shared.streak,'day')}</span>}
    <button disabled={ctx.busy||shared.sent} onClick={()=>act('cheer')}>{shared.sent?'Cheered today':'Send encouragement'}</button>
   </div>
   <details className="sc-fold"><summary>What I share with @{p.handle}</summary>
   <p>Optional, for this exam only. Enable hours or online status in Profile & privacy first. Time and streaks follow Rank Board rules.</p>
   {Object.entries({target:'Daily target',hours:'Timer hours',percent:'Daily completion',streak:'Study streak',status:'Focus status',weekly:'Weekly goal'}).map(([key,name])=>{
    const enabled=shared.mine.includes(key)
    return <label className="checklabel" key={key}><input type="checkbox" checked={enabled} disabled={ctx.busy||(!enabled&&!(key==='status'?data.profile?.share_online:data.profile?.share_hours))} onChange={()=>change({op:'sharing',handle:p.handle,fields:enabled?shared.mine.filter(x=>x!==key):[...shared.mine,key]})}/>{name}</label>
   })}
   <button className="link" disabled={ctx.busy||!shared.mine.length} onClick={()=>change({op:'sharing',handle:p.handle,fields:[]})}>Stop sharing</button></details>
  </>}
  {f?.accepted&&f.same&&data.circles.some(c=>c.role)&&<form className="fw-line" onSubmit={e=>{e.preventDefault();void change({op:'invite',circle:new FormData(e.currentTarget).get('circle'),handle:p.handle})}}>
  <select aria-label="Circle invitation" name="circle">{data.circles.filter(c=>c.role).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="btn">Invite</button></form>}</div>
 }
 return <><section className="panel"><h2>Find study buddies</h2><Search key={query} query={query} update={update} students/>
 <small>Search by name or @username in your exam, stream and target year. Enter at least two characters.</small>
 {query&&(query.replace(/^@/,'').trim().length<2?<p role="status">Enter at least two characters after the optional @.</p>:
 <div className="sc-grid">{matches.map(card)}{!data.students.length&&<p role="status">No matches among searchable profiles in your group. Your own profile and private profiles are excluded.</p>}</div>)}
 <h2>My buddies & requests</h2><div className="sc-grid">{others.map(card)}</div>
 {!data.friends.length&&<p>Search by username or display name, or meet someone in a circle.</p>}
 {data.blocked.map(h=><button className="link" key={h} onClick={()=>change({op:'unblock',handle:h})}>Unblock @{h}</button>)}</section>
 <section className="panel"><h2>Buddies Rank Board</h2><RankTable board={data.board} invite={<button className="btn" onClick={()=>document.getElementById('buddy-search')?.focus()}>Invite a buddy</button>}/></section><Activity board={data.board}/></>
}
