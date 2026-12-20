export const SCIENCE_LESSON_MARKER = "s-";

export type ParsedLessonId =
  | { kind: "spanish"; lessonId: number }
  | { kind: "science"; topicId: number };

export function formatScienceLessonId(topicId: number): string {
  return `${SCIENCE_LESSON_MARKER}${topicId}`;
}

export function parseLessonId(raw: string): ParsedLessonId | null {
  const value = raw.trim();

  if (/^\d+$/.test(value)) {
    const lessonId = Number(value);
    if (!Number.isInteger(lessonId) || lessonId <= 0) return null;
    return { kind: "spanish", lessonId };
  }

  if (value.startsWith(SCIENCE_LESSON_MARKER)) {
    const rest = value.slice(SCIENCE_LESSON_MARKER.length);
    if (!/^\d+$/.test(rest)) return null;
    const topicId = Number(rest);
    if (!Number.isInteger(topicId) || topicId <= 0) return null;
    return { kind: "science", topicId };
  }

  return null;
}

export function scienceLessonHref(topicId: number): string {
  return `/lesson/${formatScienceLessonId(topicId)}`;
}
