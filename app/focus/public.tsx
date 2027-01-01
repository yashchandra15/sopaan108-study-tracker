import Link from 'next/link'
import Guest from './guest'
import {ThemeToggle} from '../appearance'

const invite=process.env.NEXT_PUBLIC_SOPAAN_DISCORD_URL
const community=invite&&/^https:\/\/(discord\.gg\/|discord\.com\/invite\/)[A-Za-z0-9_-]+$/.test(invite)?invite:null
const pages:Record<string,[string,string]>={
 timer:['Pomodoro timer','Choose one task, focus for 25 minutes and take a five-minute break. Change the timing to suit your day.'],
 'study-timer':['Study timer','Split a chapter into tasks. Pick one, start a session and see your study time by day and subject.'],
 'aesthetic-timer':['Aesthetic focus timer','Choose a room, add rain or stars and mix a soundscape. Your own background photo stays in this browser.'],
 stopwatch:['Study stopwatch','Count up while you practise. Pause for interruptions and finish to save the time you actually studied.'],
 '20-minute-timer':['20-minute timer','Try a short revision session. Choose one topic, close your notes and recall what you remember.'],
 '25-minute-timer':['25-minute timer','Set aside one focused block for a problem, a chapter or a practice set.'],
 'pomofocus-alternative':['A Pomofocus alternative for studying','Looking for a Pomodoro timer with a study planner? Try tasks, estimated finish times, ambient rooms and a focus calendar together.'],
 install:['Install Sopaan108','Open your study tracker in its own window on supported browsers.'],
 terms:['Terms of use','Sopaan108 is a personal study planner and focus timer.']
}
export function toolMetadata(tool:string){
 const [title,description]=pages[tool]
 return {title:title+' | Sopaan108',description,alternates:{canonical:'https://sopaan108-study-tracker.vercel.app/'+tool}}
}
export default function Tool({tool}:{tool:string}){
 const [title,description]=pages[tool],terms=tool==='terms',install=tool==='install'
 return <div className="pw-public">
 <div className="fw-line"><Link prefetch={false} className="pw-brand" href="/timer">Sopaan108</Link><div className="fw-line">{community&&<a href={community} rel="noopener noreferrer" target="_blank">Discord</a>}<ThemeToggle/><Link prefetch={false} className="btn" href="/login">Sign in</Link></div></div>
 <h1>{title}</h1><p>{description}</p>
 {!terms&&!install&&<Guest preset={tool==='20-minute-timer'?20:tool==='25-minute-timer'?25:undefined} watch={tool==='stopwatch'}/>}
 <article className="panel">{terms?<><h2>Using the tracker</h2><p>Keep your account credentials private. Use the service lawfully and only upload material you have permission to use. Do not interfere with other users or try to access their data.</p>
 <h2>Your records</h2><p>You control your tasks and notes. Back up important records. Clearing browser storage removes guest records and any changes still waiting to sync. Availability, notifications and uninterrupted timing depend on your browser and device.</p>
 <h2>External services</h2><p>If you enable an external player, that provider’s terms and privacy practices also apply. You can withdraw player permission in Sound Studio.</p></>:<>
 {install?<><h2>Desktop</h2><p>Open this site in Chrome or Edge. Choose Install from the address bar or browser menu, then launch Sopaan108 from your apps.</p><h2>Mobile</h2><p>On Android, open the browser menu and choose Install app or Add to Home screen. On iPhone or iPad, use Safari’s Share menu and choose Add to Home Screen.</p></>:<>
 <h2>How to use a focus block</h2><p>Set a small goal, select it in Focus Tasks and start the timer. The clock keeps counting while you change tabs. When it rings, step away. After four rounds the default break is longer.</p>
 <h2>Why use breaks?</h2><p>A planned pause gives you a chance to notice fatigue and choose your next task. Compare short and long sessions in Analytics to find a rhythm you can repeat.</p></>}
 <h2>Can I study offline?</h2><p>Open the <Link prefetch={false} href="/timer">guest timer</Link> online first. After it is cached, reopen it offline in this browser. Guest records stay on this device. Sign in and use Pomodoro World settings to preview an import. Your private plan needs a connection to reopen.</p>
 <h2>Can the clock stay on top?</h2><p>Use Picture in Picture where available. Otherwise use the mini timer inside Sopaan108. Browser and battery settings can delay alerts. External music needs a connection.</p>
 </>}</article>
 <div className="fw-line pw-links">{Object.entries(pages).filter(([key])=>key!==tool).map(([key,[label]])=><Link prefetch={false} key={key} href={'/'+key}>{label}</Link>)}<Link prefetch={false} href="/privacy">Privacy</Link></div></div>
}
