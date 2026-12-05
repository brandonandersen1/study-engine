import { create } from 'zustand';

interface AppState {
  activePackId: string | null;
  setActivePackId: (packId: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  activePackId: null,
  setActivePackId: (packId) => {
    set({ activePackId: packId });
  },
}));
