import { AnimatePresence, m as motion } from 'framer-motion';
import { useToast } from '../store/toast';

export function ToastHost() {
  const { toast, hide } = useToast();
  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 z-[75] flex justify-center px-page" style={{ bottom: 'calc(var(--tabbar-h) + var(--safe-bottom) + 12px)' }}>
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto absolute bottom-0 flex min-h-11 max-w-[calc(100%-32px)] items-center gap-3 rounded-[12px] bg-[#1C1C1E] pl-4 pr-1 text-[13px] font-semibold text-white"
            style={{ boxShadow: '0 6px 24px rgba(0,0,0,.35)' }}
          >
            <span className="min-w-0 py-2 pr-3">{toast.text}</span>
            {toast.undo && (
              <button
                type="button"
                className="h-11 shrink-0 px-3 font-bold text-accent"
                onClick={() => {
                  void toast.undo?.();
                  hide();
                }}
              >
                Annuler
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
