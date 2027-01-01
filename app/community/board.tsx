'use client'
import {useState,type ReactNode} from 'react'
import {ArrowDown,ArrowUp,Medal,Users,Flame,ChevronRight} from 'lucide-react'
import {Avatar,Identity,RecordCard,time,when} from './common'
import {metrics,periods,scopes,score,type Board,type Context,type Filters,type Row,type Snapshot} from './model'
import {Meter} from '../focus/stats'

function Movement({r}:{r:Row}){
 return r.move?<small aria-label={(r.move>0?'Up ':'Down ')+Math.abs(r.move)} className={r.move>0?'sc-up':'sc-down'}>{r.move>0?<ArrowUp/>:<ArrowDown/>}{Math.abs(r.move)}</small>:<small>{r.move===0?'—':'New'}</small>
}
function scoreText(r:Row,metric:Filters['metric']){
 return metric==='time'?time(r.ms):String(r.score)+(metric==='goal'?'%':metric==='consistency'||metric==='streak'?' days':metric==='cycles'?' rounds':' completed')
}
export function InviteBuddy({go}:{go:Context['go']}){
 return <button className="btn" onClick={()=>go(17)}>Invite a buddy</button>
}
export function RankTable({board,metric='time',invite}:{board:Board,metric?:Filters['metric'],invite:ReactNode}){
 const [pick,show]=useState('')
 const podium=board.rows.slice(0,3),list=board.rows.slice(),mine=board.mine
 if(mine?.rank&&!list.some(r=>r.mine))list.push(mine)
 const selected=list.find(r=>r.handle===pick)
 if(!list.length||board.count===1&&list.length===1&&list[0].mine)return <div className="sc-empty fw-line">
 <span>{list.length?<><b>You’re the first here!</b><p>Invite a buddy to study together and compare progress.</p></>:<><b>No visible participants yet.</b><p>Join the Rank Board and enable shared hours in Profile & privacy.</p></>}</span>
 {invite}</div>
 return <>
 {board.count>=3&&podium.length===3&&<div className="sc-podium">{podium.map(r=><button key={r.handle} onClick={()=>show(r.handle)}><span><Medal/> #{r.rank}</span><Avatar person={r}/><b>{r.name}</b><small>{scoreText(r,metric)}</small></button>)}</div>}
 {selected&&<><RecordCard row={selected} compare={mine}/><button className="link" onClick={()=>show('')}>Close comparison</button></>}
 <div className="sc-scroll" tabIndex={0} role="region" aria-label="Rankings by student"><table><thead><tr>{['Rank','Student',metrics[metric],'All time','Today','Rounds','Streak','Daily goal'].map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{list.map(r=><tr key={r.handle} className={r.mine?'sc-self':''}>
 <td><b>#{r.rank}</b><Movement r={r}/></td><td><button onClick={()=>show(r.handle)}><Identity person={r}/></button>{r.mine&&<small>You</small>}{r.active&&<small className="sc-live">Focusing</small>}</td>
 <td><b>{scoreText(r,metric)}</b><progress value={r.score} max={Math.max(1,list[0].score)}/></td>
 <td>{time(r.total)}</td><td>{time(r.today)}</td><td>{r.rounds}</td><td>{r.streak}d</td><td>{r.goal}%<progress max={100} value={r.goal}/></td>
 </tr>)}</tbody></table></div>
 <small>{board.count} participants · Top 100 and your row. Select a name to compare shared records. Ties share a rank.</small></>
}
export function Ranking({ctx,filters,filter}:{ctx:Context,filters:Filters,filter:(x:Partial<Filters>)=>void}){
 const {data}=ctx,{scope,period,metric}=filters
 return <section className="panel"><div className="fw-line"><h2>{scopes[scope]}</h2><b>{data.board.mine?.rank?'My rank · #'+data.board.mine.rank:'Unranked'}</b></div>
 <div className="fw-picker">
 <label>Compare with<select value={scope} onChange={e=>filter({scope:e.target.value as Filters['scope']})}>{Object.entries(scopes).map(([k,v])=><option value={k} key={k} disabled={k==='circle'&&!data.circles.some(c=>c.role)}>{v}</option>)}</select></label>
 <label>Period<select value={period} onChange={e=>filter({period:e.target.value as Filters['period']})}>{Object.entries(periods).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
 <label>Rank by<select value={metric} onChange={e=>filter({metric:e.target.value as Filters['metric']})}>{Object.entries(metrics).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label></div>
 <p>Focus time, rounds and study days follow the selected period. Streaks and daily targets reflect today. Challenges use this week. Arrows compare the previous period using current participants. All time compares with the end of last week.</p>
 <RankTable board={data.board} metric={metric} invite={<InviteBuddy go={ctx.go}/>}/>
 </section>
}
export function Activity({board}:{board:Board}){
 return <section className="panel"><h2>Recent focus activity</h2>{!board.activity.length&&<p>Shared timer activity will appear here.</p>}
 {board.activity.map(r=><div key={r.handle} className="fw-line"><b>@{r.handle}</b><small>Finished {when(r.last_at)} · {time(r.daily)} today</small></div>)}</section>
}
export function Widget({data,go}:{data?:Snapshot,go:(page:number)=>void}){
 const mine=data?.board?.mine
 return <button className="panel sc-widget" onClick={()=>go(13)}>
 <span className="sc-brand"><Users/>Sopaan Community</span>
 {mine?<><span><small>My exam rank</small><b>{mine.rank?'#'+mine.rank:'Unranked'}</b></span><span><small>This week</small><b>{time(mine.week)}</b></span><span><small>Buddies focusing</small><b>{data?.buddiesOnline}</b></span></>:<small>Study Together. Stay Consistent. Rise Together.</small>}<ChevronRight/></button>
}
export function Overview({data,go,select}:Context){
 const mine=data.board.mine,groups=data.circles.filter(c=>c.role)
 return <>
 <div className="fw-values">{Object.entries({'My exam rank':mine?.rank?'#'+mine.rank:'Unranked','Focus this week':time(mine?.week||0),'Buddies focusing':data.buddiesOnline,'Active challenges':(mine?.challenges||0)+' / 4 done'}).map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
 <div className="fw-pair"><section className="panel"><div className="fw-line"><h2>My Study Circles</h2><button className="link" onClick={()=>go(14)}>Find a circle</button></div>
 {groups.length===0&&<p>Create a circle or join with an invitation code to see shared progress and live rooms.</p>}
 {groups.filter(c=>c.id===data.featured?.id).map(c=><Meter key={c.id} name={c.name+' · shared group progress'} value={data.featured!.weekly/60000} max={c.hours*60}/>)}
 {groups.map(c=><div className="fw-line" key={c.id}><Avatar person={c}/><span><b>{c.name}</b><small>{c.members} members · {c.hours}h weekly target {c.starts&&c.starts>data.now?' · Scheduled round soon':''}</small></span><button className="link" onClick={()=>select(c.id,14)}>Progress</button><button className="btn" onClick={()=>select(c.id,16)}>Live room</button></div>)}</section>
 <section className="panel"><h2>Community activity</h2>{!data.updates.length&&<p>Announcements from unmuted circles appear here.</p>}
 {data.updates.map(n=><div key={n.id+n.posted}><small>{n.name} · @{n.handle} · {when(n.posted)}</small><b>{n.body}</b></div>)}
 <h2>Study Buddies · this week</h2>
 {data.buddyBoard?.rows.map(r=><div key={r.handle} className="fw-line"><b>#{r.rank} · @{r.handle}</b><small>{time(r.ms)}</small></div>)}
 {!data.buddyBoard?.activity.length&&<p>Your buddies’ shared activity will appear here.</p>}
 {data.buddyBoard?.activity.map(r=><small key={r.handle}>@{r.handle} finished a focus session · {when(r.last_at)} IST</small>)}
 <div className="fw-line"><button className="link" onClick={()=>go(17)}>Buddies & activity</button><button className="link" onClick={()=>go(18)}>Focus Challenges</button></div></section></div>
 <section className="panel"><div className="fw-line"><h2>Exam Rank Board</h2><button className="link" onClick={()=>go(15)}>All filters</button></div><RankTable board={data.board} invite={<InviteBuddy go={go}/>}/></section></>
}
export function Challenges({data,change,circle,busy}:Context){
 const mine=data.board.mine
 if(!mine)return <p>No focus records yet.</p>
 const shared=data.board.weekly
 return <>
 <section className="panel"><h2><Flame/> Weekly focus challenges</h2>
 <p>Choose a pace that fits your week. A short session counts as a study day. Take breaks whenever you need them.</p>
 <div className="fw-pair"><Meter name="Study 10 hours" value={mine.week/60000} max={600}/><Meter name="Complete 20 Pomodoros" value={mine.weekRounds} max={20} unit="rounds"/><Meter name="Seven-day streak this week" value={mine.weekDays} max={7} unit="days"/><Meter name="Meet your daily goal five times" value={mine.goals} max={5} unit="days"/></div>
 <RecordCard row={mine}/></section>
 <section className="panel"><h2>Milestones</h2><p>Last week’s focus leaders · {data.board.winners.map(x=>'@'+x).join(', ')||'No eligible sessions yet'}</p>
 <Meter name="Monthly milestone" value={mine.month/60000} max={1200}/>
 {circle&&data.room?<><Meter name={circle.name+' · weekly group goal'} value={shared/60000} max={circle.hours*60}/>
 {shared>=circle.hours*3600000&&<b>★ Circle goal achieved</b>}
 <p>Circle totals include shared, eligible timer records visible to you. Each member keeps their own timer.</p>
 {data.room.challenges.map(c=><Meter key={c.id} name={c.title} value={Number(score(mine,c.kind,shared).toFixed(2))} max={c.target} unit={c.kind==='collective'?'group hours':c.kind}/>)}
 {['admin','moderator'].includes(data.room.role)&&<form className="fw-stack" onSubmit={async e=>{
 e.preventDefault();const form=e.currentTarget,f=new FormData(form)
 if(await change({op:'challenge',circle:circle.id,title:f.get('title'),kind:f.get('kind'),target:Number(f.get('target'))}))form.reset()
 }}><label>Challenge this week<input required name="title" maxLength={70} placeholder="Give your challenge a name"/></label>
 <div className="fw-pair"><label>Measure<select name="kind"><option value="hours">Individual hours</option><option value="cycles">Pomodoros</option><option value="days">Study days</option><option value="goals">Days at target</option><option value="collective">Collective hours</option></select></label><label>Target<input name="target" type="number" min={1} max={10000} required defaultValue={5}/></label></div><button disabled={busy} className="btn">Create challenge</button></form>}</>:<p>Choose a circle for shared targets and team challenges.</p>}</section></>
}
