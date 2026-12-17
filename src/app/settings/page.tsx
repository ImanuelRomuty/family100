"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  Database,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { resetAllData } from "@/database/initialize";
import { getErrorMessage } from "@/lib/errors";
import { fullPageNavigate, isOffline } from "@/lib/offline";
import { playIfEnabled } from "@/lib/sounds";
import { useGameStore } from "@/stores/game-store";
import { useUiStore } from "@/stores/ui-store";

const RULES = [
  {
    title: "Struktur permainan",
    body: "Satu permainan terdiri dari dua tim dan sejumlah ronde yang kamu tentukan. Setiap ronde memakai tepat satu pertanyaan dengan 3–8 jawaban. Satu ronde punya maksimal tiga strike dan satu kesempatan steal.",
  },
  {
    title: "Face Off",
    body: "Kedua tim memberi jawaban awal secara bergantian. Jawaban yang cocok langsung dibuka dan poinnya masuk ke poin ronde — belum ke skor tim. Tim dengan jawaban bernilai tertinggi mendapat giliran Main Play. Jika seri, host bisa meminta jawaban tambahan atau memilih tim secara manual.",
  },
  {
    title: "Main Play",
    body: "Tim utama menjawab bergantian sampai semua jawaban terbuka atau tiga strike terkumpul. Jawaban yang sudah ditemukan tidak bisa dibuka dua kali. Gunakan Undo bila salah mencatat jawaban.",
  },
  {
    title: "Steal",
    body: "Setelah strike ketiga, tim lawan mendapat satu kesempatan. Jika berhasil, tim lawan membawa seluruh poin ronde. Jika gagal, tim utama yang membawa seluruh poin ronde.",
  },
  {
    title: "Poin dan konfirmasi",
    body: "Poin ronde adalah jumlah poin semua jawaban yang berhasil ditemukan. Skor tim hanya bertambah setelah host mengonfirmasi hasil ronde. Setiap ronde hanya memberikan poin satu kali.",
  },
  {
    title: "Penyimpanan lokal",
    body: "Semua data tersimpan di IndexedDB browser ini. Menutup browser atau me-refresh halaman tidak menghilangkan permainan yang sedang berjalan. Bank soal memakai snapshot saat permainan dimulai, sehingga perubahan soal tidak memengaruhi permainan lama.",
  },
  {
    title: "Dua jendela",
    body: "Judge Panel dibuka di layar laptop. Public Display dibuka di jendela kedua lalu dipindah ke proyektor. Gunakan mode Extend, jangan Mirror. Kunci jawaban hanya tampil di Judge Panel. Kedua jendela tersinkron melalui penyimpanan lokal dan BroadcastChannel.",
  },
];

export default function SettingsPage() {
  const router = useRouter();
  const soundEnabled = useUiStore((state) => state.soundEnabled);
  const setSoundEnabled = useUiStore((state) => state.setSoundEnabled);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleReset() {
    setResetting(true);
    try {
      await resetAllData();
      useGameStore.getState().resetGame();
      setResetOpen(false);
      toast.success("Data berhasil direset", {
        description: "Bank soal contoh dimuat ulang dan seluruh permainan/riwayat dikosongkan.",
      });
      if (isOffline()) {
        fullPageNavigate("/dashboard");
      } else {
        router.push("/dashboard");
      }
    } catch (cause) {
      toast.error("Reset data gagal", { description: getErrorMessage(cause) });
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <PageHeader
        eyebrow="Ruang host"
        title="Pengaturan"
        description="Sesuaikan pengalaman bermain di perangkat ini. Tidak ada akun atau server yang terlibat — semuanya berjalan di browser kamu."
      />

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className="surface-raised p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold-300/25 bg-gold-400/10 text-gold-200">
                {soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
              </span>
              <div>
                <h2 className="font-display text-xl font-semibold text-white">Efek suara</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  Bunyi untuk jawaban benar, jawaban salah, strike, ronde selesai, dan pemenang.
                </p>
              </div>
            </div>
            <Switch
              checked={soundEnabled}
              onCheckedChange={(checked) => {
                setSoundEnabled(checked);
                if (checked) playIfEnabled("correct");
              }}
              aria-label="Aktifkan efek suara"
              data-testid="sound-switch"
            />
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Badge variant={soundEnabled ? "success" : "muted"}>
              {soundEnabled ? "Suara aktif" : "Suara mati"}
            </Badge>
            <Badge variant="outline">Bisa diubah juga dari header</Badge>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Suara dibuat langsung oleh browser (Web Audio), tanpa file audio eksternal. Animasi dan
            input tetap berjalan meskipun suara dimatikan.
          </p>
        </section>

        <section className="surface-raised flex flex-col p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-400/25 bg-blue-500/10 text-blue-200">
              <Database className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-xl font-semibold text-white">Data lokal</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Bank soal, kategori, permainan berjalan, dan riwayat disimpan di IndexedDB pada
                browser ini.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-2 text-sm text-slate-300">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              Tidak ada data yang dikirim ke server.
            </div>
            <div className="flex items-center gap-2.5">
              <WifiOff className="h-4 w-4 text-blue-300" />
              Gameplay tetap berjalan saat koneksi internet putus.
            </div>
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-gold-200" />
              Hapus data browser berarti menghapus data Family 100 di perangkat ini.
            </div>
          </div>

          <div className="mt-auto pt-6">
            <Button
              type="button"
              variant="destructive-outline"
              onClick={() => setResetOpen(true)}
              data-testid="reset-data"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Data & Muat Bank Soal Contoh
            </Button>
          </div>
        </section>
      </div>

      <section className="surface mt-4 p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-blue-200">
            <BookOpen className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-semibold text-white">Aturan singkat</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Ringkasan aturan final yang dipakai mesin permainan.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {RULES.map((rule) => (
            <details
              key={rule.title}
              className="group rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 open:border-blue-400/25 open:bg-blue-500/[0.06]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-display text-sm font-semibold text-slate-100 [&::-webkit-details-marker]:hidden">
                {rule.title}
                <span className="text-lg font-normal text-blue-300 transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">{rule.body}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-gold-300/15 bg-gold-400/[0.05] p-4 text-xs leading-relaxed text-gold-100/80">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-gold-200" />
        <p>
          Aturan bisnis di atas adalah baseline MVP. Perubahan aturan harus melalui revisi
          spesifikasi. Pengaturan suara tersimpan terpisah di localStorage dan tidak ikut terhapus
          saat data permainan direset.
        </p>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={(open) => {
          if (!resetting) setResetOpen(open);
        }}
        title="Reset semua data di browser ini?"
        description="Seluruh bank soal, kategori, permainan yang sedang berjalan, dan riwayat akan dihapus. Bank soal contoh bawaan akan dimuat ulang. Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Ya, Reset Semua Data"
        onConfirm={handleReset}
        busy={resetting}
        destructive
      />
    </div>
  );
}
