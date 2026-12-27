import { Link } from 'react-router-dom';
import { groupLessons, lessonTitle } from '../../lib/lessons';
import type { StudySnapshot } from '../../lib/useStudy';

export function CourseScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const groups = groupLessons(snapshot.pack.lessons, snapshot.pack.domains);
  if (groups.length === 0) {
    return <p>This pack has no lessons yet.</p>;
  }
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Course</h2>
      {groups.map((group) => (
        <section key={group.id} className="rounded border border-slate-300 bg-white px-5 py-4">
          <h3 className="font-semibold">{group.name}</h3>
          <ul className="mt-3 space-y-2">
            {group.lessons.map((lesson) => (
              <li key={lesson.id}>
                <Link className="text-sky-700 hover:underline" to={`/course/${lesson.id}`}>
                  {lessonTitle(lesson)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
