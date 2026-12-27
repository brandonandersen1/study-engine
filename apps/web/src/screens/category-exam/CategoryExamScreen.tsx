import { OverviewPanel } from '../../components/OverviewPanel';
import type { StudySnapshot } from '../../lib/useStudy';

export function CategoryExamScreen({ snapshot }: { snapshot: StudySnapshot }) {
  return (
    <div className="space-y-5">
      <h2 className="text-center text-2xl font-semibold">Category Overview</h2>
      <OverviewPanel pack={snapshot.pack} attempts={snapshot.attempts} />
    </div>
  );
}
