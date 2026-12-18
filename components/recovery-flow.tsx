"use client";
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, CircleX, LoaderCircle, TriangleAlert } from 'lucide-react';
import { type Course, evaluateBackups, slot, findCourse, dayNames, dayNamesEn, time } from '@/lib/courses';
import { lectureSections } from '@/lib/api';
import { alternativeLectures, registrationCheck, submitRegistration, type RegistrationResults } from '@/lib/registration';
import { Timetable } from './timetable';
import { useLanguage } from './language';
import { Hint } from './hint';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';

type Props = {
 choiceFor:(id:string)=>string;
 onLectureRegistered:(course:Course,choice:string)=>void;
 planName:string; plans:Record<string,Course[]>; backups:string[];
 results:RegistrationResults; registered:Course[];
 onCommit:(results:RegistrationResults,successful:Course[],positions?:Record<string,number>,details?:Record<string,{reasonZh:string;reasonEn:string}>)=>void;
 onSelectPlan:(name:string)=>void; onReplace:(from:string,to:string)=>void;
 onDetail:(course:Course)=>void; onExplore:()=>void; onRegistered:()=>void; onEdit:()=>void;
};

export function RecoveryFlow({choiceFor,onLectureRegistered,planName,plans,backups,results,registered,failDetails={},onCommit,onSelectPlan,onReplace,onDetail,onExplore,onRegistered,onEdit,creditLimit=18,windowOpen=true,simulatedFullCourse}:Props&{failDetails?:Record<string,{reasonZh:string;reasonEn:string}>;creditLimit?:number;windowOpen?:boolean;simulatedFullCourse?:string}){
 const en=useLanguage()==='en';
 const tr=(zh:string,english:string)=>en?english:zh;
 const [busy,setBusy]=useState('');
 const [simulateFull,setSimulateFull]=useState(false);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const lock=useRef(false);
 /* P2-10: deliberately no unmount cleanup - a submission in flight must complete even if the user navigates away */
 const list=plans[planName]??[];
 const registeredIds=new Set(registered.map(c=>c.id));
 const failed=list.filter(c=>results[c.id]==='failed'||results[c.id]==='waitlist');
 const pending=list.filter(c=>!results[c.id]);
 const complete=list.length>0&&list.every(c=>registeredIds.has(c.id));
 const firstFailed=failed[0];
 const backupCheck=firstFailed?evaluateBackups(firstFailed,backups.filter(id=>!registeredIds.has(id)&&id!==firstFailed.id),registered):null;
 const replacement=backupCheck?.pick?.course;
 const replacementCheck=replacement?registrationCheck([replacement],registered):null;
 const title=(c:Course)=>en?c.english:c.title;
 function blockers(target:Course[],forFallback=false):string[]{
  const c=registrationCheck(target,registered);const reasons:string[]=[];
  if(!target.length)reasons.push(tr('计划暂无课程。','This plan has no courses.'));
  if(c.credits>creditLimit)reasons.push(tr(`包含已注册课程后共 ${c.credits} 学分，超过 ${creditLimit} 学分上限。`,`${c.credits} credits including registered courses exceeds the ${creditLimit}-credit limit.`));
  if(c.conflicts.length)reasons.push(tr('时间冲突：','Time conflict: ')+c.conflicts.map(pair=>pair.map(x=>x.id).join(' / ')).join('; '));
  if(c.ineligible.length)reasons.push(tr('未满足选课资格：','Eligibility not met: ')+c.ineligible.map(x=>x.id).join(', '));
  if(c.sectionChanges.length)reasons.push(tr('这些课程的班次与已注册班次不同，请先到加选 / 退选处理：','These sections differ from your registered sections. Use Add / Drop first: ')+c.sectionChanges.map(x=>x.id).join(', '));
  if(forFallback){
   const unavailable=c.additions.filter(x=>x.seats<=0||results[x.id]==='failed'||results[x.id]==='waitlist');
   if(unavailable.length)reasons.push(tr('仍不可注册：','Still unavailable: ')+unavailable.map(x=>x.id).join(', '));
  }
  return reasons;
 }
 const reasons=blockers(list);
 const lectureGroups=failed.flatMap(c=>{
  const base=findCourse(c.id);
  const lectures=lectureSections(base);
  if(lectures.length<2||registeredIds.has(c.id))return [];
  const choice=choiceFor(c.id);
  const current=choice.split(':')[0]||lectures[0].sectionCode;
  const options=alternativeLectures(base,choice,{creditLimit,windowOpen,registered});
  options.sort((a,b)=>Number(!!a.issue)-Number(!!b.issue));
  return [{c,current,options}];
 });
 const bestLecture=lectureGroups.find(g=>g.options.some(o=>!o.issue));
 const fallbackPlans=Object.entries(plans).filter(([name])=>failed.length&&name!==planName).map(([name,target])=>({
  name,target,problems:blockers(target,true),check:registrationCheck(target,registered)
 }));
 const bestPlan=!bestLecture&&windowOpen?fallbackPlans.find(p=>!p.problems.length&&p.check.additions.length):undefined;
 const recommended=<strong className="recovery-pick">{tr('推荐','Recommended')}</strong>;
 function submit(targetName:string,target:Course[],fallback=false,replaceFrom?:string){
  if(lock.current||blockers(target,fallback).length)return;
  const newCourses=target.filter(c=>!results[c.id]);
  if(!newCourses.length)return;
  lock.current=true;setBusy(targetName);
  // the 'full' scenario targets the user-selected course (P0-6), defaulting to the demo storyline course
  const simulated=simulateFull&&!fallback?(simulatedFullCourse||'CSC4130'):'';
  timer.current=setTimeout(()=>{
   // simulation: optionally force CSC4130 full for the recovery demo
   const effectiveTarget=simulated?target.map(c=>c.id===simulated?{...c,seats:0}:c):target;
   const engine=submitRegistration(effectiveTarget,{creditLimit,windowOpen,registered});
   const batch={results:{} as RegistrationResults,successful:engine.successful};
   for(const o of engine.outcomes)batch.results[o.courseId]=o.status==='registered'?'registered':o.status==='waitlist'?'waitlist':'failed';
   const details:Record<string,{reasonZh:string;reasonEn:string}>={};
   for(const o of engine.outcomes)if(o.status==='failed'&&(o.failDetailZh||o.failDetailEn))details[o.courseId]={reasonZh:o.failDetailZh??'',reasonEn:o.failDetailEn??''};
   for(const c of newCourses)if(!(c.id in batch.results))batch.results[c.id]=enrolledHas(c)?'registered':'failed';
   function enrolledHas(c:Course){return registered.some(r=>r.id===c.id)}
   const positions:Record<string,number>={};
   for(const o of engine.outcomes)if(o.status==='waitlist'&&o.waitlistPosition)positions[o.courseId]=o.waitlistPosition;
   onCommit(batch.results,batch.successful,positions,details);
   if(replaceFrom&&batch.successful.length)onReplace(replaceFrom,batch.successful[0].id);
   if(targetName!==planName)onSelectPlan(targetName);
   setSimulateFull(false);setBusy('');lock.current=false;
  },1200);
 }
 return <div className="recovery-layout">
  <div className="recovery-main">
   <section className="card enroll-card" aria-labelledby="enroll-title">
    <div className="enroll-head"><div className="eyebrow">{tr('课程注册','COURSE REGISTRATION')}</div><label className="registration-plan-label">{tr('注册计划','Registration plan')}<Select aria-label={tr('注册计划','Registration plan')} value={planName} disabled={!!busy} onChange={v=>{onSelectPlan(v);setSimulateFull(false)}}>{Object.keys(plans).map(name=><option key={name} value={name}>{name}</option>)}</Select></label></div>
    <div className="enroll-course"><div><span className="tag">{planName}</span><h2 id="enroll-title">{tr(`${planName} · ${list.length} 门课程`,`${planName} · ${list.length} courses`)}</h2><p>{tr(`本计划内 ${list.filter(c=>registeredIds.has(c.id)).length} 门已注册 · ${pending.length} 门待提交（不含计划外已注册课程）`,`${list.filter(c=>registeredIds.has(c.id)).length} registered in this plan · ${pending.length} ready (excludes registered courses outside this plan)`)}</p></div>
     <Button variant="primary" className="enroll-" disabled={!!busy||!!reasons.length||!pending.length||!windowOpen} aria-busy={!!busy} onClick={()=>submit(planName,list)}>{busy?<><LoaderCircle size={15} className="spin"/>{tr('注册中…','Registering…')}</>:complete?<><Check size={15}/>{tr('已注册','Registered')}</>:<>{tr(`注册 ${planName}`,`Register ${planName}`)}<ArrowRight size={15}/></>}</Button>
    </div>
    {!busy&&pending.some(c=>c.id===(simulatedFullCourse??'CSC4130'))&&<label className="registration-simulation"><input type="checkbox" checked={simulateFull} onChange={e=>setSimulateFull(e.target.checked)}/>{tr(`模拟 ${simulatedFullCourse??'CSC4130'} 在提交时满额（用于测试备用计划）`,`Simulate ${simulatedFullCourse??'CSC4130'} filling up on submission (test your backup plan)`)}</label>}
    {!!reasons.length&&<div className="failure-result" role="alert"><TriangleAlert size={22}/><div><h3>{tr('请先调整计划','Update your plan first')}</h3>{reasons.map(reason=><p key={reason}>{reason}</p>)}<Button variant="default" onClick={onEdit}>{tr('编辑计划','Edit plan')}</Button></div></div>}
    {busy&&<div className="submit-progress" role="status" aria-label={tr('正在提交注册','Submitting registration')}><span/></div>}
    <ol className="enroll-rows" aria-live="polite">{list.map((c,i)=>{
     const status=results[c.id];const running=!!busy&&!status;
     return <li key={c.id} className={`enroll-row ${status==='registered'?'ok':status==='failed'?'fail':'pending'}`}><span className="step-icon">{status==='registered'?<Check size={13}/>:status==='failed'?<CircleX size={13}/>:running?<LoaderCircle className="spin" size={13}/>:i+1}</span><div className="enroll-row-main"><Button variant="text" className="course-link" onClick={()=>onDetail(c)}><b>{c.id}</b></Button><span>{title(c)}</span></div><span className="enroll-row-status">{status==='registered'?tr('已注册 · 保留','Registered · Kept'):status==='failed'?tr(`失败 · ${failDetails[c.id]?.reasonZh??'未通过校验'}`,`Failed · ${failDetails[c.id]?.reasonEn??'Check failed'}`):status==='waitlist'?tr('候补中','Waitlisted'):running?tr('注册中…','Registering…'):tr('待提交','Ready')}</span></li>
    })}</ol>
    {!!failed.length&&<div className="failure-result" role="alert"><CircleX size={24}/><div><h3>{tr('部分课程未注册成功','Some courses were not registered')}</h3>{failed.map(c=><p key={c.id}>{c.id} · {en?(failDetails[c.id]?.reasonEn??tr('无可用名额。','No seats available.')):(failDetails[c.id]?.reasonZh??tr('无可用名额。','No seats available.'))}</p>)}<p>{tr('已注册课程保留，无需重复提交。','Registered courses are kept; do not resubmit them.')}</p></div></div>}
    {complete&&<div className="complete-result" role="status"><Check size={24}/><div><h3>{tr(`${planName} 注册完成`,`${planName} registration complete`)}</h3><p>{tr(`本计划 ${list.length} 门课程已注册。`, `All ${list.length} courses in this plan are registered.`)}</p></div></div>}
    {!!registered.length&&<div className="registration-footer"><p>{tr(`当前已注册 ${registered.length} 门课程、共 ${registered.reduce((n,c)=>n+c.credits,0)} 学分。`,`Currently registered: ${registered.length} courses, ${registered.reduce((n,c)=>n+c.credits,0)} credits in total.`)}</p><Button variant="default" onClick={onRegistered}>{tr('查看已注册课程','View registered courses')}<ArrowRight size={15}/></Button></div>}
   </section>
   {!!failed.length&&<section className="card adaptive-panel"><div className="adaptive-head"><h2>{tr('选择下一步','Choose your next step')}</h2><p>{tr('可改选其他班次或使用备用方案，已注册课程会保留。','Register an edited backup plan or replace a failed course. No registered course is dropped automatically.')}</p></div>
    <div className="option-list recovery-choices">
    {lectureGroups.map(({c,current,options})=>{
     const featured=bestLecture?.c===c;
     return <article key={c.id} className={featured?'recovery-option featured':'recovery-option'}><div className="option-body">{featured&&recommended}
      <h3>{c.id} · {tr('注册其他 LEC','Register another lecture')}</h3>
      <p>{planName} · {tr('原班次','Original lecture')} {current}{results[c.id]==='waitlist'&&tr(' · 新班次注册成功后将退出原候补。',' · Enrolling in another lecture ends the current waitlist entry.')}</p>
      {!options.length&&<p>{tr('没有与其他班次匹配的 TUT。','No compatible tutorial for another lecture.')}</p>}
      {options.map(({code,course,lecture,tutorial,issue,outcome})=>{
       const message=issue==='tutorial-full'?tr('TUT 已满','Tutorial full'):issue==='overlap'?tr('LEC 与 TUT 时间冲突','Lecture and tutorial overlap'):issue==='full'?tr('LEC 已满','Lecture full'):en?outcome.failDetailEn:outcome.failDetailZh;
       const label=code.replace(':',' + ');
       return <div className="lecture-retry" key={code}>
        <div><strong>{label}</strong> · {en?lecture.instructorEn:lecture.instructorZh} · {course.seats} {tr('个 LEC 余位','lecture seats left')}
         {[lecture,tutorial].map(s=>s&&<p key={s.sectionCode}>{s.sectionCode} · {s.meetings.map(m=>(en?dayNamesEn:dayNames)[m.dayOfWeek]+' '+time(m.startMin/60)+'–'+time(m.endMin/60)).join(' / ')}</p>)}
         {message&&<p className="conflict-hint">{message}</p>}
        </div>
        <Button variant={featured&&code===options[0].code?'primary':'default'} disabled={!!busy||!!issue} onClick={()=>{
         if(lock.current||issue)return;
         const result=submitRegistration([course],{creditLimit,windowOpen,registered});
         if(!result.successful.length)return;
         onLectureRegistered(result.successful[0],code);
         setSimulateFull(false);
        }}>{tr('注册','Register')} {label}</Button>
       </div>;
      })}
     </div></article>;
    })}
    {fallbackPlans.map(({name,target,problems,check:c})=>{
     const {additions}=c;
     const featured=bestPlan?.name===name;
     const retainedOutside=registered.filter(r=>!target.some(t=>t.id===r.id));

     return <article className={featured?'recovery-option featured':'recovery-option'} key={name}><div className="option-body">{featured&&recommended}<h3>{name}</h3><p>{tr('新增：','Add: ')}{additions.map(c=>c.id).join(', ')||tr('无','None')}</p><p>{tr('保留已注册：','Keep registered: ')}{registered.map(c=>c.id).join(', ')||tr('无','None')}</p>{!!retainedOutside.length&&<p>{tr('不在此计划中的已注册课程仍会保留：','Registered courses outside this plan are also kept: ')}{retainedOutside.map(c=>c.id).join(', ')}</p>}<p>{tr(`合计 ${c.credits} / ${creditLimit} 学分`,`${c.credits} / ${creditLimit} total credits`)}</p>
      {problems.length?<div className="conflict-hint">{problems.map(p=><p key={p}>{p}</p>)}</div>:<p className="counts-inline"><Check size={14}/>{tr('时间、选课资格与余位检查通过','Time, eligibility and seat checks passed')}</p>}
      <div className="option-actions"><Button variant={featured?'primary':'default'} disabled={!!busy||!windowOpen||!!problems.length||!additions.length} onClick={()=>submit(name,target,true)}>{tr(`立即注册 ${name}`,`Register ${name} now`)}<ArrowRight size={15}/></Button><Button variant="default" disabled={!!busy} onClick={()=>{onSelectPlan(name);onEdit()}}>{tr('编辑此计划','Edit this plan')}</Button></div>{!additions.length&&<p>{tr('此计划的课程均已注册，无需再次提交。','All courses in this plan are already registered.')}</p>}
     </div></article>
    })}
    {firstFailed&&firstFailed.seats<=0&&<article className="recovery-option"><div className="option-body"><h3>{firstFailed.id} · {tr('候补','Waitlist')}<Hint text={tr('候补不是注册成功。释放名额时按候补顺序递补，递补前不占用学分。','Waitlisting is not registration. Seats are filled in queue order when released; waitlisted credits do not count toward your limit.')}/></h3><p>{tr('等待该课程释放名额，其他已注册课程不受影响。','Wait for a seat in this course; other registered courses are unaffected.')}</p><Button variant="default" disabled={!!busy||!windowOpen||results[firstFailed.id]==='waitlist'} onClick={()=>onCommit({[firstFailed.id]:'waitlist'},[],{},{[firstFailed.id]:{reasonZh:'已满，转入候补',reasonEn:'Full — joined waitlist'}})}>{results[firstFailed.id]==='waitlist'?tr('已加入候补','Waitlisted'):tr('加入候补','Join waitlist')}</Button></div></article>}
    {firstFailed&&<article className="recovery-option"><div className="option-body"><h3>{tr('推荐备选课程','Recommended backup course')}</h3>{replacement?<><p>{replacement.id} · {title(replacement)} · {slot(replacement,en)}</p><p>{tr('按备选优先级推荐；符合相同培养类别，与已注册课程无时间冲突。','Recommended by backup priority; matches the requirement category and does not conflict with registered courses.')}</p><Button variant="default" disabled={!!busy||!replacementCheck||replacementCheck.credits>creditLimit||!!results[replacement.id]} onClick={()=>submit(planName,[replacement],true,firstFailed.id)}>{tr(`替换并注册 ${replacement.id}`,`Replace and register ${replacement.id}`)}</Button>{replacementCheck&&replacementCheck.credits>creditLimit&&<p className="conflict-hint">{tr(`加入后超过 ${creditLimit} 学分上限。`,`This would exceed the ${creditLimit}-credit limit.`)}</p>}</>:<p>{tr('没有符合条件的备选课程。','No eligible backup course is available.')}</p>}<Button variant="text" disabled={!!busy} onClick={onExplore}>{tr('探索其他课程','Explore other courses')}<ArrowRight size={15}/></Button></div></article>}
    </div>
   </section>}
  </div>
  <aside className="recovery-side"><section className="card recovery-timetable"><div className="section-head"><h2>{tr('计划课表','Plan preview')} <span className="tag">{planName}</span></h2><span className="tag">{list.reduce((n,c)=>n+c.credits,0)} {tr('学分','credits')}</span></div><Timetable list={list} onDetail={onDetail} compact blockClass={c=>results[c.id]==='failed'?'failed-block':''}/><p className="registration-footnote">{tr('此处显示计划；实际已注册课程请到「加选 / 退选」查看。','This shows your plan. View actual registered courses in Add / Drop.')}</p></section></aside>
 </div>;
}
