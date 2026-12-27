import { StudySession } from '../../components/StudySession';
import { quickReviewItems } from '../../lib/review';
import type { StudySnapshot } from '../../lib/useStudy';

export function QuickReviewScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const items = quickReviewItems(snapshot.pack, snapshot.attempts, snapshot.srs, Date.now());
  return (
    <StudySession
      packId={snapshot.pack.id}
      mode="quick"
      items={items}
      emptyText="No items are available for Quick Review."
      backTo="/"
    />
  );
}
