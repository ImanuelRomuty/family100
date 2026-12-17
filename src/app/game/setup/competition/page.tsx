import { Suspense } from "react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CompetitionSetupView } from "@/features/game-setup/competition-setup-view";

export const metadata: Metadata = {
  title: "Persiapan Kompetisi",
  description: "Atur tim, anggota, dan pertanyaan untuk mode kompetisi Family 100.",
};

export default function CompetitionSetupPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <PageHeader
            eyebrow="Kompetisi"
            title="Susun Event Kompetisi"
            description="Memuat bank soal..."
          />
          <Skeleton className="mt-8 h-[560px] w-full" />
        </div>
      }
    >
      <CompetitionSetupView />
    </Suspense>
  );
}