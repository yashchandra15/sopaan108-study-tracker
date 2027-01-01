'use client'
import {useState,useEffect} from 'react'
import {z} from 'zod'
import type {Focus} from './sync'

export function embed(input:string){
 try{
  const u=new URL(input.trim())
  if(u.protocol!=='https:'||u.username||u.password||u.port)return null
  const host=u.hostname.replace(/^(www|music|m)\./,'')
  const parts=u.pathname.split('/').filter(Boolean)
  if(host==='open.spotify.com'){
   if(parts[0]?.startsWith('intl-'))parts.shift()
   if(parts[0]==='embed')parts.shift()
   if(parts.length===2&&['track','album','playlist','artist','show','episode'].includes(parts[0])&&/^[A-Za-z0-9]{22}$/.test(parts[1]))
    return {provider:'Spotify',src:'https://open.spotify.com/embed/'+parts.join('/')}
  }
  if(host==='youtube.com'||host==='youtu.be'||host==='youtube-nocookie.com'){
   const video=host==='youtu.be'?parts[0]:parts[0]==='watch'?u.searchParams.get('v'):['embed','shorts','live'].includes(parts[0])?parts[1]:''
   if(video&&/^[a-zA-Z0-9_-]{11}$/.test(video))return {provider:'YouTube',src:'https://www.youtube-nocookie.com/embed/'+video}
   const playlist=u.searchParams.get('list')
   if(parts[0]==='playlist'&&playlist&&/^[a-zA-Z0-9_-]{10,90}$/.test(playlist))return {provider:'YouTube',src:'https://www.youtube-nocookie.com/embed/videoseries?list='+playlist}
  }
 }catch{/* invalid URL */}
 return null
}
export const musicList=z.array(z.object({
 url:z.string().max(1024).refine(v=>!!embed(v)),name:z.string().min(1).max(60),
 playlist:z.string().max(50),favourite:z.boolean(),played:z.number().nonnegative()
})).max(120)
export const mediaKey=(owner:string)=>'s108.media.'+owner
export function library(owner:string){
 try{return musicList.parse(JSON.parse(localStorage.getItem(mediaKey(owner))||'[]'))}catch{return []}
}
export function Media({focus,visible,paused}:{focus:Focus,visible:boolean,paused:boolean}){
 const {owner,tell}=focus
 const station=process.env.NEXT_PUBLIC_CLAUDE_FM_URL
 const live=station&&embed(station)?.provider==='YouTube'?station:null
 const key=mediaKey(owner),permission='s108.consent.'+owner
 const [tracks,set]=useState<z.infer<typeof musicList>>([]),[active,play]=useState(''),[consent,allow]=useState(false)
 const [filter,choose]=useState('All'),[request,ask]=useState('')
 useEffect(()=>{
  const load=()=>{set(library(owner));allow(localStorage.getItem(permission)==='yes')}
  const id=setTimeout(load,0)
  window.addEventListener('storage',load);window.addEventListener('s108-library',load)
  return ()=>{clearTimeout(id);window.removeEventListener('storage',load);window.removeEventListener('s108-library',load)}
 },[owner,permission])
 function save(list:typeof tracks){
  try{localStorage.setItem(key,JSON.stringify(musicList.parse(list)));set(list)}
  catch{tell('Could not save this link. Check storage and the 120-track limit.')}
 }
 function permissionFor(ok:boolean){
  localStorage.setItem(permission,ok?'yes':'no');allow(ok)
  if(!ok){play('');ask('')}
 }
 function start(url:string,approved=consent){
  if(!approved){ask(url);return}
  ask('');play(url);save(tracks.map(t=>t.url===url?{...t,played:Date.now()}:t))
 }
 const track=tracks.find(t=>t.url===active)||(live&&active===live?{url:live,name:'Claude FM'}:null),player=track&&embed(track.url)
 const list=tracks.filter(t=>filter==='All'||(filter==='Favourites'?t.favourite:filter==='Recent'?t.played>0:filter==='List · '+t.playlist))
 if(filter==='Recent')list.sort((a,b)=>b.played-a.played)
 if(!visible&&!track)return null
 return <section className={'fw panel pw-media '+(visible?'':'pw-docked')}>
 {visible&&<><h2>Music library</h2>{live&&<button className="btn" onClick={()=>start(live)}>Play Claude FM</button>}<p>Links and playlists stay on this device. Paste a YouTube video, live stream or playlist, or an open.spotify.com link. Some providers require their own sign-in or play button.</p>
 <form className="fw-stack" onSubmit={e=>{
  e.preventDefault();const f=new FormData(e.currentTarget),url=String(f.get('url')).trim(),name=String(f.get('name')).trim(),playlist=String(f.get('playlist')).trim()
  const v=embed(url)
  if(!v||!name)return tell('Use a supported YouTube or Spotify link and a title.')
  if(tracks.some(t=>embed(t.url)?.src===v.src))return tell('Already in your library.')
  save([...tracks,{name,url,playlist,played:0,favourite:false}]);choose('All');e.currentTarget.reset()
 }}>
 <input aria-label="Music URL" placeholder="YouTube or Spotify URL" type="url" name="url" maxLength={1024} required/>
 <div className="fw-line"><input aria-label="Track name" name="name" placeholder="Track name" maxLength={60} required/><input aria-label="Playlist name" name="playlist" placeholder="Playlist (optional)" maxLength={50}/><button className="btn">Save link</button></div></form>
 <select aria-label="Music filter" value={filter} onChange={e=>choose(e.target.value)}>{['All','Favourites','Recent',...new Set(tracks.filter(t=>t.playlist).map(t=>'List · '+t.playlist))].map(t=><option key={t}>{t}</option>)}</select>
 {list.map(t=><div className="fw-line" key={t.url}><button className="link" onClick={()=>start(t.url)}>Play {t.name}</button><small>{embed(t.url)?.provider} · {t.playlist}</small>
 <button aria-label={'Favourite '+t.name} aria-pressed={t.favourite} onClick={()=>save(tracks.map(x=>x===t?{...x,favourite:!t.favourite}:x))}>{t.favourite?'★':'☆'}</button>
 <button onClick={()=>{save(tracks.filter(x=>x!==t));if(t.url===active)play('');if(t.url===request)ask('');choose('All')}}>Remove</button></div>)}
 {request&&!consent&&<div className="pw-consent"><p>Allow external players on this device? YouTube or Spotify will receive connection information and may use cookies. You can withdraw permission here.</p><button className="btn primary" onClick={()=>{permissionFor(true);start(request,true)}}>Allow and load</button> <button onClick={()=>ask('')}>Cancel</button></div>}
 {consent&&<button className="link" onClick={()=>permissionFor(false)}>Revoke external player permission</button>}</>}
 {track&&player&&consent&&<><div className="fw-line"><b>{track.name}</b><button onClick={()=>play('')}>Close player</button></div>
 {paused?<p>External player stopped for break.</p>:<iframe key={player.src} src={player.src} title={track.name} allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" height={player.provider==='YouTube'?220:152}/>}</>}
 </section>
}
