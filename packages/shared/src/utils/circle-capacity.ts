export const CIRCLE_MIN_MEMBERS = 2;
export const CIRCLE_MAX_MEMBERS = 50;

export function getEffectiveCircleCapacity(maxMembers?: number | null): number {
  if (maxMembers === null || maxMembers === undefined) {
    return CIRCLE_MAX_MEMBERS;
  }
  return Math.min(Math.max(maxMembers, CIRCLE_MIN_MEMBERS), CIRCLE_MAX_MEMBERS);
}
