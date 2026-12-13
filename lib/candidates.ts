/** Every planned course remains a candidate, including restored legacy plans. */
export function reconcileCandidates(candidates: string[], dismissed: string[], plans: Record<string, {ids: string[]}>) {
 const planned = new Set(Object.values(plans).flatMap(plan => plan.ids));
 const ids = [...new Set([...candidates, ...planned])];
 const removed = dismissed.filter(id => !planned.has(id));
 return { ids, dismissed: removed, visible: ids.filter(id => !removed.includes(id)) };
}
