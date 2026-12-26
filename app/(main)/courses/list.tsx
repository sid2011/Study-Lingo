"use client";

import { useTransition } from "react";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { selectScienceSubject } from "@/actions/science-progress";
import { subjects, userProgress } from "@/db/schema";
import { groupSubjectsByClass } from "@/lib/science/subject-meta";
import { cn } from "@/lib/utils";

import { Card } from "./card";

type ListProps = {
  subjects: (typeof subjects.$inferSelect)[];
  activeSubjectId?: typeof userProgress.$inferSelect.activeSubjectId;
};

const subjectImage = (slug: string) =>
  slug === "physics" ? "/physics.jpg" : "/mascot.svg";

export const List = ({ subjects, activeSubjectId }: ListProps) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const onSubjectClick = (id: number) => {
    if (pending) return;

    if (id === activeSubjectId) return router.push("/learn");

    startTransition(() => {
      selectScienceSubject(id).catch(() =>
        toast.error("Something went wrong.")
      );
    });
  };

  const groups = groupSubjectsByClass(subjects);

  return (
    <div className="space-y-6 pt-6">
      {groups.map(({ group, subjects: groupedSubjects }) => (
        <section
          key={group.key}
          className={cn(
            "rounded-2xl border-2 p-4 sm:p-5",
            group.sectionClassName
          )}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className={cn("text-lg font-extrabold", group.headingClassName)}>
                {group.heading}
              </h2>
              <p className="text-sm text-neutral-600">{group.description}</p>
            </div>

            <span
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-bold",
                group.syllabusBadgeClassName
              )}
            >
              {group.syllabus}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]">
            {groupedSubjects.map((subject) => (
              <Card
                key={subject.id}
                id={subject.id}
                title={subject.name}
                imageSrc={subjectImage(subject.slug)}
                onClick={onSubjectClick}
                disabled={pending}
                isActive={subject.id === activeSubjectId}
                classLabel={group.key === "other" ? undefined : group.label}
                badgeClassName={group.badgeClassName}
                accentClassName={group.cardAccentClassName}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};
