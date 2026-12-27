import { useMemo, useState } from 'react';
import { StudySession } from '../../components/StudySession';
import type { StudySnapshot } from '../../lib/useStudy';
import { DomainFilter } from '../recite/ReciteScreen';

export function FlashcardsScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const [domainId, setDomainId] = useState('all');
  const items = useMemo(() => {
    return snapshot.pack.flashcards
      .filter((card) => domainId === 'all' || card.domain === domainId)
      .map((item) => ({ kind: 'flashcard' as const, item }));
  }, [snapshot.pack.flashcards, domainId]);

  return (
    <div className="space-y-4">
      <DomainFilter domains={snapshot.pack.domains} value={domainId} onChange={setDomainId} />
      <StudySession
        key={domainId}
        packId={snapshot.pack.id}
        mode="flashcards"
        items={items}
        emptyText="This pack has no flashcards for that filter."
        backTo="/"
      />
    </div>
  );
}
