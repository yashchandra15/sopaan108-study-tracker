'use client'
import {useId,useState} from 'react'
import {Eye,EyeOff} from 'lucide-react'
export function PasswordInput({label,value,onChange,autoComplete,minLength,disabled=false}:{label:string,value:string,onChange:(value:string)=>void,autoComplete:'current-password'|'new-password',minLength?:number,disabled?:boolean}){
 const id=useId(),[visible,setVisible]=useState(false)
 const Icon=visible?EyeOff:Eye
 return <div className="password-field"><label htmlFor={id}>{label}</label><div className="password-control">
 <input id={id} type={visible?'text':'password'} value={value} onChange={e=>onChange(e.target.value)} autoComplete={autoComplete} required minLength={minLength} disabled={disabled}/>
 <button className="icon password-toggle" type="button" aria-label={(visible?'Hide ':'Show ')+label.toLowerCase()} aria-controls={id} aria-pressed={visible} disabled={disabled} onClick={()=>setVisible(v=>!v)}><Icon aria-hidden="true"/></button>
 </div></div>
}
