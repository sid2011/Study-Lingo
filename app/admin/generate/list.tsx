"use client";

import { useCallback, useEffect, useState } from "react";

import { chunkPages } from "@/lib/generation/page-chunks";
import { extractPagesFromPdf } from "@/lib/generation/pdf";

import { PublishTopics } from "./publish";

interface Chapter {
  title: string;
  from_page: number;
  to_page: number;
  selected: boolean;
}

interface Job {
  id: number;
  title: string;
  status: string;
  subject?: string;
}

interface LastUpload {
  subject: string;
  chapters: string[];
  jobIds: number[];
}

const SUBJECT_LABELS: Record<string, string> = {
  bs: "BS",
  physics: "Physics",
  chemistry: "Chemistry",
  biology: "Biology",
};

const BASE = "/api/admin/generation";

const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";
const heading = "mb-3 text-lg font-semibold text-slate-800";
const label = "flex flex-col gap-1 text-sm font-medium text-slate-600";
const field = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const primary =
  "rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-40";
const secondary =
  "rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40";
const danger =
  "rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40";

async function api<T>(url: string, body?: unknown, method = "POST"): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text) as T;
}

export const GenerateList = () => {
  const [subject, setSubject] = useState("physics");
  const [language, setLanguage] = useState("en");
  const [syllabus, setSyllabus] = useState("Standard 9");
  const [pages, setPages] = useState<string[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [lastUpload, setLastUpload] = useState<LastUpload | null>(null);
  const [topicsRefreshKey, setTopicsRefreshKey] = useState(0);

  const say = (line: string) => setLog((old) => [...old, line]);
  const refreshTopics = () => setTopicsRefreshKey((n) => n + 1);

  const loadJobs = useCallback(async () => {
    const data = await api<{ jobs: Job[] }>(`${BASE}/unfinished`, undefined, "GET");
    setJobs(data.jobs);
  }, []);

  useEffect(() => {
    loadJobs().catch((e) => say(String(e)));
  }, [loadJobs]);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
    } finally {
      await loadJobs().catch(() => undefined);
      setBusy(false);
    }
  };

  const readFile = (file: File) =>
    run(async () => {
      setChapters([]);
      setPages([]);
      say("Reading PDF...");
      const text = await extractPagesFromPdf(
        new Uint8Array(await file.arrayBuffer())
      );
      setPages(text);
      say(`Read ${text.length} pages.`);
    });

  const detect = () =>
    run(async () => {
      say("Finding chapters...");
      const data = await api<{ chapters: Omit<Chapter, "selected">[] }>(
        `${BASE}/detect-chapters`,
        { pages: pages.map((p) => p.replace(/\s+/g, " ").slice(0, 400)) }
      );
      setChapters(data.chapters.map((c) => ({ ...c, selected: false })));
      say(`Found ${data.chapters.length} chapters. Check them, then tick the ones you want.`);
    });

  // Returns false when a piece fails, so the run stops and saves quota.
  const processJob = async (jobId: number) => {
    for (;;) {
      const result = await api<{
        processed: boolean;
        outcome?: { status: string; topicTitle: string; error: string | null };
      }>(`${BASE}/jobs/${jobId}/process-next`);

      if (!result.processed || !result.outcome) return true;

      const { status, topicTitle, error } = result.outcome;
      say(`Job ${jobId}, ${topicTitle}: ${status}${error ? ` (${error})` : ""}`);
      if (status === "failed") return false;

      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  };

  const generate = () =>
    run(async () => {
      const chosen = chapters.filter((c) => c.selected);
      const jobIds: number[] = [];

      // Create every job first, so all of them can be resumed later.
      for (const chapter of chosen) {
        const topics = chunkPages(pages, {
          fromPage: chapter.from_page,
          toPage: chapter.to_page,
        });
        const created = await api<{ job: { id: number } }>(`${BASE}/jobs`, {
          subjectSlug: subject,
          newChapterTitle: chapter.title,
          language,
          syllabusLabel: syllabus,
          topics,
        });
        jobIds.push(created.job.id);
        say(`Queued "${chapter.title}" as job ${created.job.id}.`);
      }

      setChapters((old) => old.map((c) => ({ ...c, selected: false })));
      setLastUpload({
        subject: SUBJECT_LABELS[subject] ?? subject,
        chapters: chosen.map((c) => c.title),
        jobIds,
      });

      for (const jobId of jobIds) {
        if (!(await processJob(jobId))) {
          refreshTopics();
          say("Stopped. Press Resume to try again, or Reverse to undo.");
          return;
        }
      }
      refreshTopics();
      say("Finished.");
    });

  const resume = (jobId: number) =>
    run(async () => {
      await api(`${BASE}/jobs/${jobId}/reset`);
      if (await processJob(jobId)) say(`Job ${jobId} finished.`);
      refreshTopics();
    });

  const reverseJob = (job: Job) => {
    const confirmed = window.confirm(
      `Reverse (delete) Job ${job.id}: "${job.title}"${job.subject ? ` (${job.subject})` : ""}?\n\nThis will delete its generated topics and remove the chapter if empty.`
    );
    if (!confirmed) return;

    return run(async () => {
      const result = await api<{
        deletedTopics: number;
        chapterDeleted: boolean;
      }>(`${BASE}/jobs/${job.id}`, undefined, "DELETE");
      say(
        `Reversed job ${job.id} (${result.deletedTopics} topic(s) deleted${result.chapterDeleted ? ", empty chapter removed" : ""}).`
      );
      setLastUpload((prev) => {
        if (!prev) return null;
        const remaining = prev.jobIds.filter((id) => id !== job.id);
        return remaining.length > 0 ? { ...prev, jobIds: remaining } : null;
      });
      refreshTopics();
    });
  };

  const reverseLastUpload = () => {
    if (!lastUpload) return;
    const confirmed = window.confirm(
      `Reverse last upload under ${lastUpload.subject}?\n\nChapters:\n- ${lastUpload.chapters.join("\n- ")}\n\nThis will delete the queued jobs, generated topics, and empty chapters.`
    );
    if (!confirmed) return;

    return run(async () => {
      let deletedTopics = 0;
      let removedChapters = 0;

      for (const jobId of lastUpload.jobIds) {
        const res = await fetch(`${BASE}/jobs/${jobId}`, { method: "DELETE" });
        if (res.status === 404) continue;
        if (!res.ok) {
          throw new Error(`${res.status}: ${(await res.text()).slice(0, 300)}`);
        }
        const result = (await res.json()) as {
          deletedTopics: number;
          chapterDeleted: boolean;
        };
        deletedTopics += result.deletedTopics;
        if (result.chapterDeleted) removedChapters += 1;
      }

      setLastUpload(null);
      refreshTopics();
      say(
        `Reversed last upload (${deletedTopics} topic(s) deleted, ${removedChapters} empty chapter(s) removed).`
      );
    });
  };

  const update = (index: number, patch: Partial<Chapter>) =>
    setChapters((old) =>
      old.map((c, i) => (i === index ? { ...c, ...patch } : c))
    );

  const selected = chapters.filter((c) => c.selected).length;

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 text-slate-700 md:p-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-800">Lesson generator</h1>
        <p className="text-sm text-slate-500">
          Upload a textbook, pick chapters, review the drafts, then publish. Keep
          this tab open while it runs.
        </p>
      </header>

      <section className={card}>
        <h2 className={heading}>1. Textbook</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className={label}>
            Subject
            <select className={field} value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="bs">BS</option>
              <option value="bs">SS</option>
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="biology">Biology</option>
            </select>
          </label>
          <label className={label}>
            Language
            <select className={field} value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="en">English</option>
              <option value="ml">Malayalam</option>
            </select>
          </label>
          <label className={label}>
            Class
            <input className={field} value={syllabus} onChange={(e) => setSyllabus(e.target.value)} />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border-2 border-dashed border-slate-200 p-4">
          <input
            type="file"
            accept=".pdf"
            disabled={busy}
            className="min-w-0 flex-1 text-sm"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void readFile(file);
            }}
          />
          <button className={primary} disabled={busy || pages.length === 0} onClick={() => void detect()}>
            Find chapters
          </button>
        </div>
      </section>

      {chapters.length > 0 && (
        <section className={card}>
          <h2 className={heading}>2. Chapters</h2>
          <p className="mb-3 text-sm text-slate-500">
            Page numbers are PDF pages. Check them before generating.
          </p>
          <div className="space-y-2">
            {chapters.map((c, i) => (
              <div
                key={i}
                className={`flex flex-wrap items-center gap-2 rounded-lg border p-3 ${
                  c.selected ? "border-green-400 bg-green-50" : "border-slate-200"
                }`}
              >
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-green-600"
                  checked={c.selected}
                  onChange={(e) => update(i, { selected: e.target.checked })}
                />
                <input
                  className={`${field} min-w-[200px] flex-1`}
                  value={c.title}
                  onChange={(e) => update(i, { title: e.target.value })}
                />
                <span className="text-sm text-slate-500">pages</span>
                <input
                  type="number"
                  className={`${field} w-20`}
                  value={c.from_page}
                  onChange={(e) => update(i, { from_page: Number(e.target.value) })}
                />
                <span className="text-sm text-slate-500">to</span>
                <input
                  type="number"
                  className={`${field} w-20`}
                  value={c.to_page}
                  onChange={(e) => update(i, { to_page: Number(e.target.value) })}
                />
              </div>
            ))}
          </div>
          <button className={`${primary} mt-4`} disabled={busy || selected === 0} onClick={() => void generate()}>
            Generate {selected} chapter(s)
          </button>
        </section>
      )}

      {lastUpload && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 shadow-sm">
          <div className="min-w-0 flex-1 text-sm text-rose-900">
            <p className="font-semibold">
              Last upload saved under {lastUpload.subject} ({lastUpload.jobIds.length} chapter(s))
            </p>
            <p className="truncate text-xs text-rose-700">
              {lastUpload.chapters.join(", ")}
            </p>
          </div>
          <button
            className={danger}
            disabled={busy}
            onClick={() => void reverseLastUpload()}
          >
            Reverse last upload
          </button>
        </section>
      )}

      {jobs.length > 0 && (
        <section className={card}>
          <h2 className={heading}>Unfinished jobs</h2>
          {jobs.map((job) => (
            <div key={job.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 py-2">
              <span className="text-sm">
                Job {job.id}: {job.title}
                {job.subject && (
                  <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-600">
                    {job.subject}
                  </span>
                )}{" "}
                <span className="text-slate-400">({job.status})</span>
              </span>
              <div className="flex items-center gap-2">
                <button className={secondary} disabled={busy} onClick={() => void resume(job.id)}>
                  Resume
                </button>
                <button className={danger} disabled={busy} onClick={() => void reverseJob(job)}>
                  Reverse
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {log.length > 0 && (
        <section className={card}>
          <h2 className={heading}>Activity {busy && <span className="text-sm font-normal text-green-600">working...</span>}</h2>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
            {log.join("\n")}
          </pre>
        </section>
      )}

      <PublishTopics
        refreshKey={topicsRefreshKey}
        onChanged={() => void loadJobs().catch(() => undefined)}
      />
    </div>
  );
};
