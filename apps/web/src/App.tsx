import { Route, Routes } from 'react-router-dom';
import { Header } from './components/Header';
import { HomeScreen } from './screens/home/HomeScreen';
import { PackScreen } from './screens/pack/PackScreen';

export function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Header />
      <Routes>
        <Route path="/" element={<HomeScreen />} />
        <Route path="/packs/:packId" element={<PackScreen />} />
      </Routes>
    </div>
  );
}
