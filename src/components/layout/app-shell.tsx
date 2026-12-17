"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Clock,
  FileText,
  FolderOpen,
  LayoutDashboard,
  Menu,
  RotateCcw,
  Settings,
  X,
} from "lucide-react";
import { Toaster } from "sonner";

import { StageWash } from "@/components/game/stage-wash";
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
  { href: "/questions", label: "Bank Soal", icon: FileText },
  { href: "/categories", label: "Kategori", icon: FolderOpen },
  { href: "/history", label: "Riwayat", icon: Clock },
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
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-background">
      <StageWash />
      <header className="sticky top-0 z-40 border-b border-border bg-ink-950">
        <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:px-8">
          <Logo subtitle="Game show keluarga" />

          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium",
                    active ? "bg-ink-800 text-paper" : "text-muted-foreground hover:text-paper",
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
                pathname.startsWith("/settings") && "bg-ink-800 text-paper",
              )}
            >
              <Settings className="h-4 w-4" />
            </Link>
            <Link
              href="/game/setup"
              className={cn(buttonVariants({ variant: "default", size: "sm" }), "hidden sm:inline-flex")}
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
            className="border-t border-border bg-ink-950 px-4 py-3 lg:hidden"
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
                      "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium",
                      active ? "bg-ink-800 text-paper" : "text-muted-foreground hover:bg-ink-800",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href="/game/setup"
                className={cn(buttonVariants({ variant: "default" }), "mt-2 w-full")}
              >
                Mulai Permainan Baru
              </Link>
            </div>
          </nav>
        ) : null}
      </header>

      <main className="relative z-10 flex-1 pb-16">{children}</main>

      <footer className="border-t border-border py-5">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-2 px-4 text-center text-xs text-muted-foreground sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <p>Family 100 · Permainan privat untuk keluarga dan teman.</p>
          <p>Semua data tersimpan lokal di browser perangkat ini.</p>
        </div>
      </footer>

      <Toaster theme="dark" position="top-center" richColors />
    </div>
  );
}

function SplashScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-950 px-6">
      <div className="flex flex-col items-center gap-5 text-center">
        <Logo href={null} subtitle="Game show keluarga" />
        <div className="space-y-1">
          <p className="font-display text-lg font-semibold text-paper">Menyiapkan papan...</p>
          <p className="text-sm text-muted-foreground">Memuat bank soal dan permainan tersimpan.</p>
        </div>
      </div>
    </div>
  );
}

function InitializationError({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-950 px-6">
      <div className="surface w-full max-w-md p-7 text-center">
        <AlertTriangle className="mx-auto mb-4 h-6 w-6 text-red-300" />
        <h1 className="font-display text-xl font-semibold text-paper">Penyimpanan lokal tidak dapat dibuka</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {message ?? "Pastikan browser mengizinkan IndexedDB dan mode privat tidak memblokir penyimpanan."}
        </p>
        <Button type="button" variant="default" className="mt-6" onClick={onRetry}>
          <RotateCcw className="h-4 w-4" />
          Coba Lagi
        </Button>
      </div>
    </div>
  );
}
