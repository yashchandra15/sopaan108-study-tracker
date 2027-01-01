// Original, deterministic paper-cut landscapes. Regenerate with node scripts/focus-art.mjs.
import {readFileSync,writeFileSync} from 'node:fs'
const colors=[
 ['#516479','#f4bca8','#884f64','#293d4c','#0e2832'],['#824536','#fec977','#874932','#4c2c2c','#271d25'],
 ['#151f45','#6b8eb3','#394676','#283456','#111a35'],['#374576','#feb77d','#9d6574','#4a405e','#182941'],
 ['#080d28','#44467e','#857ed8','#333456','#141933'],['#25174c','#fe5490','#773f96','#362762','#171633'],
 ['#16424f','#fcda9e','#568877','#265155','#112f38'],['#90578a','#ffbb77','#bb6367','#5b4066','#24253e'],
 ['#493566','#ffa565','#a75554','#672e40','#301f32'],['#859996','#ffe6b5','#9d8272','#5b5351','#353039']]
const rep=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const rect=(x,y,w,h,c,o=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" opacity="'+o+'"/>'
const path=(d,c,o=1)=>'<path d="'+d+'" fill="'+c+'" opacity="'+o+'"/>'
const dot=(x,y,r,c,o=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" opacity="'+o+'"/>'
colors.forEach(([sky,light,far,mid,near],k)=>{
 let seed=234+k
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const city=k===2||k===5,inside=[1,4,8,9].includes(k),space=k===4,sea=k===7
 const sunX=k%2?890:280
 let art='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 850" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="'+sky+'"/><stop offset=".65" stop-color="'+light+'"/><stop offset="1" stop-color="'+mid+'"/></linearGradient><radialGradient id="gl"><stop stop-color="#ffe4a2" stop-opacity=".76"/><stop offset="1" stop-color="#ffb674" stop-opacity="0"/></radialGradient></defs>'
 art+=rect(0,0,1200,850,'url(#s)')+rep(space?550:130,()=>dot(rand()*1200,rand()*330,rand()*1.7,'white',rand()*.9))
 art+=dot(sunX,302,230,'url(#gl)')+dot(sunX,302,space?130:56,'#fff1c8',.94)
 if(space)art+=dot(845-590,272,127,'#906eae')+'<ellipse cx="280" cy="302" rx="227" ry="38" transform="rotate(-25 280 302)" fill="none" stroke="#f4bfad" stroke-width="9"/>'
 else art+=rep(26,()=>{const x=rand()*1200,y=rand()*410;return path('M'+x+' '+y+'q95 -14 180 0t85 0l-130 4Z','#fffad8',.12)})
 if(city){
  for(const [j,c] of [far,mid,near].entries())art+=rep(18,i=>{
   const x=i*73-30*rand(),y=260+j*110+rand()*210
   return rect(x,y,80,610,c)+rect(x+15,y-35,3,40,c)+rep(35,t=>rect(x+6+t%5*14,y+13+Math.floor(t/5)*24,7,10,t%6?'#ffe4b3':'#57efff',rand()*.7))+(k===5?rect(x+5,y+4,2,175,'#ff76c9'):'')
  })
  art+=rep(500,()=>{const x=rand()*1200,y=rand()*850;return path('M'+x+' '+y+'l-7 26 9 -26Z','#e6f7ff',.2)})
 }else if(!space){
  for(const [j,c] of [far,mid,near].entries()){
   let y=390+j*106
   art+=path('M-40 855 '+rep(65,i=>{y+=(rand()-.5)*46;return 'L'+(i*20-40)+' '+(y+Math.sin(i/6+k)*50+(sea?130:0))})+'V860Z',c,.78)
  }
  art+=rect(0,560,1200,300,mid)+rep(320,i=>rect((i%2?sunX-80+rand()*130:rand()*1200),560+rand()*290,3+rand()*95,rand()*3,'#ffe4b2',rand()*.45))
 }
 if(k===3||k===6){
  for(const side of [0,1])art+=rep(52,()=>{
   const x=rand()*422,y=675+x*.39,h=(95+rand()*285)*(1-x/500)
   return '<g transform="translate('+(side?1200-x:x)+' '+y+') scale('+h/200+')">'+rect(-4,-140,8,290,near)+rep(7,n=>path('M0 '+(-210+n*24)+'l-'+(16+n*6)+' 75 34 -11  '+(n*12-2)+' 11Z',near))+'</g>'
  })
  if(k===6)art+=rect(810,522,190,132,near)+path('M775 536L886 429 1030 536Z',near)+rect(845,555,48,52,'#ffb961')+rect(861,555,4,52,near)+dot(864,579,105,'url(#gl)')
 }
 if(k===0)art+=rect(165,353,21,330,near)+rect(367,353,21,330,near)+rect(127,389,299,14,near)+path('M90 306Q280 340 461 306L441 332Q275 365 105 332Z',near)+rep(190,()=>dot(930+rand()*290,rand()*170,8+rand()*36,rand()>.5?'#b26782':'#de99a4',.87))
 if(inside){
  art+=rect(0,0,1200,79,near)+rect(0,725,1200,150,near)
  const w=k===1?231:115
  for(const x of [0,1200-w]){
   art+=rect(x,0,w,850,near)+rect(x===0?w+74:x-90,0,13,730,near)
   if(k===1)art+=rep(6,i=>rect(x,128+i*114,w,9,mid)+rep(13,n=>{const h=45+rand()*52;return rect(x+10+n*16,128+i*114-h,13,h,[mid,far,light,sky][Math.floor(rand()*4)],.67)+rect(x+10+n*16,105+i*114,13,3,light,.6)}))
  }
  art+=rect(0,680,1200,26,near)+rect(110,0,980,20,mid)
  if(k===8||k===1)art+=rep(2,i=>rect(257+i*680,0,3,181,near)+dot(258+i*680,200,111,'url(#gl)')+dot(258+i*680,200,24,'#ffdc8b')+rect(229+i*680,167,58,10,near))
  if(k===9)art+=rect(222,565,10,126,near)+path('M159 584L199 514H253L298 584Z',near)+rect(804,650,143,27,far)+rect(804,620,166,25,near)
 }
 if(sea)art+=path('M0 639Q190 595 350 806T1200 780V850H0Z',near)+path('M57 778Q108 523 155 371Q124 592 110 773Z',near)+rep(12,i=>'<g transform="rotate('+(i*30)+' 155 371)">'+path('M155 371Q248 293 367 388Q260 344 155 371',near)+'</g>')
 art+=rep(240,()=>dot(rand()*1200,rand()*850,rand()*1.6,'white',.16))+'</svg>'
 writeFileSync('public/focus/room'+k+'.svg',art.replace(/\d+\.\d+/g,v=>Number(v).toFixed(1)))
})

// Variants retain the existing palette, horizon and responsive framing.
const newRooms=[
 '<path d="M0 405H1200V850H0Z" fill="#588798"/>'+rep(22,i=>rect(i*57,445+i%7*53,77,3,'#ffdfb5',.58))+rep(14,i=>dot(i*96,180+Math.sin(i)*38,80+i%4*13,'#ffebdc',.78)),
 '<path fill="#c9b7b2" d="M0 610L510 104 570 155 635 116 1200 630Z"/><path fill="#60627c" d="M0 610L510 104 440 280 541 261 346 610Z"/><path fill="#2b2a42" d="M0 650L260 563 650 850H0Z"/>'+dot(235,482,12,'#161429')+path('M219 497H250L262 565 245 564 233 528 222 569 207 574Z','#242336')+rect(202,495,20,33,'#e47746'),
 rep(5,i=>{const x=838+i*55,y=346-[20,50,130,60,24][i];return rect(x,y,58,510-y,'#372e50')+path('M'+(x-12)+' '+y+'l41 -80 42 80Z','#613658')+rect(x+27,y+20,7,28,'#fbdaa3')})+rep(13,i=>'<ellipse cx="'+i*103+'" cy="'+(480+i%3*24)+'" rx="235" ry="48" fill="#e3d4e6" opacity=".28"/>'),
 rect(0,0,1200,65,'#161931')+rect(0,700,1200,150,'#342431')+rep(4,i=>rect(48+360*i,0,23,700,'#131524'))+rect(0,390,1200,18,'#131524')+dot(210,530,198,'url(#gl)')+rect(206,520,10,188,'#222338')+path('M134 547L170 458H247L288 547Z','#e59766')+rect(868,627,76,80,'#fbcb98')+dot(944,660,26,'#fbcb98')+dot(950,660,16,'#372536')
]
newRooms.forEach((art,i)=>writeFileSync('public/focus/room'+(i+10)+'.svg',readFileSync('public/focus/room'+[7,3,8,2][i]+'.svg','utf8').replace('</svg>',art+'</svg>')))
