/** Complete or partial usage evidence for one extraction, newest first.
 * The caller partitions observations by source, model and schema. */
export interface ResponseObservation {
  limit: number;
  calls: number;
  reported: number;
  errors: number;
  cutoffs: number;
  peak: number;
  manual?: boolean;
}

/** Suggest a ceiling for a future request. Performs no extraction or retry. */
export function recommendResponseLimit(limits: readonly number[], history: readonly ResponseObservation[]): number {
  if (!limits.length || limits.some((n,i) => !Number.isSafeInteger(n) || n < 1 || (i && limits[i-1] >= n))) {
    throw new RangeError("Expected strictly increasing positive token limits");
  }
  const valid = (r: ResponseObservation) =>
    [r.calls,r.reported,r.errors,r.cutoffs,r.peak,r.limit].every(n=>Number.isSafeInteger(n) && n>=0) &&
    r.calls>0 && r.limit>0 && r.reported+r.errors<=r.calls && r.cutoffs+r.errors<=r.calls;
  const last = history[0];
  if (!last || !valid(last)) return limits[0];
  const index = limits.findIndex(n=>n>=last.limit);
  const current = index<0 ? limits.length-1 : index;
  if (last.cutoffs) return limits.find(n=>n>last.limit) ?? limits[limits.length-1];
  const complete = (r: ResponseObservation) => valid(r) && !r.errors && !r.cutoffs &&
    r.reported===r.calls && r.peak>0;
  if (last.manual) {
    if (!complete(last)) return limits[0];
    return limits.find(n=>n>=last.peak) ?? limits[limits.length-1];
  }
  const low = history.length>=3 && history.slice(0,3).every(r=>complete(r) && !r.manual &&
    r.limit===last.limit && r.peak<=last.limit*0.4);
  return limits[low ? Math.max(0,current-1) : current];
}
