import { Link, useParams } from 'react-router-dom';
import { LessonMarkdown } from '../../components/LessonMarkdown';
import { StudySession } from '../../components/StudySession';
import { lessonTitle } from '../../lib/lessons';
import { quizItems } from '../../lib/quiz';
import type { StudySnapshot } from '../../lib/useStudy';

export function LessonScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const { lessonId } = useParams();
  const lesson = snapshot.pack.lessons.find((item) => item.id === lessonId);
  if (lesson === undefined) {
    return <p>Lesson not found.</p>;
  }
  const quiz =
    lesson.domain === undefined
      ? []
      : quizItems(snapshot.pack.questions)
          .filter((question) => question.domain === lesson.domain)
          .map((item) => ({ kind: 'quiz' as const, item }));

  return (
    <div className="space-y-6">
      <p>
        <Link to="/course" className="text-sky-700 hover:underline">
          Back to Course
        </Link>
      </p>
      <article className="rounded border border-slate-300 bg-white px-6 py-5">
        <h2 className="text-2xl font-semibold">{lessonTitle(lesson)}</h2>
        <div className="mt-4">
          <LessonMarkdown body={lesson.body} />
        </div>
      </article>
      {lesson.domain !== undefined ? (
        <section>
          <h3 className="mb-3 text-xl font-semibold">Lesson quiz</h3>
          <StudySession
            packId={snapshot.pack.id}
            mode="course"
            items={quiz}
            emptyText="This domain has no multiple choice questions yet."
            backTo="/course"
          />
        </section>
      ) : null}
    </div>
  );
}
