import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import { MAX_HEARTS } from "@/constants";

export const courses = pgTable("courses", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  imageSrc: text("image_src").notNull(),
});

export const coursesRelations = relations(courses, ({ many }) => ({
  userProgress: many(userProgress),
  units: many(units),
}));

export const units = pgTable("units", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(), // Unit 1
  description: text("description").notNull(), // Learn the basics of spanish
  courseId: integer("course_id")
    .references(() => courses.id, {
      onDelete: "cascade",
    })
    .notNull(),
  order: integer("order").notNull(),
});

export const unitsRelations = relations(units, ({ many, one }) => ({
  course: one(courses, {
    fields: [units.courseId],
    references: [courses.id],
  }),
  lessons: many(lessons),
}));

export const lessons = pgTable("lessons", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  unitId: integer("unit_id")
    .references(() => units.id, {
      onDelete: "cascade",
    })
    .notNull(),
  order: integer("order").notNull(),
});

export const lessonsRelations = relations(lessons, ({ one, many }) => ({
  unit: one(units, {
    fields: [lessons.unitId],
    references: [units.id],
  }),
  challenges: many(challenges),
}));

export const challengesEnum = pgEnum("type", ["SELECT", "ASSIST"]);

export const challenges = pgTable("challenges", {
  id: serial("id").primaryKey(),
  lessonId: integer("lesson_id")
    .references(() => lessons.id, {
      onDelete: "cascade",
    })
    .notNull(),
  type: challengesEnum("type").notNull(),
  question: text("question").notNull(),
  order: integer("order").notNull(),
});

export const challengesRelations = relations(challenges, ({ one, many }) => ({
  lesson: one(lessons, {
    fields: [challenges.lessonId],
    references: [lessons.id],
  }),
  challengeOptions: many(challengeOptions),
  challengeProgress: many(challengeProgress),
}));

export const challengeOptions = pgTable("challenge_options", {
  id: serial("id").primaryKey(),
  challengeId: integer("challenge_id")
    .references(() => challenges.id, {
      onDelete: "cascade",
    })
    .notNull(),
  text: text("text").notNull(),
  correct: boolean("correct").notNull(),
  imageSrc: text("image_src"),
  audioSrc: text("audio_src"),
});

export const challengeOptionsRelations = relations(
  challengeOptions,
  ({ one }) => ({
    challenge: one(challenges, {
      fields: [challengeOptions.challengeId],
      references: [challenges.id],
    }),
  })
);

export const challengeProgress = pgTable(
  "challenge_progress",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(),
    challengeId: integer("challenge_id")
      .references(() => challenges.id, {
        onDelete: "cascade",
      })
      .notNull(),
    completed: boolean("completed").notNull().default(false),
  },
  (t) => [unique().on(t.userId, t.challengeId)]
);

export const challengeProgressRelations = relations(
  challengeProgress,
  ({ one }) => ({
    challenge: one(challenges, {
      fields: [challengeProgress.challengeId],
      references: [challenges.id],
    }),
  })
);

export const userProgress = pgTable("user_progress", {
  userId: text("user_id").primaryKey(),
  userName: text("user_name").notNull().default("User"),
  userImageSrc: text("user_image_src").notNull().default("/mascot.svg"),
    activeSubjectId: integer("active_subject_id").references(() => subjects.id, {
    onDelete: "set null",
  }),
  activeCourseId: integer("active_course_id").references(() => courses.id, {
    onDelete: "cascade",
  }),
  hearts: integer("hearts").notNull().default(MAX_HEARTS),
  points: integer("points").notNull().default(0),
  streak: integer("streak").notNull().default(0),
  bestStreak: integer("best_streak").notNull().default(0),
  lastActiveDate: text("last_active_date"), // YYYY-MM-DD, India time
  lastLessonCompletedAt: timestamp("last_lesson_completed_at", {
    withTimezone: true,
  }),
  diamonds: integer("diamonds").notNull().default(0),
});

export const userProgressRelations = relations(userProgress, ({ one }) => ({
  activeCourse: one(courses, {
    fields: [userProgress.activeCourseId],
    references: [courses.id],
  }),
}));

export const userSubscription = pgTable("user_subscription", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  stripeCustomerId: text("stripe_customer_id").notNull().unique(),
  stripeSubscriptionId: text("stripe_subscription_id").notNull().unique(),
  stripePriceId: text("stripe_price_id").notNull(),
  stripeCurrentPeriodEnd: timestamp("stripe_current_period_end").notNull(),
});

// ============================================================
// Web Push Notifications (daily streak-saver reminders)
// ============================================================

export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: serial("id").primaryKey(),
    // Clerk user ID (no local users table exists in this repo).
    userId: text("user_id").notNull(),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    currentStreak: integer("current_streak").notNull().default(0),
    lastLessonCompletedAt: timestamp("last_lesson_completed_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [index("push_subscriptions_user_id_idx").on(t.userId)]
);

// ============================================================
// Phase 1: Science micro-lesson hierarchy (Subject -> Chapter -> Topic -> Step -> Question)
// ============================================================

export const topicStatusEnum = pgEnum("topic_status", [
  "draft",
  "published",
  "failed",
]);

export const stepStatusEnum = pgEnum("step_status", ["draft", "published"]);

export const questionRoleEnum = pgEnum("question_role", [
  "primary",
  "alternative",
]);

export const questionDifficultyEnum = pgEnum("question_difficulty", [
  "easy",
  "medium",
]);

export const questionStatusEnum = pgEnum("question_status", [
  "draft",
  "published",
]);

export const stepProgressStatusEnum = pgEnum("step_progress_status", [
  "not_started",
  "theory_seen",
  "completed",
]);

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
});

export const subjectsRelations = relations(subjects, ({ many }) => ({
  chapters: many(chapters),
}));

export const chapters = pgTable(
  "chapters",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id")
      .references(() => subjects.id, { onDelete: "cascade" })
      .notNull(),
    title: text("title").notNull(),
    order: integer("order").notNull(),
  },
  (t) => [
    index("chapters_subject_id_idx").on(t.subjectId),
    unique("chapters_subject_id_order_unique").on(t.subjectId, t.order),
  ]
);

export const chaptersRelations = relations(chapters, ({ one, many }) => ({
  subject: one(subjects, {
    fields: [chapters.subjectId],
    references: [subjects.id],
  }),
  topics: many(topics),
}));

export const topics = pgTable(
  "topics",
  {
    id: serial("id").primaryKey(),
    chapterId: integer("chapter_id")
      .references(() => chapters.id, { onDelete: "cascade" })
      .notNull(),
    title: text("title").notNull(),
    order: integer("order").notNull(),
    status: topicStatusEnum("status").notNull().default("draft"),
    sourceNote: text("source_note"),
  },
  (t) => [
    index("topics_chapter_id_idx").on(t.chapterId),
    unique("topics_chapter_id_order_unique").on(t.chapterId, t.order),
  ]
);

export const topicsRelations = relations(topics, ({ one, many }) => ({
  chapter: one(chapters, {
    fields: [topics.chapterId],
    references: [chapters.id],
  }),
  steps: many(steps),
}));

export const steps = pgTable(
  "steps",
  {
    id: serial("id").primaryKey(),
    topicId: integer("topic_id")
      .references(() => topics.id, { onDelete: "cascade" })
      .notNull(),
    order: integer("order").notNull(),
    title: text("title").notNull(),
    theoryMarkdown: text("theory_markdown").notNull(),
    spokenText: text("spoken_text"),
    formula: text("formula"),
    status: stepStatusEnum("status").notNull().default("draft"),
  },
  (t) => [
    index("steps_topic_id_idx").on(t.topicId),
    unique("steps_topic_id_order_unique").on(t.topicId, t.order),
  ]
);

export const stepsRelations = relations(steps, ({ one, many }) => ({
  topic: one(topics, {
    fields: [steps.topicId],
    references: [topics.id],
  }),
  questions: many(questions),
  attempts: many(attempts),
  progress: many(stepProgress),
}));

export const questions = pgTable(
  "questions",
  {
    id: serial("id").primaryKey(),
    stepId: integer("step_id")
      .references(() => steps.id, { onDelete: "cascade" })
      .notNull(),
    role: questionRoleEnum("role").notNull(),
    // Plain text (not a DB enum) so future question types like "drag_drop" need no migration.
    type: text("type").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    explanation: text("explanation").notNull(),
    difficulty: questionDifficultyEnum("difficulty").notNull().default("easy"),
    status: questionStatusEnum("status").notNull().default("draft"),
  },
  (t) => [
    index("questions_step_id_idx").on(t.stepId),
    unique("questions_step_id_role_unique").on(t.stepId, t.role),
  ]
);

export const questionsRelations = relations(questions, ({ one, many }) => ({
  step: one(steps, {
    fields: [questions.stepId],
    references: [steps.id],
  }),
  attempts: many(attempts),
}));

export const attempts = pgTable(
  "attempts",
  {
    id: serial("id").primaryKey(),
    // Clerk user ID (no local users table exists in this repo).
    userId: text("user_id").notNull(),
    questionId: integer("question_id")
      .references(() => questions.id, { onDelete: "cascade" })
      .notNull(),
    stepId: integer("step_id")
      .references(() => steps.id, { onDelete: "cascade" })
      .notNull(),
    answer: jsonb("answer").$type<Record<string, unknown>>().notNull(),
    isCorrect: boolean("is_correct").notNull(),
    attemptNumber: integer("attempt_number").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("attempts_user_id_idx").on(t.userId),
    index("attempts_question_id_idx").on(t.questionId),
    index("attempts_step_id_idx").on(t.stepId),
  ]
);

export const attemptsRelations = relations(attempts, ({ one }) => ({
  question: one(questions, {
    fields: [attempts.questionId],
    references: [questions.id],
  }),
  step: one(steps, {
    fields: [attempts.stepId],
    references: [steps.id],
  }),
}));

export const stepProgress = pgTable(
  "step_progress",
  {
    id: serial("id").primaryKey(),
    // Clerk user ID (no local users table exists in this repo).
    userId: text("user_id").notNull(),
    stepId: integer("step_id")
      .references(() => steps.id, { onDelete: "cascade" })
      .notNull(),
    status: stepProgressStatusEnum("status").notNull().default("not_started"),
    firstTryCorrect: boolean("first_try_correct"),
    reviewCount: integer("review_count").notNull().default(0),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("step_progress_user_id_idx").on(t.userId),
    index("step_progress_step_id_idx").on(t.stepId),
    unique("step_progress_user_id_step_id_unique").on(t.userId, t.stepId),
  ]
);

export const stepProgressRelations = relations(stepProgress, ({ one }) => ({
  step: one(steps, {
    fields: [stepProgress.stepId],
    references: [steps.id],
  }),
}));

// ============================================================
// Phase 2: Gemini content-generation jobs
// ============================================================

export const generationJobStatusEnum = pgEnum("generation_job_status", [
  "pending",
  "running",
  "done",
  "failed",
  "partial",
]);

export const generationJobItemStatusEnum = pgEnum(
  "generation_job_item_status",
  ["pending", "running", "done", "failed"]
);

export const generationJobs = pgTable(
  "generation_jobs",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id")
      .references(() => subjects.id, { onDelete: "cascade" })
      .notNull(),
    chapterId: integer("chapter_id")
      .references(() => chapters.id, { onDelete: "cascade" })
      .notNull(),
    language: text("language").notNull(),
    syllabusLabel: text("syllabus_label").notNull(),
    status: generationJobStatusEnum("status").notNull().default("pending"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("generation_jobs_subject_id_idx").on(t.subjectId),
    index("generation_jobs_chapter_id_idx").on(t.chapterId),
    index("generation_jobs_status_idx").on(t.status),
  ]
);

export const generationJobsRelations = relations(
  generationJobs,
  ({ one, many }) => ({
    subject: one(subjects, {
      fields: [generationJobs.subjectId],
      references: [subjects.id],
    }),
    chapter: one(chapters, {
      fields: [generationJobs.chapterId],
      references: [chapters.id],
    }),
    items: many(generationJobItems),
  })
);

export const generationJobItems = pgTable(
  "generation_job_items",
  {
    id: serial("id").primaryKey(),
    jobId: integer("job_id")
      .references(() => generationJobs.id, { onDelete: "cascade" })
      .notNull(),
    topicTitle: text("topic_title").notNull(),
    sourceText: text("source_text").notNull(),
    status: generationJobItemStatusEnum("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    error: text("error"),
    topicId: integer("topic_id").references(() => topics.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("generation_job_items_job_id_idx").on(t.jobId),
    index("generation_job_items_status_idx").on(t.status),
    index("generation_job_items_topic_id_idx").on(t.topicId),
  ]
);

export const generationJobItemsRelations = relations(
  generationJobItems,
  ({ one }) => ({
    job: one(generationJobs, {
      fields: [generationJobItems.jobId],
      references: [generationJobs.id],
    }),
    topic: one(topics, {
      fields: [generationJobItems.topicId],
      references: [topics.id],
    }),
  })
);
