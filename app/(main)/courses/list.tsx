"use client";

import { useTransition } from "react";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { selectScienceSubject } from "@/actions/science-progress";
import { subjects, userProgress } from "@/db/schema";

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

  return (
    <div className="grid grid-cols-2 gap-4 pt-6 lg:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]">
      {subjects.map((subject) => (
        <Card
          key={subject.id}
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
