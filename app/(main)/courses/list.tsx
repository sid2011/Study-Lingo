"use client";

import { useTransition } from "react";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { upsertUserProgress } from "@/actions/user-progress";
import { selectScienceSubject } from "@/actions/science-progress";
import { courses, subjects, userProgress } from "@/db/schema";

import { Card } from "./card";

type ListProps = {
  courses: (typeof courses.$inferSelect)[];
  subjects: (typeof subjects.$inferSelect)[];
  activeCourseId?: typeof userProgress.$inferSelect.activeCourseId;
  activeSubjectId?: typeof userProgress.$inferSelect.activeSubjectId;
};

const subjectImage = (slug: string) =>
  slug === "physics" ? "/physics.jpg" : "/mascot.svg";

export const List = ({
  courses,
  subjects,
  activeCourseId,
  activeSubjectId,
}: ListProps) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const onClick = (id: number) => {
    if (pending) return;

    if (id === activeCourseId && !activeSubjectId) return router.push("/learn");

    startTransition(() => {
      upsertUserProgress(id).catch(() => toast.error("Something went wrong."));
    });
  };

  const onSubjectClick = (id: number) => {
    if (pending) return;

    if (id === activeSubjectId) return router.push("/learn");

    startTransition(() => {
      selectScienceSubject(id).catch(() =>
        toast.error("Something went wrong.")
      );
    });
  };

  return (
    <div className="grid grid-cols-2 gap-4 pt-6 lg:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]">
      {courses.map((course) => (
        <Card
          key={`course-${course.id}`}
          id={course.id}
          title={course.title}
          imageSrc={course.imageSrc}
          onClick={onClick}
          disabled={pending}
          isActive={course.id === activeCourseId && !activeSubjectId}
        />
      ))}

      {subjects.map((subject) => (
        <Card
          key={`subject-${subject.id}`}
          id={subject.id}
          title={subject.name}
          imageSrc={subjectImage(subject.slug)}
          onClick={onSubjectClick}
          disabled={pending}
          isActive={subject.id === activeSubjectId}
        />
      ))}
    </div>
  );
};