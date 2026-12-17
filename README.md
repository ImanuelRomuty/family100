# Family 100 — Game Show Keluarga

Aplikasi web **Family 100** untuk acara keluarga, komunitas, sekolah, dan kantor. Satu laptop memakai dua jendela browser: **Judge Panel** untuk juri, **Public Display** untuk proyektor. Seluruh data tersimpan lokal di IndexedDB (tanpa backend).

Ada **dua mode permainan**:

| Mode | Ringkasan |
| --- | --- |
| **Kompetisi Multi-Tim** | N tim, anggota fleksibel, pertanyaan berbeda per tim, validasi juri per jawaban anggota, skor akumulatif, leaderboard, babak rebutan, advancement |
| **Klasik (Face Off)** | Dua tim, Face Off → Main Play (3 strike) → Steal |

## Menjalankan

Prasyarat: Node.js 20+, pnpm 9+.

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

```bash
pnpm build && pnpm start
pnpm test
pnpm test:e2e
pnpm test:e2e:offline
```

## Mode Kompetisi (locked rules)

1. Host membuat kompetisi: nama acara, N tim (≥2), anggota per tim, jumlah pertanyaan per tim.
2. Juri memilih soal berbeda per tim (tepat 10 kunci jawaban). Snapshot disimpan saat start.
3. Setiap anggota memberi satu jawaban per pertanyaan (bergiliran); juri mengetik jawaban.
4. Setelah semua anggota menjawab, juri memvalidasi (accept / reject / override). Duplikat canonical = 0 poin.
5. Reveal kunci → Save Score (sekali) → lanjut pertanyaan / tim.
6. Ranking skor. Jika skor tertinggi seri → babak rebutan (giliran selang-seling).
7. Juri memilih tim lolos dan dapat membuat babak berikutnya (riwayat babak lama tetap ada).

URL penting:

- Setup: `/game/setup/competition`
- Judge: `/game/[gameId]/judge`
- Display: `/game/[gameId]/display`
- Leaderboard: `/game/[gameId]/leaderboard`
- Tie breaker: `/game/[gameId]/tie-breaker`

Public Display **tidak** menerima aliases atau kunci jawaban sebelum reveal.

## Mode Klasik

Alur Face Off / Main Play / Steal tetap tersedia dari dashboard (**Mode Klasik**) atau `/game/setup?mode=classic`.

## Arsitektur

```
src/
├── app/                      # App Router (dashboard, bank soal, game routes)
├── engine/
│   ├── game-engine.ts        # Classic
│   └── competition/          # Multi-tim engine (state machine, scoring, fuzzy suggest)
├── features/                 # Setup, gameplay classic & competition, question bank
├── stores/                   # game-store (classic), competition-store
├── database/                 # Dexie v2 + repositories
└── lib/                      # sync BroadcastChannel, public views, offline/PWA
```

- IndexedDB = sumber kebenaran; BroadcastChannel hanya notifikasi antar jendela.
- Engine domain murni; UI tidak mengubah skor langsung.
- Undo memakai `gameActions` (previous/next state).

## Database (Dexie v2)

Tabel: `categories`, `questions`, `answers`, `games`, `gameRounds`, `gameActions`, `teams`, `teamMembers`, `teamQuestions`, `memberAnswers`, `tieBreakers`, `meta`.

**Migrasi v1 → v2:** riwayat permainan lama dihapus (wipe). Bank soal (`categories` / `questions` / `answers`) **tetap**. Field `games.mode` membedakan `classic` | `competition`.

## Offline / PWA

Service worker (`public/sw.js`, cache `family100-v5`) mem-precache shell termasuk `/game/setup/competition`. Fallback offline untuk judge/display/setup/result tetap memakai rute `*/play?id=`.

## Pengujian

- Vitest: classic engine, competition engine, matcher, DB, public views, sync, offline.
- Playwright: alur klasik dual-window + offline (suite existing).

## Operasional acara

Laptop + charger, proyektor mode **Extend** (bukan Mirror), Judge di laptop, Display fullscreen di proyektor. Jangan tutup Judge Panel selama permainan.
