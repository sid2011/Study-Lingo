"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

interface Topic {
  id: number;
  title: string;
  status: string;
  chapterId: number;
  chapter: string;
  subject: string;
}

interface ChapterGroup {
  chapterId: number;
  chapter: string;
  subject: string;
  topics: Topic[];
}

interface Step {
  id: number;
  title: string;
  theoryMarkdown: string;
  formula: string | null;
  questions: {
    id: number;
    role: string;
    type: string;
    payload: Record<string, unknown>;
    explanation: string;
  }[];
}

const BASE = "/api/admin/generation/topics";
const CHAPTERS_BASE = "/api/admin/generation/chapters";
const secondary =
  "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40";
const danger =
  "rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40";

type PublishTopicsProps = {
  refreshKey?: number;
  onChanged?: () => void;
};

export const PublishTopics = ({
  refreshKey = 0,
  onChanged,
}: PublishTopicsProps) => {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [openId, setOpenId] = useState<number>();
  const [steps, setSteps] = useState<Step[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const request = async (url: string, method = "GET") => {
    const res = await fetch(url, { method, cache: "no-store" });
    if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
    return res.json();
  };

  const load = useCallback(async () => {
    try {
      setTopics((await request(BASE)).topics);
    } catch (e) {
      setError(String(e));
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(BASE, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
        return res.json() as Promise<{ topics: Topic[] }>;
      })
      .then((data) => {
        if (active) setTopics(data.topics);
      })
      .catch((e) => {
        if (active) setError(String(e));
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const review = async (id: number) => {
    setError("");
    setSteps([]);
    setOpenId(id);
    try {
      setSteps((await request(`${BASE}/${id}`)).steps);
    } catch (e) {
      setError(String(e));
    }
  };

  const publish = async (id: number) => {
    setBusy(true);
    setError("");
    try {
      await request(`${BASE}/${id}`, "POST");
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const reverseTopic = async (topic: Topic) => {
    const confirmed = window.confirm(
      `Reverse (delete) topic "${topic.title}" under ${topic.subject} · ${topic.chapter}?\n\nThis will delete its steps and questions.`
    );
    if (!confirmed) return;

    setBusy(true);
    setError("");
    try {
      await request(`${BASE}/${topic.id}`, "DELETE");
      if (openId === topic.id) {
        setOpenId(undefined);
        setSteps([]);
      }
      await load();
      onChanged?.();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const reverseChapter = async (group: ChapterGroup) => {
    const publishedCount = group.topics.filter(
      (t) => t.status === "published"
    ).length;
    const warning =
      publishedCount > 0
        ? `\n\n${publishedCount} published topic(s) will also be removed.`
        : "";
    const confirmed = window.confirm(
      `Reverse (delete) entire chapter "${group.chapter}" under ${group.subject} (${group.topics.length} topic(s))?${warning}`
    );
    if (!confirmed) return;

    setBusy(true);
    setError("");
    try {
      await request(`${CHAPTERS_BASE}/${group.chapterId}`, "DELETE");
      if (group.topics.some((t) => t.id === openId)) {
        setOpenId(undefined);
        setSteps([]);
      }
      await load();
      onChanged?.();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const chapterGroups = useMemo<ChapterGroup[]>(() => {
    const map = new Map<number, ChapterGroup>();
    for (const topic of topics) {
      const existing = map.get(topic.chapterId);
      if (existing) {
        existing.topics.push(topic);
      } else {
        map.set(topic.chapterId, {
          chapterId: topic.chapterId,
          chapter: topic.chapter,
          subject: topic.subject,
          topics: [topic],
        });
      }
    }
    return Array.from(map.values());
  }, [topics]);

  const drafts = topics.filter((t) => t.status !== "published").length;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-800">
          3. Review and publish
          <span className="ml-2 text-sm font-normal text-slate-500">{drafts} draft(s)</span>
        </h2>
        <button className={secondary} onClick={() => void load()}>
          Refresh
        </button>
      </div>
      {error && <p className="mb-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <div className="space-y-4">
        {chapterGroups.map((group) => (
          <div
            key={group.chapterId}
            className="overflow-hidden rounded-xl border border-slate-200"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-800">
                  {group.chapter}
                </p>
                <p className="text-xs text-slate-500">
                  {group.subject} · {group.topics.length} topic(s)
                </p>
              </div>
              <button
                className={danger}
                disabled={busy}
                onClick={() => void reverseChapter(group)}
              >
                Reverse chapter
              </button>
            </div>

            <div className="divide-y divide-slate-200">
              {group.topics.map((t) => (
                <div key={t.id}>
                  <div className="flex flex-wrap items-center gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-800">{t.title}</p>
                      <p className="text-xs text-slate-500">
                        {t.subject} · {t.chapter}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        t.status === "published" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {t.status}
                    </span>
                    <button
                      className={secondary}
                      onClick={() => (openId === t.id ? setOpenId(undefined) : void review(t.id))}
                    >
                      {openId === t.id ? "Close" : "Review"}
                    </button>
                    {t.status !== "published" && (
                      <button
                        className="rounded-lg bg-green-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-40"
                        disabled={busy}
                        onClick={() => void publish(t.id)}
                      >
                        Publish
                      </button>
                    )}
                    <button
                      className={danger}
                      disabled={busy}
                      onClick={() => void reverseTopic(t)}
                    >
                      Reverse
                    </button>
                  </div>

                  {openId === t.id && (
                    <div className="space-y-3 border-t border-slate-200 bg-slate-50 p-3">
                      {steps.map((s, i) => (
                        <div key={s.id} className="rounded-lg border border-slate-200 bg-white p-4">
                          <p className="font-semibold text-slate-800">
                            {i + 1}. {s.title}
                          </p>
                          <p className="mt-2 whitespace-pre-wrap text-sm">{s.theoryMarkdown}</p>
                          {s.formula && (
                            <code className="mt-2 inline-block rounded bg-slate-100 px-2 py-1 text-sm">{s.formula}</code>
                          )}
                          {s.questions.map((q) => {
                            const p = q.payload as {
                              question?: string;
                              text_with_blank?: string;
                              options?: string[];
                              correct_index?: number;
                              accepted_answers?: string[];
                              value?: number;
                              unit?: string;
                            };
                            return (
                              <div key={q.id} className="mt-3 rounded-lg border border-sky-100 bg-sky-50 p-3 text-sm">
                                <p className="text-xs font-semibold uppercase text-sky-600">
                                  {q.role} · {q.type}
                                </p>
                                <p className="mt-1 font-medium">{p.question ?? p.text_with_blank}</p>
                                {p.options && (
                                  <ul className="mt-2 space-y-1">
                                    {p.options.map((option, n) => (
                                      <li
                                        key={n}
                                        className={
                                          n === p.correct_index ? "font-semibold text-green-700" : "text-slate-600"
                                        }
                                      >
                                        {n === p.correct_index ? "✓ " : "• "}
                                        {option}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                {p.accepted_answers && (
                                  <p className="mt-2 font-semibold text-green-700">✓ {p.accepted_answers.join(", ")}</p>
                                )}
                                {p.value !== undefined && (
                                  <p className="mt-2 font-semibold text-green-700">
                                    ✓ {p.value} {p.unit}
                                  </p>
                                )}
                                <p className="mt-2 whitespace-pre-wrap text-slate-500">{q.explanation}</p>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
