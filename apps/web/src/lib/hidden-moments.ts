const hiddenMomentsKey = 'circle_hidden_moments';

export function readHiddenMomentIds(): string[] {
  try {
    const result: unknown = JSON.parse(localStorage.getItem(hiddenMomentsKey) ?? '[]');
    return Array.isArray(result) ? result.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function hideMoment(momentId: string) {
  const ids = readHiddenMomentIds();
  if (!ids.includes(momentId)) {
    localStorage.setItem(hiddenMomentsKey, JSON.stringify([...ids, momentId]));
  }
}
