"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

interface RoundTransitionOverlayProps {
  round: number | null;
}

/**
 * A short, non-blocking round announcement. Because the layer is
 * pointer-events-none, the host can keep interacting with the game while it
 * animates away.
 */
export function RoundTransitionOverlay({ round }: RoundTransitionOverlayProps) {
  const reducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {round !== null ? (
        <motion.div
          key={round}
          className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.22 }}
          aria-hidden="true"
          data-testid="round-transition"
        >
          <motion.div
            className="absolute inset-0 bg-navy-950/78 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            className="absolute inset-x-0 top-1/2 h-40 -translate-y-1/2 border-y border-gold-300/25 bg-gradient-to-r from-transparent via-blue-500/25 to-transparent"
            initial={{ scaleY: 0.2, opacity: 0 }}
            animate={{ scaleY: 1, opacity: 1 }}
            exit={{ scaleY: 0.2, opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
          />
          <motion.div
            className="relative text-center"
            initial={reducedMotion ? { opacity: 1 } : { y: 26, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { y: -18, opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="font-display text-sm font-bold uppercase tracking-[0.42em] text-blue-100/75">
              Bersiap untuk
            </p>
            <p className="gold-text text-shadow-gold mt-2 font-display text-7xl font-black leading-none sm:text-8xl">
              Ronde {round}
            </p>
            <p className="mt-4 font-display text-sm font-semibold uppercase tracking-[0.22em] text-slate-300">
              Pertanyaan berikutnya sudah di depan mata
            </p>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
