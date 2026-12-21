import { InfinityIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { getUserProgress } from "@/db/queries";
import { courses } from "@/db/schema";
import { currentStreak, indiaDate } from "@/lib/streak";

type UserProgressProps = {
  activeCourse: typeof courses.$inferSelect;
  hearts: number;
  points: number;
  hasActiveSubscription: boolean;
};

export const UserProgress = async ({
  activeCourse,
  hearts,
  points,
  hasActiveSubscription,
}: UserProgressProps) => {
  const progress = await getUserProgress();
  const streak = currentStreak(
    progress?.streak ?? 0,
    progress?.lastActiveDate ?? null,
    indiaDate(new Date())
  );

  return (
    <div className="flex w-full flex-wrap items-center justify-between">
      <Link href="/courses" prefetch>
        <Button variant="ghost">
          <Image
            src={activeCourse.imageSrc}
            alt={activeCourse.title}
            className="rounded-md border"
            width={32}
            height={32}
          />
        </Button>
      </Link>

      <Button variant="ghost" className="px-2 text-orange-600" title="Day streak">
        <span className="mr-1" aria-hidden>
          🔥
        </span>
        {streak}
      </Button>

      <Button variant="ghost" className="px-2 text-sky-500" title="Diamonds">
        <span className="mr-1" aria-hidden>
          💎
        </span>
        {progress?.diamonds ?? 0}
      </Button>

      <Link href="/shop" prefetch>
        <Button variant="ghost" className="text-orange-500">
          <Image
            src="/points.svg"
            height={28}
            width={28}
            alt="Points"
            className="mr-2"
          />
          {points}
        </Button>
      </Link>

      <Link href="/shop" prefetch>
        <Button variant="ghost" className="text-rose-500">
          <Image
            src="/heart.svg"
            height={22}
            width={22}
            alt="Hearts"
            className="mr-2"
          />
          {hasActiveSubscription ? (
            <InfinityIcon className="stroke-3 h-4 w-4" />
          ) : (
            hearts
          )}
        </Button>
      </Link>
    </div>
  );
};
