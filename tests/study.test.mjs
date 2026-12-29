import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
const require = createRequire(import.meta.url)
const ts = require('typescript')
// Load the original TS model exactly as used by Next.js.
require.extensions['.ts'] = (module, file) => {
  const source = readFileSync(file, 'utf8')
  module._compile(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file)
}
const model = require(join(process.cwd(),'app/model.ts'))
const study = require(join(process.cwd(),'app/study.ts'))
const today = '2026-12-29'

test('the seeded legacy plan remains valid with habits and supports JSONB round trips',()=>{
 const p=model.seed(today)
 p.habits=model.starterHabits(today,p.items)
 const roundTrip=JSON.parse(JSON.stringify(p))
 assert.deepEqual(model.planner.parse(roundTrip),roundTrip)
})
test('editable revision suggestions and countdown use IST dates',()=>{
 assert.deepEqual(study.suggested(today),['2026-12-30','2027-01-01','2027-01-05','2027-01-19'])
 assert.equal(study.diffDays(study.examDefault,today),39)
 assert.equal(model.stamp(new Date('2026-12-29T18:30:00Z')),'2026-12-30')
})
test('mock analytics normalize scores and group tagged mistakes',()=>{
 const mock={...model.blank('Mock test',0,today,'mock'),title:'Mock',done:today,score:'42/60',mistakes:[{subject:'DBMS',tag:'Concept',count:2},{subject:'dbms',tag:'Time pressure',count:1}]}
 assert.equal(study.scorePercent('42/60'),70)
 assert.equal(study.scorePercent('12/10'),null)
 const result=study.results([mock])
 assert.equal(result.scores[0].pct,70)
 assert.equal(result.weak[0].total,3)
})
test('calendar export includes an IST alert for future reminders only',()=>{
 const items=[{...model.blank('Revision',0,'2026-12-28','past'),title:'Past review'},{...model.blank('Goal',0,'','goal'),title:'Study goal',deadline:'2027-01-02'}]
 const events=study.reminders(items)
 assert.equal(events.length,2)
 const ics=study.calendar(events,today)
 assert.match(ics,/20270102T033000Z/)
 assert.match(ics,/TRIGGER:-PT15M/)
 assert.doesNotMatch(ics,/Past review/)
})
