import { auth } from "@clerk/nextjs/server";

import { getUserProgress } from "@/db/queries";
import { getScienceSubjects } from "@/db/science-queries";

import { List } from "./list";

const CoursesPage = async () => {
  await auth.protect();

  const [userProgress, subjects] = await Promise.all([
    getUserProgress(),
    getScienceSubjects(),
  ]);

  return (
    <div className="mx-auto h-full max-w-[912px] px-3">
      <h1 className="text-2xl font-bold text-neutral-700">Subjects</h1>

      <List
        subjects={subjects}
        activeSubjectId={userProgress?.activeSubjectId}
      />
    </div>
  );
};

export default CoursesPage;
