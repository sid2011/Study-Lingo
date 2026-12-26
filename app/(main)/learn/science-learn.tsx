import { redirect } from "next/navigation";

import { FeedWrapper } from "@/components/feed-wrapper";
import { Promo } from "@/components/promo";
import { PushNotificationToggle } from "@/components/push-notification-toggle";
import { Quests } from "@/components/quests";
import { StickyWrapper } from "@/components/sticky-wrapper";
import { UserProgress } from "@/components/user-progress";
import { getUserProgress, getUserSubscription } from "@/db/queries";
import { getScienceLearnData } from "@/db/science-queries";
import { getSubjectSyllabusSubtitle } from "@/lib/science/subject-meta";

import { Header } from "./header";
import { ScienceUnit } from "./science-unit";

export const ScienceLearn = async () => {
  const [userProgress, userSubscription, data] = await Promise.all([
    getUserProgress(),
    getUserSubscription(),
    getScienceLearnData(),
  ]);

  if (!userProgress || !data) redirect("/courses");

  const isPro = !!userSubscription?.isActive;

  const activeCourse = {
    id: 0,
    title: data.subject.name,
    imageSrc: data.subject.slug === "physics" ? "/physics.jpg" : "/mascot.svg",
  };

  return (
    <div className="flex flex-row-reverse gap-[48px] px-6">
      <StickyWrapper>
        <UserProgress
          activeCourse={activeCourse}
          hearts={userProgress.hearts}
          points={userProgress.points}
          hasActiveSubscription={isPro}
        />

        {!isPro && <Promo />}
        <PushNotificationToggle />
        <Quests points={userProgress.points} />
      </StickyWrapper>
      <FeedWrapper>
        <Header
          title={data.subject.name}
          subtitle={getSubjectSyllabusSubtitle(data.subject.slug)}
        />

        {data.units.length === 0 && (
          <p className="mt-10 text-center text-neutral-500">
            No published topics yet.
          </p>
        )}

        {data.units.map((unit) => (
          <div key={unit.id} className="mb-10">
            <ScienceUnit
              title={unit.title}
              description={unit.description}
              lessons={unit.lessons}
              activeTopicId={data.activeTopicId}
            />
          </div>
        ))}
      </FeedWrapper>
    </div>
  );
};