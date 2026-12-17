"use client";

import { Volume2, VolumeX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useUiStore } from "@/stores/ui-store";
import { playIfEnabled } from "@/lib/sounds";

export function SoundToggle({ className }: { className?: string }) {
  const soundEnabled = useUiStore((state) => state.soundEnabled);
  const toggleSound = useUiStore((state) => state.toggleSound);

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={className}
      aria-label={soundEnabled ? "Matikan suara" : "Nyalakan suara"}
      title={soundEnabled ? "Suara aktif" : "Suara mati"}
      onClick={() => {
        toggleSound();
        if (!soundEnabled) {
          // The click is a user gesture, so the audio context can start safely.
          window.setTimeout(() => playIfEnabled("correct"), 20);
        }
      }}
    >
      {soundEnabled ? (
        <Volume2 className="h-4 w-4 text-gold-200" />
      ) : (
        <VolumeX className="h-4 w-4 text-muted-foreground" />
      )}
      <span className="sr-only">{soundEnabled ? "Matikan suara" : "Nyalakan suara"}</span>
    </Button>
  );
}
