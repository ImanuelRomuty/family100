"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  History,
  LayoutDashboard,
  LibraryBig,
  Menu,
  RotateCcw,
  Settings,
  Tags,
  X,
} from "lucide-react";
import { Toaster } from "sonner";

import { Logo } from "@/components/shared/logo";
import { SoundToggle } from "@/components/shared/sound-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { initializeDatabase } from "@/database/initialize";
import { getErrorMessage } from "@/lib/errors";
import { installOfflineLinkInterceptor } from "@/lib/offline";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/questions", label: "Bank Soal", icon: LibraryBig },
  { href: "/categories", label: "Kategori", icon: Tags },
  { href: "/history", label: "Riwayat", icon: History },
] as const;

function isGameplayRoute(pathname: string): boolean {
  if (pathname.startsWith("/game/judge/play") || pathname.startsWith("/game/display/play")) {
    return true;
  }
  if (pathname === "/game/play" || pathname.startsWith("/game/play?")) return true;
  const match = pathname.match(/^\/game\/([^/]+)(?:\/(judge|display))?\/?$/);
  if (!match) return false;
  const gameId = match[1];
  return gameId !== "setup" && gameId !== "result" && gameId !== "play" && gameId !== "judge" && gameId !== "display";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const gameplay = isGameplayRoute(pathname);

  // Rehydrate the UI preference only after mount so server and client markup agree.
  useEffect(() => {
    void useUiStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setError(null);

    initializeDatabase()
      .then(() => {
        if (!cancelled) setStatus("ready");
      })
      .catch((cause) => {
        if (cancelled) return;
        setError(getErrorMessage(cause));
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Offline: use full browser navigations so the service worker can serve cached
  // app-shell documents instead of an App Router RSC request.
  useEffect(() => installOfflineLinkInterceptor(), []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((cause) => {
      console.warn("[Family100] Service worker gagal didaftarkan:", cause);
    });
  }, []);

  if (status !== "ready") {
    return (
      <>
        {status === "loading" ? <SplashScreen /> : <InitializationError message={error} onRetry={() => setAttempt((value) => value + 1)} />}
        <Toaster theme="dark" position="top-center" richColors />
      </>
    );
  }

  if (gameplay) {
    return (
      <>
        {children}
        <Toaster theme="dark" position="top-center" richColors />
      </>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <AmbientBackdrop />

      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-navy-950/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:px-8">
          <Logo subtitle="Game Show" />

          <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-blue-500/15 text-white shadow-[inset_0_0_0_1px_rgba(96,165,250,0.25)]"
                      : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <SoundToggle />
            <Link
              href="/settings"
              aria-label="Pengaturan"
              title="Pengaturan"
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                pathname.startsWith("/settings") && "bg-white/[0.06] text-white",
              )}
            >
              <Settings className="h-4 w-4" />
            </Link>
            <Link
              href="/game/setup"
              className={cn(buttonVariants({ variant: "gold", size: "sm" }), "hidden sm:inline-flex")}
            >
              Mulai Baru
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((value) => !value)}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {mobileOpen ? (
          <nav
            className="border-t border-white/[0.07] bg-navy-950/95 px-4 py-3 lg:hidden"
            aria-label="Navigasi seluler"
          >
            <div className="grid gap-1">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium",
                      active ? "bg-blue-500/15 text-white" : "text-slate-300 hover:bg-white/[0.05]",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href="/game/setup"
                className={cn(buttonVariants({ variant: "gold" }), "mt-2 w-full")}
              >
                Mulai Permainan Baru
              </Link>
            </div>
          </nav>
        ) : null}
      </header>

      <main className="relative z-10 flex-1 pb-16">{children}</main>

      <footer className="relative z-0 border-t border-white/[0.06] py-6">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-2 px-4 text-center text-xs text-slate-500 sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <p>Family 100 · Permainan privat untuk keluarga dan teman.</p>
          <p>Semua data tersimpan lokal di browser perangkat ini.</p>
        </div>
      </footer>

      <Toaster theme="dark" position="top-center" richColors />
    </div>
  );
}

function AmbientBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
      <div className="absolute -left-32 top-10 h-[360px] w-[360px] rounded-full bg-blue-600/10 blur-[110px]" />
      <div className="absolute -right-24 top-1/3 h-[300px] w-[300px] rounded-full bg-amber-400/[0.06] blur-[100px]" />
      <div className="absolute inset-0 dot-grid opacity-30 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
    </div>
  );
}

function SplashScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="flex flex-col items-center gap-7 text-center">
        <div className="relative">
          <div className="absolute -inset-8 rounded-full bg-blue-500/20 blur-2xl" />
          <Logo href={null} subtitle="Game Show" className="relative scale-125" />
        </div>
        <div className="space-y-2">
          <p className="font-display text-lg font-semibold text-white">Menyiapkan panggung...</p>
          <p className="text-sm text-slate-400">Memuat bank soal dan permainan tersimpan.</p>
        </div>
        <div className="flex items-center gap-1.5" aria-hidden>
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              className="h-1.5 w-8 animate-pulse rounded-full bg-gradient-to-r from-blue-500 to-gold-300"
              style={{ animationDelay: `${index * 180}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function InitializationError({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="surface w-full max-w-md p-7 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-red-400/25 bg-red-500/10 text-red-200">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="font-display text-xl font-semibold text-white">Penyimpanan lokal tidak dapat dibuka</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {message ?? "Pastikan browser mengizinkan IndexedDB dan mode privat tidak memblokir penyimpanan."}
        </p>
        <Button type="button" variant="gold" className="mt-6" onClick={onRetry}>
          <RotateCcw className="h-4 w-4" />
          Coba Lagi
        </Button>
      </div>
    </div>
  );
}
