import { create } from 'zustand';

interface AppState {
  statsVersion: number;
  bumpStats: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  statsVersion: 0,
  bumpStats: () => {
    set((state) => ({ statsVersion: state.statsVersion + 1 }));
  },
}));
