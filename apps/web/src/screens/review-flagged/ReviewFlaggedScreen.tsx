import { StudySession } from '../../components/StudySession';
import { flaggedReviewItems } from '../../lib/review';
import type { StudySnapshot } from '../../lib/useStudy';

export function ReviewFlaggedScreen({ snapshot }: { snapshot: StudySnapshot }) {
  return (
    <StudySession
      packId={snapshot.pack.id}
      mode="review-flagged"
      items={flaggedReviewItems(snapshot.pack, snapshot.flags)}
      emptyText="No flagged items yet."
      backTo="/"
    />
  );
}
