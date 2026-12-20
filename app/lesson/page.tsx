import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { getLesson, getUserProgress, getUserSubscription } from "@/db/queries";

import { Quiz } from "./quiz";
import { ScienceLesson } from "./science-lesson";

type LessonPageProps = {
  searchParams: Promise<{ topic?: string }>;
};

const LessonPage = async ({ searchParams }: LessonPageProps) => {
  await auth.protect();

  const { topic } = await searchParams;

  if (topic && Number.isInteger(Number(topic)))
    return <ScienceLesson topicId={Number(topic)} />;

  const lessonData = getLesson();
  const userProgressData = getUserProgress();
  const userSubscriptionData = getUserSubscription();

  const [lesson, userProgress, userSubscription] = await Promise.all([
    lessonData,
    userProgressData,
    userSubscriptionData,
  ]);

  if (!lesson || !userProgress) return redirect("/learn");

  const totalChallenges = lesson.challenges.length;
  const completedChallenges = lesson.challenges.filter(
    (challenge) => challenge.completed
  ).length;

  const initialPercentage =
    totalChallenges === 0 ? 0 : (completedChallenges / totalChallenges) * 100;

  return (
    <Quiz
      initialLessonId={lesson.id}
      initialLessonChallenges={lesson.challenges}
      initialHearts={userProgress.hearts}
      initialPercentage={initialPercentage}
      userSubscription={userSubscription}
    />
  );
};

export default LessonPage;