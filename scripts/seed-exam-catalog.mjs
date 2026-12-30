// Produces a repeatable SQL seed from the versioned, reviewable catalog files.
// No user records are selected, updated or deleted by this seed.
import {readFileSync} from 'node:fs'
const files=['gate-cse','nabard-grade-a-rdbs-general']
const quote=v=>"'"+String(v).replaceAll("'","''")+"'"
const json=v=>quote(JSON.stringify(v))+'::jsonb'
for(const file of files){
 const {subjects,...exam}=JSON.parse(readFileSync(new URL('../data/exams/'+file+'.json',import.meta.url),'utf8'))
 process.stdout.write(`insert into public.exam_catalogs(id,name,configuration) values (${quote(exam.id)},${quote(exam.name)},${json(exam)}) on conflict(id) do update set name=excluded.name,configuration=excluded.configuration;\n`)
 for(const {topics,...s} of subjects){
  process.stdout.write(`insert into public.exam_subjects(exam_id,id,name,configuration) values (${quote(exam.id)},${quote(s.id)},${quote(s.name)},${json(s)}) on conflict(exam_id,id) do update set name=excluded.name,configuration=excluded.configuration;\n`)
  const chapters=new Map(topics.map(t=>[t.chapterId??s.id+'-syllabus',t.chapter??'Syllabus']))
  for(const [id,name] of chapters)process.stdout.write(`insert into public.exam_chapters(exam_id,subject_id,id,name) values (${quote(exam.id)},${quote(s.id)},${quote(id)},${quote(name)}) on conflict(exam_id,subject_id,id) do update set name=excluded.name;\n`)
  for(const t of topics)process.stdout.write(`insert into public.exam_topics(exam_id,subject_id,chapter_id,id,title,configuration) values (${quote(exam.id)},${quote(s.id)},${quote(t.chapterId??s.id+'-syllabus')},${quote(t.id)},${quote(t.title)},${json(t)}) on conflict(exam_id,id) do update set subject_id=excluded.subject_id,chapter_id=excluded.chapter_id,title=excluded.title,configuration=excluded.configuration;\n`)
 }
}
