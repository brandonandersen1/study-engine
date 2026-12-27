import { StudySession } from '../../components/StudySession';
import { missedReviewItems } from '../../lib/review';
import type { StudySnapshot } from '../../lib/useStudy';

export function PracticeMissedScreen({ snapshot }: { snapshot: StudySnapshot }) {
  return (
    <StudySession
      packId={snapshot.pack.id}
      mode="practice-missed"
      items={missedReviewItems(snapshot.pack, snapshot.attempts)}
      emptyText="No missed items yet."
      backTo="/"
    />
  );
}
