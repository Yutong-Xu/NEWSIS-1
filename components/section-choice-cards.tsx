"use client";

import {Check, Clock3, TriangleAlert, UserRound} from 'lucide-react';
import type {Course} from '@/lib/courses';
import {conflictWith, dayNames, dayNamesEn, time} from '@/lib/courses';
import {sectionsOfKind, withSection, type ApiSection} from '@/lib/api';
import {useLanguage} from './language';
import {Button} from './ui/button';

type Props={course:Course;choice:string;onSelect:(choice:string)=>void;otherCourses:Course[]};

function meetingText(section:ApiSection,en:boolean){
 return section.meetings.map(m=>`${(en?dayNamesEn:dayNames)[m.dayOfWeek]??m.dayOfWeek} ${time(m.startMin/60)}–${time(m.endMin/60)}${m.room?` · ${m.room}`:''}`).join(' / ');
}

export function SectionChoiceCards({course,choice,onSelect,otherCourses}:Props){
 const en=useLanguage()==='en';
 const lectures=sectionsOfKind(course,'LEC');
 const tutorials=sectionsOfKind(course,'TUT');
 const [selectedLecture,selectedTutorial]=choice.split(':');
 return <div className="section-choice-grid">
  {lectures.map(lecture=>{
   const tutorialOptions=tutorials.filter(t=>!t.linkedLectureCodes?.length||t.linkedLectureCodes.includes(lecture.sectionCode));
   const selected=selectedLecture===lecture.sectionCode;
   const lectureChoice=lecture.sectionCode;
   const lectureConflict=conflictWith(otherCourses,withSection(course,lectureChoice));
   return <section className={`section-choice-card${selected?' selected':''}`} key={lecture.id}>
    <Button variant="bare" className="section-choice-lec" aria-pressed={selected} onClick={()=>onSelect(lectureChoice)}>
     <span className="section-choice-head"><strong>{lecture.sectionCode}</strong><span>{lecture.availableSeats} {en?'seats left':'余位'}</span>{selected&&<Check size={17} aria-hidden="true"/>}</span>
     <span><UserRound size={15} aria-hidden="true"/>{en?lecture.instructorEn:lecture.instructorZh}</span>
     <span><Clock3 size={15} aria-hidden="true"/>{meetingText(lecture,en)}</span>
     {lectureConflict&&<span className="section-choice-conflict"><TriangleAlert size={15} aria-hidden="true"/>{en?`Conflicts with ${lectureConflict.id}`:`与 ${lectureConflict.id} 时间冲突`}</span>}
    </Button>
    {tutorialOptions.length>0&&<div className="section-choice-tutorials">
     <strong>{en?'Choose a tutorial':'选择对应 TUT'}</strong>
     <Button variant="bare" className={selected&&!selectedTutorial?'selected':''} aria-pressed={selected&&!selectedTutorial} onClick={()=>onSelect(lectureChoice)}>{en?'Lecture only':'只选 LEC'}</Button>
     {tutorialOptions.map(tutorial=>{
      const variant=`${lecture.sectionCode}:${tutorial.sectionCode}`;
      const chosen=choice===variant;
      const collision=conflictWith(otherCourses,withSection(course,variant));
      return <Button variant="bare" key={tutorial.id} className={`section-choice-tutorial${chosen?' selected':''}`} aria-pressed={chosen} onClick={()=>onSelect(variant)}>
       <span><b>{tutorial.sectionCode}</b> · {meetingText(tutorial,en)}</span>
       <small>{tutorial.availableSeats} {en?'seats':'余位'}{collision?` · ${en?'Conflict':'冲突'}`:''}</small>
      </Button>;
     })}
    </div>}
   </section>;
  })}
 </div>;
}
