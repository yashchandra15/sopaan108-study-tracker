'use client'
import {useEffect,useRef,useState} from 'react'
import {Check,Eye,X} from 'lucide-react'
import {catalogue,originalRoom,roomImage} from './rooms'
import type {Settings} from './core'
import type {Focus} from './sync'
import {AppearancePanel} from './customize'
import {translate} from './locale'

const categories=['All','Favourites',...new Set(catalogue.map(r=>r.category))]

// User uploads stay on the device. A newer built-in choice, even on another
// device, takes precedence without deleting the file or syncing the data URL.
export function usePhoto({owner,data,tell}:Focus){
 const key='s108.room.'+owner,version=data.state.prefs.roomVersion||''
 const [photo,set]=useState({key:'',url:'',version:''})
 useEffect(()=>{
  function load(){
   try{set({key,url:localStorage.getItem(key)||'',version:localStorage.getItem(key+'.version')||''})}catch{}
  }
  const timer=setTimeout(load,0)
  const refresh=(e:StorageEvent)=>{if(e.key===key||e.key===key+'.version')load()}
  window.addEventListener('storage',refresh)
  window.addEventListener('s108-photo',load)
  return ()=>{clearTimeout(timer);window.removeEventListener('storage',refresh);window.removeEventListener('s108-photo',load)}
 },[key])
 function save(url:string){
  try{
   if(url){localStorage.setItem(key,url);localStorage.setItem(key+'.version',version)}
   else{localStorage.removeItem(key);localStorage.removeItem(key+'.version')}
   window.dispatchEvent(new Event('s108-photo'))
   return true
  }catch{tell('Storage unavailable. Try a smaller image.');return false}
 }
 const saved=photo.key===key?photo.url:''
 return {saved,active:photo.version===version?saved:'',save}
}
type Photo=ReturnType<typeof usePhoto>

function RoomImage({id,kind}:{id:number,kind:'thumb'|'preview'|'scene'}){
 const room=catalogue[id],small=kind==='thumb'
 return <picture>
  {room.width&&<source type="image/webp" srcSet={roomImage(id,true)+' 480w, '+roomImage(id)+' '+room.width+'w'}
   sizes={small?'(max-width: 550px) 90vw, 300px':kind==='preview'?'(max-width: 900px) 92vw, 860px':'100vw'}/>}
  <img alt={kind==='preview'?room.name:''} src={roomImage(id,small)} loading={small?'lazy':'eager'} decoding="async"
   style={{objectPosition:kind==='preview'?'center':room.position}}/>
 </picture>
}

export function RoomBackdrop({prefs,custom}:{prefs:Settings,custom:string}){
 const [night,dim]=useState(false)
 useEffect(()=>{
  if(!prefs.daylight)return
  const update=()=>{const hour=new Date(Date.now()+19800000).getUTCHours();dim(hour<6||hour>=18)}
  const first=setTimeout(update,0),interval=setInterval(update,60000)
  return ()=>{clearTimeout(first);clearInterval(interval)}
 },[prefs.daylight])
 const blur=(prefs.blur??0)*.16,brightness=(prefs.brightness??70)/70*(prefs.daylight&&night?.68:1)
 const portrait=!custom&&catalogue[prefs.room].portrait
 return <div className="pw-backdrop" aria-hidden="true" data-portrait={portrait?(prefs.position==='Left'?'right':'left'):undefined}>
  <div className="fw-art" style={{backgroundImage:custom?'url("'+custom+'")':undefined,opacity:(prefs.opacity??100)/100,
   inset:-blur*2,filter:'blur('+blur+'px) brightness('+brightness+')'}}>
   {portrait&&<div className="pw-fill" style={{backgroundImage:'url('+roomImage(prefs.room,true)+')'}}/>}
   {!custom&&<RoomImage id={prefs.room} kind="scene"/>}
  </div>
  <div className="pw-shade" style={{backgroundColor:'rgb(0 0 0 / '+(prefs.overlay??0)+'%)'}}/>
 </div>
}

type Props={focus:Focus,photo:Photo,close:()=>void}
export function Gallery({focus,photo,close}:Props){
 const prefs=focus.data.state.prefs
 const [filter,choose]=useState('All'),[preview,show]=useState<number|null>(null)
 const dialog=useRef<HTMLDialogElement>(null)
 const change=(patch:Partial<Settings>)=>void focus.send({type:'settings',patch})
 const apply=(id:number,pin=false)=>{
  change({room:id,...(pin?{defaultRoom:id}:{})})
  dialog.current?.close()
  close()
 }
 const list=catalogue.map((room,id)=>({...room,id,star:prefs.favouriteRooms?.includes(id)??false}))
  .filter(r=>filter==='All'||r.category===filter||(filter==='Favourites'&&r.star))
  .sort((a,b)=>Number(b.star)-Number(a.star))
 return <>
  <p>Change the view without changing your sound mix. Your default returns when the timer finishes or resets.</p>
  <div className="fw-line">
   {prefs.defaultRoom!=null&&<button className="btn" onClick={()=>apply(prefs.defaultRoom!)}>Use my default · {catalogue[prefs.defaultRoom].name}</button>}
   <button className="link" onClick={()=>{change({room:originalRoom,defaultRoom:null});close()}}>Reset to original · {catalogue[originalRoom].name}</button>
   <AppearancePanel prefs={prefs} change={change}/>
  </div>
  <div className="fw-nav pw-filters" role="group" aria-label="Room categories">
   {categories.map(c=><button key={c} aria-pressed={filter===c} onClick={()=>choose(c)}>{c}</button>)}
  </div>
  {!list.length&&<p>Star a room to see it here.</p>}
  <div className="fw-rooms">{list.map(({name,id,star})=><div key={id}>
   <button className="pw-thumb" aria-pressed={prefs.room===id&&!photo.active} onClick={()=>apply(id)}>
    <RoomImage id={id} kind="thumb"/><b>{name}</b>
   </button>
   <button className="pw-star" aria-pressed={star} aria-label={'Favourite '+name} onClick={()=>void focus.send({type:'favourite',room:id,value:!star})}>{star?'★':'☆'}</button>
   <div className="fw-line pw-room-actions">
    <button aria-label={'Preview '+name} onClick={()=>{show(id);dialog.current?.showModal()}}><Eye/>Preview</button>
    <button disabled={prefs.defaultRoom===id} aria-label={(prefs.defaultRoom===id?'Default · ':'Set as Default · ')+name} onClick={()=>apply(id,true)}>
     {prefs.defaultRoom===id?<><Check/>Default</>:'Set as Default'}
    </button>
   </div>
  </div>)}</div>
  <dialog className="pw-room-dialog pw-preview" ref={dialog} aria-label="Room preview" onClose={()=>show(null)}>
   {preview!=null&&<>
    <div className="fw-line"><h2>{catalogue[preview].name}</h2><button aria-label="Close preview" className="btn" onClick={()=>dialog.current?.close()}><X/></button></div>
    <RoomImage id={preview} kind="preview"/>
    <div className="fw-line"><button className="btn" onClick={()=>apply(preview,true)}>Set as Default</button>
     <button className="btn primary" onClick={()=>apply(preview)}>Apply background</button></div>
   </>}
  </dialog>
  {photo.saved&&<div className="fw-line">
   {!photo.active&&<button className="btn" onClick={()=>{if(photo.save(photo.saved))close()}}>Use my photo</button>}
   <button className="btn" onClick={()=>photo.save('')}>Remove my photo</button>
  </div>}
  <label>Use your own background on this device (JPEG, WebP or PNG, up to 1 MB)<input type="file" accept="image/png,image/webp,image/jpeg" onChange={e=>{
   const file=e.target.files?.[0];if(!file)return
   e.target.value=''
   if(file.size>1000000||!['image/jpeg','image/png','image/webp'].includes(file.type))return focus.tell('Choose a supported image up to 1 MB.')
   const reader=new FileReader()
   reader.onload=()=>{if(photo.save(String(reader.result)))close()}
   reader.onerror=()=>focus.tell('Unable to open this image.')
   reader.readAsDataURL(file)
  }}/></label>
 </>
}

// Keep the picker inside the fullscreen element and the synchronized room mounted.
export function RoomPicker({focus,photo}:Omit<Props,'close'>){
 const dialog=useRef<HTMLDialogElement>(null)
 const [open,set]=useState(false)
 const close=()=>dialog.current?.close()
 return <>
  <button className="pw-change" disabled={!focus.ready} onClick={()=>{set(true);dialog.current?.showModal()}}>{translate(focus.data.state.prefs)('Change room')}</button>
  <dialog className="pw-room-dialog" ref={dialog} aria-label="Focus Rooms" onClose={()=>set(false)}>
   {open&&<div className="fw fw-stack">
    <div className="fw-line"><h2>Focus Rooms</h2><button className="btn" aria-label="Close gallery" onClick={close}><X/></button></div>
    <Gallery focus={focus} photo={photo} close={close}/>
   </div>}
  </dialog>
 </>
}
