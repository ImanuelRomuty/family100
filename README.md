# Family 100 — Game Show Keluarga

Implementasi MVP **Family 100** sesuai Master Plan v1.2: satu laptop memakai dua jendela browser. Judge Panel privat untuk juri, Public Display untuk proyektor, dua tim berebut poin, dan seluruh data tersimpan di browser melalui IndexedDB.

Aplikasi berbahasa Indonesia, tanpa login, tanpa backend, dan dapat dimainkan offline setelah tersedia di browser.

## Tampilan

| Dashboard | Gameplay |
| --- | --- |
| ![Dashboard Family 100](docs/screenshots/dashboard.png) | ![Gameplay Family 100](docs/screenshots/gameplay.png) |
| **Konfirmasi Ronde** | **Hasil Permainan** |
| ![Dialog ronde selesai](docs/screenshots/round-complete.png) | ![Hasil akhir permainan](docs/screenshots/result.png) |

## Fitur

- **Dashboard** — mulai permainan, lanjutkan permainan berjalan, ringkasan statistik, akses cepat.
- **Bank Soal** — CRUD pertanyaan, jawaban, alias, poin, urutan tampilan, pencarian, filter kategori, impor/ekspor JSON.
- **Kategori** — CRUD dengan proteksi kategori yang masih dipakai pertanyaan.
- **Game Setup** — nama tim, jumlah ronde, pemilihan pertanyaan, pencarian/filter, pengacakan urutan, validasi lengkap.
- **Gameplay** — Face Off, Main Play, tiga strike, Steal, poin ronde, papan jawaban tersembunyi, kontrol host, dialog konfirmasi ronde, pause.
- **Judge Panel** — kunci jawaban, alias, input peserta, terima/tolak, override manual, log keputusan.
- **Public Display** — papan publik untuk proyektor. Jawaban yang belum dibuka dan alias tidak dikirim ke tampilan ini.
- **Sinkronisasi** — dua jendela tersinkron realtime melalui IndexedDB dan BroadcastChannel.
- **Undo** — membatalkan aksi gameplay terakhir, termasuk saat game dimuat ulang atau setelah poin ronde dibagikan.
- **Hasil & Riwayat** — pemenang/seri, skor akhir, skor per ronde, durasi, Play Again, riwayat permainan.
- **Snapshot** — pertanyaan dan jawaban disalin saat game dibuat; perubahan Bank Soal tidak memengaruhi game lama.
- **Offline/PWA** — service worker, manifest, ikon, cache app shell, dan fallback route untuk game baru saat offline.
- **Suara & animasi** — sound effect sintetis Web Audio (tanpa file audio eksternal), reveal flip, animasi skor, strike, transisi ronde, konfeti pemenang. Mute tersedia di header dan Pengaturan.

## Menjalankan

Prasyarat: Node.js 20+, pnpm 9+.

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

Build produksi:

```bash
pnpm build
pnpm start
```

Saat pertama dibuka, database diisi otomatis dengan 1 kategori dan 10 pertanyaan kuis tokoh Alkitab yang siap dimainkan. Jika bank soal lama masih tersimpan di browser, kategori dan pertanyaan lama diganti saat aplikasi dibuka, sementara riwayat permainan tetap ada. Semua data tersimpan di IndexedDB browser yang dipakai. Data tidak tersinkron antar perangkat/browser.

## Aturan yang Diimplementasikan

- Satu game berisi dua tim dan 1–10 ronde (default 5). Satu ronde = satu pertanyaan dengan 3–10 jawaban.
- **Face Off**: tim bergantian, jawaban langsung membuka poin ke bank ronde (bukan skor tim). Tim dengan jawaban tertinggi mendapat Main Play. Seri → jawaban tambahan atau pilihan manual host.
- **Main Play**: jawaban benar menambah poin ronde; jawaban salah menambah strike. Strike ketiga otomatis membuka Steal untuk tim lawan.
- **Steal**: satu kesempatan. Berhasil → tim lawan membawa seluruh poin ronde. Gagal → tim utama membawa seluruh poin ronde. Jika semua jawaban terbuka sebelum tiga strike, tim utama menang.
- **Skor**: hanya bertambah saat host menekan **Konfirmasi Hasil Ronde**. Poin tidak pernah diberikan dua kali.
- **Duplikat**: jawaban yang sudah terbuka tidak dapat dikonfirmasi lagi dan tidak dapat diberi strike; minta jawaban lain atau gunakan Undo.
- **Pencocokan**: normalisasi NFKD + huruf kecil + spasi tunggal + tanda baca disederhanakan, lalu exact match terhadap canonical answer dan aliases. Tidak ada fuzzy matching otomatis.

Beberapa detail yang tidak diatur eksplisit oleh spesifikasi:

- Total poin Face Off digunakan untuk menentukan unggulan saat host meminta jawaban tambahan setelah seri. Pada jawaban awal (satu jawaban per tim), nilai ini identik dengan aturan “jawaban bernilai tertinggi”.
- Setelah kedua tim menjawab dan ada unggulan, input Face Off dikunci dan host menekan **Mulai Main Play** untuk memulai giliran.
- Host tetap dapat menolak kandidat jawaban yang cocok dengan menandainya salah.
- Kategori yang masih dipakai pertanyaan tidak dapat dihapus; pindahkan/hapus pertanyaannya terlebih dahulu.
- `gameActions` berfungsi sebagai stack undo: aksi terbaru dihapus saat Undo dijalankan.

## Arsitektur

```
src/
├── app/                    # Route App Router (dashboard, questions, categories, game, history, settings)
├── components/
│   ├── game/               # scoreboard, question-board, answer-input, strike, controls
│   ├── layout/             # app shell, navigasi, inisialisasi database
│   ├── shared/             # logo, angka animasi, konfeti, dialog konfirmasi
│   └── ui/                 # komponen shadcn/ui-style (Radix + CVA + Tailwind)
├── database/
│   ├── db.ts, schema.ts    # Dexie/IndexedDB
│   ├── migrations/         # versi schema & anchor migrasi
│   ├── repositories/       # kategori, pertanyaan, game, action, snapshot
│   ├── seed.ts             # bank soal contoh
│   └── initialize.ts       # seeding, rekonsiliasi, reset data
├── engine/
│   ├── game-engine.ts      # seluruh transisi state + validasi
│   ├── game-rules.ts       # konstanta & aturan (strike, Face Off, ronde)
│   ├── answer-matcher.ts   # normalisasi + exact/alias matching
│   ├── scoring.ts          # perhitungan poin ronde & penambahan skor
│   ├── state-machine.ts    # graph transisi state
│   └── actions.ts          # label/tipe aksi
├── features/               # question-bank, categories, game-setup, gameplay, game-history
├── stores/                 # Zustand: game-store, ui-store
├── types/, validations/    # TypeScript models & skema Zod
├── hooks/, lib/            # hooks live query, util, offline, suara
└── tests/, e2e/, e2e-offline/
```

### Engine terpisah dari UI

`src/engine/game-engine.ts` adalah domain module murni: fungsi menerima `GameState`, memvalidasi, lalu mengembalikan state baru. Fungsi yang tersedia antara lain:

`createGame`, `startGame`, `startFaceOff`, `submitAnswer`, `matchAnswer`, `confirmAnswer`, `markWrongAnswer`, `addStrike`, `switchTeam`, `startSteal`, `resolveSteal`, `revealAnswer`, `calculateRoundPoints`, `completeRound`, `awardRoundPoints`, `nextRound`, `finishGame`, `undoLastAction`, `pauseGame`, `resumeGame`.

Store Zustand hanya mengatur orkestrasi: memanggil engine, menyimpan aksi ke IndexedDB, lalu memperbarui state UI. Komponen tidak pernah mengubah skor secara langsung.

### State & persistensi

- Zustand aktif menyimpan `game`, `gameId`, `actionHistory`, status loading/busy/error.
- Setiap aksi gameplay yang berhasil ditulis dalam satu transaksi Dexie ke `games`, `gameRounds`, dan `gameActions`.
- `previousState` dan `nextState` disimpan pada setiap baris aksi; Undo memakai snapshot `previousState` terbaru dan menghapus baris aksi tersebut.
- `gameRounds` menyimpan snapshot pertanyaan/jawaban dan state ronde; `games.state` menyimpan snapshot engine lengkap untuk resume tanpa kehilangan poin, strike, jawaban terbuka, tim aktif, atau Face Off.
- Saat aplikasi dibuka, `reconcileStoredGames()` memvalidasi state dengan Zod, mencoba pulih dari aksi terakhir bila state rusak, dan menyelaraskan ringkasan skor/status.
- Route game yang selesai diarahkan ke halaman hasil. Refresh di tengah permainan memuat state persis seperti terakhir disimpan.

### Offline/PWA

Service worker (`public/sw.js`) hanya didaftarkan pada build produksi. Ia melakukan:

1. Precaching app shell: dashboard, bank soal, kategori, riwayat, pengaturan, setup, fallback game, fallback hasil, offline page, manifest.
2. Ekstraksi dan caching aset `_next/static` (JS, CSS, font) yang direferensikan halaman.
3. Cache-first untuk aset statis; network-first untuk dokumen dan RSC dengan fallback cache.
4. Pencatatan rute game dinamis setelah game dibuka agar refresh offline pada game tersebut berfungsi.

Karena rute `/game/[gameId]` dinamis tidak bisa diambil saat offline untuk ID baru, aplikasi menyediakan shell statis:

- `/game/play?id=...` — fallback gameplay.
- `/game/result/play?id=...` — fallback hasil.

Saat offline, navigasi link internal dialihkan menjadi full browser navigation ke shell cache. Ini memungkinkan **membuat game baru, bermain, refresh, mencapai hasil, dan rematch sepenuhnya offline** (selama aplikasi sudah pernah dimuat online agar service worker terpasang). Mode offline membutuhkan HTTPS atau `localhost`/`127.0.0.1`.

> Catatan: di latar belakang, Next.js masih dapat mencoba melakukan prefetch RSC ketika offline dan mencatat kegagalan fetch di console browser. Navigasi yang dilakukan host sudah dialihkan ke full browser navigation, sehingga gameplay, penyimpanan, dan perpindahan halaman tetap berjalan.

## Pengujian

```bash
pnpm test               # Vitest: engine, DB (fake-indexeddb), RTL komponen
pnpm test:e2e           # Playwright terhadap dev server (port 3100)
pnpm test:e2e:offline   # build produksi + Playwright offline acceptance (port 3200)
pnpm exec playwright install chromium
```

Cakupan utama:

- `tests/game-engine.test.ts` — Face Off, tie-break, Main Play, strike, steal sukses/gagal, skor sekali saja, ronde berikutnya, undo, pause.
- `tests/answer-matcher.test.ts` — normalisasi, alias, exact matching, jawaban sudah terbuka, tanpa fuzzy match.
- `tests/database.test.ts` — seeding, CRUD kategori/pertanyaan, validasi, impor/ekspor, snapshot immutability, persistensi, undo, finalisasi skor.
- `tests/answer-input.test.tsx`, `tests/game-ui.test.tsx` — React Testing Library untuk input/matching, strike, indikator giliran, scoreboard.
- `tests/offline.test.ts` — pemetaan URL fallback offline.
- `e2e/family100.spec.ts` — alur satu ronde penuh, persistensi/refresh, pause, undo, continue, riwayat, rematch, CRUD bank soal/kategori, validasi duplikat, responsive mobile, Judge Panel + Public Display.
- `e2e-offline/offline.spec.ts` — bermain penuh mulai dari dashboard hingga hasil saat koneksi mati.

## Catatan Teknis

- **Stack**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 3, komponen bergaya shadcn/ui di atas Radix, Lucide Icons, Framer Motion, Zustand, Dexie, Zod, Vitest, React Testing Library, Playwright.
- **Data lokal**: IndexedDB `family100` versi 1. Tabel: `categories`, `questions`, `answers`, `games`, `gameRounds`, `gameActions`, `meta`.
- **Reset data**: Settings → Reset Data menghapus bank soal, riwayat, dan game berjalan lalu memuat ulang bank contoh. Preferensi suara disimpan di localStorage dan tidak ikut terhapus.
- **Tidak ada backend/AI/akun**; tidak ada data yang dikirim ke jaringan.
- **Operasional acara**: laptop + charger, proyektor mode Extend, Judge Panel di laptop, Public Display di proyektor, fullscreen, uji satu jawaban, uji mute. Jangan pakai Mirror karena panel juri akan terlihat peserta. Jangan tutup Judge Panel selama permainan. Cegah laptop sleep.
- **Font** Inter dan Outfit dibundel melalui `@fontsource-variable`, sehingga tidak memerlukan CDN.
- **Suara** disintesis dengan Web Audio; tidak ada file `.mp3`/`.wav`.
- **Deployment**: Vercel atau hosting Next.js lain yang mendukung route dinamis; jalankan `pnpm build && pnpm start`.
