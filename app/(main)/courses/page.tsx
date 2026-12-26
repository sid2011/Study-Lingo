import { auth } from "@clerk/nextjs/server";

import { getUserProgress } from "@/db/queries";
import { getScienceSubjects } from "@/db/science-queries";
import { SYLLABUS_LABEL } from "@/lib/science/subject-meta";

import { List } from "./list";

const CoursesPage = async () => {
  await auth.protect();

  const [userProgress, subjects] = await Promise.all([
    getUserProgress(),
    getScienceSubjects(),
  ]);

  return (
    <div className="mx-auto h-full max-w-[912px] px-3 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-neutral-700">Subjects</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Choose your class and subject · {SYLLABUS_LABEL}
          </p>
        </div>

        <span className="rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
          Class 9 & Class 5
        </span>
      </div>

      <List
        subjects={subjects}
        activeSubjectId={userProgress?.activeSubjectId}
      />
    </div>
  );
};

export default CoursesPage;
