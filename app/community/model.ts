import type {PreparationGoal} from '../model'

export const sections=['Community Overview','Study Circles','Rank Board','Focus Together','Study Buddies','Focus Challenges']
export const routes=['community','circles','rank-board','focus-together','buddies','challenges']
export const periods={today:'Today',week:'This week',month:'This month',all:'All time'}
export const metrics={time:'Focus duration',cycles:'Completed Pomodoros',consistency:'Days studied',streak:'Current streak',goal:'Daily goal',challenges:'Weekly challenges'}
export const scopes={exam:'Exam aspirants',friends:'Friends only',circle:'Circle members'}
export const variants:Record<string,[string,string]>={gate:['GATE paper','cse'],ssc:['SSC examination','cgl'],banking:['Banking exam',''],custom:['Exam and branch',''],placements:['Placement branch',''],university:['Exam and branch',''],jee:['JEE paper','main']}
export function cohortLabel(g:PreparationGoal){
 return [g.kind==='gate-cse'?'GATE CSE':g.kind==='nabard'?'NABARD Grade A':g.kind.toUpperCase(),g.examSettings?.year||g.targetDate.slice(0,4)].join(' · ')
}
export type Person={studentId?:string,handle:string,name:string,photo:string,bio?:string}
export type Friend=Person&{sharing?:{mine:string[],target?:number,weekly?:number,hours?:number,percent?:number,streak?:number,status?:boolean,cheer?:boolean,sent?:boolean},incoming:boolean,accepted:boolean,same:boolean,online:boolean}
export type Profile={handle:string,display_name:string,bio:string,photo:string,discoverable:boolean,friends_only:boolean,share_hours:boolean,share_online:boolean,share_subject:boolean,alerts:boolean}
export type Entry={goal:number,target_ms:number,pool:string,ranked:boolean,variant:string}
export type Row=Person&{extra?:number,mine:boolean,rank:number|null,move:number|null,score:number,ms:number,today:number,total:number,rounds:number,pomodoros:number,days:number,streak:number,best:number,goal:number,week:number,month:number,weekRounds:number,weekDays:number,goals:number,record:number,challenges:number,last:number|null,active:boolean}
export type Board={rows:Row[],mine:Row|null,count:number,weekly:number,monthly:number,winners:string[],activity:{handle:string,last_at:number,daily:number}[]}
export type Role='admin'|'moderator'|'member'|'banned'
export type Circle={id:string,name:string,description:string,private:boolean,hours:number,photo:string,role:Role|null,muted:boolean,members:number,offered:boolean,starts:number|null}
export type Member=Person&{role:Role,mine:boolean,online:boolean,live:{mode:string,paused:boolean,ms:number|null,planned:number|null,subject:string|null,task:string|null}|null}
export type Notice={handle:string,body:string,posted:string}
export type Challenge={id:string,title:string,kind:'hours'|'cycles'|'days'|'goals'|'collective',target:number}
export type Room={role:Role,code:string|null,members:Member[],posts:Notice[],challenges:Challenge[]}
export type Snapshot={circleUpdates?:number,invited?:boolean,buddyBoard?:Board,featured?:{id:string,weekly:number},profile:Profile|null,entry:Entry|null,label:string|null,now:number,board:Board,buddiesOnline:number,circles:Circle[],friends:Friend[],students:Person[],blocked:string[],hidden:string[],updates:(Notice&{id:string,name:string})[],room?:Room}
export type Filters={period:keyof typeof periods,metric:keyof typeof metrics,scope:keyof typeof scopes,circle?:string,query:string}
export type Change=(payload:Record<string,unknown>)=>Promise<boolean>
export type Context={data:Snapshot,change:Change,go:(n:number)=>void,select:(id:string,page?:number)=>void,circle?:Circle,busy:boolean}
export const defaults:Filters={period:'week',metric:'time',scope:'exam',query:''}
export {quantity} from '../metrics'
export const studentKey=(p:Person)=>p.studentId||p.handle.toLowerCase()
export function buddyLists(data:Pick<Snapshot,'students'|'friends'>,search:boolean){
 const matches=[...new Map((search?data.students:[]).map(p=>[studentKey(p),p])).values()]
 const displayed=new Set(matches.map(studentKey))
 return {matches,others:[...new Map(data.friends.map(p=>[studentKey(p),p])).values()].filter(p=>!displayed.has(studentKey(p)))}
}
export function badges(r:Row){
 return [[r.pomodoros>=1,'First Pomodoro'],[r.week>=36000000,'10 focused hours'],[r.weekRounds>=20,'20 Pomodoros'],[r.streak>=7,'Seven-day streak'],[r.goals>=5,'Five daily goals'],[r.month>=72000000,'20-hour month']].filter(x=>x[0]).map(x=>String(x[1]))
}
export function score(r:Row,kind:Challenge['kind'],shared:number){
 return {hours:r.week/3600000,cycles:r.weekRounds,days:r.weekDays,goals:r.goals,collective:shared/3600000}[kind]
}
