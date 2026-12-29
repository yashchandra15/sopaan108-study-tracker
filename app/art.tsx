const glints=<g fill="#fff" strokeWidth="1.7"><path d="M18 23q1 7 6 8-5 1-6 8-1-7-6-8 5-1 6-8ZM128 42q1 5 5 6-4 1-5 6-1-5-5-6 4-1 5-6Z"/><circle cx="33" cy="15" r="1.6" fill="#262828"/></g>
function Books(){return <>
<ellipse cx="75" cy="96" rx="57" ry="5" fill="#f9bc94" stroke="none"/>
<path fill="#ff7953" d="M17 66 93 55l25 8-2 17-74 15-25-10q-6-10 0-19Z"/>
<path fill="#fff8e8" d="m43 79 74-14q-4 7 0 13L43 92q-4-5 0-13Z"/>
<path d="m47 85 27-5m12-2 26-5M18 67l24 11m-17-5-1 10m5-8-1 10" fill="none" strokeWidth="1.45"/>
<path fill="#f9b843" d="m26 47 64-10 32 10v17L54 76 26 65q-7-9 0-18Z"/>
<path d="m27 48 28 11 67-12" fill="none"/>
<path fill="#fff9e9" d="m55 60 67-11q-3 6 0 13L55 73q-5-6 0-13Z"/>
<path d="m61 65 33-5m7-1 16-3" strokeWidth="1.2"/>
<path fill="#ff6b40" d="m23 30 62-8 29 8-1 17-63 11-28-11q-6-9 1-17Z"/>
<path d="m23 31 27 10 64-11M31 38l-1 9m5-8-1 10" fill="none"/>
<path fill="#fff9e9" d="m50 42 64-10q-4 6-1 13L50 55q-4-6 0-13Z"/>
<path d="m54 48 52-9" strokeWidth="1.3"/>
<path d="m82 43 11-2 1 18-6-4-5 6Z" fill="#323234"/>
<g transform="rotate(14 80 24)"><path fill="#ffbf38" d="M44 23h60v8H44z"/><path d="m44 23-13 4 13 4Z" fill="#fff"/><path d="m38 25-6 2 6 2Z"/><path fill="#ff7551" d="M99 23h9q7 4 0 8h-9Z"/><path d="M94 23v8M46 27h39" strokeWidth="1.2"/></g>
<path d="m108 11 5-6m2 13 9-3M8 50l5 2" fill="none"/>
</>}
function Laptop(){return <>
<ellipse cx="73" cy="94" rx="60" ry="6" fill="#c5b3f5" stroke="none"/>
<path d="M14 79 26 23q1-5 6-6l77-6q6 0 6 5l-9 55-80 11Z" fill="#9775ec"/>
<path d="m17 79 12-55q.5-4 5-4l77-5q4 0 4 4l-10 54Z" fill="#b39af8"/>
<path fill="#393443" d="m24 74 10-48 74-5-8 47Z"/>
<path strokeWidth="1.2" stroke="#c5b7ee" d="m36 33 66-5"/>
<path d="m40 29 1 0m4 0 1 0m4-1 1 0" stroke="#ffb789"/>
<path d="m54 43-12 8 9 7m29-17 10 7-13 8m-6-19L60 61" fill="none" stroke="#f9f4ff" strokeWidth="3.5"/>
<path fill="#9772dd" d="m14 79 91-8 24 13-1 5-85 10q-5 .5-9-2L14 84Z"/>
<path fill="#d5c3ff" d="m14 79 91-8 24 13-88 10Z"/>
<path d="m29 80 70-6 13 6-69 7Z" fill="#54446c" strokeWidth="1.1"/>
<path stroke="#c5a5fa" d="m35 83 70-7m-64 3 10 6m1-7 10 6m0-7 10 6m0-7 10 6m0-7 10 6m0-7 10 6" strokeWidth="1.4"/>
<path d="m65 88 22-2 4 2-22 2Z" fill="#f6efff" strokeWidth="1.2"/>
<path d="m120 28 8-5m-7 13 10 1M6 63l6 1" fill="none"/>
</>}
function Bag(){return <>
<ellipse cx="76" cy="95" rx="58" ry="5" fill="#88d5be" stroke="none"/>
<g transform="rotate(7 95 40)">
<rect x="69" y="9" width="51" height="72" rx="4" fill="#fffef1"/>
<circle cx="84" cy="22" r="5" fill="#76d2b3"/><path d="M95 19h16M95 24h11M78 34h32M78 40h26" fill="none" strokeWidth="1.7"/>
</g>
<g transform="rotate(-6 64 64)">
<path d="M43 44V33q0-6 7-6h23q6 0 6 6v12h-7V34H50v10Z" fill="#356a5b"/>
<rect x="12" y="41" width="96" height="53" rx="7" fill="#379a7d"/>
<rect x="18" y="41" width="90" height="53" rx="6" fill="#5fc4a4"/>
<path d="M18 47q0-6 6-6h78q6 0 6 6v13q-1 6-42 9-40 0-48-8Z" fill="#83d6b9"/>
<path d="M27 72v14m4-14v14M97 48h4v7" stroke="#377f69" strokeWidth="1.5" fill="none"/>
<rect x="56" y="61" width="15" height="14" rx="3" fill="#ffcd71"/>
<path d="M61 68h5"/>
</g>
<circle cx="110" cy="80" r="17" fill="#f4fff8"/><path d="m102 80 6 6 10-13" strokeWidth="3.4" fill="none"/>
<path d="m43 17-4-7m11 5 1-8" fill="none"/>
</>}
export default function Art({n}:{n:number}){return <svg aria-hidden="true" className="illustration" viewBox="0 0 140 108" fill="#25272b" stroke="#272629" strokeWidth="2.15" strokeLinecap="round" strokeLinejoin="round">{glints}{[<Books key={0}/>,<Laptop key={1}/>,<Bag key={2}/>][n]}</svg>}
