import { Suspense } from "react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { GameSetupView } from "@/features/game-setup/game-setup-view";

export const metadata: Metadata = {
  title: "Persiapan Permainan",
  description: "Atur nama tim, jumlah ronde, dan pilih pertanyaan untuk permainan Family 100.",
};

export default function GameSetupPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <PageHeader
            eyebrow="Persiapan"
            title="Susun Panggungmu"
            description="Memuat bank soal dan kategori..."
          />
          <div className="mt-8 grid gap-4 lg:grid-cols-[340px_1fr]">
            <Skeleton className="h-[420px] w-full" />
            <Skeleton className="h-[560px] w-full" />
          </div>
        </div>
      }
    >
      <GameSetupView />
    </Suspense>
  );
}
