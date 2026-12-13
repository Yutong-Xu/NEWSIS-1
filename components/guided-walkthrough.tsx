"use client";

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { useLanguage } from './language';
import { Button } from '@/components/ui/button';

const storageKey='new-sis-walkthrough-v5';
const steps=[
 {target:'explore-nav',title:['先探索课程','Explore courses'],body:['点击左侧「探索课程」，从这里开始找课。','Click Explore courses in the sidebar to start finding a course.']},
 {target:'course-search',title:['搜索目标课程','Search for a course'],body:['点击搜索框，试着输入 {C}。','Click the search box and try typing CSC4130.']},
 {target:'course-detail',title:['查看课程详情','Check course details'],body:['点击 {C} 的「查看课程详情」，确认时间、学分、余位和先修要求。','Open CSC4130 details to review its time, credits, seats, and prerequisites.']},
 {target:'candidate-add',title:['先加入候选','Add to candidates'],body:['点击「加入候选课程」，先把这门课存进候选列表。','Click Add to Candidates to save this course to your candidate list.']},
 {target:'plan-nav',title:['打开选课计划','Open course plans'],body:['点击左侧「我的选课计划」，再决定把候选课程放进哪个计划。','Open My Course Plans to decide which plan should include the candidate.']},
 {target:'candidate-plan-add',title:['加入所选计划','Add to the chosen plan'],body:['先选中一个计划，再点击候选课程的「加入计划」。','Select a plan, then click Add to Plan on the candidate.']},
 {target:'review-plan',title:['检查课表并验证','Review your schedule'],body:['查看课表中的课程、冲突和学分，再点击「注册前检查」。','Review your timetable, conflicts, and credits, then click Pre-registration check.']},
 {target:'continue-registration',title:['前往课程注册','Continue to registration'],body:['检查通过后点击「继续注册」。正式提交前仍可选择注册计划。','After the check passes, click Continue to registration. You can still choose a plan before submission.']},
] as const;

type Position={left:number;top:number;side:'top'|'bottom'|'right'};
export function GuidedWalkthrough({run,onNavigate,tourCourse='CSC4130',onOpenDetail,onAddExampleCandidate,onAddExampleToPlan,onShowCourse,onSearchExample,suppress}:{run:number;onNavigate:(page:string)=>void;tourCourse?:string;
 onOpenDetail:()=>void;
 onAddExampleCandidate:()=>void;onAddExampleToPlan:()=>void;onShowCourse:()=>void;onSearchExample:()=>void;suppress?:boolean}) {
 const en=useLanguage()==='en',lang=en?1:0;
 const [active,setActive]=useState(false),[step,setStep]=useState(0);
 const [position,setPosition]=useState<Position|null>(null);
 const coachmarkRef=useRef<HTMLDivElement>(null);
 // Per-step orchestration: advancing prepares the app state the NEXT step needs,
 // so every highlight target actually exists when its step becomes active.
 const prepare=(index:number)=>{
  switch(index){
   case 1: onNavigate('explorer');onSearchExample();break;
   case 2: onShowCourse();break;
   case 3: onOpenDetail();break;
   case 4: onNavigate('plan');break;
   case 5: onAddExampleCandidate();break;
   case 6: onNavigate('plan');break;
   case 7: onAddExampleToPlan();onNavigate('review');break;
  }
 };
 const next=()=>{if(step===steps.length-1)finish();else{const upcoming=step+1;prepare(upcoming);setStep(upcoming)}};
 const handledClick=useRef<Event|null>(null);
 // auto-trigger: fresh mode only, and only when never seen. Manual replay (run>0) works in any mode.
 useEffect(()=>{let seen=false;try{seen=localStorage.getItem(storageKey)==='done'}catch{}const manual=run>0;const auto=!seen&&(suppress!==true);if(!(manual||auto))return;const frame=requestAnimationFrame(()=>{setStep(0);setActive(true)});return ()=>cancelAnimationFrame(frame)},[run,suppress]);
 function finish(){setActive(false);setPosition(null);try{localStorage.setItem(storageKey,'done')}catch{}}
 const current=steps[step];
 const stepText={...current,body:current.body.map(s=>s.replaceAll('{C}',tourCourse).replaceAll('CSC4130',tourCourse))};
 useEffect(()=>{
  const sidebar=document.querySelector('.sidebar');
  if(active&&(current.target==='explore-nav'||current.target==='plan-nav'))sidebar?.classList.add('tour-sidebar-open');
  return ()=>sidebar?.classList.remove('tour-sidebar-open');
 },[active,current.target]);
 useEffect(()=>{
  if(!active)return;
  const selector=current.target==='candidate-add'?'[data-slot="dialog-content"] [data-tour="candidate-add"]':`[data-tour="${current.target}"]`;
  let target:HTMLElement|null=null;
  let frame=0;
  function place(){
   const found=document.querySelector<HTMLElement>(selector);
   if(found!==target){target?.classList.remove('tour-highlight');target=found;target?.classList.add('tour-highlight');if(target)target.scrollIntoView({block:'nearest',behavior:'smooth'});}
   if(!target){setPosition(null);return}
   const rect=target.getBoundingClientRect();
   const width=coachmarkRef.current?.getBoundingClientRect().width??Math.min(340,window.innerWidth-24);
   const height=coachmarkRef.current?.getBoundingClientRect().height??190;
   const sidebarTarget=!!target.closest('.sidebar');
   const sidebarRight=target.closest('.sidebar')?.getBoundingClientRect().right??0;
   const canPlaceRight=sidebarTarget&&window.innerWidth>700&&sidebarRight+16+width+12<=window.innerWidth;
   const side:Position['side']=canPlaceRight?'right':rect.bottom+12+height+12<=window.innerHeight?'bottom':'top';
   const left=canPlaceRight?sidebarRight+16:Math.max(12,Math.min(rect.left,window.innerWidth-width-12));
   const top=canPlaceRight?Math.max(12,Math.min(rect.top,window.innerHeight-height-12)):side==='bottom'?rect.bottom+12:Math.max(12,rect.top-12);
   setPosition(old=>old?.left===left&&old.top===top&&old.side===side?old:{left,top,side});
  }
  function schedulePlace(){cancelAnimationFrame(frame);frame=requestAnimationFrame(place)}
  const observer=new MutationObserver(schedulePlace);
  observer.observe(document.body,{childList:true,subtree:true});
  window.addEventListener('resize',schedulePlace);window.addEventListener('scroll',schedulePlace,true);
  schedulePlace();
  function advance(event:Event){
   // P1-15: only the coachmark's own buttons advance the tour. Clicks elsewhere are
   // blocked (not passed to the app) so highlighted content can't be mis-operated mid-tour.
   const source=event.target;
   if(!(source instanceof Element))return;
   if(source.closest('.tour-coachmark'))return;
   if(source.closest('.tour-highlight'))return;
   if(handledClick.current===event)return;
   handledClick.current=event;
   event.preventDefault();event.stopPropagation();
  }
  document.addEventListener('click',advance,true);
  function keyAdvance(event:KeyboardEvent){
   if(event.key==='Enter'||event.key===' '){
    const t=event.target as Element|null;
    if(t?.closest?.('.tour-coachmark'))return;
    // never steal keys from form controls — the user may be typing in the search box
    if(t?.closest?.('input,textarea,select,[contenteditable]'))return;
    event.preventDefault();next()
   }
   if(event.key==='Escape')finish();
  }
  document.addEventListener('keydown',keyAdvance);
  return ()=>{cancelAnimationFrame(frame);observer.disconnect();target?.classList.remove('tour-highlight');window.removeEventListener('resize',schedulePlace);window.removeEventListener('scroll',schedulePlace,true);document.removeEventListener('click',advance,true);document.removeEventListener('keydown',keyAdvance)};
 },[active,step,current,onNavigate,onAddExampleCandidate,onAddExampleToPlan,onShowCourse,onSearchExample]);
 if(!active)return null;
 return <div ref={coachmarkRef} className="tour-coachmark" role="status" aria-live="polite" style={position?{left:position.left,top:position.top,transform:position.side==='top'?'translateY(-100%)':undefined}:{left:12,top:12}}>
  <div className="tour-coachmark-top"><span>{en?'GUIDED WALKTHROUGH':'选课分步引导'} · {step+1}/{steps.length}</span><Button variant="bare" aria-label={en?'Close walkthrough':'关闭引导'} onClick={finish}><X size={18}/></Button></div>
  <h2>{stepText.title[lang]}</h2><p>{stepText.body[lang]}</p>
  <div className="tour-coachmark-bottom"><Button variant="bare" onClick={finish}>{en?'Skip guide':'跳过引导'}<ArrowRight size={14}/></Button><Button variant="primary" onClick={next}>{step===steps.length-1?(en?'Finish':'完成'):(en?'Next':'下一步')}</Button></div>
 </div>;
}
