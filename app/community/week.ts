import {dateOf,minute,elapsed,isWork,type Run} from '../focus/core'
import {score,type Challenge,type Snapshot} from './model'

const hour=60*minute,day=24*hour,cap=16*hour

// Match the Monday boundary and credit limits in sc_board. Always use
// the timestamp of the snapshot that produced the displayed statistics.
export function weekWindow(now:number){
 const midnight=Date.parse(dateOf(now)+'T00:00:00+05:30')
 const daysAfterToday=(7-new Date(midnight+12*hour).getUTCDay())%7
 const reset=midnight+(daysAfterToday+1)*day
 const label=new Date(reset).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'})
 return {reset,label,daysAfterToday,leftToday:midnight+day-now}
}

// This is an optimistic upper bound, never an addition to recorded progress.
// Allow for time in the current timer, which has not yet been saved.
export function weeklyLimits(data:Snapshot,memberCount:number,run?:Run|null){
 const {now,board,entry}=data,mine=board.mine!
 const {daysAfterToday:later,leftToday,reset}=weekWindow(now)
 const pending=run&&run.track===entry?.goal&&isWork(run.mode)?Math.max(0,elapsed(run,now)):0
 const todayLeft=Math.min(Math.max(0,cap-mine.today),leftToday+pending)
 const remaining=later*cap+todayLeft
 const target=entry?.target_ms
 const met=target?mine.today>=target:mine.goal>=100
 const canMeet=!met&&(!target||target<=mine.today+todayLeft)
 const more={
  days:later+Number(mine.today===0&&todayLeft>0),
  goals:(target&&target>cap?0:later)+Number(canMeet),
  cycles:Math.min(Math.floor(remaining/minute),Math.floor((reset-now-1)/minute)+Number(run?.mode==='Focus'&&run.track===entry?.goal)),
  hours:remaining/hour,
  collective:(memberCount*(later*cap+Math.min(cap,leftToday))+pending)/hour
 }
 return (kind:Challenge['kind'],goal:number)=>{
  const value=score(mine,kind,board.weekly)
  return value>=goal?'complete':value+more[kind]<goal?'closed':'open'
 }
}
