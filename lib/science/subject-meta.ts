export const SYLLABUS_LABEL = "Kerala State Syllabus";

export type SubjectClassKey = "class-9" | "class-5";

export interface SubjectClassGroup {
  key: SubjectClassKey | "other";
  label: string;
  heading: string;
  syllabus: string;
  description: string;
  badgeClassName: string;
  syllabusBadgeClassName: string;
  sectionClassName: string;
  headingClassName: string;
  cardAccentClassName: string;
}

// Add new subject slugs here to assign them to a class section.
const CLASS_9_SLUGS = new Set(["physics", "chemistry", "biology"]);
const CLASS_5_SLUGS = new Set(["bs"]);

export const SUBJECT_CLASS_GROUPS: Record<SubjectClassKey, SubjectClassGroup> = {
  "class-9": {
    key: "class-9",
    label: "Class 9",
    heading: "Class 9 Subjects",
    syllabus: SYLLABUS_LABEL,
    description: "Physics, Chemistry, and Biology lessons",
    badgeClassName: "bg-sky-100 text-sky-700 border-sky-200",
    syllabusBadgeClassName: "bg-white text-sky-700 border-sky-200",
    sectionClassName: "border-sky-200 bg-sky-50/60",
    headingClassName: "text-sky-900",
    cardAccentClassName:
      "border-sky-200 hover:border-sky-300 hover:bg-sky-50/70",
  },
  "class-5": {
    key: "class-5",
    label: "Class 5",
    heading: "Class 5 Subjects",
    syllabus: SYLLABUS_LABEL,
    description: "Basic Science (BS) lessons",
    badgeClassName: "bg-amber-100 text-amber-800 border-amber-200",
    syllabusBadgeClassName: "bg-white text-amber-800 border-amber-200",
    sectionClassName: "border-amber-200 bg-amber-50/60",
    headingClassName: "text-amber-900",
    cardAccentClassName:
      "border-amber-200 hover:border-amber-300 hover:bg-amber-50/70",
  },
};

const OTHER_GROUP: SubjectClassGroup = {
  key: "other",
  label: "Other",
  heading: "Other Subjects",
  syllabus: SYLLABUS_LABEL,
  description: "More science lessons",
  badgeClassName: "bg-neutral-100 text-neutral-700 border-neutral-200",
  syllabusBadgeClassName: "bg-white text-neutral-700 border-neutral-200",
  sectionClassName: "border-neutral-200 bg-neutral-50/60",
  headingClassName: "text-neutral-800",
  cardAccentClassName: "border-neutral-200 hover:bg-black/5",
};

const GROUP_ORDER: SubjectClassKey[] = ["class-9", "class-5"];

export const getSubjectClassKey = (slug: string): SubjectClassKey | null => {
  const normalized = slug.trim().toLowerCase();
  if (CLASS_9_SLUGS.has(normalized)) return "class-9";
  if (CLASS_5_SLUGS.has(normalized)) return "class-5";
  return null;
};

export const getSubjectClassGroup = (slug: string): SubjectClassGroup => {
  const key = getSubjectClassKey(slug);
  return key ? SUBJECT_CLASS_GROUPS[key] : OTHER_GROUP;
};

export const getSubjectSyllabusSubtitle = (slug: string): string => {
  const group = getSubjectClassGroup(slug);
  if (group.key === "other") return group.syllabus;
  return `${group.label} · ${group.syllabus}`;
};

export const groupSubjectsByClass = <T extends { slug: string }>(
  items: T[]
): Array<{ group: SubjectClassGroup; subjects: T[] }> => {
  const buckets = new Map<SubjectClassKey | "other", T[]>();

  for (const item of items) {
    const key = getSubjectClassKey(item.slug) ?? "other";
    const list = buckets.get(key) ?? [];
    list.push(item);
    buckets.set(key, list);
  }

  const orderedKeys: Array<SubjectClassKey | "other"> = [
    ...GROUP_ORDER,
    "other",
  ];

  return orderedKeys
    .map((key) => {
      const groupedSubjects = buckets.get(key) ?? [];
      const group = key === "other" ? OTHER_GROUP : SUBJECT_CLASS_GROUPS[key];
      return { group, subjects: groupedSubjects };
    })
    .filter((entry) => entry.subjects.length > 0);
};
