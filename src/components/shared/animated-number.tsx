"use client";

import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";

import { formatPoints } from "@/lib/utils";

interface AnimatedNumberProps {
  value: number;
  className?: string;
  duration?: number;
  format?: (value: number) => string;
}

/**
 * Counts smoothly to a new value without blocking interaction. Honors the
 * user's reduced-motion preference.
 */
export function AnimatedNumber({
  value,
  className,
  duration = 0.55,
  format = formatPoints,
}: AnimatedNumberProps) {
  const reducedMotion = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const previousValue = useRef(value);

  useEffect(() => {
    if (reducedMotion) {
      previousValue.current = value;
      setDisplay(value);
      return;
    }

    const controls = animate(previousValue.current, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
      onComplete: () => setDisplay(value),
    });
    previousValue.current = value;

    return () => controls.stop();
  }, [duration, reducedMotion, value]);

  return (
    <span className={className} aria-live="polite">
      {format(display)}
    </span>
  );
}
