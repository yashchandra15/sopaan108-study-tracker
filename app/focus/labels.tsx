import {shift,type Item} from '../model'
import {useState} from 'react'
export function nextOccurrence(i:Item,today:string,id:string):Item|null{
 if(i.kind!=='Task'||!i.repeat||i.repeat==='Never'||!i.done)return null
 let date=shift(today,i.repeat==='Weekly'?7:1)
 if(i.repeat==='Weekdays')while([0,6].includes(new Date(date).getUTCDay()))date=shift(date,1)
 const offset=i.deadline&&i.date?Math.max(0,(Date.parse(i.deadline)-Date.parse(i.date))/86400000):0
 return {...i,date,id,deadline:i.deadline?shift(date,offset):'',done:'',actual:0,template:false}
}
export function LabelTools({item,patch,items}:{item:Item,patch:(v:Partial<Item>)=>void,items:Item[]}){
 const [name,set]=useState(''),[color,tint]=useState('#267b73')
 const labels=item.labels||[]
 const choices=[...new Map(items.flatMap(x=>x.labels||[]).map(v=>[v.name,v])).values()]
 function add(label:{name:string,color:string}){
  if(!label.name||labels.length>=12)return
  patch({labels:[...labels.filter(v=>v.name!==label.name),label]});set('')
 }
 return <div className="fw fw-stack"><div className="fw-line">{labels.map(l=><button className="btn" type="button" key={l.name} onClick={()=>patch({labels:labels.filter(x=>x.name!==l.name)})}><i className="pw-dot" style={{background:l.color}}/>{l.name} ×</button>)}</div>
 <div className="fw-line"><input placeholder="New label" aria-label="Label name" maxLength={30} value={name} onChange={e=>set(e.target.value)}/><input type="color" aria-label="Label colour" value={color} onChange={e=>tint(e.target.value)}/><button type="button" className="btn" onClick={()=>add({name:name.trim(),color})} disabled={!name.trim()||labels.length>=12}>Add label</button></div>
 {choices.length>0&&<select value="" aria-label="Reuse a label" onChange={e=>add(choices[Number(e.target.value)])}><option value="" disabled>Reuse label</option>{choices.map((l,k)=><option key={l.name} value={k}>{l.name}</option>)}</select>}
 {item.kind==='Task'&&<><label>Repeat after completion<select value={item.repeat||'Never'} onChange={e=>patch({repeat:e.target.value as Item['repeat']})}>{['Never','Daily','Weekdays','Weekly'].map(v=><option key={v}>{v}</option>)}</select></label>
 <label className="fw-check"><input type="checkbox" checked={!!item.template} onChange={e=>patch({template:e.target.checked})}/>Keep as a reusable template</label></>}
 </div>
}
