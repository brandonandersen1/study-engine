import { StudySession } from '../../components/StudySession';
import { dueReviewItems } from '../../lib/review';
import type { StudySnapshot } from '../../lib/useStudy';

export function SrsReviewScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const items = dueReviewItems(snapshot.pack, snapshot.srs, Date.now());
  return (
    <StudySession
      packId={snapshot.pack.id}
      mode="srs"
      items={items}
      emptyText="No SRS items are due right now."
      backTo="/"
    />
  );
}
