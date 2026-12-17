import Link from "next/link";
import { Compass } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col items-center justify-center px-6 text-center">
      <Compass className="mb-5 h-7 w-7 text-muted-foreground" />
      <p className="eyebrow">404</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-paper sm:text-4xl">
        Panggung ini tidak ditemukan
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
        Halaman yang kamu cari tidak tersedia. Kembali ke dashboard untuk membuat permainan baru
        atau melanjutkan permainan yang tersimpan.
      </p>
      <Link href="/dashboard" className={cn(buttonVariants({ variant: "gold" }), "mt-7")}>
        Kembali ke Dashboard
      </Link>
    </div>
  );
}
