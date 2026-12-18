"use client";

import {useState} from 'react';
import type {ApiSection} from '@/lib/api';
import {dayNames,dayNamesEn,time} from '@/lib/courses';
import {useLanguage} from './language';
import {Button} from './ui/button';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogTrigger} from './ui/dialog';

type Props={
 courseId:string;
 lecture:string;
 tutorials:ApiSection[];
 saved:string[];
 plansByChoice:Map<string,string[]>;
 onSave:(choices:string[])=>void;
};

export function meetingLabel(section:ApiSection,en:boolean){
 return section.meetings.map(m=>`${(en?dayNamesEn:dayNames)[m.dayOfWeek]??m.dayOfWeek} ${time(m.startMin/60)}–${time(m.endMin/60)}`).join(' / ');
}

export function CandidateVariantList({courseId,lecture,tutorials,saved,plansByChoice,onSave}:Props){
 const en=useLanguage()==='en';
 const [open,setOpen]=useState(false);
 const [draft,setDraft]=useState<string[]>([]);
 const choiceFor=(t:ApiSection)=>`${lecture}:${t.sectionCode}`;
 const selected=tutorials.filter(t=>saved.includes(choiceFor(t)));
 const label=en?'Choose TUT':'选择 TUT';
 return <div className="candidate-tutorials">
  <Dialog open={open} onOpenChange={next=>{if(next)setDraft(saved);setOpen(next)}}>
   <DialogTrigger className="btn candidate-choose-tut" aria-label={`${label} · ${courseId} ${lecture}`}>{label}</DialogTrigger>
   <DialogContent className="candidate-tut-dialog sm:max-w-md">
    <DialogHeader>
     <DialogTitle>{label} · {courseId} {lecture}</DialogTitle>
     <DialogDescription>{en?'Save one or more tutorials as candidates. Each plan uses one tutorial at a time.':'可同时保存多个候选习题班。每个计划只能选用其中一个。'}</DialogDescription>
    </DialogHeader>
    <div className="tutorial-options">
     {tutorials.map(t=>{
      const choice=choiceFor(t);
      const plans=plansByChoice.get(choice);
      return <label key={choice}>
       <input type="checkbox" checked={draft.includes(choice)} disabled={!!plans}
        onChange={e=>setDraft(e.target.checked?[...draft,choice]:draft.filter(item=>item!==choice))}/>
       <span><b>{t.sectionCode}</b> · {meetingLabel(t,en)}
        <small>{t.availableSeats} {en?'seats left':'余位'}{plans&&(en?' · In ':' · 已在 ')}{plans?.join(', ')}</small>
       </span>
      </label>;
     })}
    </div>
    <div className="button-row">
     <Button onClick={()=>setOpen(false)}>{en?'Cancel':'取消'}</Button>
     <Button variant="primary" onClick={()=>{onSave(draft);setOpen(false)}}>{en?'Save':'保存'}</Button>
    </div>
   </DialogContent>
  </Dialog>
  {selected.length>0&&<ul className="candidate-tut-summary" aria-label={en?'Saved tutorials':'已选习题班'}>
   {selected.map(t=><li key={t.id}><b>{t.sectionCode}</b> <span>{meetingLabel(t,en)}</span></li>)}
  </ul>}
 </div>;
}
