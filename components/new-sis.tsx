"use client";
import { useEffect, useState } from 'react';
import { reconcileCandidates } from '@/lib/candidates';
import { ArrowDown, PanelLeft, Copy, Pencil, ArrowRight, ArrowUp, ArrowUpRight, Bell, BookOpen, CalendarDays, Check, CheckCheck, ChevronDown, ChevronRight, CircleHelp, Clock3, FileCheck2, FlaskConical, GraduationCap, GripVertical, Home, Info, LayoutGrid, ListChecks, Plus, Search, ShieldCheck, Sparkles, TriangleAlert, Upload, UserRound, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import { TERM } from '@/lib/seed/catalog';
import { courses, Course, Plan, plannedCourses, conflicts, backupFor, metrics, dayNames, dayNamesEn, time, slot, conflictWith, overlaps, enrolled, evaluateBackups, findCourse } from '@/lib/courses';
import { Toaster, toast } from 'sonner';
import { Timetable } from './timetable';
import { RecoveryFlow } from './recovery-flow';
import { PlanRegistrationDemo } from './plan-registration-demo';
import { LanguageToggle, Localized, useLanguage } from './language';
import { AppearanceSettings } from './appearance-settings';
import { Hint } from './hint';
import { GuidedWalkthrough } from './guided-walkthrough';
import { PlanPicker } from './plan-picker';
import { SectionChoiceCards } from './section-choice-cards';
import { CandidateLectureCards } from './candidate-lecture-cards';
import { addCandidateVariant, removeCandidateVariant } from '@/lib/candidate-variants';
import { MultiSelectFilter } from './multi-select-filter';
import { UpdateFeed } from './update-feed';
import { swapCourse, dropCourse as engineDrop, registrationCheck, type RegistrationResults } from '@/lib/registration';
import { loadState, saveState, clearState } from '@/lib/storage';
import { stateKeyFor } from '@/lib/api';
import { withSection, lectureSections, sectionsOfKind } from '@/lib/api';
import { personaTemplates, saveVisitor, clearVisitor } from '@/lib/persona';
import { NOTIFICATIONS } from '@/lib/content';
import { DEGREE_REQUIREMENTS } from '@/lib/content';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
const catEn:Record<string,string>={'专业选修':'Major Elective','专业必修':'Major Required','通识教育':'General Education','自由选修':'Free Elective'};
const navItems=[{id:'home',label:'首页概览',icon:Home},{id:'explorer',label:'探索课程',icon:Search},{id:'candidates',label:'候选课程',icon:BookOpen},{id:'plan',label:'我的选课计划',icon:CalendarDays},{id:'registration',label:'课程注册',icon:FileCheck2},{id:'adddrop',label:'加选 / 退选',icon:ListChecks},{id:'academic',label:'学业进度',icon:GraduationCap}];
const MAX_PLANS=5; // scope §16: configurable plan cap, default 5
const initialPriority=['CSC4130','DDA2081','ECO3121','CSC3170','DMS2030','GED2003','ENG2001A','CSC4100'];
function projectChoice(c:Course,raw:string|undefined):Course{
 if(!raw)return c;
 const [l,t]=raw.split(':');
 const norm=t?(l||sectionsOfKind(c,'LEC')[0]?.sectionCode||'')+':'+t:l;
 return withSection(c,norm);
}

function scheduleLabel(c:Course,en:boolean,selected:boolean):string{
 if(!selected)return slot(c,en);
 const sections=(c as Course&{_sections?:Array<{kind:string;sectionCode:string;meetings:Array<{dayOfWeek:number;startMin:number;endMin:number}>}>})._sections;
 if(!sections?.length)return slot(c,en);
 return sections.flatMap(section=>section.meetings.map(meeting=>`${section.kind} ${section.sectionCode} ${(en?dayNamesEn:dayNames)[meeting.dayOfWeek]} ${time(meeting.startMin/60)}–${time(meeting.endMin/60)}`)).join(' · ');
}

export default function NewSIS({data}:{data:import('./app-loader').AppData}){
 const stateKey=stateKeyFor(data.me,data.mode);
 const [tourRun,setTourRun]=useState(data.mode==='fresh'&&!loadState(stateKey)?1:0);
 const [page,setPage]=useState('home'); const [activeTab,setActive]=useState('Plan A');
 const [plans,setPlans]=useState<Record<string,Plan>>(()=>{
  const stored=loadState(stateKey);
  const source=stored?.plans&&(Object.keys(stored.plans).length>0)?stored.plans:(data.mode==='preset'?data.persona.preset.plans:{});
  const out:Record<string,Plan>={};
  const storedPriorities=stored?.planPriorities??{};
  const storedSections=stored?.planSections??{};
  // Preserve any legacy choice already used by a plan when editing its candidates.
  const restoredSections=(name:string,ids:string[])=>Object.fromEntries(ids.flatMap(id=>{
   const choice=storedSections[name]?.[id]??stored?.sectionChoices?.[id];
   return choice?[[id,choice]]:[];
  }));
  for(const [name,ids] of Object.entries(source))out[name]={ids,alternate:false,priorities:storedPriorities[name]?[...storedPriorities[name]]:[...initialPriority],sections:restoredSections(name,ids),saved:true};
  if(!Object.keys(out).length)out['Plan A']={ids:[],alternate:false,priorities:[...initialPriority],saved:false};
  return out;
 });

 const [registeredCourses,setRegisteredCourses]=useState<Course[]>(()=>{
  const stored=loadState(stateKey);
  const ids=new Set(stored?.registeredIds!==undefined?stored.registeredIds:(data.mode==='preset'?data.persona.preset.registeredIds:[]));
  // apply stored section choices so registered copies match their projected plan counterparts
  const choices=stored?.sectionChoices??{};
  return courses.filter(c=>ids.has(c.id)).map(c=>projectChoice(c,choices[c.id]));
 });
 const [sectionChoices,setSectionChoices]=useState<Record<string,string>>(()=>loadState(stateKey)?.sectionChoices??{});
 const active=plans[activeTab]?activeTab:(Object.keys(plans)[0]??'Plan A');
 const plan=plans[active];
 const rankedBackups=plan.priorities.filter(id=>!plan.ids.includes(id));
 // section-aware projection: any chosen lecture section re-times/re-seats the course copy
 // P0-9: the student's own registration consumes one seat; dropping releases it.
 // Lazy lookup: project() runs during render after all state is initialized.
 const tourTarget=()=>{const primary=findCourse('CSC4130');return primary?.eligible?'CSC4130':(['GED2003','ECO3121'].find(id=>findCourse(id)?.eligible)??'GED2003')};
const filterRows=[
  {key:'department',label:'所有院系',options:[...new Set(courses.map(c=>c.id.replace(/\d+.*$/,'')))]},
  {key:'level',label:'课程级别',options:[...new Set(courses.map(c=>c.id.replace(/^\D+/,'').replace(/\D.*$/,'').slice(0,1)))].filter(Boolean).sort()},
  {key:'credits',label:'学分',options:[...new Set(courses.map(c=>String(c.credits)))].sort()},
  {key:'day',label:'上课日期',options:['1','2','3','4','5']},
];
const recommended=(['CSC4130','DDA2081','ECO3121','GED2003'].map(id=>findCourse(id)).find(c=>c?.eligible)??courses.find(c=>c.eligible)??courses[0]);
const seatSync=(c:Course)=>registeredCourses.some(r=>r.id===c.id)?{...c,seats:Math.max(0,c.seats-1)}:c;
 const project=(c:Course)=>seatSync(projectChoice(c,plan.sections?.[c.id]??sectionChoices[c.id]));
 const projectedPlan={...plan,ids:plan.ids};
 const list=plannedCourses(projectedPlan).map(project), issues=conflicts(list), stats=metrics(plan,list);
 const [detail,setDetail]=useState<(Course & {candidateChoice?:string})|null>(null);
 const detailChoice=detail?.candidateChoice??(detail?sectionChoices[detail.id]:undefined);
const [modal,setModal]=useState('');const [notice,setNotice]=useState('');const [fullId,setFullId]=useState('');const [change,setChange]=useState('课程满额');const [affected,setAffected]=useState('CSC4130');const [kept,setKept]=useState(false);const [compareCourse,setCompareCourse]=useState(false);
 const [query,setQuery]=useState('');const [filters,setFilters]=useState<Record<string,string>>({});const [selectedDays,setSelectedDays]=useState<string[]>([]);const [selectedInstructors,setSelectedInstructors]=useState<string[]>([]); const [available,setAvailable]=useState(false);const [eligible,setEligible]=useState(false);const [candidateQuery,setCandidateQuery]=useState('');

 const en=useLanguage()==='en'; const tr=(zh:string,e:string)=>en?e:zh; const cat=(c:string)=>tr(c,catEn[c]??c);
 const [pending,setPending]=useState<{course:Course;clash:Course;target:string;choice:string}|null>(null);
  const [recent,setRecent]=useState<string[]>(()=>{const stored=loadState(stateKey);return stored?.searchHistory??[]});const [updateOpen,setUpdateOpen]=useState(false);const [updateKept,setUpdateKept]=useState(false);
 const [candidateIds,setCandidateIds]=useState<string[]>(()=>{const stored=loadState(stateKey);return stored?.candidates!==undefined?stored.candidates:(data.mode==='preset'?data.persona.preset.candidates:[])});
 const [candidateVariants,setCandidateVariants]=useState<Record<string,string[]>>(()=>loadState(stateKey)?.candidateVariants??{});
 const [dismissedCandidates,setDismissedCandidates]=useState<string[]>(()=>loadState(stateKey)?.dismissedCandidates??[]);
 const [candidateToRemove,setCandidateToRemove]=useState<Course|null>(null);
 const [planToDelete,setPlanToDelete]=useState<string|null>(null);
 const [planToRename,setPlanToRename]=useState<string|null>(null);
 const [confirmReset,setConfirmReset]=useState(false);
 const candidateState=reconcileCandidates(candidateIds,dismissedCandidates,plans);
 const candidateCourses=courses.filter(c=>candidateState.visible.includes(c.id));
 // Reconcile all plan mutation paths (restore, copy, recovery, replacement and direct add).
 useEffect(()=>{
  setCandidateIds(ids=>{const next=reconcileCandidates(ids,[],plans).ids;return next.length===ids.length?ids:next});
  setDismissedCandidates(ids=>{const next=reconcileCandidates([],ids,plans).dismissed;return next.length===ids.length?ids:next});
  setCandidateVariants(variants=>Object.values(plans).reduce((next,p)=>p.ids.reduce((current,id)=>p.sections?.[id]?addCandidateVariant(current,id,p.sections[id]):current,next),variants));
 },[plans]);
 const visibleCandidates=candidateCourses.filter(c=>`${c.id}${c.title}${c.english}`.toLowerCase().includes(candidateQuery.toLowerCase()));
 const candidateCards=visibleCandidates.map((course,index)=><CandidateLectureCards
  key={course.id} course={course} choices={candidateVariants[course.id]??[]} plans={plans}
  plannedCourses={list} active={active} sidebar={page==='plan'} tourTarget={page==='plan'&&index===0}
  onDetail={candidateChoice=>setDetail({...course,candidateChoice})}
  onRemoveCourse={()=>setCandidateToRemove(course)}
  onUse={(target,choice)=>addDirectToPlan(course.id,target,choice)}
  onSave={(previous,next)=>setCandidateVariants(current=>{
   let updated=current;
   for(const choice of previous)if(!next.includes(choice))updated=removeCandidateVariant(updated,course.id,choice);
   for(const choice of next)updated=addCandidateVariant(updated,course.id,choice);
   return updated;
  })}
 />);
 function addCandidate(id:string,choice?:string){
  setCandidateIds(ids=>ids.includes(id)?ids:[...ids,id]);
  setDismissedCandidates(ids=>ids.filter(value=>value!==id));
  if(choice)setCandidateVariants(variants=>addCandidateVariant(variants,id,choice));
  toast.success(choice?tr(`${id} ${choice.replace(':',' + ')} 已加入候选。`,`${id} ${choice.replace(':',' + ')} saved as a candidate.`):tr(`${id} 已加入候选课程，可在「我的选课计划」中选择计划。`,`${id} added to candidates. Choose a plan in My Course Plans.`));
 }
 function addDirectToPlan(id:string,target:string,choice?:string){setDetail(null);setActive(target);add(id,false,{},target,choice)}
 function createPlanWithCourse(id:string,choice?:string){
  if(MAX()){toast.info(tr('计划数量已达上限。','You have reached the plan limit.'));return}
  const course=courses.find(c=>c.id===id);if(!course?.eligible)return;
  const name=nextPlanName();
  const selected=choice??sectionChoices[id]??sectionsOfKind(course,'LEC')[0]?.sectionCode;
  setPlans(current=>({...current,[name]:{ids:[id],alternate:false,priorities:[...initialPriority],sections:selected?{[id]:selected}:{},saved:false}}));
  setActive(name);setDetail(null);
  toast.success(tr(id+' 已加入新计划 '+name,id+' added to new '+name));
 }
 const inAnyPlan=(id:string)=>Object.values(plans).some(p=>p.ids.includes(id));
  const planNameOf=(id:string)=>Object.keys(plans).find(name=>plans[name].ids.includes(id));
  const candidateAction=(course:Course)=>{
   const choice=detailChoice??sectionsOfKind(course,'LEC')[0]?.sectionCode??'';
   const saved=!!choice&&candidateVariants[course.id]?.includes(choice);
   return <Button variant="primary" data-tour="candidate-add" disabled={saved} onClick={()=>addCandidate(course.id,choice)}>{saved?<Check size={15}/>:<Plus size={15}/>}{saved?tr('此班次组合已保存','Combination saved'):tr(`保存 ${choice.replace(':',' + ')} 到候选`,`Save ${choice.replace(':',' + ')} to Candidates`)}</Button>;
  };
 function removeCandidate(id:string){
  if(inAnyPlan(id)){toast.info(tr('请先从所有计划中移除这门课，再移除候选。','Remove this course from all plans before removing it from Candidates.'));return}
  setDismissedCandidates(ids=>ids.includes(id)?ids:[...ids,id]);
  setPending(current=>current?.course.id===id?null:current);
  toast.success(tr(`${id} 已从候选列表移除，计划不变。`,`${id} removed from candidates. Your plans are unchanged.`),{action:{label:tr('撤销','Undo'),onClick:()=>setDismissedCandidates(ids=>ids.filter(value=>value!==id))}});
  setCandidateToRemove(null);
 }
 const [courseUpdates,setCourseUpdates]=useState<Record<string,{previous:string;next:string}>>({});
 const [changedCourse,setChangedCourse]=useState<string|null>(null);
 function acknowledgeUpdate(id:string){if(id==='CSC4130'){setUpdateKept(true);setUpdateOpen(false)}setCourseUpdates(u=>{const next={...u};delete next[id];return next});setChangedCourse(null)}
 function setIds(fn:(ids:string[])=>string[],extra:Partial<Plan>={}){setPlans(p=>({...p,[active]:{...p[active],...extra,ids:fn(p[active].ids),saved:false}}))}
 function saveRecent(q:string){const v=q.trim().slice(0,40);if(v)setRecent(r=>[v,...r.filter(x=>x!==v)].slice(0,6))}
 function replaceCourse(id:string){const {pick}=evaluateBackups(findCourse(id),rankedBackups,list.filter(c=>c.id!==id));if(!pick){setNotice(tr('暂无有效备选课程。','No valid backup course is available.'));return}const to=pick.course.id;setIds(ids=>ids.map(x=>x===id?to:x));setUpdateOpen(false);toast.success(tr(`${to} 已替换 ${id}，其余课程保持不变。`,`${to} replaced ${id}. The rest of your schedule is unchanged.`),{action:{label:tr('撤销','Undo'),onClick:()=>setIds(ids=>ids.map(x=>x===to?id:x))}})}const [results,setResults]=useState<RegistrationResults>(()=>{
  const stored=loadState(stateKey);
  if(stored&&stored.results!==undefined)return stored.results;
  if(data.mode==='preset')return Object.fromEntries(data.persona.preset.registeredIds.map(id=>[id,'registered' as const]));
  return {};
 });
 const [wlPositions,setWlPositions]=useState<Record<string,number>>(()=>loadState(stateKey)?.waitlistPositions??{});const [failDetails,setFailDetails]=useState<Record<string,{reasonZh:string;reasonEn:string}>>(()=>loadState(stateKey)?.failDetails??{});
 const [mobileNav,setMobileNav]=useState(false);const [readNotifs,setReadNotifs]=useState<string[]>(()=>loadState(stateKey)?.readNotifications??[]);
 const [notifOpen,setNotifOpen]=useState(false);
 const notifCount=NOTIFICATIONS.filter(n=>!readNotifs.includes(n.id)).length;
 function updatePlan(next:Partial<Plan>){setPlans(p=>({...p,[active]:{...p[active],...next,saved:false}}))}
 useEffect(()=>{
  saveState(stateKey,{
   plans:Object.fromEntries(Object.entries(plans).map(([n,p])=>[n,p.ids])),
   planPriorities:Object.fromEntries(Object.entries(plans).map(([n,p])=>[n,p.priorities])),
   planSections:Object.fromEntries(Object.entries(plans).map(([n,p])=>[n,p.sections??{}])),
   candidates:candidateState.ids,
   candidateVariants,
   dismissedCandidates:candidateState.dismissed,
   registeredIds:registeredCourses.map(c=>c.id),
   results,
   failDetails,
   waitlistPositions:wlPositions,
   sectionChoices,
   searchHistory:recent,
   readNotifications:readNotifs,
  });
 },[plans,candidateIds,candidateVariants,dismissedCandidates,registeredCourses,results,failDetails,wlPositions,sectionChoices,recent,readNotifs,data.me.studentNo]);
 function go(id:string){setPage(id);setMobileNav(false);setNotice('');requestAnimationFrame(()=>{document.querySelector('.main-content')?.scrollTo({top:0})})}
 function exploreRecoveryCourses(){
  const name='Recovery Plan';
  if(Object.keys(plans).length>=MAX_PLANS&&!plans[name]){toast.error(tr(`最多 ${MAX_PLANS} 个计划，请先删除一个再创建恢复计划。`,`Up to ${MAX_PLANS} plans — delete one before creating a recovery plan.`));go('explorer');setAvailable(true);setEligible(true);return}
  setPlans(current=>current[name]?current:{...current,[name]:{ids:registeredCourses.map(course=>course.id),alternate:false,priorities:[...initialPriority],saved:false}});
  setActive(name);
  setQuery('');setFilters({});setSelectedDays([]);setSelectedInstructors([]);setAvailable(true);setEligible(true);
  go('explorer');
  toast.info(tr('已创建 Recovery Plan，保留已注册课程。请选择其他课程加入该计划。','Recovery Plan keeps your registered courses. Add another course to this plan from Explore Courses.'));
 }
 function add(id:string,force=false,extra:Partial<Plan>={},target=active,choice?:string){
  const targetPlan=plans[target];if(!id||!targetPlan)return;
  const c=courses.find(c=>c.id===id);if(!c)return;
  const selected=choice??targetPlan.sections?.[id]??sectionChoices[id]??sectionsOfKind(c,'LEC')[0]?.sectionCode??'';
  const alreadyAdded=targetPlan.ids.includes(id);
  if(alreadyAdded&&!choice){toast.info(tr(id+' 已在 '+target+' 中',id+' is already in '+target));return}
  if(!c.eligible){
   const elig=(c as Course&{_eligibility?:{reasonZh:string;reasonEn:string}|null})._eligibility;
   toast.error(tr(`无法加入 ${id}：${elig?.reasonZh??'暂不满足选课条件'}`,`Cannot add ${id}: ${elig?.reasonEn??'eligibility not met'}`));
   return}
  const projectedPlan=plannedCourses(targetPlan).filter(x=>x.id!==id).map(x=>projectChoice(x,targetPlan.sections?.[x.id]??sectionChoices[x.id]));
  const selectedCourse=projectChoice(c,selected);
  const clash=conflictWith(projectedPlan,selectedCourse);
  if(clash&&!force){setPending({course:c,clash,target,choice:selected});return}
  setPending(null);
  const previousChoice=targetPlan.sections?.[id];
  setPlans(p=>({...p,[target]:{...p[target],...extra,ids:p[target].ids.includes(id)?p[target].ids:[...p[target].ids,id],sections:{...p[target].sections,[id]:selected},saved:false}}));
  toast.success(alreadyAdded?tr(`${target} 已改用 ${id} ${selected.replace(':',' + ')}`,`${target} now uses ${id} ${selected.replace(':',' + ')}`):tr(id+' 已加入 '+target,id+' added to '+target),{action:{label:tr('撤销','Undo'),onClick:()=>setPlans(p=>{const sections={...p[target].sections};if(previousChoice)sections[id]=previousChoice;else delete sections[id];return {...p,[target]:{...p[target],ids:alreadyAdded?p[target].ids:p[target].ids.filter(x=>x!==id),sections,saved:false}}})}});
  if(selectedCourse.seats<=0)toast.warning(tr(`${id} 所选班次目前无可用名额，注册时可能失败。可以先加入计划，再准备备选课程。`,`${id}'s selected section has no seats and may fail at registration. You can keep it in the plan and prepare a backup.`));
  else if(selectedCourse.quota>0&&selectedCourse.seats<=selectedCourse.quota)toast.warning(tr(`${id} 所选班次的剩余名额可能全部属于预留名额，注册时可能失败。`,`${id}'s selected section seats may all be reserved and it may fail at registration.`));
 }

 function removeFromPlan(id:string,target=active){
  setPlans(current=>({...current,[target]:{...current[target],ids:current[target].ids.filter(courseId=>courseId!==id),saved:false}}));
  setCandidateIds(ids=>ids.includes(id)?ids:[...ids,id]);
  setDismissedCandidates(ids=>ids.filter(courseId=>courseId!==id));
  setCandidateQuery('');
  if(fullId===id){setFullId('');setKept(false)}
  toast.success(tr(`${id} 已从 ${target} 移除。`,`Removed ${id} from ${target}.`),{
   description:tr('已注册课程不受影响。','Registered courses are unchanged.'),
   action:{label:tr('撤销','Undo'),onClick:()=>{
    setPlans(current=>current[target]?({...current,[target]:{...current[target],ids:current[target].ids.includes(id)?current[target].ids:[...current[target].ids,id],saved:false}}):current);
   }}
  });
 }
 function deletePlan(name:string){
  const remaining=Object.keys(plans).filter(planName=>planName!==name);
  if(!plans[name]||!remaining.length)return;
  setPlans(current=>{const next={...current};delete next[name];return next});
  if(active===name){setActive(remaining[0]);setKept(false);setFullId('')}
  setPending(current=>current?.target===name?null:current);
  setPlanToDelete(null);
  toast.success(tr(`${name} 已删除，候选课程和已注册课程不受影响。`,`${name} deleted. Candidates and registered courses are unchanged.`));
 }
 const MAX=()=>Object.keys(plans).length>=MAX_PLANS;
 function nextPlanName(){let index=0;while(plans[`Plan ${String.fromCharCode(65+index)}`])index++;return `Plan ${String.fromCharCode(65+index)}`}
 function createBlankPlan(){if(MAX())return;const name=nextPlanName();setPlans(p=>({...p,[name]:{ids:[],alternate:false,priorities:[...initialPriority],saved:false}}));setActive(name)}
 function copyCurrentPlan(){if(MAX())return;const name=nextPlanName();setPlans(p=>({...p,[name]:{...plan,ids:[...plan.ids],priorities:[...plan.priorities],saved:false}}));setActive(name);toast.success(tr(`${name} 已复制 ${active} 的课程。`,`${name} copied the courses of ${active}.`))}
 function movePriority(id:string,delta:number){const next=[...plan.priorities],index=next.indexOf(id),target=Math.max(0,Math.min(next.length-1,index+delta));next.splice(index,1);next.splice(target,0,id);updatePlan({priorities:next})}
 const backup=fullId?backupFor(plan,fullId):undefined;
 function replace(){if(!backup)return;updatePlan({ids:[...new Set(plan.ids.map(id=>id===fullId?backup.id:id))]});setFullId('');setKept(false);setNotice(tr(`已替换为 ${backup.id}，其余课程安排保持不变。`,`Replaced with ${backup.id}; the rest of your schedule is unchanged.`))}
 function simulate(){setCoursesOpen(change!=='课程满额');if(!plan.ids.includes(affected)){setNotice(tr('请先把要模拟的课程加入当前计划。','Add the course you want to simulate to the current plan first.'));setModal('');return}const current=list.find(c=>c.id===affected)!;setChangedCourse(affected);setCourseUpdates(u=>({...u,[affected]:{previous:change==='授课教师变更'?current.instructor:change==='上课时间变更'?slot(current,en):tr(`${current.seats} 个剩余名额`,`${current.seats} seats available`),next:change==='授课教师变更'?'Prof. Wei Zhang':change==='上课时间变更'?slot({...current,days:[0,2],start:10,end:11.25},en):tr('课程不可用','Course unavailable')}}));if(change==='授课教师变更'){const previous=list.find(c=>c.id===affected)!.instructor;updatePlan({overrides:{...plan.overrides,[affected]:{...plan.overrides?.[affected],instructor:'Prof. Wei Zhang'}}});setNotice(tr(`${affected} 教师已由 ${previous} 变更为 Prof. Wei Zhang。点击课表可查看更新后的详情。`,`${affected} instructor changed from ${previous} to Prof. Wei Zhang. Check the timetable for updated details.`))}else if(change==='上课时间变更'){updatePlan({overrides:{...plan.overrides,[affected]:{...plan.overrides?.[affected],days:[0,2],start:10,end:11.25}}});setNotice(tr(`${affected} 已改至周一 / 周三 10:00–11:15。课表已更新，请检查新的时间冲突。`,`${affected} moved to Mon / Wed 10:00–11:15. Check your timetable for new conflicts.`))}else{setFullId(affected);setKept(false);setNotice(tr(`${affected}：${change}。1 门课程受影响，其余计划不变。`,`${affected}: ${change}. One course is affected; your other plans are unchanged.`))}setModal('');setPage('plan')}
 function commitRegistration(next:RegistrationResults,successful:Course[],positions:Record<string,number>={},details:Record<string,{reasonZh:string;reasonEn:string}>={}){
  setResults(r=>({...r,...next}));setWlPositions(p=>({...p,...positions}));setFailDetails(d=>({...d,...details}));setRegisteredCourses(previous=>[...previous,...successful.filter(c=>!previous.some(p=>p.id===c.id))]);
  if(successful.length)toast.success(tr(`注册成功：${successful.map(c=>c.id).join('、')}`,`Registered: ${successful.map(c=>c.id).join(', ')}`),{description:positions&&Object.keys(positions).length?tr('部分课程进入候补队列。','Some courses joined a waitlist.'):undefined});
  const failedIds=Object.entries(next).filter(([,s])=>s==='failed').map(([id])=>id);
  if(failedIds.length)toast.error(tr(`注册失败：${failedIds.join('、')}`,`Registration failed: ${failedIds.join(', ')}`),{description:tr('查看下方失败原因，或使用恢复方案。','See failure reasons below, or use a recovery option.')});
 }
 function registerOtherLecture(course:Course,choice:string){
  const id=course.id;
  const previousChoice=sectionChoices[id]??lectureSections(findCourse(id))[0]?.sectionCode;
  setPlans(current=>Object.fromEntries(Object.entries(current).map(([name,p])=>{
   if(!p.ids.includes(id))return [name,p];
   if(name!==active)return [name,p.sections?.[id]||!previousChoice?p:{...p,sections:{...p.sections,[id]:previousChoice}}];
   return [name,{...p,saved:false,sections:{...p.sections,[id]:choice}}];
  })));
  setSectionChoices(sc=>({...sc,[id]:choice}));
  setWlPositions(value=>{const next={...value};delete next[id];return next});
  setFailDetails(value=>{const next={...value};delete next[id];return next});
  if(fullId===id){setFullId('');setKept(false)}
  commitRegistration({[id]:'registered'},[course]);
 }
 const registrationReview=registrationCheck(list,registeredCourses);
 const creditLimit=data.term.creditLimit;const reviewBlocked=!list.length||registrationReview.credits>creditLimit||registrationReview.conflicts.length>0||registrationReview.ineligible.length>0||registrationReview.sectionChanges.length>0;
 const normalizedQuery=query.replace(/\s+/g,'').toLowerCase(); // CSC 4130 === CSC4130
const filtered=courses.filter(c=>`${c.id} ${c.title} ${c.english} ${c.instructor}`.toLowerCase().replace(/\s+/g,'').includes(normalizedQuery)&&(!available||c.seats>0)&&(!eligible||c.eligible)&&(!filters.department||c.id.startsWith(filters.department))&&(!filters.level||c.id.replace(/\D/g,'')[0]===filters.level)&&(!filters.credits||String(c.credits)===filters.credits)&&selectedDays.every(day=>c.days.includes(Number(day)-1))&&(!filters.time||(filters.time==='上午'?c.start<12:c.start>=12))&&(!selectedInstructors.length||selectedInstructors.includes(c.instructor))&&(!filters.category||c.category===filters.category));
 const conflictBanner=pending&&<div className="conflict-banner" role="alert"><TriangleAlert size={18} aria-hidden="true"/><div className="conflict-copy"><strong>{tr(`${pending.target} 时间冲突：${pending.course.id} 与 ${pending.clash.id}`,`${pending.target}: Time Conflict with ${pending.clash.id}`)}</strong><p>{slot(pending.clash,en)} · {tr(`${pending.course.id} 尚未加入计划。`,`${pending.course.id} has not been added to your plan.`)}</p></div><div className="button-row"><Button variant="default" size="sm" className="-sm" onClick={()=>setPending(null)}>{tr('取消','Cancel')}</Button>{(()=>{
  // offer a switch to any lecture section of the conflicting course that fits the plan
  const secs=lectureSections(pending.course);
  const tutorial=pending.choice.split(':')[1];
  const fit=secs.find(s=>{
   const tut=sectionsOfKind(pending.course,'TUT').find(t=>t.sectionCode===tutorial);
   if(tut?.linkedLectureCodes?.length&&!tut.linkedLectureCodes.includes(s.sectionCode))return false;
   const trial=withSection(pending.course,`${s.sectionCode}${tutorial?`:${tutorial}`:''}`);
   const targetPlan=plans[pending.target]??plan;
   return !conflictWith(plannedCourses(targetPlan).filter(x=>x.id!==pending.course.id).map(x=>projectChoice(x,targetPlan.sections?.[x.id]??sectionChoices[x.id])),trial);
  });
  if(secs.length<2||!fit)return null;
  return <Button variant="primary" size="sm" className="-sm" onClick={()=>{
   const nextChoice=`${fit.sectionCode}${tutorial?`:${tutorial}`:''}`;
   add(pending.course.id,true,{},pending.target,nextChoice);
  }}>{tr(`改选 ${fit.sectionCode}（无冲突）`,`Switch to ${fit.sectionCode} (no conflict)`)}</Button>
 })()}<Button variant="text" onClick={()=>add(pending.course.id,true,{},pending.target,pending.choice)}>{tr('仍然加入','Add anyway')}</Button></div></div>;
 const fitPanel=(d:Course)=>{const rows:[string,React.ReactNode,boolean?][]=[[tr('授课教授','Professor'),d.instructor],[tr('学分','Credits'),d.credits],[tr('上课时间','Time'),slot(d,en)],[tr('课程容量','Capacity'),d.capacity],[tr('已预选','Pre-enrolled'),enrolled(d)],[tr('预计剩余名额','Est. seats remaining'),d.seats],
   ...(():[string,React.ReactNode,(boolean|undefined)?][]=>{const secs=(d as Course&{_sections?:{kind:string;reservedQuota:number;reservedForZh:string|null;reservedForEn:string|null}[]})._sections;const lec=secs?.find(s=>s.kind==='LEC'&&s.reservedQuota>0);return lec?[[tr('预留名额','Reserved seats'),`${lec.reservedQuota} — ${en?(lec.reservedForEn??'specific groups'):(lec.reservedForZh??'特定学生群体')}`,true]]:[]})(),[tr('面向学生','Target students'),d.target?tr(d.target,(d as Course&{targetEn?:string}).targetEn??'CSE Year 3–4'):tr('本科生','Undergraduates')],[tr('先修要求','Prerequisite'),d.eligible?tr('已满足 ✓','Satisfied ✓'):tr('未满足','Not satisfied'),d.eligible],[tr('专业限制','Program restriction'),tr('符合 ✓','Eligible ✓'),true],[tr('计入要求','Counts toward'),`${cat(d.category)} ✓`,true],[tr('评分','Rating'),`${d.rating??'—'} / 5 · ${d.reviews??0} ${tr('条学生评价','student reviews')}`],[tr('热度','Popularity'),d.demand==='高'?tr('高','High'):d.demand==='中'?tr('中','Medium'):tr('低','Low')]];return <section className="fit-panel" aria-label={tr('这门课适合我吗？','Is this course suitable for me?')}><h3>{tr('这门课适合我吗？','Is this course suitable for me?')}</h3><dl className="fit-grid">{rows.map(([k,v,good])=><div key={k} className={good===true?'good':good===false?'bad':''}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>};
 const [candidatesOpen,setCandidatesOpen]=useState(true);
 const [coursesOpen,setCoursesOpen]=useState(false);
 const plannedPanel=<section className="planned-courses" aria-label={tr('已加入计划的课程','Courses in your plan')}><h3>{tr(`已加入计划 · ${list.length} 门`,`In your plan · ${list.length} courses`)}</h3>{!list.length&&<p className="muted">{tr('计划暂无课程，点击候选课程的「加入计划」开始规划。','No courses yet. Use Add to Plan on a candidate to start.')}</p>}{list.map(c=><div className={`planned-row ${c.id==='CSC4130'?'primary-course':''}`} key={c.id}>
  <div className="planned-top"><div className="planned-main"><Button variant="text" className="course-link" onClick={()=>setDetail(c)}><b>{c.id}</b><span>{c.title}</span></Button>{courseUpdates[c.id]&&<Button variant="bare" aria-expanded={changedCourse===c.id} onClick={()=>setChangedCourse(changedCourse===c.id?null:c.id)} className="updated-badge">{tr('已更新','Updated')}</Button>}{c.id==='CSC4130'&&!courseUpdates[c.id]&&!updateKept&&<Button variant="bare" aria-expanded={updateOpen} onClick={()=>setUpdateOpen(v=>!v)} className="updated-badge">{tr('已更新','Updated')}</Button>}</div><Button variant="default" size="sm" className="-sm" aria-label={tr(`从计划中移除 ${c.id}`,`Remove ${c.id} from plan`)} onClick={()=>removeFromPlan(c.id)}>{tr('移除','Remove')}</Button></div>
  <small className="planned-meta">{scheduleLabel(c,en,!!plan.sections?.[c.id])} · {c.credits} {tr('学分','credits')} · <span className="counts-inline"><Check size={12} aria-hidden="true"/>{tr(`计入${c.category}`,`Counts toward ${catEn[c.category]}`)}</span></small>
  {(()=>{
   // lecture section picker for multi-section courses — the choice persists per persona
   const secs=lectureSections(c);
   if(secs.length<2)return null;
   const current=plan.sections?.[c.id]??sectionChoices[c.id]??secs[0].sectionCode;
   return <small className="planned-meta section-picker"><label>{tr('班次','Section')}<Select aria-label={tr(`${c.id} 班次`,`${c.id} section`)} value={current.split(':')[0]} onChange={v=>{const tutCode=current.split(':')[1];const tut=sectionsOfKind(c,'TUT').find(s=>s.sectionCode===tutCode);const keepTut=tut&&(!tut.linkedLectureCodes?.length||tut.linkedLectureCodes.includes(v));const next=keepTut?`${v}:${tutCode}`:v;updatePlan({sections:{...plan.sections,[c.id]:next}})}}>{secs.map(s=><option key={s.sectionCode} value={s.sectionCode}>{s.sectionCode}</option>)}</Select></label></small>
  })()}
  {courseUpdates[c.id]&&changedCourse===c.id&&<div className="update-panel" role="region" aria-label={tr('变更内容','What changed')}><strong>{tr('变更内容','What changed')}</strong><div className="update-diff"><span><small>{tr('原信息','Previous')}</small><s>{courseUpdates[c.id].previous}</s></span><ArrowRight size={14}/><span><small>{tr('更新后','Updated')}</small><b>{courseUpdates[c.id].next}</b></span></div><div className="button-row"><Button variant="default" size="sm" className="-sm" onClick={()=>acknowledgeUpdate(c.id)}>{tr('保留课程','Keep Course')}</Button><Button variant="primary" size="sm" className="-sm" onClick={()=>replaceCourse(c.id)}>{tr('替换课程','Replace Course')}</Button></div></div>}
  {c.id==='CSC4130'&&!courseUpdates[c.id]&&updateOpen&&!updateKept&&<div className="update-panel" role="region" aria-label={tr('变更内容','What changed')}><strong>{tr('变更内容 · 上课时间','What changed · Meeting time')}</strong><div className="update-diff"><span><small>{tr('原时间','Previous')}</small><s>{tr('周一 / 周三 10:00–11:15','Mon / Wed 10:00–11:15')}</s></span><ArrowRight size={14} aria-hidden="true"/><span><small>{tr('更新后','Updated')}</small><b>{(() => {const c=findCourse('CSC4130');return c?slot(c,en):'';})()}</b></span></div><div className="button-row"><Button variant="default" size="sm" className="-sm" onClick={()=>{setUpdateKept(true);setUpdateOpen(false)}}>{tr('保留课程','Keep Course')}</Button><Button variant="primary" size="sm" className="-sm" onClick={()=>replaceCourse(c.id)}>{tr('替换课程','Replace Course')}</Button></div></div>}
 </div>)}</section>;
 return <><Localized><div className="sis-app font-sans"><aside className={`sidebar ${mobileNav?'mobile-open':''}`}><Button variant="bare" className="brand" onClick={()=>go('home')}><span className="university-crest"><img src="./cuhk-shenzhen-logo.png" alt="香港中文大学（深圳）校徽" width={348} height={50}/></span><span className="brand-textblock"><span className="brand-text">New&nbsp;<b>SIS</b></span><small className="brand-sub">学生信息系统</small></span></Button><div className="workspace-label">学生工作台</div><nav>{navItems.map(n=><Button variant="bare" key={n.id} data-tour={n.id==='explorer'?'explore-nav':n.id==='plan'?'plan-nav':undefined} onClick={()=>go(n.id)} className={`nav-item ${page===n.id||(page==='review'&&n.id==='registration')?'active':''}`}><n.icon size={19}/><span>{n.label}</span>{n.id==='plan'&&<span className="nav-count" title={tr(`当前生效计划 ${active} 的课程数`,`Courses in the active plan ${active}`)}>{plan.ids.length}</span>}{n.id==='candidates'&&candidateCourses.length>0&&<span className="nav-count" title={tr('候选课程数','Courses in candidates')}>{candidateCourses.length}</span>}</Button>)}</nav><div className="sidebar-help"><span className="help-icon"><CircleHelp size={21}/></span><strong>选课，需要一点帮助？</strong><p>了解每一步，安心做决定。</p><Button variant="bare" onClick={()=>setTourRun(n=>n+1)}>选课小指南 <ArrowUpRight size={15}/></Button></div><button type="button" className="sidebar-footer" aria-label={tr('查看学生信息','View student profile')} onClick={()=>setModal('profile')}><span className="avatar" aria-hidden="true">{(data.me.nameEn||data.me.nameZh||"").split(/\s+/).map((w:string)=>w[0]).join('').slice(0,2).toUpperCase()}</span><div><strong>{data.me.nameZh}</strong><small>{data.me.major} · {tr(`大${["一","二","三","四"][data.me.year-1]??data.me.year}`,`Year ${data.me.year}`)}</small><ChevronDown size={16} aria-hidden="true" className="footer-chevron"/></div></button></aside>{mobileNav&&<button className="nav-backdrop" aria-label={tr('关闭导航','Close navigation')} onClick={()=>setMobileNav(false)}/>}
 <div className="workspace"><header className="topbar"><div className="breadcrumb"><Button variant="bare" aria-label="打开导航" onClick={()=>setMobileNav(!mobileNav)} className="mobile-toggle"><LayoutGrid size={20}/></Button><span>学生工作台</span><ChevronRight size={14}/><strong>{navItems.find(n=>n.id===page)?.label||'注册前检查'}</strong></div><div className="top-actions"><span className="semester"><CalendarDays size={15}/>{tr(data.term.labelZh,data.term.labelEn)}</span><LanguageToggle/><AppearanceSettings/><div className="notification-wrap"><Button variant="bare" aria-label="查看通知" aria-expanded={notifOpen} onClick={()=>setNotifOpen(v=>!v)} className="notification-button"><Bell size={19}/>{notifCount>0&&<i/>}</Button>
      {notifOpen&&<><button className="nav-backdrop notif-backdrop" aria-label={tr('关闭通知','Close notifications')} onClick={()=>setNotifOpen(false)}/>
      <div className="notification-panel" role="dialog" aria-label={tr('通知','Notifications')}>
       <div className="notification-panel-head"><strong>{tr('通知','Notifications')}</strong><span>{notifCount?tr(`${notifCount} 条未读`,`${notifCount} unread`):tr('全部已读','All read')}</span></div>
       <ul>{NOTIFICATIONS.map(n=>{
        const unread=!readNotifs.includes(n.id);
        return <li key={n.id}><Button variant="bare" className={`notification-item ${unread?'unread':''}`} onClick={()=>{
         setReadNotifs(ids=>ids.includes(n.id)?ids:[...ids,n.id]);
         setNotifOpen(false);
         if(n.courseId&&findCourse(n.courseId)){setDetail(findCourse(n.courseId))}else{go('home')}
        }}>
         <span className="notification-kind">{tr(n.kind==='requirement_change'?'修读计划':n.kind==='instructor_change'?'教师变更':n.kind==='seat_change'?'名额调整':'课程更新',n.kind==='requirement_change'?'Degree requirements':n.kind==='instructor_change'?'Instructor change':n.kind==='seat_change'?'Seat change':'Course update')}</span>
         <span className="notification-body">{en?n.bodyEn:n.bodyZh}</span>
         {unread&&<i className="notification-dot" aria-label={tr('未读','Unread')}/>}
        </Button></li>})}
       </ul>
       <Button variant="text" className="notification-footer" onClick={()=>{setReadNotifs(NOTIFICATIONS.map(n=>n.id));setNotifOpen(false)}}>{tr('全部标为已读','Mark all as read')}</Button>
      </div></>}
     </div><span className="top-avatar">{(data.me.nameEn||data.me.nameZh||data.me.studentNo).split(/\s+/).map((w:string)=>w[0]).join('').slice(0,2).toUpperCase()}</span></div></header>
 <main className="main-content"><div className="page-heading"><div><div className="eyebrow">FALL 2026 · COURSE REGISTRATION</div><h1>{page==='home'?'首页概览':page==='explorer'?'探索课程':page==='candidates'?'候选课程':page==='plan'?'我的选课计划':page==='review'?'注册前检查':page==='registration'?'课程注册':page==='adddrop'?'加选 / 退选':'学业进度'}</h1>{page==='plan'?<p>{tr('管理课程、课表与备选顺序。','Manage courses, schedule and backup order.')}</p>:page==='explorer'?<p>{tr('查询课程时间、余位和选课条件。','Check course times, available seats and eligibility.')}</p>:page==='candidates'?<p>{tr('管理感兴趣和已加入计划的所有课程。','Manage all saved courses, including those in your plans.')}</p>:null}</div>{page==='home'?<Button variant="default" onClick={()=>go('plan')}>继续规划 <ArrowRight size={16}/></Button>:page==='plan'?<div className="button-row"><Button variant="default" onClick={()=>setModal('simulate')}><FlaskConical size={16}/>模拟变化</Button><Button variant="primary" data-tour="review-plan" onClick={()=>go('review')}>{tr('注册前检查','Pre-registration check')}<ArrowRight size={16}/></Button></div>:page==='explorer'||page==='academic'?<UploadPreview catalog={page==='explorer'}/>:<span className="prototype-label">交互演示 · 非正式注册</span>}</div>
 <div className="journey">{['探索课程','构建计划','检查计划','完成注册'].map((label,i)=><Button variant="bare" key={label} onClick={()=>go(['explorer','plan','review','registration'][i])} className={`journey-step ${(page==='home'?1:page==='explorer'?0:page==='plan'?1:page==='review'?2:3)===i?'current':''}`}><span className="step-circle">{i===0&&page!=='explorer'?<Check size={15}/>:i+1}</span><span>{label}</span>{i<3&&<span className="step-line"/>}</Button>)}</div>
 {notice&&<div className="notice" role="status"><Info size={17}/><span>{notice}</span><Button variant="bare" aria-label="关闭提示" onClick={()=>setNotice('')}><X size={16}/></Button></div>}
 {pending&&!detail&&<div className="floating-conflict">{conflictBanner}</div>}
 {page==='home'&&<><div className="dashboard-top"><section className="registration-hero"><div className="hero-top"><span className="status-pill"><span/> {data.term.regOpen?tr('开放中','Open'):tr('未开放','Closed')}</span><span>{tr(data.term.labelZh,data.term.labelEn)} {tr('课程注册','Course Registration')}</span></div><div className="hero-copy"><div><h2>{data.term.regOpen?tr('注册现已开放','Registration is open'):tr('注册尚未开放','Registration is not open yet')}</h2><p>{tr(`注册截止：${new Date(data.term.regCloseAt).toLocaleDateString('zh-CN')}`,`Deadline: ${new Date(data.term.regCloseAt).toLocaleDateString('en-US')}`)}</p></div><div className="date-tile"><span>{new Date(data.term.regCloseAt).toLocaleDateString('en-US',{month:'long'}).toUpperCase()}</span><strong>{new Date(data.term.regCloseAt).getDate()}</strong><small>{new Date(data.term.regCloseAt).toLocaleDateString(en?'en-US':'zh-CN',{weekday:'long'})}</small></div></div><div className="hero-bottom"><div><small>{tr('选课窗口','Registration window')}</small><strong>{new Date(data.term.regOpenAt).toLocaleDateString(en?'en-US':'zh-CN')} — {new Date(data.term.regCloseAt).toLocaleDateString(en?'en-US':'zh-CN')}</strong></div><div><small>年级 / 专业</small><strong>{tr(`大${['一','二','三','四'][data.me.year-1]??data.me.year}`,`Year ${data.me.year}`)} · {data.me.major}</strong></div><div><small>学分上限</small><strong>{creditLimit} {tr('学分','credits')}</strong></div></div></section><section className="card next-action"><div className="section-kicker"><Sparkles size={17}/>推荐下一步</div><h2>{tr(`查看课程 ${recommended.id}`,`View course ${recommended.id}`)}</h2><p>{tr(`当前计划：${plan.ids.length} 门课程，${stats.credits} 学分。`,`Current plan: ${plan.ids.length} courses, ${stats.credits} credits.`)}</p><Button variant="primary" onClick={()=>{setQuery(recommended.id);go('explorer')}}>探索推荐课程 <ArrowRight size={16}/></Button><div className="subtle-note"><ShieldCheck size={15}/> 规划不会占用课程名额</div></section></div>
 <div className="summary-grid"><Summary icon={<BookOpen size={20}/>} title="已规划课程" value={String(plan.ids.length)} suffix={tr('门','courses')} foot={tr('计划不等于注册成功','Planned courses are not yet registered')}/><Summary icon={<GraduationCap size={20}/>} title="计划学分" value={String(stats.credits)} suffix={`/ ${creditLimit}`} foot={<span className="credit-track"><i style={{width:`${Math.min(100,stats.credits/creditLimit*100)}%`}}/></span>}/><Summary icon={<FileCheck2 size={20}/>} title={tr('已注册学分','Registered credits')} value={String(registeredCourses.reduce((n,c)=>n+c.credits,0))} foot={registeredCourses.length?tr(`本学期已注册 ${registeredCourses.length} 门课程`,`${registeredCourses.length} courses registered this term`):tr('尚未注册任何课程','Nothing registered yet')}/><Summary icon={<ShieldCheck size={20}/>} title={tr(`计划状态 · ${active}`,`Plan status · ${active}`)} value={issues.length?`${issues.length} ${tr('项冲突','conflicts')}`:tr('无时间冲突','No conflicts')} foot={issues.length?tr('查看计划以解决冲突','Review the plan to resolve'):tr('当前课程安排互不冲突','Schedule is conflict-free')} good={!issues.length} warning={!!issues.length}/><Summary icon={<LayoutGrid size={20}/>} title={tr('备选计划','Plans')} value={String(Object.keys(plans).length)} suffix={tr('个','plans')} foot={tr(`${active} 当前生效`,`${active} active`)}/></div>
 <div className="dashboard-bottom"><UpdateFeed onViewPlan={()=>go('plan')}/><section className="card schedule-preview"><div className="section-head"><h2>一周预览 <span className="tag">{active}</span></h2><Button variant="text" onClick={()=>go('plan')}>查看课表 <ArrowUpRight size={15}/></Button></div><Timetable list={list} onDetail={setDetail} compact/><div className="preview-footer"><span><i className="legend-dot"/> {plan.ids.length} 门已规划</span></div></section></div><div className="page-footer"><span>{tr('模拟选课系统 · 注册结果保存在本系统，与学校系统无关','Simulated registration system · results are stored locally and are independent of the university system')}</span></div></>}
 {page==='explorer'&&<><section className="card explorer-filters"><div className="search-box prominent"><Search size={22}/><Input data-tour="course-search" aria-label="搜索课程" placeholder="搜索课程代码、名称或教师，如 machine learning" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&e.keyCode!==229)saveRecent(query)}} onBlur={()=>saveRecent(query)}/>{query&&<Button variant="bare" aria-label="清空搜索" onClick={()=>setQuery('')}><X size={17}/></Button>}</div><div className="recent-searches" style={recent.length?undefined:{display:'none'}}><span>{tr('最近搜索','Recent Searches')}</span>{recent.map(r=><Button variant="bare" key={r} onClick={()=>setQuery(r)} className="recent-chip">{r}</Button>)}</div><div className="filter-row">{[...filterRows,{key:'time',label:'上课时段',options:['上午','下午']},{key:'instructor',label:'授课教师',options:[...new Set(courses.map(c=>c.instructor))]},{key:'category',label:'课程类别',options:[...new Set(courses.map(c=>c.category))]}].map(f=>f.key==='department'?<MultiSelectFilter key={f.key} label={tr('所有院系','All departments')} options={f.options.map(o=>({value:o,label:o}))} selected={filters.department?[filters.department]:[]} onChange={values=>setFilters(current=>({...current,department:values[0]??''}))} singleSelect searchable searchPlaceholder={tr('搜索院系','Search departments')} emptyLabel={tr('没有匹配的院系','No matching departments')} description={tr('按院系缩小课程范围','Filter courses by department')} clearLabel={tr('清除选择','Clear selection')}/>:f.key==='day'?<MultiSelectFilter key={f.key} label={tr('上课日期','Class days')} options={f.options.map(o=>({value:o,label:tr(dayNames[Number(o)-1],dayNamesEn[Number(o)-1])}))} selected={selectedDays} onChange={setSelectedDays} description={tr('匹配所有已选日期','Matches every selected day')} clearLabel={tr('清除选择','Clear selection')}/>:f.key==='instructor'?<MultiSelectFilter key={f.key} label={tr('授课教师','Instructor')} options={f.options.map(o=>({value:o,label:o}))} selected={selectedInstructors} onChange={setSelectedInstructors} alignRight searchable searchPlaceholder={tr('搜索教师','Search instructors')} emptyLabel={tr('没有匹配的教师','No matching instructors')} description={tr('匹配任意已选教师','Matches any selected instructor')} clearLabel={tr('清除选择','Clear selection')}/>:<Select key={f.key} aria-label={f.label} value={filters[f.key]||''} onChange={v=>setFilters({...filters,[f.key]:v})}><option value="">{f.label}</option>{f.options.map(o=><option key={o} value={o}>{o}</option>)}</Select>)}</div><div className="filter-bottom"><label><input type="checkbox" checked={eligible} onChange={e=>setEligible(e.target.checked)}/>符合我的选课条件</label><label><input type="checkbox" checked={available} onChange={e=>setAvailable(e.target.checked)}/>仅看有余位的课程</label><Button variant="text" onClick={()=>{setFilters({});setSelectedDays([]);setSelectedInstructors([]);setQuery('');setAvailable(false);setEligible(false)}}>重置筛选</Button></div></section><div className="results-heading"><h2>为你找到 {filtered.length} 门课程</h2><span>{tr('2026 秋季 · 静态目录数据（演示）','Fall 2026 · static catalog data (demo)')}</span></div><div className="course-grid">{filtered.map(c=><CourseCard key={c.id} course={c} added={plan.ids.includes(c.id)} candidateAdded={candidateState.visible.includes(c.id)} onDetail={()=>setDetail(c)} onAddCandidate={()=>addCandidate(c.id)} onAddPlan={target=>addDirectToPlan(c.id,target)} onCreatePlan={()=>createPlanWithCourse(c.id)} plans={plans} tourCourse={tourTarget()} clash={plan.ids.includes(c.id)?undefined:conflictWith(list,c)}/>)}</div>{!filtered.length&&<div className="empty-state"><Search size={30}/><h2>没有符合条件的课程</h2><p>试试其他关键词，或重置筛选条件。</p></div>}</>}
 {page==='candidates'&&<section className="card candidates-page"><div className="section-head"><h2>{tr('候选课程','Candidate courses')}</h2><span>{candidateCourses.length}</span></div><div className="mini-search"><Search size={15}/><Input aria-label={tr('搜索候选课程','Search candidates')} value={candidateQuery} onChange={e=>setCandidateQuery(e.target.value)} placeholder={tr('搜索候选课程','Search candidates')}/></div><p className="muted">{tr('候选课程包含所有计划中的课程。加入计划后仍保留在这里；请先从所有计划中移除课程，再移除候选。','Candidates include every course in your plans. Planned courses stay here; remove them from all plans before removing them from Candidates.')}</p>{candidateCards}{!visibleCandidates.length&&<p className="candidate-empty" role="status">{candidateQuery?tr('没有匹配的候选课程。','No matching candidates.'):tr('暂无候选课程。请到「探索课程」添加。','No candidates yet. Add courses from Explore Courses.')}</p>}{dismissedCandidates.length>0&&<Button variant="text" className="restore-candidates" onClick={()=>setDismissedCandidates([])}>{tr(`恢复已移除候选 (${dismissedCandidates.length})`,`Restore removed candidates (${dismissedCandidates.length})`)}</Button>}<Button variant="text" onClick={()=>go('explorer')}>{tr('探索更多课程','Explore more courses')} <ArrowRight size={14}/></Button></section>}{page==='plan'&&<><div className="plan-toolbar"><div className="plan-tabs">{Object.keys(plans).map(name=><span className="plan-tab" key={name}><Button variant="bare" onClick={()=>{setActive(name);setKept(false)}} className={active===name?'selected':''}>{name}</Button><Button variant="bare" aria-label={tr(`重命名 ${name}`,`Rename ${name}`)} title={tr(`重命名 ${name}`,`Rename ${name}`)} onClick={()=>setPlanToRename(name)} className="plan-delete"><Pencil size={12} aria-hidden="true"/></Button><Button variant="bare" aria-label={tr(`删除 ${name}`,`Delete ${name}`)} title={tr(`删除 ${name}`,`Delete ${name}`)} disabled={Object.keys(plans).length===1} onClick={()=>setPlanToDelete(name)} className="plan-delete"><X size={14} aria-hidden="true"/></Button></span>)}<Button variant="bare" disabled={MAX()} aria-disabled={MAX()} title={MAX()?tr(`最多 ${MAX_PLANS} 个计划`,`Max ${MAX_PLANS} plans`):undefined} onClick={createBlankPlan}><Plus size={15}/>{tr('新计划','New plan')}</Button>
  <Button variant="bare" disabled={MAX()} aria-disabled={MAX()} title={MAX()?tr(`最多 ${MAX_PLANS} 个计划`,`Max ${MAX_PLANS} plans`):tr(`复制 ${active} 的全部课程`,`Copy all courses from ${active}`)} onClick={copyCurrentPlan}><Copy size={14}/>{tr('复制当前计划','Copy current plan')}</Button></div><div className="plan-view-actions"><Button variant="default" size="sm" aria-expanded={candidatesOpen} onClick={()=>setCandidatesOpen(v=>!v)}><PanelLeft size={15}/>{candidatesOpen?tr('收起候选','Hide candidates'):tr('显示候选','Show candidates')}</Button><Button variant="text" onClick={()=>setModal('compare')}>比较计划 <ArrowUpRight size={15}/></Button></div></div>
<div className={`planner-grid focused-planner ${candidatesOpen?'':'calendar-only'}`}>
 {candidatesOpen&&<section id="plan-candidates" className="card candidates"><div className="section-head"><h2>候选课程</h2><span>{candidateCourses.length}</span></div><div className="mini-search"><Search size={15}/><Input aria-label="搜索候选课程" value={candidateQuery} onChange={e=>setCandidateQuery(e.target.value)} placeholder="搜索候选课程"/></div>{candidateCards}{!visibleCandidates.length&&<p className="candidate-empty" role="status">{candidateQuery?tr('没有匹配的候选课程。','No matching candidates.'):tr('暂无候选课程。请到「探索课程」添加。','No candidates yet. Add courses from Explore Courses.')}</p>}{dismissedCandidates.length>0&&<Button variant="text" className="restore-candidates" onClick={()=>setDismissedCandidates([])}>{tr(`恢复已移除候选 (${dismissedCandidates.length})`,`Restore removed candidates (${dismissedCandidates.length})`)}</Button>}<Button variant="text" onClick={()=>go('explorer')}>探索更多课程 <ArrowRight size={14}/></Button></section>}
 <div className="planner-workspace">
  {fullId&&plan.ids.includes(fullId)&&!kept?<section className="card insight warning"><div className="section-kicker"><TriangleAlert size={18}/>1 门课程受影响</div><h2>{fullId} 当前已无可用名额</h2><p>不必重建整个课表。你的其他课程仍然保留。</p>{backup?<><div className="backup-label"><Sparkles size={15}/>最高优先级兼容备选</div><h3>{backup.id}</h3><strong>{backup.title}</strong><p>{backup.instructor}<br/>{tr(`${backup.seats} 个余位`,`${backup.seats} seats`)} · {backup.workload}工作量<br/>符合选课条件 · 无时间冲突</p><Button variant="primary" onClick={replace}>替换 {fullId}<ArrowRight size={15}/></Button><Button variant="default" onClick={()=>setCompareCourse(true)}>比较课程</Button></>:<p>暂时没有兼容的备选课程。可到探索课程中查找其他安排。</p>}<Button variant="text" onClick={()=>setKept(true)}>保留当前计划</Button></section>:issues.length>0?<section className="card insight warning"><div className="section-kicker"><TriangleAlert size={18}/>检测到时间冲突</div><h2>{issues[0][0].id} 与 {issues[0][1].id}</h2><p>{dayNames[issues[0][0].days.find(d=>issues[0][1].days.includes(d))!]} {time(issues[0][0].start)}–{time(issues[0][0].end)}</p><label className="priority-label">哪门课程更重要？<Select aria-label="冲突课程优先级" value={plan.priorities.filter(id=>issues[0].some(c=>c.id===id))[0]??''} onChange={v=>{const ids=[...plan.priorities];ids.splice(ids.indexOf(v),1);ids.unshift(v);updatePlan({priorities:ids})}}>{issues[0].map(c=><option key={c.id} value={c.id}>{c.id}</option>)}</Select></label>{(()=>{const fix=issues[0].map(c=>{const secs=lectureSections(c);if(secs.length<2)return null;const selectedChoice=plan.sections?.[c.id]??sectionChoices[c.id]??'';const tutSuffix=selectedChoice.includes(':')?':'+selectedChoice.split(':')[1]:'';const targetPlan=plannedCourses(plan).filter(x=>x.id!==c.id).map(x=>projectChoice(x,plan.sections?.[x.id]??sectionChoices[x.id]));const fit=secs.find(s=>{const trial=withSection(c,s.sectionCode+tutSuffix);return !conflictWith(targetPlan,trial)&&trial.seats>0});return fit?{course:c,section:fit}:null}).find(x=>x);if(!fix)return null;const selectedChoice=plan.sections?.[fix.course.id]??sectionChoices[fix.course.id]??'';const tutSuffix=selectedChoice.includes(':')?':'+selectedChoice.split(':')[1]:'';const proj=withSection(fix.course,fix.section.sectionCode+tutSuffix);return <><div className="backup-label">{tr('可用替代班次','Alternative section available')}</div><h3>{fix.course.id} · {fix.section.sectionCode}</h3><p>{proj.days.map(d=>dayNames[d]).join(' / ')} {time(proj.start)}–{time(proj.end)}<br/>{tr(`${proj.seats} 个余位 · 不与其他课程冲突`,`${proj.seats} seats · no conflict with your other courses`)}</p><Button variant="primary" onClick={()=>{updatePlan({sections:{...plan.sections,[fix.course.id]:fix.section.sectionCode+tutSuffix}});setNotice(tr(`${fix.course.id} 已改选 ${fix.section.sectionCode}，时间冲突已解决。`,`${fix.course.id} switched to ${fix.section.sectionCode} — the time conflict is resolved.`))}}>{tr(`改选 ${fix.section.sectionCode}`,`Switch to ${fix.section.sectionCode}`)} <ArrowRight size={15}/></Button></>})()}<div className="backup-label">备选建议</div>{backupFor(plan,issues[0][0].id)?<p>{backupFor(plan,issues[0][0].id)!.id} 可作为替换候选；保留两门冲突课程时，优先选择替代班次。</p>:<p>当前没有可自动推荐的备选课程，请在探索课程中按类别筛选替代课程。</p>}</section>:null}
  <section className="card calendar-panel">
   <div className="section-head"><div><h2>{tr('每周课表','Weekly schedule')}</h2><p>{(()=>{const d0=new Date(TERM.dateStart+'T00:00:00+08:00');const fmt=(d:Date)=>`${d.getMonth()+1} 月 ${d.getDate()} 日`;const d6=new Date(d0.getTime()+6*86400000);return tr(`第一教学周 · ${fmt(d0)} — ${fmt(d6)}`,`First teaching week · Sep ${d0.getDate()} – Sep ${d6.getDate()}`);})()}</p></div>
    <div className="plan-metrics">
     <span className={stats.credits>creditLimit?'over-limit':''}><b>{stats.credits} / {creditLimit}</b> {tr('学分','credits')}</span>
     <span>{tr(`空闲 ${stats.free} 天`,`${stats.free} free days`)}</span>
     <span className={issues.length?'over-limit':'counts-inline'}>{issues.length?<TriangleAlert size={15}/>:<Check size={15}/>}{issues.length?tr(`${issues.length} 处冲突`,`${issues.length} conflicts`):tr('无冲突','No conflicts')}</span>
    </div>
   </div>
   <div className="schedule-tools">
    <Button variant="bare" aria-expanded={coursesOpen} aria-controls="schedule-courses" onClick={()=>setCoursesOpen(open=>!open)}><BookOpen size={15}/>{tr(`已选课程 (${list.length})`,`Courses (${list.length})`)}{list.some(c=>courseUpdates[c.id]||(c.id==='CSC4130'&&!updateKept))&&<span className="schedule-update">{tr('有更新','Updated')}</span>}<ChevronDown size={14}/></Button>
    {!issues.length&&!(fullId&&plan.ids.includes(fullId)&&!kept)&&<Button variant="text" title="检查选课规则，不会预留课程名额。" onClick={()=>{setNotice(stats.credits>creditLimit?tr(`超出 ${creditLimit} 学分上限，请移除课程。`,`Over the ${creditLimit}-credit limit — remove a course.`):tr('验证通过：学分、选课资格与时间安排均符合规则。验证不会预留名额。','Check passed: credits, eligibility, and schedule all satisfy the rules. The check does not reserve seats.'))}}>验证计划 <ShieldCheck size={15}/></Button>}
   </div>
   <div hidden={!coursesOpen} id="schedule-courses">{plannedPanel}</div>
   {pending&&!detail&&conflictBanner}<Timetable list={list} conflictIds={issues.flat().map(c=>c.id)} fullId={fullId} onDetail={setDetail} weekStart={new Date(TERM.dateStart+'T00:00:00+08:00')}/>
  </section>
  <section className="card priorities" aria-labelledby="schedule-priority-title"><div className="section-head"><h2 id="schedule-priority-title">课程优先级</h2><span title="优先级决定系统先推荐哪些兼容备选课程，不会自动替你注册。"><Info size={15}/></span></div><p>拖动排序，让重要的课程优先。</p>{plan.priorities.filter(id=>id!=='CSC4100').map((id,i)=><div className="priority-row" draggable key={id} onDragStart={e=>e.dataTransfer.setData('priority',id)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const source=e.dataTransfer.getData('priority');if(source)movePriority(source,plan.priorities.indexOf(id)-plan.priorities.indexOf(source))}}><GripVertical size={13}/><span>{i+1}</span><b>{id}</b><small>{!plan.ids.includes(id)?'备选':i===0?'必选':i===1?'优先':'常规'}</small><Button variant="bare" aria-label={`提高 ${id} 优先级`} onClick={()=>movePriority(id,-1)}><ArrowUp size={12}/></Button><Button variant="bare" aria-label={`降低 ${id} 优先级`} onClick={()=>movePriority(id,1)}><ArrowDown size={12}/></Button></div>)}</section>
 </div>
</div></>}
 {page==='registration'&&<PlanRegistrationDemo onDetail={setDetail} priorities={(plans['Plan A']??plan).priorities} creditLimit={data.term.creditLimit}><RecoveryFlow choiceFor={id=>plan.sections?.[id]??sectionChoices[id]??''} onLectureRegistered={registerOtherLecture} simulatedFullCourse={fullId||undefined} creditLimit={data.term.creditLimit} windowOpen={data.term.regOpen} planName={active} plans={Object.fromEntries(Object.entries(plans).map(([name,p])=>[name,plannedCourses(p).map(c=>seatSync(projectChoice(c,p.sections?.[c.id]??sectionChoices[c.id])))]))} backups={rankedBackups} results={results} failDetails={failDetails} registered={registeredCourses} onCommit={commitRegistration} onSelectPlan={setActive} onReplace={(from,to)=>setIds(ids=>ids.map(id=>id===from?to:id))} onDetail={setDetail} onRegistered={()=>go('adddrop')} onEdit={()=>go('plan')} onExplore={exploreRecoveryCourses}/></PlanRegistrationDemo>}
 {page==='review'&&<div className="registration-layout"><section className="card registration-list"><div className="section-head"><h2>{tr('注册前检查','Pre-registration check')}</h2><span className="tag">{active}</span></div>{list.map(c=><div className="review-course" key={c.id}><div className="review-course-top"><div><h3>{c.id} · {en?c.english:c.title}</h3><p>{slot(c,en)} · {c.credits} {tr('学分','credits')}</p></div><span className="tag">{results[c.id]==='registered'?tr('已注册 · 保留','Registered · Kept'):results[c.id]==='failed'?tr('此前注册失败','Previously failed'):results[c.id]==='waitlist'?tr(`候补中${wlPositions[c.id]?` · 第 ${wlPositions[c.id]} 位`:''}`,`Waitlisted${wlPositions[c.id]?` · #${wlPositions[c.id]} in queue`:''}`):tr('待提交','Ready')}</span></div>{c.seats<=0&&<p className="conflict-hint">{tr('当前无可用名额，请准备备用计划。','No seats available. Prepare a backup plan.')}</p>}</div>)}{!list.length&&<p>{tr('计划暂无课程，请先探索课程。','No courses in this plan. Explore courses first.')}</p>}</section><section className="card registration-check"><h2>{tr('确认注册计划','Confirm your registration plan')} · {active}</h2><div className="check-list"><span>{registrationReview.credits} / {creditLimit} {tr('学分（含已注册课程）','credits (including registered courses)')}</span><span>{registrationReview.conflicts.length} {tr('项时间冲突','time conflicts')}</span><span>{registrationReview.ineligible.length?tr('存在未满足的选课资格','Some prerequisites or restrictions are not met'):tr('选课资格检查通过','Eligibility check passed')}</span>{registrationReview.sectionChanges.length>0&&<span>{tr('计划班次与已注册班次不同，请先处理班次变更。','Planned sections differ from registered sections. Resolve section changes first.')}</span>}</div><p>{tr('检查不会预留名额。已注册课程会保留，不会重复提交。','Checks do not reserve seats. Registered courses are kept and will not be submitted again.')}</p><Button variant="primary" data-tour="continue-registration" disabled={reviewBlocked} onClick={()=>go('registration')}>{tr('继续注册','Continue to registration')} · {active}<ArrowRight size={16}/></Button>{reviewBlocked&&<Button variant="default" onClick={()=>go('plan')}>{tr('返回修改计划','Return to edit plan')}</Button>}</section></div>}
 {page==='adddrop'&&<section className="card registration-list"><div className="section-head"><h2>{tr('已注册课程','Registered courses')}</h2><Button variant="default" onClick={()=>go('explorer')}><Plus size={15}/>{tr('探索加选课程','Explore courses to add')}</Button></div>{!registeredCourses.length?<div className="empty-state"><BookOpen size={32}/><h2>{tr('尚无已注册课程','No registered courses yet')}</h2><p>{tr('加入计划不等于注册成功。请先提交你的计划。','Adding to a plan does not register a course. Submit your plan first.')}</p><Button variant="primary" onClick={()=>go('registration')}>{tr('前往注册','Go to registration')}</Button></div>:<><p>{tr('合计','Total')}: {registeredCourses.reduce((n,c)=>n+c.credits,0)} {tr('学分','credits')}</p>{registeredCourses.map(rc=>{const base=findCourse(rc.id)??rc;const lecs=sectionsOfKind(base,'LEC');
  const changeSection=(code:string)=>{
   const tutSuffix=sectionChoices[rc.id]?.includes(':')?':'+sectionChoices[rc.id].split(':')[1]:'';
   const combinedCode=code+tutSuffix;
   const next=withSection(base,combinedCode);
   // engine-driven atomic swap: validate against the rest of the registered set first
   const result=swapCourse(registeredCourses,rc.id,next,{creditLimit:data.term.creditLimit,windowOpen:data.term.regOpen,registered:registeredCourses.filter(x=>x.id!==rc.id)});
   if(!result.ok){toast.error(tr(`无法换到 ${code}：${result.outcome.failDetailZh??'注册失败'}`,`Cannot switch to ${code}: ${result.outcome.failDetailEn??result.outcome.status}`));return}
   setSectionChoices(sc=>({...sc,[rc.id]:combinedCode}));
   setRegisteredCourses(result.registered);
   setResults(r=>({...r,[rc.id]:'registered'}));
   toast.success(tr(`${rc.id} 已换至 ${code}`,`${rc.id} switched to ${code}`));
  };
  return <div className="review-course-top" key={rc.id}><div><h3>{rc.id} · {en?rc.english:rc.title}</h3><p>{tr('已注册','Registered')} · {rc.credits} {tr('学分','credits')} · {slot(rc,en)}{(()=>{const tut=(rc as Course&{_tut?:{sectionCode:string;meetings:{dayOfWeek:number;startMin:number;endMin:number}[]}})._tut;if(!tut)return null;const m=tut.meetings[0];return <span> · {tr('习题','TUT')} {tut.sectionCode} {dayNames[m.dayOfWeek]} {time(m.startMin/60)}–{time(m.endMin/60)}</span>})()}</p>
   {lecs.length>1&&<div className="registered-section-picker">{tr('班次','Section')}<Select aria-label={tr(`更换 ${rc.id} 班次`,`Change ${rc.id} section`)} value={sectionChoices[rc.id]?.split(':')[0]??lecs[0].sectionCode} onChange={changeSection}>{lecs.map(s=><option key={s.sectionCode} value={s.sectionCode} disabled={s.availableSeats<=0&&s.sectionCode!==(sectionChoices[rc.id]?.split(':')[0]??'')}>{s.sectionCode} · {s.availableSeats} {tr('余位','seats')}</option>)}</Select></div>}
  </div><Button variant="default" onClick={()=>{setAffected(rc.id);setModal('drop')}}>{tr('退选课程','Drop course')}</Button></div>})}</>}</section>}
 {page==='academic'&&<><AcademicProgress tr={tr} enrolledCourses={registeredCourses} plannedList={list} persona={data.persona}/><section className="card academic-card"><h2>2026 秋季 · 计划与毕业要求</h2><p>当前计划包含 {stats.credits} 学分。注册并通过课程后，可计入对应培养要求。</p>{['专业必修','专业选修','通识教育','自由选修'].map(cat=><div className="academic-row" key={cat}><strong>{cat}</strong><span>{list.filter(c=>c.category===cat).map(c=>c.id).join('、')||tr('本学期暂无计划','No courses planned this semester')}</span><b>{list.filter(c=>c.category===cat).reduce((sum,c)=>sum+c.credits,0)} 学分</b></div>)}<div className="degree-update-inline"><strong>{tr('2026 版修读计划新增课程','Added to the 2026 degree requirements')}</strong><span>MAT3007</span><small>{tr('如需选读，请自行加入选课计划。CSC5130 的开课安排待最终确认，暂不可加入计划。','Add it to a course plan yourself if needed. CSC5130 offering is pending final confirmation and cannot be added to plans yet.')}</small></div><Button variant="primary" onClick={()=>go('plan')}>调整本学期计划 <ArrowRight size={16}/></Button></section></>}
 </main></div>
 <Dialog open={!!planToRename} onOpenChange={open=>{if(!open)setPlanToRename(null)}}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{tr('重命名选课计划','Rename course plan')}</DialogTitle><DialogDescription>{tr('计划名 1–30 个字符，不能与现有计划重名。','1–30 characters; must not duplicate an existing plan name.')}</DialogDescription></DialogHeader><form className="modal-stack" onSubmit={e=>{e.preventDefault();const input=(e.target as HTMLFormElement).elements.namedItem('plan-name') as HTMLInputElement;const next=input.value.trim();if(!next||next.length>30)return;const from=planToRename;if(!from)return;if(next===from){setPlanToRename(null);return}if(plans[next]){toast.error(tr('已存在同名计划','A plan with this name already exists'));return}setPlans(p=>{const out:Record<string,Plan>={};for(const [k,v] of Object.entries(p))out[k===from?next:k]=v;return out});setActive(a=>a===from?next:a);setPlanToRename(null)}}><label>{tr('新名称','New name')}<input name="plan-name" required minLength={1} maxLength={30} defaultValue={planToRename??''} className="text-input"/></label><div className="button-row"><Button variant="default" type="button" onClick={()=>setPlanToRename(null)}>{tr('取消','Cancel')}</Button><Button variant="primary" type="submit">{tr('确认重命名','Rename')}</Button></div></form></DialogContent></Dialog><Dialog open={confirmReset} onOpenChange={open=>{if(!open)setConfirmReset(false)}}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{tr('重新开始？','Start over?')}</DialogTitle><DialogDescription>{tr('将清除本浏览器中所有画像的模拟数据（已注册课程、选课计划、候选课程），并回到开始页。此操作无法撤销。','This clears every persona\'s simulated data in this browser (registrations, plans, candidates) and returns to the start screen. This cannot be undone.')}</DialogDescription></DialogHeader><div className="modal-stack"><div className="button-row"><Button variant="default" onClick={()=>setConfirmReset(false)}>{tr('取消','Cancel')}</Button><Button variant="primary" onClick={()=>{for(const p of personaTemplates()){clearState(p.studentNo);clearState(p.studentNo+'~fresh')}clearVisitor();localStorage.removeItem('new-sis-walkthrough-v5');setConfirmReset(false);window.dispatchEvent(new Event('newsis:visitor-changed'))}}>{tr('确认重新开始','Start over')}</Button></div></div></DialogContent></Dialog><Dialog open={!!planToDelete} onOpenChange={open=>{if(!open)setPlanToDelete(null)}}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{tr('删除选课计划？','Delete course plan?')}</DialogTitle><DialogDescription>{planToDelete&&tr(`确认删除 ${planToDelete}？该计划中的课程安排将被删除，候选课程和已注册课程不受影响。`,`Delete ${planToDelete}? Its planned schedule will be removed. Candidate and registered courses will stay unchanged.`)}</DialogDescription></DialogHeader><div className="button-row candidate-confirm-actions"><Button variant="default" onClick={()=>setPlanToDelete(null)}>{tr('取消','Cancel')}</Button><Button variant="default" className="candidate-confirm-remove" onClick={()=>planToDelete&&deletePlan(planToDelete)}>{tr('确认删除','Delete plan')}</Button></div></DialogContent></Dialog> <Dialog open={!!candidateToRemove} onOpenChange={open=>{if(!open)setCandidateToRemove(null)}}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{tr('从候选列表移除课程？','Remove candidate course?')}</DialogTitle><DialogDescription>{candidateToRemove&&tr(`确认移除 ${candidateToRemove.id} · ${candidateToRemove.title}？该课程只会从候选列表隐藏，现有计划和已注册课程不受影响。`,`Remove ${candidateToRemove.id} · ${candidateToRemove.english} from candidates? Your plans and registered courses will stay unchanged.`)}</DialogDescription></DialogHeader><div className="button-row candidate-confirm-actions"><Button variant="default" onClick={()=>setCandidateToRemove(null)}>{tr('取消','Cancel')}</Button><Button variant="default" className="candidate-confirm-remove" onClick={()=>candidateToRemove&&removeCandidate(candidateToRemove.id)}>{tr('确认移除','Remove candidate')}</Button></div></DialogContent></Dialog> <Dialog open={!!detail} onOpenChange={open=>!open&&setDetail(null)}><DialogContent className="course-detail-dialog sm:max-w-3xl"><DialogHeader><div className="eyebrow">{tr('课程详情 · 2026 秋季','COURSE DETAILS · FALL 2026')}</div><DialogTitle>{detail?.id} · {en?detail?.english:detail?.title}</DialogTitle><DialogDescription>{detail&&detail.title!==detail.english?(en?detail.title:detail.english):null}</DialogDescription></DialogHeader>{detail&&<div className="detail-body"><CourseDetailSections key={detail.id} course={courses.find(c=>c.id===detail.id)??detail} en={en} tr={tr} choice={detailChoice} fromCandidate={detail.candidateChoice!==undefined} onSelect={choice=>{
   if(detail.candidateChoice!==undefined)setDetail({...detail,candidateChoice:choice});
   else setSectionChoices(current=>({...current,[detail.id]:choice}));
  }} fitPanel={fitPanel} otherCourses={list.filter(c=>c.id!==detail.id)}/><div className="detail-footer"><span>{tr('课程数据仅用于 HCI 概念演示','Course data is for this HCI concept demo only')}</span>{plan.ids.includes(detail.id)
  ?<div className="button-row">
    <span className="added-pill" role="status">{tr(`已在 ${planNameOf(detail.id)} ✓`,`In ${planNameOf(detail.id)} ✓`)}</span>
    {candidateAction(detail)}
    <Button variant="default" onClick={()=>addDirectToPlan(detail.id,active,detailChoice??sectionsOfKind(detail,'LEC')[0]?.sectionCode)}>{tr('应用此组合到当前计划','Use combination in this plan')}</Button>
    <Button variant="default" onClick={()=>removeFromPlan(detail.id)}>{tr('移除','Remove')}</Button>
    <Button variant="primary" onClick={()=>{setDetail(null);go('plan')}}>{tr('查看课表','View Schedule')}<ArrowRight size={16}/></Button>
    {Object.keys(plans).filter(name=>name!==planNameOf(detail.id)).length>0&&<PlanPicker course={detail} plans={Object.fromEntries(Object.entries(plans).filter(([name])=>name!==planNameOf(detail.id)))} onAdd={target=>addDirectToPlan(detail.id,target,detailChoice??sectionsOfKind(detail,'LEC')[0]?.sectionCode)}/>}
  </div>
  :<div className="button-row">{candidateAction(detail)}<PlanPicker course={detail} plans={plans} onAdd={target=>addDirectToPlan(detail.id,target,detailChoice??sectionsOfKind(detail,'LEC')[0]?.sectionCode)}/></div>}</div>{pending?.course.id===detail.id&&conflictBanner}</div>}</DialogContent></Dialog>
 <Dialog open={!!modal} onOpenChange={open=>!open&&setModal('')}><DialogContent className={modal==='compare'?'sm:max-w-3xl':'sm:max-w-lg'}><DialogHeader><DialogTitle>{modal==='simulate'?'模拟一次变化':modal==='compare'?'比较我的选课计划':modal==='drop'?'确认退选课程？':'学生信息'}</DialogTitle><DialogDescription>{modal==='simulate'?'看看课程条件改变后，如何保留你的其他安排。':modal==='compare'?'从学分、时间和工作量维度，找到更适合自己的计划。':'New SIS · 交互原型'}</DialogDescription></DialogHeader>{modal==='simulate'&&<div className="modal-stack"><label>受影响的课程<Select value={affected} onChange={v=>setAffected(v)}>{courses.map(c=><option key={c.id} value={c.id}>{c.id}</option>)}</Select></label><label>变化场景<Select value={change} onChange={v=>setChange(v)}>{['课程满额','授课教师变更','上课时间变更','注册失败','预留名额不可用'].map(s=><option key={s} value={s}>{s}</option>)}</Select></label><p>该模拟只影响当前演示，不会修改真实课程信息。</p><div className="button-row candidate-confirm-actions"><Button variant="primary" onClick={simulate}><FlaskConical size={16}/>运行模拟</Button></div></div>}{modal==='compare'&&<div className="comparison-scroll"><table><thead><tr><th>比较维度</th>{Object.keys(plans).map(p=><th key={p}>{p}</th>)}</tr></thead><tbody>{[{key:'credits',label:tr('学分','Credits')},{key:'preferred',label:tr('优先课程','Preferred courses')},{key:'conflicts',label:tr('时间冲突','Time conflicts')},{key:'early',label:tr('早课数量','Early classes')},{key:'free',label:tr('空闲天数','Free days')},{key:'work',label:tr('每周课外投入（小时）','Weekly study hours')}].map(row=><tr key={row.key}><th>{row.label}</th>{Object.values(plans).map((p,i)=><td key={i}>{metrics(p)[row.key as keyof ReturnType<typeof metrics>]}</td>)}</tr>)}</tbody></table>
   {(()=>{const planIds=new Set(plan.ids);const reg=registeredCourses;const regIds=new Set(reg.map(c=>c.id));
     const retain=reg.filter(c=>planIds.has(c.id));const add=list.filter(c=>!regIds.has(c.id));const drop=reg.filter(c=>!planIds.has(c.id));
     return <div className="plan-diff">
      <h4>{tr(`切换到 ${active} 将`, `Switching to ${active} will`)}</h4>
      <ul>
       <li><Check size={13}/> {tr(`保留已注册 ${retain.length} 门${retain.length?`：${retain.map(c=>c.id).join('、')}`:''}`,`Keep ${retain.length} registered${retain.length?`: ${retain.map(c=>c.id).join(', ')}`:''}`)}</li>
       <li><Plus size={13}/> {tr(`新增注册 ${add.length} 门${add.length?`：${add.map(c=>c.id).join('、')}`:''}`,`Register ${add.length} new${add.length?`: ${add.map(c=>c.id).join(', ')}`:''}`)}</li>
       <li><TriangleAlert size={13}/> {drop.length?tr(`以下已注册课程不在该计划中，不会被自动退选；如需退选请到加选 / 退选手动操作：${drop.map(c=>c.id).join('、')}`,`These registered courses are not in this plan and will NOT be dropped automatically; drop them manually in Add / Drop if needed: ${drop.map(c=>c.id).join(', ')}`):tr('没有已注册课程会被移除。','No registered courses would be removed.')}
       </li>
      </ul>
     </div>;
   })()}
  </div>}{modal==='profile'&&<div className="modal-stack"><div className="profile-head"><span className="profile-avatar">{(data.me.nameEn||data.me.nameZh||'').split(/\s+/).map((w:string)=>w[0]).join('').slice(0,2).toUpperCase()}</span><div><h2>{data.mode==='fresh'?tr('新学生','New Student'):data.me.nameZh}</h2><p className="profile-meta">{data.me.major} · {tr(`大${['一','二','三','四'][data.me.year-1]??data.me.year}`,`Year ${data.me.year}`)}{data.mode==='fresh'&&<span className="tag">{tr('空白起点','Blank start')}</span>}</p></div></div><dl className="profile-facts"><div><dt>{tr('学号','Student ID')}</dt><dd>{data.me.studentNo}</dd></div><div><dt>{tr('学分上限','Credit limit')}</dt><dd>{data.term.creditLimit} {tr('学分','credits')}</dd></div><div><dt>{tr('注册时间','Registration opens')}</dt><dd>{new Date(data.term.regOpenAt).toLocaleString(en?'en-US':'zh-CN')}</dd></div></dl>
 <div className="profile-actions">
  <Button variant="bare" className="profile-reset" onClick={()=>setConfirmReset(true)}>{tr('重新开始…','Start over…')}</Button>
  <p className="profile-note">{tr('重新开始会清除当前浏览器中的全部数据并回到开始页。','Start over clears all data in this browser and returns to the start screen.')}</p>
</div></div>}{modal==='drop'&&<div className="modal-stack"><p>{tr(`确认退选 ${affected}？其他已注册课程与选课计划保持不变。`,`Drop ${affected}? Other registered courses and your plans will be kept.`)}</p><div className="button-row candidate-confirm-actions"><Button variant="default" onClick={()=>setModal('')}>{tr('取消','Cancel')}</Button><Button variant="primary" disabled={!data.term.addDropOpen} title={data.term.addDropOpen?undefined:tr('已过加退选截止时间','The add/drop deadline has passed')} onClick={()=>{
setResults(r=>{const n={...r};delete n[affected];return n});setWlPositions(w=>{const n={...w};delete n[affected];return n});setFailDetails(f=>{const n={...f};delete n[affected];return n});setRegisteredCourses(cs=>engineDrop(cs,affected));setModal('');setNotice(tr(`${affected} 已退选，计划中的课程保留。`,`${affected} dropped. Your plans are unchanged.`))}}>确认退选</Button></div></div>}</DialogContent></Dialog>
 <Dialog open={compareCourse} onOpenChange={setCompareCourse}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>{tr('主选与备选课程对比','Primary vs backup course')}</DialogTitle><DialogDescription>{tr('替换前，确认是否符合你的偏好。','Confirm the backup suits you before replacing.')}</DialogDescription></DialogHeader><div className="detail-two">{[courses.find(c=>c.id===fullId),backup].filter(Boolean).map(c=><section key={c!.id}><h3>{c!.id}</h3><p>{en?c!.english:c!.title}<br/>{c!.instructor}<br/>{c!.credits} {tr('学分','credits')} · {tr('工作量','workload')} {c!.workload}<br/>{tr(`${c!.seats} 个可用名额`,`${c!.seats} available seats`)}<br/>{c!.days.map(d=>dayNames[d]).join(' / ')} {time(c!.start)}</p></section>)}</div><Button variant="primary" onClick={()=>{replace();setCompareCourse(false)}}>{tr('确认替换','Confirm replacement')}</Button></DialogContent></Dialog>
 </div></Localized><GuidedWalkthrough suppress={data.mode==='preset'} run={tourRun} tourCourse={tourTarget()} onNavigate={target=>{if(target==='plan')setCandidatesOpen(true);setDetail(null);go(target)}} onOpenDetail={()=>{const target=tourTarget();go('explorer');setQuery(target);setDetail(findCourse(target))}} onAddExampleCandidate={()=>{const target=tourTarget();if(!candidateIds.includes(target))addCandidate(target)}} onAddExampleToPlan={()=>{const target=tourTarget();if(!candidateIds.includes(target))addCandidate(target)}} onShowCourse={()=>{go('explorer');setQuery(tourTarget())}} onSearchExample={()=>setQuery(tourTarget())}/><Toaster position="bottom-right" toastOptions={{className:'sis-toast'}}/></>
}
function CourseDetailSections({course,en,tr,choice,fromCandidate,onSelect,fitPanel,otherCourses}:{course:Course;en:boolean;tr:(z:string,e:string)=>string;choice?:string;fromCandidate:boolean;onSelect:(choice:string)=>void;fitPanel:(course:Course)=>React.ReactNode;otherCourses:Course[]}){
 const [tab,setTab]=useState<'overview'|'sections'|'eligibility'>(!fromCandidate&&sectionsOfKind(course,'LEC').length>1?'sections':'overview');
 const sections=(course as Course&{_sections?:{kind:string;sectionCode:string;meetings:{dayOfWeek:number;startMin:number;endMin:number;room?:string}[];availableSeats:number}[]})._sections??[];
 const selectedCourse=withSection(course,choice??sectionsOfKind(course,'LEC')[0]?.sectionCode);
 const selectedSections=(selectedCourse as Course&{_sections?:typeof sections})._sections??sections;
 const eligibility=(course as Course&{_eligibility?:{reasonZh:string;reasonEn:string}|null})._eligibility;
 const detailDay=(day:number)=>en?['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][day]??dayNames[day]:dayNames[day];
 return <>
  <div className="detail-at-a-glance"><span><strong>{course.credits}</strong> {tr('学分','credits')}</span><span><strong>{selectedCourse.seats}</strong> / {selectedCourse.capacity} {tr('余位','seats left')}</span>{selectedCourse.wait>0&&<span><strong>{selectedCourse.wait}</strong> {tr('候补','waitlisted')}</span>}{selectedCourse.quota>0&&<span title={tr('特定群体预留名额','Seats reserved for specific student groups')}><strong>{selectedCourse.quota}</strong> {tr('预留','reserved')}</span>}</div>
  <div className="detail-tab-list" role="tablist" aria-label={tr('课程信息','Course information')}>{([['overview',tr('概览','Overview')],['sections',tr('班次','Sections')],['eligibility',tr('选课条件','Eligibility')]] as const).map(([id,label])=><Button key={id} variant="bare" role="tab" aria-selected={tab===id} onClick={()=>setTab(id)} className={tab===id?'selected':''}>{label}</Button>)}</div>
  {tab==='overview'&&<div className="detail-tab-panel" role="tabpanel"><div className="detail-facts"><div><span>{tr('上课时间','Time')}</span><strong>{selectedSections.find(s=>s.kind==='LEC')?.meetings.map(m=>`${detailDay(m.dayOfWeek)} ${time(m.startMin/60)}–${time(m.endMin/60)}`).join(' / ')??slot(selectedCourse,en)}</strong></div><div><span>{tr('上课地点','Location')}</span><strong>{selectedSections.find(s=>s.kind==='LEC')?.meetings[0]?.room||tr('待公布','To be announced')}</strong></div><div><span>{tr('授课教师','Instructor')}</span><strong>{selectedCourse.instructor}</strong></div></div><section className="detail-info-section"><h3>{tr('课程介绍','Description')}</h3><p>{en?(course as Course&{descriptionEn?:string}).descriptionEn??course.english:(course as Course&{descriptionZh?:string}).descriptionZh??course.title}</p></section><section className="detail-info-section"><h3>{tr('课程属性','Course information')}</h3><div className="detail-tags"><span className="tag">{tr(course.category,catEn[course.category]??course.category)}</span><span className={`tag workload-tag workload-${course.workload==='较低'?'low':course.workload==='较高'?'high':'medium'}`}>{tr('工作量','Workload')} {tr(course.workload,{'较低':'Low','中等':'Moderate','较高':'High'}[course.workload]??course.workload)}</span><span className="tag">{tr('需求','Demand')} {tr(course.demand,{'低':'Low','中':'Medium','高':'High'}[course.demand]??course.demand)}</span></div></section><section className="detail-info-section"><h3>{tr('学生评价摘要','Student feedback summary')}</h3><p>{tr(`${course.rating} / 5 · ${course.reviews} 份模拟评价。学生普遍认为课程结构清晰、实践性强；小组项目需要提前安排时间。`,`${course.rating} / 5 · ${course.reviews} demo reviews. Students find the course well structured and practical; group projects need advance planning.`)}</p></section></div>}
  {tab==='sections'&&<div className="detail-tab-panel" role="tabpanel"><p className="section-choice-intro">{tr('选择一个 LEC，再选对应的 TUT。每个组合都可以单独保存到候选课程。','Choose a lecture and its tutorial. You can save multiple combinations of the same course.')}</p><SectionChoiceCards course={course} choice={choice??sectionsOfKind(course,'LEC')[0]?.sectionCode??''} onSelect={onSelect} otherCourses={otherCourses}/></div>}
  {tab==='eligibility'&&<div className="detail-tab-panel" role="tabpanel">{fitPanel(course)}<section className="detail-info-section"><h3>{tr('先修与限制','Prerequisites and restrictions')}</h3><p>{eligibility?tr(eligibility.reasonZh,eligibility.reasonEn):tr('已满足当前选课资格要求','Current eligibility requirements are met')}</p>{course.target&&<p>{tr(`面向：${course.target}`,`Target students: ${(course as Course&{targetEn?:string}).targetEn??course.target}`)}</p>}</section></div>}
 </>;
}

function SessionPickers({course,sectionChoices,setSectionChoices,tr}:{course:Course;sectionChoices:Record<string,string>;setSectionChoices:(f:(sc:Record<string,string>)=>Record<string,string>)=>void;tr:(z:string,e:string)=>string}){
 const lec=sectionsOfKind(course,'LEC'), tut=sectionsOfKind(course,'TUT');
 const cur=sectionChoices[course.id]??'';
 const [lecCode,tutCode]=cur.split(':');
 if(lec.length<2&&tut.length===0)return null;
 const setLec=(v:string)=>setSectionChoices(sc=>({...sc,[course.id]:tutCode?`${v}:${tutCode}`:v}));
 const setTut=(v:string)=>setSectionChoices(sc=>({...sc,[course.id]:v?`${lecCode||lec[0]?.sectionCode||''}:${v}`:(lecCode||'')}));
 return <div className="session-pickers">
  {lec.length>=2&&<div className="session-picker-field">{tr('讲义班次','Lecture section')}<Select aria-label={tr(`${course.id} 讲义班次`,`${course.id} lecture section`)} value={lecCode??lec[0].sectionCode} onChange={setLec}>{lec.map(s=><option key={s.sectionCode} value={s.sectionCode}>{s.sectionCode} · {s.availableSeats} {tr('余位','seats')}</option>)}</Select></div>}
  {tut.length>0&&<div className="session-picker-field"><span className="session-picker-label">{tr('习题班次','Tutorial section')}<em className="session-picker-hint">{tr('可选，不选即只上讲授班','Optional — leave as None for lecture only')}</em></span><Select aria-label={tr(`${course.id} 习题班次`,`${course.id} tutorial section`)} value={tutCode??''} onChange={setTut}><option value="">{tr('不参加','None')}</option>{tut.map(s=><option key={s.sectionCode} value={s.sectionCode}>{s.sectionCode} · {s.availableSeats} {tr('余位','seats')}</option>)}</Select></div>}
 </div>;
}

function UploadPreview({catalog}:{catalog:boolean}){
 const en=useLanguage()==='en';
 const label=catalog?(en?'Upload course list':'上传开课列表'):(en?'Upload academic records':'上传修读资料');
 return <div className="upload-preview">
  <Dialog>
   <DialogTrigger className="btn"><Upload size={16} aria-hidden="true"/>{label}<span className="tag">{en?'Demo':'演示'}</span></DialogTrigger>
   <DialogContent className="sm:max-w-md">
    <DialogHeader>
     <DialogTitle>{label}</DialogTitle>
     <DialogDescription>{catalog
      ?(en?'Import the university’s course offering PDF to update the course list, lecture sections and meeting times.':'从学校发布的开课列表 PDF 导入课程、教学班和上课时间。')
      :(en?'Import your transcript and study plan to see which requirements you have met and how many credits you still need.':'导入成绩单和修读计划，核对已完成的毕业要求和还需修读的学分。')}</DialogDescription>
    </DialogHeader>
    <p className="muted">{en?'Preview only. No files will be read or uploaded, and your data will stay unchanged.':'仅作功能演示，不会读取或上传文件，也不会修改现有数据。'}</p>
    <div className="button-row"><DialogClose className="btn primary">{en?'Got it':'知道了'}</DialogClose></div>
   </DialogContent>
  </Dialog>
  <span className="prototype-label">交互演示 · 非正式注册</span>
 </div>;
}






function AcademicProgress({tr,enrolledCourses,plannedList,persona}:{tr:(z:string,e:string)=>string;enrolledCourses:Course[];plannedList:Course[];persona:import('@/lib/persona').Persona}){
 const catMap:Record<string,string>={'专业必修':'major_required','专业选修':'major_elective','通识教育':'general_education','自由选修':'free_elective'};
 const creditsOf=(cs:Course[])=>cs.reduce((s,c)=>s+c.credits,0);
 const byCat=(cs:Course[])=>{const out:Record<string,number>={};for(const c of cs){const k=catMap[c.category]??'free_elective';out[k]=(out[k]??0)+c.credits}return out};
 const enrolledTotal=creditsOf(enrolledCourses),enrolledByCat=byCat(enrolledCourses);
 // planned credits that still matter: courses in the plan NOT already registered
 // (a registered course that stays in the plan must not double-count toward the gap)
 const enrolledIds=new Set(enrolledCourses.map(c=>c.id));
 const plannedOnly=plannedList.filter(c=>!enrolledIds.has(c.id));
 const plannedByCat=byCat(plannedOnly),plannedTotal=creditsOf(plannedOnly);
 const prog=(()=>{
  const reqs=DEGREE_REQUIREMENTS.filter(r=>r.major===persona.major);
  const completedCredits=persona.completed.reduce((s,c)=>s+c.credits,0);
  // completed per category: only courses present in the catalog can be attributed; others count toward free elective
  const catOf:Record<string,string>={
   // completed courses outside the current catalog, mapped to their curriculum category
   CSC1003:'major_required',CSC1005:'major_required',CSC2050:'major_elective',
   MAT1001:'free_elective',MAT1002:'free_elective',MAT2041:'free_elective',
   ENG1001:'general_education',GEW1001:'general_education',GED1001:'general_education',
   CEC1000:'general_education',PED1001:'general_education',PHY1001:'free_elective',
   ACT1010:'free_elective',ECO2011:'free_elective',
  };
  for(const c of courses)catOf[c.id]=catMap[c.category]??'free_elective';
  const byCatDone:Record<string,number>={};
  for(const cc of persona.completed){const k=catOf[cc.courseCode]??'free_elective';byCatDone[k]=(byCatDone[k]??0)+cc.credits}
  return {
   completedCredits,
   requirements:reqs.map(r=>({category:r.category,labelZh:r.labelZh,requiredCredits:r.requiredCredits,completed:r.category==='total'?completedCredits:(byCatDone[r.category]??0)})),
  };
 })();
 const catLabel:Record<string,string>={major_required:tr('专业必修','Major Required'),major_elective:tr('专业选修','Major Elective'),general_education:tr('通识教育','General Education'),free_elective:tr('自由选修','Free Elective')};
 return <div className="summary-grid">
  <Summary icon={<GraduationCap size={20}/>} title={tr('已修学分','Completed')} value={String(prog.completedCredits)} suffix={`/ ${prog.requirements?.find((r:{category:string;requiredCredits:number})=>r.category==='total')?.requiredCredits??120}`} foot={tr(`已注册 ${enrolledTotal} · 计划中 ${plannedTotal} 学分`,`${enrolledTotal} enrolled · ${plannedTotal} planned`)}/>
  {(prog.requirements??[]).filter((v:{category:string;labelZh:string;requiredCredits:number;completed:number})=>v.category!=='total').map((v:{category:string;labelZh:string;requiredCredits:number;completed:number})=>{
   const planned=plannedByCat[v.category]??0;
   const enrolledHere=enrolledByCat[v.category]??0;
      return <Summary key={v.category} icon={<BookOpen size={20}/>} title={catLabel[v.category]??v.labelZh} value={String(v.completed)} suffix={`/ ${v.requiredCredits}`} foot={tr(`已注册 ${enrolledHere} · 计划 ${planned} · 缺口 ${Math.max(0,v.requiredCredits-v.completed-enrolledHere-planned)}`,`enrolled ${enrolledHere} · planned ${planned} · gap ${Math.max(0,v.requiredCredits-v.completed-enrolledHere-planned)}`)}/>})}
 </div>;
}
function Summary({icon,title,value,suffix,foot,good=false,warning=false}:{icon:React.ReactNode;title:string;value:string;suffix?:string;foot:React.ReactNode;good?:boolean;warning?:boolean}){return <Localized><section className="card summary-card"><div className="summary-title"><span>{title}</span>{icon}</div><div className={`summary-value ${good?'good':warning?'warning-value':''}`}>{good&&<Check size={23}/>} {warning&&<TriangleAlert size={21}/>}<strong>{value}</strong>{suffix&&<span>{suffix}</span>}</div><div className="summary-foot">{foot}</div></section></Localized>}
function CourseCard({course:c,added,candidateAdded,plans,onDetail,onAddCandidate,onAddPlan,onCreatePlan,clash,tourCourse}:{course:Course;added:boolean;candidateAdded:boolean;plans:Record<string,Plan>;onDetail:()=>void;onAddCandidate:()=>void;onAddPlan:(target:string)=>void;onCreatePlan:()=>void;clash?:Course;tourCourse?:string}){
 const en=useLanguage()==='en';
 const tr=(z:string,e:string)=>en?e:z;
 const isMajor=c.category==='专业必修'||c.category==='专业选修';
 const lectures=lectureSections(c);
 return <Localized><article className="card course-card">
  <div className="course-card-top"><span className={`course-code ${isMajor?'course-code-major':'course-code-other'}`} title={tr(isMajor?'专业课':'非专业课',isMajor?'Major course':'Non-major course')}>{c.id}</span><span className="muted">{tr(`需求 ${c.demand}`,`Demand ${{低:"Low",中:"Medium",高:"High"}[c.demand]??c.demand}`)}</span></div>
  <h2 title={tr(c.title,c.english)}>{tr(c.title,c.english)}</h2>
  <div className="course-meta">{lectures.length>1?<span><Clock3 size={15}/>{tr(`${lectures.length} 个 LEC · 进入详情选择教师与时间`,`${lectures.length} lecture sections · choose a teacher and time in Details`)}</span>:<><span><UserRound size={15}/>{c.instructor}</span><span><Clock3 size={15}/>{c.days.map(d=>dayNames[d]).join(' / ')} {time(c.start)}–{time(c.end)}</span></>}</div>
  <div className="course-seats">{lectures.length>1?<span>{lectures.map(l=>l.sectionCode+' · '+l.availableSeats+' '+tr('余位','left')).join(' / ')}</span>:<><span><b>{c.seats}</b> / {c.capacity} 可用名额</span>{c.wait>0&&<span>候补 {c.wait}</span>}</>}</div>
  <div className="detail-tags"><span className="tag">{c.category}</span><span className="tag">{c.eligible?'符合条件':'先修未满足'}</span><span className="tag">{c.workload}工作量</span></div>
  {clash&&!added&&lectures.length===1&&<p className="conflict-hint"><TriangleAlert size={13} aria-hidden="true"/>{tr(`与 ${clash.id} 时间冲突`,`Time Conflict with ${clash.id}`)} · {slot(clash,en)}</p>}
  <div className="course-card-actions">
   <Button variant="text" className="course-details-link" data-tour={c.id===tourCourse?'course-detail':undefined} onClick={onDetail}>{tr('查看详情','View details')}<ArrowUpRight size={14}/></Button>
   <PlanPicker course={c} plans={plans} onAdd={onAddPlan} onCreate={onCreatePlan} maxPlans={MAX_PLANS}/>
   <Button variant="default" className="course-save-candidate" disabled={candidateAdded} onClick={onAddCandidate}>{candidateAdded?<Check size={14}/>:<Plus size={14}/>}{candidateAdded?tr('已加入候选课程','In Candidates'):tr('加入候选课程','Add to Candidates')}</Button>
  </div>
 </article></Localized>;
}
