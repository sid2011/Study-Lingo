import { Flame, Gem, InfinityIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import {
  getUserProgress,
  getUserSubscription,
} from "@/db/queries";
import { currentStreak, indiaDate } from "@/lib/streak";

export const MobileStats = async () => {
  const [progress, subscription] = await Promise.all([
    getUserProgress(),
    getUserSubscription(),
  ]);

  if (!progress) return null;

  const streak = currentStreak(
    progress.streak ?? 0,
    progress.lastActiveDate ?? null,
    indiaDate(new Date())
  );

  return (
    <div className="fixed top-[50px] z-40 flex h-[44px] w-full items-center justify-around border-b bg-white px-2 text-sm font-bold lg:hidden">
      <div
        className="flex items-center gap-x-1 text-orange-600"
        title="Day streak"
      >
        <Flame className="h-5 w-5" aria-hidden />
        <span>{streak}</span>
      </div>

      <div className="flex items-center gap-x-1 text-sky-500" title="Diamonds">
        <Gem className="h-5 w-5" aria-hidden />
        <span>{progress.diamonds ?? 0}</span>
      </div>

      <Link href="/shop" className="flex items-center gap-x-1 text-orange-500">
        <Image src="/points.svg" height={20} width={20} alt="XP" />
        <span>{progress.points}</span>
      </Link>

      <Link href="/shop" className="flex items-center gap-x-1 text-rose-500">
        <Image src="/heart.svg" height={18} width={18} alt="Hearts" />
        {subscription?.isActive ? (
          <InfinityIcon className="h-4 w-4" />
        ) : (
          <span>{progress.hearts}</span>
        )}
      </Link>
    </div>
  );
};