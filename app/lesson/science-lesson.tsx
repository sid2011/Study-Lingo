import { redirect } from "next/navigation";

import { getUserProgress, getUserSubscription } from "@/db/queries";
import { getSciencePlayerData } from "@/db/science-queries";

import { SciencePlayer } from "./science-player";

type ScienceLessonProps = {
  topicId: number;
};

export const ScienceLesson = async ({ topicId }: ScienceLessonProps) => {
  const [data, userProgress, userSubscription] = await Promise.all([
    getSciencePlayerData(topicId),
    getUserProgress(),
    getUserSubscription(),
  ]);

  if (!data || !userProgress) return redirect("/learn");

  return (
    <SciencePlayer
      steps={data.steps}
      hearts={userProgress.hearts}
      hasActiveSubscription={!!userSubscription?.isActive}
    />
  );
};