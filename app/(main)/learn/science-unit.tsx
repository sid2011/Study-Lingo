import { LessonButton } from "./lesson-button";

type ScienceUnitProps = {
  title: string;
  description: string;
  lessons: { id: number; completed: boolean }[];
  activeTopicId?: number;
};

export const ScienceUnit = ({
  title,
  description,
  lessons,
  activeTopicId,
}: ScienceUnitProps) => {
  return (
    <>
      <div className="flex w-full items-center justify-between rounded-xl bg-green-500 p-5 text-white">
        <div className="space-y-2.5">
          <h3 className="text-2xl font-bold">{title}</h3>
          <p className="text-lg">{description}</p>
        </div>
      </div>

      <div className="relative flex flex-col items-center">
        {lessons.map((lesson, i) => {
          const isCurrent = lesson.id === activeTopicId;
          const isLocked = !lesson.completed && !isCurrent;

          return (
            <LessonButton
              key={lesson.id}
              id={lesson.id}
              index={i}
              totalCount={lessons.length - 1}
              current={isCurrent}
              locked={isLocked}
              percentage={0}
              href={`/lesson?topic=${lesson.id}`}
            />
          );
        })}
      </div>
    </>
  );
};