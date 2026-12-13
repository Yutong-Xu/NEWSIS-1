"use client";

import type { Course, Plan } from '@/lib/courses';
import { useLanguage } from './language';
import { Select } from './ui/select';

export function PlanPicker({course,plans,onAdd,onCreate,maxPlans}:{course:Course;plans:Record<string,Plan>;onAdd:(target:string)=>void;onCreate?:()=>void;maxPlans?:number}){
 const en=useLanguage()==='en';
 const elig=(course as Course&{_eligibility?:{reasonZh:string;reasonEn:string}|null})._eligibility;
 const reason=en?(elig?.reasonEn??'Not eligible for this course'):(elig?.reasonZh??'暂不满足选课条件');
 const descId=`picker-reason-${course.id}`;
 return <span title={course.eligible?undefined:reason} className="plan-picker-wrap">
  {!course.eligible&&<span id={descId} className="sr-only">{en?`Cannot add: ${reason}`:`无法加入：${reason}`}</span>}
  <Select
  className="btn plan-picker"
  aria-label={en?`Add ${course.id} to a plan`:`将 ${course.id} 加入计划`}
  aria-disabled={!course.eligible||undefined}
  aria-describedby={!course.eligible?descId:undefined}
  value=""
  disabled={!course.eligible}
  onChange={target=>{if(target==='__new_plan__')onCreate?.();else if(target)onAdd(target)}}
 >
  <option value="">{en?'Add to Plan…':'加入计划…'}</option>
  {Object.entries(plans).map(([name,p])=>(
   // a plan that already holds the course can't take it again — disable that option but
   // keep every other plan selectable
   <option key={name} value={name} disabled={p.ids.includes(course.id)||undefined}>{name}{p.ids.includes(course.id)?(en?' (already added)':'（已加入）'):''}</option>
  ))}
  {onCreate&&<option value="__new_plan__" disabled={maxPlans!==undefined&&Object.keys(plans).length>=maxPlans}>{en?'＋ Create new plan':'＋ 新建计划'}</option>}
 </Select></span>;
}
