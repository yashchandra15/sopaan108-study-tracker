import {z} from 'zod'
const id=z.string().uuid(),flag=z.boolean(),handle=z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{2,23}$/)
const label=(max:number,min=1)=>z.string().trim().min(min).max(max).refine(v=>!v.includes('@')&&!/[\u202a-\u202e]/.test(v))
const photo=z.string().max(12000).regex(/^(?:data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*)?$/)
const count=z.number().int().min(1).max(10000)
const circle={circle:id},person={handle}
const details={name:label(52),photo,description:label(260,0),private:flag,hours:count}
const read=z.object({op:z.literal('read'),scope:z.enum(['exam','friends','circle']),period:z.enum(['today','week','month','all']),metric:z.enum(['time','cycles','consistency','goal','streak','challenges']),query:z.string().trim().max(60),circle:id.optional(),compact:flag.optional(),checklist:flag.optional(),overview:flag.optional()}).transform(p=>
 p.scope==='friends'?{...p,query:p.query.replace(/^@/,'').trim()}:p
)
const write=z.union([
 z.object({op:z.literal('sharing'),...person,fields:z.array(z.enum(['target','weekly','hours','percent','streak','status'])).max(6)}),
 z.object({op:z.literal('cheer'),...person}),
 z.object({op:z.literal('profile'),handle,name:label(42),photo,bio:label(180,0),variant:z.string().trim().toLowerCase().max(42).regex(/^[\p{L}\p{N} .+_-]*$/u).transform(v=>v.replace(/\s+/g,' ')),discoverable:flag,friendsOnly:flag,hours:flag,online:flag,subject:flag,ranked:flag,alerts:flag}),
 z.object({op:z.literal('create'),...details}),
 z.object({op:z.literal('update'),...circle,...details}),
 z.object({op:z.literal('join'),code:z.string().trim().toUpperCase().regex(/^[0-9A-F]{16}$/)}),
 z.object({op:z.enum(['join','leave','mute','hide','unhide','rotate','dismiss','schedule']),...circle}),
 z.object({op:z.enum(['invite','ban','remove','transfer','promote','demote']),...person,...circle}),
 z.object({op:z.enum(['request','accept','removeFriend','block','unblock']),...person}),
 z.object({op:z.literal('report'),reason:label(400),...person}),
 z.object({op:z.literal('report'),reason:label(400),...circle}),
 z.object({op:z.literal('post'),...circle,body:label(600)}),
 z.object({op:z.literal('challenge'),...circle,title:label(70),kind:z.enum(['hours','cycles','days','goals','collective']),target:count}).refine(x=>!['days','goals'].includes(x.kind)||x.target<=7)
])
export const requestSchema=z.object({owner:id,goal:z.number().int().min(0).max(1000000),payload:z.union([read,write])})
