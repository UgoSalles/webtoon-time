import { create } from 'zustand';

interface Toast {
  id: number;
  text: string;
  undo?: () => void | Promise<void>;
}
interface ToastState {
  toast: Toast | null;
  show: (text: string, undo?: Toast['undo']) => void;
  hide: () => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** Message bref en bas de l'écran, avec annulation possible. */
export const useToast = create<ToastState>((set) => ({
  toast: null,
  show: (text, undo) => {
    clearTimeout(timer);
    set({ toast: { id: Date.now(), text, undo } });
    timer = setTimeout(() => set({ toast: null }), undo ? 6000 : 3000);
  },
  hide: () => {
    clearTimeout(timer);
    set({ toast: null });
  },
}));
export const showToast = (text: string, undo?: Toast['undo']) => useToast.getState().show(text, undo);
