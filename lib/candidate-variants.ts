/** A candidate is a course; its saved section combinations are independent options. */
export function addCandidateVariant(
  variants: Record<string,string[]>, courseId: string, choice: string,
): Record<string,string[]> {
  if (!choice || variants[courseId]?.includes(choice)) return variants;
  return {...variants,[courseId]:[...(variants[courseId]??[]),choice]};
}

export function removeCandidateVariant(
  variants: Record<string,string[]>, courseId: string, choice: string,
): Record<string,string[]> {
  const remaining=(variants[courseId]??[]).filter(value=>value!==choice);
  if (remaining.length===(variants[courseId]??[]).length) return variants;
  const next={...variants};
  if (remaining.length) next[courseId]=remaining;
  else delete next[courseId];
  return next;
}
