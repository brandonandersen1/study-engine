import { Link } from 'react-router-dom';
import { useAppStore } from '../store';

export function Header() {
  const activePackId = useAppStore((state) => state.activePackId);
  return (
    <header className="bg-sky-700 px-6 py-4 text-white">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
        <Link to="/" className="text-xl font-semibold">
          Study Engine
        </Link>
        <p className="text-sm text-sky-100">
          {activePackId === null ? 'No pack selected' : `Active pack ${activePackId}`}
        </p>
      </div>
    </header>
  );
}
