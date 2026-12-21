const DAY_IN_MS = 86_400_000;

// Today's date in India as YYYY-MM-DD.
export function indiaDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    date
  );
}

function dayBefore(day: string): string {
  return new Date(Date.parse(day) - DAY_IN_MS).toISOString().slice(0, 10);
}

export function milestoneDiamonds(streak: number): number {
  if (streak === 7) return 50;
  if (streak === 14) return 100;
  if (streak > 0 && streak % 28 === 0) return 200;
  return 0;
}

// The streak to show: it is lost once a whole day has been missed.
export function currentStreak(
  streak: number,
  lastActive: string | null,
  today: string
): number {
  return lastActive === today || lastActive === dayBefore(today) ? streak : 0;
}

export function nextStreak(
  streak: number,
  lastActive: string | null,
  today: string
): { streak: number; diamonds: number } {
  if (lastActive === today) return { streak, diamonds: 0 };

  const next = currentStreak(streak, lastActive, today) + 1;
  return { streak: next, diamonds: milestoneDiamonds(next) };
}
