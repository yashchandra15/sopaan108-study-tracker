import {z} from "zod"
export const categories=["GATE","DSA & Coding","Placements","Other exams"]
export const short=["GATE","DSA","Placement","Other exam"]
export const kinds=["Topic","Revision","Mock test","Session","Goal","Note"] as const
export type Kind=typeof kinds[number]
const day=z.string().regex(/^(\d{4}-\d\d-\d\d)?$/)
export const mistakeTags=["Concept","Calculation","Time pressure","Other"] as const
const mistake=z.object({subject:z.string().trim().min(1).max(85),tag:z.enum(mistakeTags),count:z.number().int().min(1).max(999)})
export type Mistake=z.infer<typeof mistake>
export const entry=z.object({
 mistakes:z.array(mistake).max(100).optional(),
 id:z.string().max(80),title:z.string().trim().min(1).max(140),kind:z.enum(kinds),track:z.number().int().min(0).max(3),
 group:z.string().max(85),date:day,time:z.string().max(5),deadline:day,priority:z.enum(["Normal","High","Low"]),
 minutes:z.number().int().min(0).max(1440),notes:z.string().max(5000),done:day,score:z.string().max(32),actual:z.number().int().min(0).max(1440)
})
const dailyLog=z.object({value:z.number().finite().nonnegative().optional(),note:z.string().max(3500).optional(),photo:z.string().uuid().optional()})
export const habitSchema=z.object({
 id:z.string().max(64),name:z.string().trim().min(1).max(50),icon:z.number().int().min(0).max(11),
 color:z.number().int().min(0).max(7),start:day,kind:z.enum(['Check','Count','Measure']),
 target:z.number().finite().positive(),unit:z.string().max(18),link:z.enum(['none','gate','coding','placement','revision','exam']),
 logs:z.record(day,dailyLog)
})
export type Habit=z.infer<typeof habitSchema>
export type DailyLog=z.infer<typeof dailyLog>
export const primaryGoalSchema=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('gate')}),z.object({kind:z.literal('placements')}),z.object({kind:z.literal('coding')}),z.object({kind:z.literal('custom'),name:z.string().trim().min(1).max(60)})
])
export type PrimaryGoal=z.infer<typeof primaryGoalSchema>
export const targetDateSchema=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{
 const d=new Date(s+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s
},'Choose a valid target date')
export const onboardingSchema=z.object({primaryGoal:primaryGoalSchema,examDate:targetDateSchema})
export const legacyTargetDate='2027-02-06'
export const goalOf=(p:Plan):PrimaryGoal=>p.primaryGoal??{kind:'gate'}
export const goalTrack=(g:PrimaryGoal)=>({gate:0,coding:1,placements:2,custom:3}[g.kind])
export const goalTitle=(g:PrimaryGoal)=>g.kind==='custom'?g.name:categories[goalTrack(g)]
export const targetOf=(p:Plan)=>p.examDate||legacyTargetDate
export const planner=z.object({primaryGoal:primaryGoalSchema.optional(),examDate:day.optional(),habits:z.array(habitSchema).optional(),name:z.string().trim().min(1).max(45),goal:z.number().min(0.5).max(24),items:z.array(entry)})
export type Item=z.infer<typeof entry>
export type Plan=z.infer<typeof planner>
export function stamp(now=new Date()){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(now)}
export const at=(s:string)=>new Date(s+"T12:00:00Z")
export const shift=(s:string,n:number)=>new Date(at(s).getTime()+n*86400000).toISOString().slice(0,10)
export const monday=(s:string)=>shift(s,-((at(s).getUTCDay()+6)%7))
export const week=(s:string)=>Array.from({length:7},(_,i)=>shift(monday(s),i))
export const fmt=(s:string,options:Intl.DateTimeFormatOptions={day:'numeric',month:'short'})=>s?at(s).toLocaleDateString('en-GB',{...options,timeZone:'UTC'}):'Unscheduled'
export const duration=(n:number)=>n<60?n+"m":Math.floor(n/60)+"h"+(n%60?" "+n%60+"m":"")
export const scheduled=(i:Item)=>['Topic','Revision','Mock test'].includes(i.kind)
export const priority=(i:Item)=>["High","Normal","Low"].indexOf(i.priority)
export const order=(a:Item,b:Item)=>priority(a)-priority(b)||(a.time||"99").localeCompare(b.time||"99")
export const blank=(kind:Kind,track:number,date:string,id:string):Item=>({kind,track,date,id,title:"",group:"",time:"",deadline:"",priority:"Normal",minutes:kind==="Mock test"?90:30,notes:"",done:"",score:"",actual:0})
export const groups=[
["Operating Systems","Computer Networks","DBMS","Algorithms","Computer Architecture","Theory of Computation","Engineering Mathematics","Discrete Mathematics","Digital Logic","Compiler Design","General Aptitude","Programming & Data Structures"],
["Arrays","Binary Search","Linked Lists","Trees","Dynamic Programming","Graphs","Strings","Stacks & Queues","Sorting","Recursion","Hashing","Greedy"],
["Aptitude","Communication","Core CS","Interviews","Resume","Projects"],[]]
export function seed(today:string):Plan{
 const items:Item[]=[]
 function add(title:string,track:number,g:number,date="",time="",minutes=45,kind:Kind="Topic"){
  items.push({...blank(kind,track,date,"starter"+items.length),title,group:groups[track][g],time,minutes})
 }
 const days=[today,...week(today).filter(s=>s!==today)]
 add("CPU scheduling algorithms",0,0,today,"07:00",60)
 add("Two sum & three sum",1,0,today,"08:30",45)
 add("Quantitative aptitude",2,0,today,"17:00",30)
 add("Normalization & normal forms",0,2,today,"18:30",45)
 add("Binary search patterns",1,1,today,"20:30",30,"Revision")
 const gate=["TCP vs UDP","Pipelining hazards","Minimum spanning trees","Regular languages","Propositional logic","Cache mapping"]
 const dsa=["Reverse a linked list","Binary tree traversals","0/1 knapsack","BFS and DFS","Longest common prefix","Next greater element"]
 const skills=["Introduce yourself in English","Practise SQL interview questions","Mock HR interview","Update project descriptions","Review portfolio website","Time and work problems"]
 for(let k=0;k<6;k++){
  let d=days[k+1]
  add(gate[k],0,[1,4,3,5,7,4][k],d,"07:00",[60,90,60,90,120,75][k])
  add(dsa[k],1,k+2,d,"17:30",[45,60,45,60,75,45][k])
  add(skills[k],2,(k+1)%6,d,"19:00",[30,45,30,60,45,30][k])
  if(k===5)add("GATE CSE sectional test",0,0,d,"10:00",60,"Mock test")
 }
 const topics=[["Paging & virtual memory","Deadlocks","Process synchronization"],["Subnetting","Sliding window protocols"],["SQL joins","Transactions"],["Asymptotic complexity","Divide and conquer"],["Addressing modes"],["Pushdown automata"],["Linear algebra","Probability"],["Graph theory","Relations"],["Boolean algebra","K-maps"],["Lexical analysis","Parsing"],["Verbal ability","Numerical ability"],["C pointers","Stacks and queues"]]
 topics.forEach((list,g)=>list.forEach(title=>add(title,0,g)))
 ;["Sliding window","Merge sort","Generate subsets","Group anagrams","Activity selection","Detect a cycle","Rotated sorted array","Lowest common ancestor","Coin change","Dijkstra’s algorithm","Valid parentheses"].forEach((t,k)=>add(t,1,[0,8,9,10,11,2,1,3,4,5,7][k]))
 ;["Percentages","Group discussion","OOP concepts","Explain a project","Resume review","Deploy a web app"].forEach((t,k)=>add(t,2,k))
 add("Process synchronization",0,0,shift(today,1),"20:00",25,"Revision")
 add("SQL joins",0,2,shift(today,2),"20:00",30,"Revision")
 add("Array techniques",1,0,shift(today,3),"21:00",30,"Revision")
 add("GATE CSE full mock",0,10,shift(today,7),"09:30",180,"Mock test")
 return {name:"Student",goal:4,items}
}
export function streak(items:Item[],today:string){
 const dates=new Set(items.filter(i=>scheduled(i)||i.kind==='Session').map(i=>i.done).filter(Boolean))
 let n=0,d=dates.has(today)?today:shift(today,-1)
 while(dates.has(d)){n++;d=shift(d,-1)}
 return n
}

export function starterHabits(today:string,items:Item[]):Habit[]{
 const names=['GATE study','Code daily','Placement prep','Daily revision']
 const links=['gate','coding','placement','revision'] as const
 return names.map((name,k)=>{
  const h:Habit={name,id:links[k],icon:k,color:k,kind:k===0?'Measure':'Check',unit:k===0?'min':'',target:k===0?60:1,link:links[k],start:today,logs:{}}
  h.start=Object.keys(linkedDays(h,items)).concat(today).sort()[0]
  return h
 })
}
export function linkedDays(h:Habit,items:Item[]){
 const values:Record<string,number>={}
 for(const i of items){
  if(!i.done||!(scheduled(i)||i.kind==='Session'))continue
  if(h.link==='revision'?i.kind==='Revision':(['gate','coding','placement','exam'][i.track]===h.link)){
   values[i.done]=(values[i.done]||0)+(h.kind==='Measure'?i.actual:1)
  }
 }
 return values
}
export function habitData(h:Habit,items:Item[],today:string){
 const auto=linkedDays(h,items)
 const value=(d:string)=>h.logs[d]?.value??auto[d]??0
 const complete=(d:string)=>value(d)>=h.target
 const fraction=(d:string)=>Math.min(value(d)/h.target,1)
 const all=Array.from(new Set([...Object.keys(auto),...Object.keys(h.logs)])).filter(d=>!!d&&d<=today).sort()
 const completed=all.filter(complete)
 const start=[h.start,today,...all.filter(d=>value(d)>0)].sort()[0]
 let current=0,best=0,previous=''
 for(const d of completed){
  current=previous&&shift(previous,1)===d?current+1:1
  previous=d
  best=Math.max(best,current)
 }
 if(previous<shift(today,-1))current=0
 const efficiency=Math.round(100*completed.length/(1+(at(today).getTime()-at(start).getTime())/86400000))
 return {h,value,complete,fraction,current,best,efficiency,auto,start,completed}
}

// Existing tracks stay stable; suggestions never overwrite an item or its history.
export function suggestedTopics(goal:PrimaryGoal,today:string,existing:Item[],id:()=>string){
 const track=goalTrack(goal)
 if(track===3)return []
 const key=(i:Item)=>[i.track,i.group.trim().toLowerCase(),i.title.trim().toLowerCase()].join('|')
 const known=new Set(existing.filter(i=>i.kind==='Topic').map(key))
 return seed(today).items.filter(i=>i.kind==='Topic'&&i.track===track&&!known.has(key(i))).map(i=>({...i,id:id(),date:'',time:'',deadline:''}))
}
export function initialPlan(today:string,goal:PrimaryGoal,date:string,name:string,id:()=>string):Plan{
 const items=suggestedTopics(goal,today,[],id)
 const habits=starterHabits(today,items).filter(h=>h.link==='revision'||h.link===['gate','coding','placement','exam'][goalTrack(goal)])
 if(goal.kind==='custom')habits.unshift({name:'Exam study',id:'exam',icon:0,color:4,start:today,kind:'Measure',target:60,unit:'min',link:'exam',logs:{}})
 return {name,goal:4,primaryGoal:goal,examDate:date,items,habits}
}
