// Catalog data is shared, read-only. Personal progress belongs to the goal in plans.data.
import gate from '../data/exams/gate-cse.json'
import nabard from '../data/exams/nabard-grade-a-rdbs-general.json'

export type ExamSubject = {
 id:string; name:string; studyHours:number; section:string; phases:string[];
 prelimsMarks:number|null; prelimsQuestions:number|null; weightage?:{min:number;max:number;group:string;official:boolean}; topics:ExamTopic[]
}
export type ExamTopic={id:string;title:string;chapter?:string;chapterId?:string;priority?:'High'|'Medium'|'Normal';difficulty?:'Easy'|'Moderate'|'Difficult';resourceUrl?:string;syllabusUrl?:string}
export type ExamResource={id:string;title:string;type:string;year?:number;phases?:string[];sizeMB?:number;pageCount?:number;url?:string;folderUrl?:string;fileUrl?:string|null}
export type ExamCatalogEntry={
 tools?:{topicDetails?:boolean;priorityTopics?:boolean;pyqTracking?:boolean;structuredMocks?:boolean;smartPlanner?:boolean;analytics?:boolean;autoRevision?:boolean;yearSelection?:boolean};
 cycles?:Record<string,{dates:string[];status:string;source:string}>;
 schemaVersion:number; id:string; name:string; organization:string; post:string; stream:string; lastReviewed:string; sourceNotes:string[];
 sources:Record<string,string>;
 cycle:{label:string;status:string;[key:string]:unknown};
 eligibility:Record<string,unknown>; phases:Record<string,unknown>; subjects:ExamSubject[];
 studyPlan:{totalHours:number;subjectHours:number;revisionAndMocksHours:number;revisionIntervalsDays:number[];suggestedFullMocks:number;fullMockStartCompletionPct:number;note:string};
 cutoffHistory:{maxMarks:Record<string,number>;records:({year:number;stream:string;status:string}&Record<string,unknown>)[];note:string};
 historicalAnalysis:{year:number;phase:string;subject:string;questions:Record<string,number>}[];
 resources:ExamResource[];studyResources:Record<string,string[]>;career:{roleSummary:string[];salaryNote:string};
 trackerDefaults:{progressScope:string;statusOptions:string[];habitSuggestions:string[];dashboardCards:string[];showUnrelatedExamCards:boolean};
}
// To introduce another detailed exam, add its dataset and register it here.
export const examCatalog={nabard:nabard as unknown as ExamCatalogEntry,'gate-cse':gate as unknown as ExamCatalogEntry}
export type CatalogKind=keyof typeof examCatalog
export const examKinds=Object.keys(examCatalog) as CatalogKind[]
export function examFor(kind:string):ExamCatalogEntry|undefined{
 return Object.hasOwn(examCatalog,kind)?examCatalog[kind as CatalogKind]:undefined
}
export function examDates(exam:ExamCatalogEntry){
 const phases=Object.keys(exam.phases)
 return Object.fromEntries(phases.flatMap(phase=>{
  const value=exam.cycle[phase]
  return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?[[phase,value]]:[]
 }))
}
export const firstPhase=(exam:ExamCatalogEntry)=>Object.keys(exam.phases)[0]
export function examDefaultDate(exam:ExamCatalogEntry){return Object.values(examDates(exam))[0]??''}
export function defaultExamSettings(exam:ExamCatalogEntry){
 return {phaseDates:examDates(exam),subjectHours:Object.fromEntries(exam.subjects.map(s=>[s.id,s.studyHours])),revisionHours:exam.studyPlan.revisionAndMocksHours,...(exam.tools?.yearSelection?{year:Number(examDefaultDate(exam).slice(0,4))}: {})}
}
export type ExamSettings=ReturnType<typeof defaultExamSettings>
export function phaseLabel(value:string){return value==='prelims'?'Prelims':value==='mains'?'Mains':value==='final'?'Final merit':value.split('-').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ')}
export function resourceUrl(r:ExamResource){return r.fileUrl||r.url||r.folderUrl}

export const examDateNote=(exam:ExamCatalogEntry,year?:number,date?:string)=>exam.tools?.yearSelection?(exam.cycles?.[String(year)]?.dates.includes(date??'')?exam.cycles[String(year)].status+' · confirm your admit card.':'Manually selected target; official date not verified.'):'Dates from the supplied dataset are provisional; verify the official notice.'
