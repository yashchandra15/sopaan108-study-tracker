import {eq} from 'drizzle-orm'
import {getDb} from '../db'
import {plans} from '../db/schema'
import {identity} from './store'
import {seed,stamp,starterHabits} from './model'
import Planner from './planner'
export const dynamic="force-dynamic"
export default async function Home(){
 const owner=await identity()
 if(!owner)return <a href="/signin-with-chatgpt?return_to=/" target="_top">Sign in to Sopaan108</a>
 const db=getDb(), today=stamp()
 let row=await db.select().from(plans).where(eq(plans.owner,owner)).get()
 if(!row){
  await db.insert(plans).values({owner,version:1,data:JSON.stringify(seed(today))}).onConflictDoNothing()
  row=await db.select().from(plans).where(eq(plans.owner,owner)).get()
 }
 const plan=JSON.parse(row!.data)
 plan.habits??=starterHabits(today,plan.items)
 return <Planner initial={plan} version={row!.version} todayKey={today} hour={new Date(Date.now()+19800000).getUTCHours()}/>
}
