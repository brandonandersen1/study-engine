import { useMemo, useState } from 'react';
import { StudySession } from '../../components/StudySession';
import type { StudySnapshot } from '../../lib/useStudy';

export function ReciteScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const [domainId, setDomainId] = useState('all');
  const items = useMemo(() => {
    return snapshot.pack.questions
      .filter((question) => question.type === 'recite')
      .filter((question) => domainId === 'all' || question.domain === domainId)
      .map((item) => ({ kind: 'recite' as const, item }));
  }, [snapshot.pack.questions, domainId]);

  return (
    <div className="space-y-4">
      <DomainFilter
        domains={snapshot.pack.domains}
        value={domainId}
        onChange={setDomainId}
      />
      <StudySession
        key={domainId}
        packId={snapshot.pack.id}
        mode="recite"
        items={items}
        emptyText="This pack has no recite items for that filter."
        backTo="/"
      />
    </div>
  );
}

export function DomainFilter({
  domains,
  value,
  onChange,
}: {
  domains: StudySnapshot['pack']['domains'];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm text-slate-600">
      Domain
      <select
        className="mt-1 rounded border border-slate-300 bg-white px-2 py-1"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      >
        <option value="all">All domains</option>
        {domains.map((domain) => (
          <option key={domain.id} value={domain.id}>
            {domain.name}
          </option>
        ))}
      </select>
    </label>
  );
}
