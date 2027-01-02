'use client'
import {useCallback,useEffect,useId,useState,type ReactNode} from 'react'
import {ChevronDown} from 'lucide-react'

// A preference is local to this account on this browser. Storage can be
// unavailable in private browsing, so the control also works in memory.
export function useDeviceFlag(owner:string,name:string){
 const key='s108.ui.'+owner+'.'+name
 const [saved,set]=useState({key:'',value:false})
 useEffect(()=>{
  function read(){
   try{set({key,value:localStorage.getItem(key)==='1'})}catch{set({key,value:false})}
  }
  const timer=setTimeout(read,0)
  const sync=(event:StorageEvent)=>{if(event.key===key)read()}
  window.addEventListener('storage',sync)
  return ()=>{clearTimeout(timer);window.removeEventListener('storage',sync)}
 },[key])
 const update=useCallback((value:boolean)=>{
  set({key,value})
  try{localStorage.setItem(key,value?'1':'0')}catch{/* use in-memory state */}
 },[key])
 return [saved.key===key&&saved.value,update,saved.key===key] as const
}

export function SidebarSection({owner,title,children}:{owner:string,title:string,children:ReactNode}){
 const id=useId()
 const [collapsed,save]=useDeviceFlag(owner,'nav.'+title)
 return <>
  <small><button className="nav-toggle" aria-label={(collapsed?'Expand ':'Collapse ')+title} title={(collapsed?'Expand ':'Collapse ')+title} aria-expanded={!collapsed} aria-controls={id} onClick={()=>save(!collapsed)}>{title}<ChevronDown/></button></small>
  <div id={id} hidden={collapsed}>{children}</div>
 </>
}
