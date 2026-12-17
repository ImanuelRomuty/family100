"use client";

import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";

const COLORS = ["#ffd56a", "#3b82f6", "#ffffff", "#f59e0b", "#60a5fa", "#fbbf24"];

interface ConfettiPiece {
  id: number;
  left: number;
  delay: number;
  duration: number;
  drift: number;
  rotation: number;
  size: number;
  color: string;
  round: boolean;
}

function seeded(index: number) {
  const value = Math.sin(index * 12.9898 + 4.1414) * 43758.5453;
  return value - Math.floor(value);
}

export function Confetti({ count = 64 }: { count?: number }) {
  const reducedMotion = useReducedMotion();

  const pieces = useMemo<ConfettiPiece[]>(
    () =>
      Array.from({ length: count }, (_, index) => ({
        id: index,
        left: 4 + seeded(index + 1) * 92,
        delay: seeded(index + 101) * 2.2,
        duration: 4.5 + seeded(index + 201) * 3.5,
        drift: (seeded(index + 301) - 0.5) * 180,
        rotation: seeded(index + 401) * 720 - 360,
        size: 6 + seeded(index + 501) * 7,
        color: COLORS[index % COLORS.length] ?? COLORS[0]!,
        round: index % 4 === 0,
      })),
    [count],
  );

  if (reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      {pieces.map((piece) => (
        <motion.span
          key={piece.id}
          className="absolute top-[-8%]"
          style={{
            left: `${piece.left}%`,
            width: piece.size,
            height: piece.round ? piece.size : piece.size * 1.8,
            backgroundColor: piece.color,
            borderRadius: piece.round ? "9999px" : "2px",
          }}
          initial={{ y: 0, x: 0, rotate: 0, opacity: 0 }}
          animate={{
            y: ["0vh", "115vh"],
            x: [0, piece.drift],
            rotate: [0, piece.rotation],
            opacity: [0, 1, 0.95, 0.7],
          }}
          transition={{
            duration: piece.duration,
            delay: piece.delay,
            repeat: Infinity,
            ease: "linear",
          }}
        />
      ))}
    </div>
  );
}
