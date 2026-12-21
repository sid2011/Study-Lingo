import { currentStreak, indiaDate, nextStreak } from "../streak";

describe("streak", () => {
  it("uses the India date", () => {
    expect(indiaDate(new Date("2026-12-20T19:00:00Z"))).toBe("2026-12-21");
  });

  it("grows on consecutive days and pays milestones", () => {
    expect(nextStreak(6, "2026-12-31", "2027-01-01")).toEqual({
      streak: 7,
      diamonds: 50,
    });
    expect(nextStreak(55, "2026-12-20", "2026-12-21").diamonds).toBe(200);
  });

  it("counts once a day and restarts after a missed day", () => {
    expect(nextStreak(7, "2026-12-21", "2026-12-21").diamonds).toBe(0);
    expect(nextStreak(9, "2026-12-19", "2026-12-21").streak).toBe(1);
    expect(currentStreak(9, "2026-12-19", "2026-12-21")).toBe(0);
  });
});
