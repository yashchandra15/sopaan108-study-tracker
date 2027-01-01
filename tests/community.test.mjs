import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
const require=createRequire(import.meta.url)
const ts=require('typescript')
require.extensions['.tsx']=require.extensions['.ts']=(module,file)=>{
 module._compile(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file)
}
const React=require('react')
const {renderToStaticMarkup}=require('react-dom/server')
const render=(C,props)=>renderToStaticMarkup(React.createElement(C,props))
const {requestSchema}=require('../app/community/validate.ts')
const {defaults,sections,badges}=require('../app/community/model.ts')
const {initial,apply,eventSchema,emptyLink,minute}=require('../app/focus/core.ts')
const {createUniversalPlan}=require('../app/model.ts')
const {Challenges,Overview,Ranking,RankTable,Widget}=require('../app/community/board.tsx')
const {Circles,Buddies}=require('../app/community/circles.tsx')
const {ProfileEditor}=require('../app/community/common.tsx')
const Live=require('../app/community/live.tsx').default
const owner=crypto.randomUUID(),circle=crypto.randomUUID()
const profile={op:'profile',handle:'study_today',name:'Student',bio:'',photo:'',variant:'cse',ranked:false,discoverable:false,friendsOnly:false,online:false,hours:false,subject:false,alerts:false}
const read={...defaults,op:'read'}
const body=payload=>({owner,goal:4,payload})
test('community API validates invite codes, private fields, role commands and image sources',()=>{
 const valid=p=>requestSchema.safeParse(body(p)).success
 assert.ok(valid(profile))
 assert.ok(valid({op:'join',code:'1234abcdef567890'}))
 assert.ok(!valid({op:'join',code:'invalid'}))
 assert.ok(!valid({...profile,name:'test@example.com'}))
 assert.ok(!valid({...profile,photo:'https://example.org/photo.png'}))
 assert.ok(!valid({op:'promote',circle}))
 assert.ok(!valid({...read,metric:'manual'}))
 assert.deepEqual(requestSchema.parse(body({...read,score:999,actor:'other'})).payload,read)
})
test('buddy search trims the optional @ without changing circle queries or treating wildcards specially',()=>{
 const search=(query,scope='friends')=>requestSchema.parse(body({...read,query,scope})).payload.query
 assert.equal(search('  @TeAm  '),'TeAm')
 assert.equal(search('  Study Name '),'Study Name')
 assert.equal(search('@a_b%'),'a_b%')
 assert.equal(search(' @CirCle ', 'circle'),'@CirCle')
 const html=render(Buddies,{ctx:{data:{students:[],friends:[],blocked:[],board:{rows:[],count:0,activity:[]}}},query:'@a'})
 assert.match(html,/after the optional @/)
 assert.doesNotMatch(html,/No matches/)
})
test('community route refuses unsigned, cross-site and wrong-owner requests, never accepts caller authority',async()=>{
 let user=null
 const calls=[]
 const admin={rpc(fn,args){calls.push({fn,args});return {data:{ok:true,profile:{}}}},
  from(name){
   assert.equal(name,'sc_friends')
   return {select(column){assert.equal(column,'sender');return this},
    eq(field,id){assert.equal(field,'accepted');assert.equal(id,true);return this},
    or(value){assert.equal(value,'sender.eq.'+owner+',recipient.eq.'+owner);return this},
    limit(n){assert.equal(n,1);return {data:[{sender:owner}]}}}
  }}
 for(const [file,exports] of [['server',{authenticatedClient:async()=>({user})}],['admin',{adminClient:()=>admin}]]){
  require.cache[require.resolve('../lib/supabase/'+file+'.ts')]={exports,loaded:true}
 }
 const {POST}=require('../app/api/community/route.ts')
 const post=(data,site='same-origin')=>POST(new Request('http://localhost/api/community',{method:'POST',headers:{'content-type':'application/json','sec-fetch-site':site},body:JSON.stringify(data)}))
 assert.equal((await post(body(read))).status,401)
 user={id:owner}
 assert.equal((await post(body(read),'cross-site')).status,403)
 assert.equal((await post({...body(read),owner:crypto.randomUUID()})).status,403)
 assert.equal((await post(body({op:'award',ms:1000}))).status,400)
 assert.equal(calls.length,0)
 const r=await post(body({...read,me:'other'}))
 assert.equal(r.status,200);assert.match(r.headers.get('Cache-Control'),/no-store/)
 assert.deepEqual(calls[0],{fn:'sc_read',args:{me:owner,track:4,p:read}})
 assert.equal((await post(body(profile))).status,200)
 assert.equal(calls[1].fn,'sc_change')
 const dashboard=await (await post(body({...read,compact:true,checklist:true}))).json()
 assert.equal(dashboard.invited,true)
 assert.ok(!JSON.stringify(dashboard).includes(owner))
})
const plan=createUniversalPlan('2027-01-01',[{name:'GATE',kind:'gate',targetDate:'2027-02-06',dailyHours:2,subjects:[]}],'Test')
test('each room timer starts on consent, honors pauses and preserves personal presets',()=>{
 const s=initial()
 s.state.prefs.focus=50
 const start=Date.parse('2027-01-01T10:00:00+05:30')
 const step=(state,m,command)=>apply(state,eventSchema.parse({at:start+m*minute,id:crypto.randomUUID(),command,expected:state.state.token}),plan)
 const begin={type:'start',mode:'Focus',link:emptyLink(4),roomMinutes:25}
 const a=step(s,0,begin),b=step(s,0,begin)
 assert.notEqual(a.state.run.id,b.state.run.id)
 assert.equal(a.state.run.planned,25*minute)
 assert.equal(a.state.prefs.focus,50)
 const paused=step(b,5,{type:'control',action:'pause'})
 const done=step(a,25,{type:'control',action:'expire'})
 const partial=step(paused,25,{type:'control',action:'finish'})
 assert.equal(done.rows[0].spans[0][1]-start,25*minute)
 assert.equal(partial.rows[0].spans[0][1]-start,5*minute)
 assert.throws(()=>step(s,0,{...begin,roomMinutes:999}))
})
const mine={handle:'learner',name:'Learner',photo:'',mine:true,rank:103,move:2,ms:60000,score:60000,today:60000,total:60000,rounds:0,pomodoros:0,week:60000,month:60000,days:1,streak:1,best:1,goal:1,weekRounds:0,weekDays:1,goals:0,record:60000,challenges:0}
const board={rows:[],mine,count:103,weekly:60000,monthly:60000,winners:[],activity:[]}
test('personal result is retained outside top 100 and empty rankings invent no data',()=>{
 const view=render(RankTable,{board})
 assert.match(view,/#103/);assert.match(view,/Up 2/)
 assert.match(render(RankTable,{board:{...board,mine:null,count:0}}),/No visible participants/)
 assert.deepEqual(badges(mine),[])
 assert.ok(badges({...mine,week:36000000}).includes('10 focused hours'))
})
test('all six community destinations render without leaking private account or planner fields',()=>{
 const c={name:'Test circle',photo:'',id:circle,role:'admin',members:1,hours:10,private:true}
 const data={entry:{goal:4,ranked:true,pool:circle,variant:'cse'},profile:{...profile,display_name:'Student'},board,circles:[c],friends:[],blocked:[],students:[],hidden:[],updates:[],room:{members:[],role:'admin',challenges:[],posts:[]},now:Date.now(),buddiesOnline:0}
 const ctx={data,circle:c,change:()=>{},go:()=>{},select:()=>{}}
 const snapshot=initial()
 snapshot.state.prefs.room=22
 const live=render(Live,{ctx,focus:{data:snapshot,ready:true},offset:0})
 assert.match(live,/room22\.webp/)
 assert.match(live,/Change room/)
 assert.equal(sections.length,6)
 for(const [C,p,expected] of [[Overview,ctx,'Exam Rank Board'],[Ranking,{ctx,filters:defaults},'Compare with'],[Challenges,ctx,'Weekly focus challenges'],[Circles,{ctx,code:'',query:''},'Join by code'],[Buddies,{ctx,query:''},'Find study buddies'],[Live,{ctx,focus:{data:initial()},offset:0},'Synchronized'],[Widget,{data},'Buddies focusing'],[ProfileEditor,{data:{profile:null,entry:null},goal:plan.goals[0]},'Join Sopaan Community']]){
  const html=render(C,p)
  assert.ok(html.includes(expected),expected)
  assert.ok(!html.includes(owner))
  assert.ok(!html.includes('secret-note'))
 }
})

test('small boards skip the podium and distinguish a solo viewer from a single peer',()=>{
 const self={...mine,rank:1},other={...self,mine:false,handle:'buddy'},third={...other,handle:'peer'}
 const view=(rows,me=self)=>render(RankTable,{board:{...board,rows,count:rows.length,mine:me},invite:'Invite a buddy'})
 const solo=view([self])
 assert.match(solo,/Invite a buddy/)
 assert.doesNotMatch(solo,/sc-podium|<table/)
 const peer=view([other],{...self,rank:null})
 assert.match(peer,/@buddy/)
 assert.doesNotMatch(peer,/sc-podium|first here/)
 assert.doesNotMatch(view([self,other]),/sc-podium/)
 assert.match(view([self,other]),/<table/)
 assert.match(view([self,other,third]),/sc-podium/)
 assert.match(view([],null),/Invite a buddy/)
})

test('circle reporting and exit decisions use ownership, active count and eligible successors',()=>{
 const {leaveOptions}=require('../app/community/circles.tsx')
 const c={name:'Circle',id:circle,role:'admin',members:1,hours:10,private:true,photo:''}
 const room={role:'admin',members:[{...mine,role:'admin'}],posts:[],challenges:[]}
 const card=role=>render(Circles,{ctx:{circle:{...c,role},data:{room:{...room,role},board,circles:[{...c,role}],hidden:[],friends:[]}},code:'',query:''})
 assert.doesNotMatch(card('admin'),/>Report</)
 assert.match(card('member'),/>Report</)
 assert.match(card('admin'),/Leave circle/)
 assert.equal(leaveOptions(c,room).action,'delete')
 const full={...c,members:2}
 assert.deepEqual(leaveOptions(full,room),{action:'transfer',choices:[]})
 const person={handle:'reader',role:'moderator'}
 const members=[...room.members,person,{handle:'former',role:'banned'}]
 assert.deepEqual(leaveOptions(full,{...room,members}),{action:'transfer',choices:[person]})
 assert.equal(leaveOptions(full,{...room,members:[...members,{role:'admin'}]}).action,'leave')
 assert.equal(leaveOptions(c,{...room,role:'member'}).action,'leave')
})

test('only the overview shows the hero and all community pages retain controls',()=>{
 const {CommunityHeader}=require('../app/community/index.tsx')
 for(const overview of [true,false]){
  const html=render(CommunityHeader,{overview,label:'GATE · CSE',profile(){},refresh(){}})
  assert.equal(html.includes('Study Together.'),overview)
  assert.equal(html.includes('sc-hero'),overview)
  assert.match(html,/Profile &amp; privacy/)
  assert.match(html,/Refresh community/)
  assert.match(html,/GATE · CSE/)
 }
})
test('sidebar sections start expanded with a distinct labelled control for each region',()=>{
 const {SidebarSection}=require('../app/sidebar.tsx')
 const html=renderToStaticMarkup(React.createElement('nav',{},['Workspace','Sopaan Community','Preparation'].map(title=>React.createElement(SidebarSection,{owner,title,key:title},'Item'))))
 const ids=[...html.matchAll(/aria-controls="([^"]+)"/g)].map(m=>m[1])
 assert.equal(new Set(ids).size,3)
 for(const id of ids)assert.ok(html.includes('id="'+id+'"'))
 assert.equal(html.match(/aria-expanded="true"/g).length,3)
 assert.ok(!html.includes(owner))
})

test('number labels use singular for one member, participant, day and round',()=>{
 const {quantity}=require('../app/community/model.ts')
 for(const unit of ['member','participant','round','day']){
  assert.equal(quantity(1,unit),'1 '+unit)
  for(const value of [0,2])assert.equal(quantity(value,unit),value+' '+unit+'s')
 }
 const html=render(RankTable,{board:{...board,count:1,mine:null,rows:[{...mine,mine:false,rank:1,score:1}]},metric:'cycles'})
 assert.match(html,/1 participant ·/)
 assert.match(html,/1 round</)
 assert.doesNotMatch(html,/1 participants|1 rounds/)
})
test('weekly limits use Monday IST, credit today at most once and distinguish closed from completed',()=>{
 const {weekWindow,weeklyLimits}=require('../app/community/week.ts')
 const sunday=Date.parse('2027-01-03T23:30:00+05:30')
 const monday=Date.parse('2027-01-04T00:00:00+05:30')
 assert.equal(weekWindow(sunday).reset,monday)
 assert.equal(weekWindow(monday).reset,monday+7*86400000)
 const stats=(patch={},now=sunday)=>({now,entry:{goal:4,target_ms:60*minute},board:{...board,weekly:0,mine:{...mine,week:0,today:0,weekDays:6,goals:4,...patch}}})
 const check=weeklyLimits(stats(),2)
 assert.equal(check('days',7),'open')
 assert.equal(check('goals',5),'closed')
 assert.equal(check('hours',1),'closed')
 assert.equal(check('collective',1),'open')
 assert.equal(check('cycles',31),'closed')
 assert.equal(weeklyLimits(stats({today:minute}),1)('days',7),'closed')
 assert.equal(weeklyLimits(stats({today:60*minute}),1)('goals',5),'closed')
 assert.equal(weeklyLimits(stats({today:45*minute}),1)('goals',5),'open')
 assert.equal(weeklyLimits(stats({weekDays:7}),1)('days',7),'complete')
 assert.equal(weeklyLimits(stats({weekDays:0},monday),1)('days',7),'open')
 const html=render(Challenges,{data:stats({today:minute}),busy:false})
 assert.match(html,/Monday at midnight IST/)
 assert.match(html,/No longer possible this week/)
})
test('dashboard checklist offers real next steps and disappears when all are complete',()=>{
 const {GettingStarted}=require('../app/getting-started.tsx')
 const props={dailyHours:2,finished:false,invited:false}
 const html=render(GettingStarted,props)
 assert.match(html,/1 of 3/)
 for(const label of ['Set a daily goal','Finish one Pomodoro','Invite a buddy','Dismiss getting started checklist'])assert.ok(html.includes(label))
 assert.match(render(GettingStarted,{...props,finished:true}),/2 of 3/)
 assert.equal(render(GettingStarted,{...props,finished:true,invited:true}),'')
})
