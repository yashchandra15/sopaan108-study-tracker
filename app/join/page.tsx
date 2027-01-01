'use client'
import {useEffect} from 'react'
export default function Join(){
 useEffect(()=>{
  const code=location.hash.slice(1).toUpperCase()
  if(/^[0-9A-F]{16}$/.test(code))sessionStorage.setItem('s108.circle-invitation',code)
  location.replace('/#circles')
 },[])
 return <p>Opening Study Circles…</p>
}
