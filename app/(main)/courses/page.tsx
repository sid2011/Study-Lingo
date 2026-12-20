import { auth } from "@clerk/nextjs/server";

import { getCourses, getUserProgress } from "@/db/queries";
import { getScienceSubjects } from "@/db/science-queries";

import { List } from "./list";

const CoursesPage = async () => {
  await auth.protect();

  const coursesData = getCourses();
  const userProgressData = getUserProgress();
  const subjectsData = getScienceSubjects();

  const [courses, userProgress, subjects] = await Promise.all([
    coursesData,
    userProgressData,
    subjectsData,
  ]);

  return (
    <div className="mx-auto h-full max-w-[912px] px-3">
      <h1 className="text-2xl font-bold text-neutral-700">Courses</h1>

      <List
        courses={courses}
        subjects={subjects}
        activeCourseId={userProgress?.activeCourseId}
        activeSubjectId={userProgress?.activeSubjectId}
      />
    </div>
  );
};

export default CoursesPage;