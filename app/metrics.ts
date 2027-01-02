export const defaultZone='Asia/Kolkata'
const calendars=new Map<string,Intl.DateTimeFormat>()
export function calendarDate(ms:number,zone=defaultZone){
 let formatter=calendars.get(zone)
 if(!formatter){
  formatter=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
  calendars.set(zone,formatter)
 }
 return formatter.format(ms)
}
export function validZone(zone:string){
 try {calendarDate(0,zone);return true}catch{return false}
}
// Locate the first instant on a different local date, including 23/25-hour days.
export function dayBoundary(start:number,end:number,zone=defaultZone){
 const day=calendarDate(start,zone)
 if(calendarDate(end-1,zone)===day)return end
 let lo=start,hi=end
 while(hi-lo>1){
  const mid=Math.floor((lo+hi)/2)
  if(calendarDate(mid,zone)===day)lo=mid
  else hi=mid
 }
 return hi
}
export const quantity=(n:number,word:string,plural=word+'s')=>n+' '+(n===1?word:plural)
export function percentage(n:number,d=100){
 const value=Math.round(n/d*1000)/10
 return d>0&&Number.isFinite(value)?value:0
}
export function compactTime(minutes:number){
 const m=Number.isFinite(minutes)?Math.max(0,Math.floor(minutes)):0
 return [m>=60?Math.floor(m/60)+'h':'',m%60?m%60+'m':''].filter(Boolean).join(' ')||(minutes>0?'<1m':'0m')
}
export function daysBetween(date:string,today:string){
 const days=(Date.parse(date)-Date.parse(today))/86400000
 return Number.isFinite(days)?days:0
}
export function countdown(date:string,today:string){
 if(!date||!Number.isFinite(Date.parse(date)))return 'Set target date'
 const n=daysBetween(date,today)
 return n>0?quantity(n,'day')+' left':n===0?'Target today':'Target passed'
}

export function trailingYear(today:string){
 const prior=new Date(today)
 prior.setUTCFullYear(prior.getUTCFullYear()-1)
 // Feb 29 rolls forward to March 1 in the previous non-leap year.
 if(!today.endsWith('-02-29'))prior.setUTCDate(prior.getUTCDate()+1)
 return prior.toISOString().slice(0,10)
}
