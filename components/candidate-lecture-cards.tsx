"use client";

import {Check, Clock3, Eye, Plus, TriangleAlert, UserRound, X} from 'lucide-react';
import type {Course,Plan} from '@/lib/courses';
import {conflictWith,slot} from '@/lib/courses';
import {lectureSections,sectionsOfKind,withSection} from '@/lib/api';
import {useLanguage} from './language';
import {Button} from './ui/button';
import {Select} from './ui/select';
import {CandidateVariantList,meetingLabel} from './candidate-variant-list';

type Props={
 course:Course;
 choices:string[];
 plans:Record<string,Plan>;
 active:string;
 sidebar:boolean;
 tourTarget:boolean;
 plannedCourses:Course[];
 onDetail:(choice:string)=>void;
 onRemoveCourse:()=>void;
 onUse:(plan:string,choice:string)=>void;
 onSave:(previous:string[],next:string[])=>void;
};

export function CandidateLectureCards({course,choices,plans,active,sidebar,tourTarget,plannedCourses,onDetail,onRemoveCourse,onUse,onSave}:Props){
 const en=useLanguage()==='en';
 const lectures=lectureSections(course);
 const multi=lectures.length>1;
 const inPlans=Object.entries(plans).filter(([,p])=>p.ids.includes(course.id));
 const planChoice=(plan:Plan)=>plan.sections?.[course.id]??lectures[0]?.sectionCode??'';
 const plansByChoice=new Map<string,string[]>();
 for(const [name,plan] of inPlans){
  const choice=planChoice(plan);
  plansByChoice.set(choice,[...(plansByChoice.get(choice)??[]),name]);
 }
 return <>
  {(lectures.length?lectures:[undefined]).map((lecture,index)=>{
   const code=lecture?.sectionCode??'';
   const label=multi?`${course.id} · ${code}`:course.id;
   const projected=withSection(course,code);
   const tutorials=sectionsOfKind(course,'TUT').filter(t=>!t.linkedLectureCodes?.length||t.linkedLectureCodes.includes(code));
   const saved=tutorials.map(t=>`${code}:${t.sectionCode}`).filter(choice=>choices.includes(choice)||plansByChoice.has(choice));
   const usedBy=inPlans.filter(([,plan])=>planChoice(plan).split(':')[0]===code).map(([name])=>name);
   const current=usedBy.includes(active)?planChoice(plans[active]):undefined;
   const detailChoice=current??saved[0]??code;
   const clash=conflictWith(plannedCourses,projected);
   const options=saved.length?[...(choices.includes(code)||plansByChoice.has(code)?[code]:[]),...saved]:[code];
   const direct=sidebar&&!multi&&options.length===1;
   const tour=tourTarget&&index===0?'candidate-plan-add':undefined;
   const details=en?`View course details for ${label}`:`查看课程详情 ${label}`;
   return <article className={`candidate candidate-card${clash?' has-conflict':''}`} key={code} data-testid={multi?`candidate-${course.id}-${code}`:`candidate-${course.id}`}>
    <div className="candidate-top">
     <Button variant="bare" className="candidate-details" onClick={()=>onDetail(detailChoice)} aria-label={details} title={details}>
      <b>{label}</b><Eye size={14} aria-hidden="true"/>
     </Button>
     <Button variant="bare" className="candidate-remove" aria-label={en?`Remove ${course.id} from candidates`:`从候选列表移除整门 ${course.id}`} title={inPlans.length?(en?'Remove from all plans first':'请先从所有计划中移除课程'):(en?'Remove this course from candidates':'从候选列表移除整门课程')} disabled={inPlans.length>0} onClick={onRemoveCourse}><X size={16} aria-hidden="true"/></Button>
    </div>
    <strong>{en?course.english:course.title}</strong>
    {usedBy.length>0&&<div className="course-plan-tags">{usedBy.map(name=><span className="tag" key={name}><Check size={12} aria-hidden="true"/>{name}</span>)}</div>}
    {multi&&lecture&&<span className="candidate-lec-fact"><UserRound size={15} aria-hidden="true"/>{en?lecture.instructorEn:lecture.instructorZh}</span>}
    <span className="candidate-lec-fact">{multi&&<Clock3 size={15} aria-hidden="true"/>}{multi&&lecture?meetingLabel(lecture,en):slot(projected,en)}</span>
    <div className="candidate-lec-meta"><span className="tag">{course.credits} {en?'credits':'学分'}</span><span className="seat-label">{projected.seats} {en?'seats left':'余位'}</span></div>
    {clash&&<span className="conflict-hint"><TriangleAlert size={12} aria-hidden="true"/>{en?`Time conflict with ${clash.id}`:`与 ${clash.id} 时间冲突`}</span>}
    {!sidebar&&(!course.eligible||projected.seats<=0)&&<div className="candidate-flags">
     {!course.eligible&&<span className="tag warn">{en?'Prereq not met':'先修未满足'}</span>}
     {projected.seats<=0&&<span className="tag warn">{en?'Full':'已满'}</span>}
    </div>}
    {tutorials.length>0&&<CandidateVariantList courseId={course.id} lecture={code} tutorials={tutorials} saved={saved} plansByChoice={plansByChoice} onSave={next=>onSave(saved,next)}/>}
    {direct?<Button variant="default" data-tour={tour} className="candidate-add" disabled={current===options[0]} onClick={()=>onUse(active,options[0])}>
     {current===options[0]?<><Check size={15}/>{en?`In ${active}`:`已在 ${active}`}</>:<><Plus size={15}/>{en?`Add to ${active}`:`加入 ${active}`}</>}
    </Button>:<div className="candidate-plan-action" data-tour={tour}>
     <Select value="" aria-label={en?`Add ${label} to a plan`:`将 ${label} 加入计划`} disabled={!course.eligible} onChange={value=>{
      if(!value)return;
      const [target,choice]=JSON.parse(value);
      onUse(target,choice);
     }}>
      <option value="">{en?'Add to Plan…':'加入计划…'}</option>
      {Object.keys(plans).flatMap(name=>options.map(choice=>{
       const used=plansByChoice.get(choice)?.includes(name);
       const tut=choice.split(':')[1];
       const suffix=options.length>1?` · ${tut??(en?'Lecture only':'仅 LEC')}`:'';
       const value=JSON.stringify([name,choice]);
       return <option key={value} value={value} disabled={used}>{name}{suffix}{used?' ✓':''}</option>;
      }))}
     </Select>
    </div>}
   </article>;
  })}
 </>;
}
