import { useParams } from 'react-router-dom';
import type { StudySnapshot } from '../../lib/useStudy';
import { WeakDrillScreen } from './WeakAreasScreen';

export function WeakDrillRoute({ snapshot }: { snapshot: StudySnapshot }) {
  const { competency } = useParams();
  if (competency === undefined) {
    return <p>Competency not found.</p>;
  }
  return <WeakDrillScreen snapshot={snapshot} competency={decodeURIComponent(competency)} />;
}
