import { Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useStudy } from './lib/useStudy';
import { CategoryExamScreen } from './screens/category-exam/CategoryExamScreen';
import { ComingSoonScreen } from './screens/coming-soon/ComingSoonScreen';
import { DashboardScreen } from './screens/dashboard/DashboardScreen';
import { ExamScreen } from './screens/exam/ExamScreen';
import { SettingsScreen } from './screens/settings/SettingsScreen';

const COMING_SOON: { path: string; title: string }[] = [
  { path: '/course', title: 'Course' },
  { path: '/recite', title: 'Recite' },
  { path: '/practice-missed', title: 'Practice Missed' },
  { path: '/review-flagged', title: 'Review Flagged' },
  { path: '/srs-review', title: 'SRS Review' },
  { path: '/flashcards', title: 'Flashcards' },
  { path: '/weak-areas', title: 'Weak Areas' },
  { path: '/quick-review', title: 'Quick Review' },
];

export function App() {
  const { snapshot, error } = useStudy();
  const location = useLocation();

  if (error !== null) {
    return <p className="p-6 text-orange-700">{error}</p>;
  }
  if (snapshot === null) {
    return <p className="p-6 text-slate-600">Loading Study Engine…</p>;
  }

  return (
    <AppShell snapshot={snapshot} title={screenTitle(location.pathname)}>
      <Routes>
        <Route path="/" element={<DashboardScreen snapshot={snapshot} />} />
        <Route path="/category-exam" element={<CategoryExamScreen snapshot={snapshot} />} />
        <Route path="/exam/full" element={<ExamScreen snapshot={snapshot} mode="full" />} />
        <Route path="/exam/category/:domainId" element={<ExamScreen snapshot={snapshot} mode="category" />} />
        <Route path="/settings" element={<SettingsScreen snapshot={snapshot} />} />
        {COMING_SOON.map((screen) => (
          <Route
            key={screen.path}
            path={screen.path}
            element={<ComingSoonScreen title={screen.title} />}
          />
        ))}
        <Route path="*" element={<ComingSoonScreen title="Not found" />} />
      </Routes>
    </AppShell>
  );
}

function screenTitle(pathname: string): string {
  if (pathname === '/') {
    return 'Dashboard';
  }
  if (pathname === '/category-exam') {
    return 'Category Overview & Mastery';
  }
  if (pathname === '/exam/full') {
    return 'Full Exam';
  }
  if (pathname.startsWith('/exam/category/')) {
    return 'Category Exam';
  }
  if (pathname === '/settings') {
    return 'Settings';
  }
  const comingSoon = COMING_SOON.find((screen) => screen.path === pathname);
  return comingSoon?.title ?? 'Study Engine';
}
