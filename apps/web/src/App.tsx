import { Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useStudy } from './lib/useStudy';
import { CategoryExamScreen } from './screens/category-exam/CategoryExamScreen';
import { CourseScreen } from './screens/course/CourseScreen';
import { LessonScreen } from './screens/course/LessonScreen';
import { DashboardScreen } from './screens/dashboard/DashboardScreen';
import { ExamScreen } from './screens/exam/ExamScreen';
import { FlashcardsScreen } from './screens/flashcards/FlashcardsScreen';
import { PathScreen } from './screens/path/PathScreen';
import { PracticeMissedScreen } from './screens/practice-missed/PracticeMissedScreen';
import { QuickReviewScreen } from './screens/quick-review/QuickReviewScreen';
import { ReciteScreen } from './screens/recite/ReciteScreen';
import { ReviewFlaggedScreen } from './screens/review-flagged/ReviewFlaggedScreen';
import { SettingsScreen } from './screens/settings/SettingsScreen';
import { SrsReviewScreen } from './screens/srs-review/SrsReviewScreen';
import { StudyScreen } from './screens/study/StudyScreen';
import { WeakAreasReportScreen } from './screens/weak-areas/WeakAreasReportScreen';
import { WeakAreasScreen } from './screens/weak-areas/WeakAreasScreen';
import { WeakDrillRoute } from './screens/weak-areas/WeakDrillRoute';

export function App() {
  const { snapshot, error } = useStudy();
  const location = useLocation();

  if (error !== null) {
    return <p className="p-6 text-orange-700">{error}</p>;
  }
  if (snapshot === null) {
    return <p className="p-6 text-slate-600">Loading COE Forge…</p>;
  }

  return (
    <AppShell snapshot={snapshot} title={screenTitle(location.pathname)}>
      <Routes>
        <Route path="/" element={<DashboardScreen snapshot={snapshot} />} />
        <Route path="/study" element={<StudyScreen snapshot={snapshot} />} />
        <Route path="/category-exam" element={<CategoryExamScreen snapshot={snapshot} />} />
        <Route path="/exam/full" element={<ExamScreen snapshot={snapshot} mode="full" />} />
        <Route path="/exam/category/:domainId" element={<ExamScreen snapshot={snapshot} mode="category" />} />
        <Route path="/course" element={<CourseScreen snapshot={snapshot} />} />
        <Route path="/course/:lessonId" element={<LessonScreen snapshot={snapshot} />} />
        <Route path="/recite" element={<ReciteScreen snapshot={snapshot} />} />
        <Route path="/path" element={<PathScreen snapshot={snapshot} />} />
        <Route path="/practice-missed" element={<PracticeMissedScreen snapshot={snapshot} />} />
        <Route path="/review-flagged" element={<ReviewFlaggedScreen snapshot={snapshot} />} />
        <Route path="/srs-review" element={<SrsReviewScreen snapshot={snapshot} />} />
        <Route path="/flashcards" element={<FlashcardsScreen snapshot={snapshot} />} />
        <Route path="/weak-areas" element={<WeakAreasScreen snapshot={snapshot} />} />
        <Route path="/weak-areas/drill/:competency" element={<WeakDrillRoute snapshot={snapshot} />} />
        <Route path="/weak-areas/report" element={<WeakAreasReportScreen snapshot={snapshot} />} />
        <Route path="/quick-review" element={<QuickReviewScreen snapshot={snapshot} />} />
        <Route path="/settings" element={<SettingsScreen snapshot={snapshot} />} />
        <Route path="*" element={<p>Not found</p>} />
      </Routes>
    </AppShell>
  );
}

function screenTitle(pathname: string): string {
  if (pathname === '/') {
    return 'Dashboard';
  }
  if (pathname === '/study') {
    return 'Study';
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
  if (pathname === '/course' || pathname.startsWith('/course/')) {
    return 'Course';
  }
  if (pathname === '/recite') {
    return 'Recite';
  }
  if (pathname === '/path') {
    return 'Path';
  }
  if (pathname === '/practice-missed') {
    return 'Practice Missed';
  }
  if (pathname === '/review-flagged') {
    return 'Review Flagged';
  }
  if (pathname === '/srs-review') {
    return 'SRS Review';
  }
  if (pathname === '/flashcards') {
    return 'Flashcards';
  }
  if (pathname === '/weak-areas') {
    return 'Weak Areas';
  }
  if (pathname.startsWith('/weak-areas/drill/')) {
    return 'Weak Areas Drill';
  }
  if (pathname === '/weak-areas/report') {
    return 'Weak Areas Report';
  }
  if (pathname === '/quick-review') {
    return 'Quick Review';
  }
  if (pathname === '/settings') {
    return 'Settings';
  }
  return 'COE Forge';
}
