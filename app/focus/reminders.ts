import {scheduled,shift,at,type Item,type PreparationGoal} from '../model'
import type {Settings} from './core'
import {daysBetween} from '../metrics'
export function quiet(time:string,start?:string,end?:string){
 return !!start&&!!end&&(start<end?time>=start&&time<end: start>end&&(time>=start||time<end))
}
export function remindersAt(p:Settings,items:Item[],goal:PreparationGoal,today:string,time:string,left:number,remaining:number){
 const alerts:string[]=[]
 if(quiet(time,p.quietFrom,p.quietUntil))return alerts
 const weekday=at(today).getUTCDay()
 const due=items.filter(i=>scheduled(i)&&!i.done&&i.date===today)
 if(p.reportReminder&&weekday===1&&time===(p.reminderAt||'18:00'))alerts.push('Last week’s report is ready')
 if(p.weekdayOnly&&(weekday===0||weekday===6))return alerts
 if(p.studyReminder&&due.some(i=>i.time===time))alerts.push('A scheduled study task is due')
 if(time!==(p.reminderAt||'18:00'))return alerts
 if(p.studyReminder&&due.some(i=>!i.time))alerts.push('You have pending tasks today')
 if(p.targetReminder&&left>0)alerts.push(Math.ceil(left)+' min left to your daily goal')
 if(p.revisionReminder&&(items.some(i=>i.kind==='Revision'&&!i.done&&i.date&&i.date<=shift(today,1))||
 goal.notebook?.some(c=>!c.understood&&shift(c.date,[1,3,7,21][c.stage])<=today)))alerts.push('Revision or mistake review due')
 if(p.mockReminder&&items.some(i=>i.kind==='Mock test'&&!i.done&&i.date>=today&&i.date<=shift(today,1)))alerts.push('Mock test today or tomorrow')
 if(p.streakReminder&&remaining>0)alerts.push(remaining+' min of focus left for your streak')
 if(p.examReminder&&goal.targetDate&&[0,1,7].includes(daysBetween(goal.targetDate,today)))alerts.push('Check your upcoming exam date')
 return alerts
}
