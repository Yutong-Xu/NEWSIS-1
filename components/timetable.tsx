"use client";
import { Course, conflicts, dayNames, meetingsOf, time } from '@/lib/courses';
import { Check, Clock3, TriangleAlert } from 'lucide-react';
import { Localized, useLanguage } from './language';
import { Button } from '@/components/ui/button';

type Props = { list: Course[]; conflictIds?: string[]; fullId?: string; onDetail: (c: Course) => void; compact?: boolean; blockClass?: (c: Course) => string; };
type Meeting={dayOfWeek:number;startMin:number;endMin:number};
function eventsForDay(list:Course[],day:number){
  return list.flatMap(c=>{
    const meetings=meetingsOf(c);
    const sections=(c as Course&{_sections?:{kind:string;sectionCode:string;meetings:Meeting[]}[]})._sections??[];
    if(meetings.length)return meetings.filter(m=>m.dayOfWeek===day).map((m,i)=>({c,start:m.startMin/60,end:m.endMin/60,section:sections.find(s=>s.meetings.includes(m)),key:`${c.id}-${day}-${i}`}));
    return c.days.includes(day)?[{c,start:c.start,end:c.end,section:undefined,key:`${c.id}-${day}`}]:[];
  });
}

export function Timetable({ list, conflictIds = [], fullId, onDetail, compact = false, blockClass, weekStart }: Props & { weekStart?: Date }) {
  const en = useLanguage() === 'en';
  const height = compact ? 40 : 110;
  // extend the grid past 18:00 when evening meetings exist (tutorials/PHI2001 run to ~21:00)
  const latestEnd = list.reduce((m, c) => Math.max(m, c.end), 18);
  const slots = Math.max(9, Math.ceil(latestEnd) - 9 + (latestEnd % 1 ? 1 : 0));
  const pairs = conflicts(list);
  const conflictSet = new Set([...conflictIds, ...pairs.flatMap(pair => pair.map(c => c.id))]);
  return (
    <Localized>
      <div className={`timetable ${compact ? 'compact' : ''}`}>
        <div className="schedule-conflict-summary" role="status" aria-atomic="true">
          {pairs.map(([a,b]) => <p key={`${a.id}-${b.id}`}><TriangleAlert size={16} aria-hidden="true" />{en ? `Time conflict: ${a.id} and ${b.id}. Open course details to adjust your plan.` : `时间冲突：${a.id} 与 ${b.id}。可打开课程详情调整计划。`}</p>)}
        </div>
        <div className="week-heading"><span><Clock3 size={14} /></span>{dayNames.map((d, i) => <div key={d}><b>{d}</b><span>{weekStart ? new Date(weekStart.getTime()+i*86400000).getDate() : 14+i}</span></div>)}</div>
        <div className="week-body" style={{ height: height * slots }}>
          <div className="time-axis">{Array.from({ length: slots }, (_, i) => <span style={{ height }} key={i}>{9 + i}:00</span>)}</div>
          {dayNames.map((d, day) => (
            <div className="day-column" key={d} style={{ backgroundSize: `100% ${height}px` }}>
              {eventsForDay(list,day).map(({c,start,end,section,key}, i) => {
                const overlap = conflictSet.has(c.id);
                return (
                  <Button variant="bare" key={key} onClick={() => onDetail(c)} aria-label={`${en ? 'View course details' : '查看课程详情'}: ${c.id}, ${en ? c.english : c.title}, ${dayNames[day]} ${time(start)}–${time(end)}${overlap ? (en ? ', Time conflict' : '，时间冲突') : ''}${fullId === c.id ? (en ? ', Full' : '，已满') : ''}`} title={`${c.id} · ${en ? c.english : c.title}\n${dayNames[day]} ${time(start)}–${time(end)}${section?` · ${section.kind} ${section.sectionCode}`:''}`} className={`course-block ${c.tone} ${!compact && end - start < 1.25 ? 'short-meeting' : ''} ${!compact && end - start < 0.8 ? 'very-short-meeting' : ''} ${overlap ? 'conflicting' : ''} ${fullId === c.id ? 'unavailable' : ''} ${blockClass?.(c) ?? ''}`} style={{ top: (start - 9) * height, height: (end - start) * height - 3, left: overlap && i % 2 ? '28%' : 4, right: 4, zIndex: overlap ? i + 1 : 1 }}>
                    <strong>{c.id}{fullId === c.id ? (en ? ' · Full' : ' · 已满') : ''}</strong>
                    {(overlap) && <span className="block-conflict-label"><TriangleAlert size={14} aria-hidden="true" />{en ? 'Conflict' : '时间冲突'}</span>}
                    {!compact && <span>{c.title}</span>}
                    <small>{time(start)}–{time(end)}</small>
                    {!compact && <small>{section?`${section.kind} ${section.sectionCode}`:c.section??''}</small>}
                  </Button>
                );
              })}

            </div>
          ))}
        </div>
        {!compact && <div className="timetable-caption"><Check size={15} aria-hidden="true" />{en ? 'Click Add to Plan to schedule a course at its official time. Conflicts are checked before adding.' : '点击「加入计划」即可按官方时间排课，加入前会检查时间冲突。'}</div>}
      </div>
    </Localized>
  );
}
