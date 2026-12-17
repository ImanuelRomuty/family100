import { normalizeAnswerText } from "@/engine/answer-matcher";
import type { Answer, Category, Question } from "@/types";

import type { Family100Database } from "./schema";

export const SEED_VERSION = "2";

interface SeedCategory {
  id: string;
  name: string;
  description: string;
}

interface SeedAnswer {
  keyword: string;
  variations: string[];
  points: number;
}

interface SeedQuestion {
  id: string;
  categoryId: string;
  questionText: string;
  answers: SeedAnswer[];
}

export const SEED_CATEGORIES: SeedCategory[] = [
  {
    id: "seed-cat-bible",
    name: "Tokoh Alkitab",
    description: "Kuis survey tokoh Alkitab untuk acara Pra Natal 2026.",
  },
];

const BIBLE_CATEGORY_ID = "seed-cat-bible";

export const SEED_QUESTIONS: SeedQuestion[] = [
  {
    id: "seed-q-daud",
    categoryId: BIBLE_CATEGORY_ID,
    questionText: "Sebutkan 1 kata kunci yang paling menggambarkan sosok Daud!",
    answers: [
      {
        keyword: "Mengalahkan Goliat",
        variations: ["Lawan Goliat", "Bunuh raksasa", "Pahlawan perang"],
        points: 26,
      },
      {
        keyword: "Gembala Domba",
        variations: ["Tukang gembala", "Gembala domba Isai", "Anak gembala"],
        points: 18,
      },
      {
        keyword: "Raja Israel",
        variations: ["Raja besar", "Raja kedua Israel", "Raja pilihan Tuhan"],
        points: 14,
      },
      {
        keyword: "Pemain Kecapi / Pemazmur",
        variations: ["Main kecapi", "Penulis kitab Mazmur", "Pemuji Tuhan"],
        points: 11,
      },
      {
        keyword: "Umban dan Batu Licin",
        variations: ["Ketapel", "Lima batu licin", "Senjata umban"],
        points: 8,
      },
      {
        keyword: "Betlehem / Anak Bungsu Isai",
        variations: ["Lahir di Betlehem", "Bungsu dari 8 bersaudara", "Suku Yehuda"],
        points: 6,
      },
      {
        keyword: "Berkenan di Hati Tuhan",
        variations: ["Dikasihi Tuhan", "Takut akan Tuhan", "Beriman"],
        points: 5,
      },
      {
        keyword: "Yerusalem / Kota Daud",
        variations: ["Menaklukkan Sion", "Ibu kota Yerusalem", "Tabut Perjanjian"],
        points: 5,
      },
      {
        keyword: "Sahabat Sejati Yonatan",
        variations: ["Bersahabat dengan Yonatan", "Setia kawan", "Dikejar Saul"],
        points: 4,
      },
      {
        keyword: "Jatuh Dosa dengan Batsyeba",
        variations: ["Berzina dengan Batsyeba", "Membunuh Uria", "Bertobat"],
        points: 3,
      },
    ],
  },
  {
    id: "seed-q-salomo",
    categoryId: BIBLE_CATEGORY_ID,
    questionText: "Sebutkan 1 kata kunci yang paling menggambarkan sosok Raja Salomo!",
    answers: [
      {
        keyword: "Berhikmat / Bijaksana",
        variations: ["Paling pintar", "Cerdas", "Raja bijak", "Berhikmat tinggi"],
        points: 30,
      },
      {
        keyword: "Kaya Raya / Megah",
        variations: ["Raja terkaya", "Berlimpah emas", "Hidup mewah", "Jaya"],
        points: 18,
      },
      {
        keyword: "Pembangun Bait Suci",
        variations: ["Membangun Bait Allah", "Bait Suci Yerusalem"],
        points: 13,
      },
      {
        keyword: "Memiliki 1.000 Istri & Gundik",
        variations: ["Banyak istri", "700 istri & 300 gundik", "Poligami"],
        points: 10,
      },
      {
        keyword: "Kisah Membelah Bayi",
        variations: ["Mengadili dua ibu", "Sengketa bayi", "Hakim adil"],
        points: 8,
      },
      {
        keyword: "Penulis Kitab Hikmat",
        variations: ["Kitab Amsal", "Pengkhotbah", "Kidung Agung"],
        points: 6,
      },
      {
        keyword: "Putra Daud dan Batsyeba",
        variations: ["Anak Raja Daud", "Raja ketiga Israel", "Yedidya"],
        points: 5,
      },
      {
        keyword: "Yerusalem / Gibeon",
        variations: ["Mimpi di Gibeon", "Takhta di Yerusalem"],
        points: 4,
      },
      {
        keyword: "Dikunjungi Ratu Syeba",
        variations: ["Tamu Ratu negeri Syeba", "Diuji ratu"],
        points: 3,
      },
      {
        keyword: "Menyembah Berhala di Masa Tua",
        variations: ["Jatuh dalam berhala", "Ikut ilah istri-istri asing"],
        points: 3,
      },
    ],
  },
  {
    id: "seed-q-yusuf",
    categoryId: BIBLE_CATEGORY_ID,
    questionText: "Sebutkan 1 kata kunci yang paling menggambarkan sosok Yusuf anak Yakub!",
    answers: [
      {
        keyword: "Penafsir Mimpi / Pemimpi",
        variations: ["Ahli tafsir mimpi", "Mimpi Firaun", "Mimpi berkas gandum"],
        points: 26,
      },
      {
        keyword: "Penguasa di Mesir",
        variations: ["Wazir Mesir", "Orang nomor 2 di Mesir", "Istana Firaun"],
        points: 19,
      },
      {
        keyword: "Jubah Maha Indah",
        variations: ["Jubah warna-warni", "Baju pemberian ayah"],
        points: 14,
      },
      {
        keyword: "Dibuang ke Sumur Kosong",
        variations: ["Masuk sumur di Dotan", "Dibuang kakak-kakaknya"],
        points: 10,
      },
      {
        keyword: "Dijual Saudara-Saudaranya",
        variations: ["Dijual 20 syikal perak", "Dijual ke pedagang Midian/Ismael"],
        points: 8,
      },
      {
        keyword: "Pemaaf / Mengampuni Saudara",
        variations: ["Tidak dendam", "Mengampuni kakak", "Penuh kasih"],
        points: 6,
      },
      {
        keyword: "Masuk Penjara",
        variations: ["Fitnah istri Potifar", "Dipenjara di Mesir", "Tolak godaan"],
        points: 5,
      },
      {
        keyword: "Anak Kesayangan Yakub & Rahel",
        variations: ["Anak kesayangan ayah", "Putra sulung Rahel", "Kakak Benyamin"],
        points: 5,
      },
      {
        keyword: "7 Tahun Kelimpahan & Kelaparan",
        variations: ["Pengelola lumbung gandum", "Atasi krisis pangan"],
        points: 4,
      },
      {
        keyword: "Tanah Gosyen / Takut akan Tuhan",
        variations: ["Boyong keluarga ke Gosyen", "Menjaga kekudusan", "Integritas"],
        points: 3,
      },
    ],
  },
  {
    id: "seed-q-ayub",
    categoryId: BIBLE_CATEGORY_ID,
    questionText: "Sebutkan 1 kata kunci yang paling menggambarkan sosok Ayub!",
    answers: [
      {
        keyword: "Sabar / Tabah",
        variations: ["Sangat sabar", "Tahan uji", "Tidak mengutuki Tuhan"],
        points: 32,
      },
      {
        keyword: "Penuh Penderitaan / Ujian Berat",
        variations: ["Diuji Iblis", "Hidup menderita", "Ditimpa kemalangan"],
        points: 18,
      },
      {
        keyword: "Penyakit Barah (Bisul Busuk)",
        variations: ["Sakit kulit parah", "Bisul dari kepala sampai kaki"],
        points: 12,
      },
      {
        keyword: "Saleh / Jujur / Takut akan Allah",
        variations: ["Orang benar", "Menjauhi kejahatan", "Setia beribadah"],
        points: 10,
      },
      {
        keyword: "Dipulihkan Berlipat Ganda",
        variations: ["Berkat kembali 2 kali lipat", "Sembuh dan kaya lagi"],
        points: 8,
      },
      {
        keyword: "Kehilangan Semua Harta & 10 Anak",
        variations: ["Anak-anak mati tertimpa rumah", "Ternak habis"],
        points: 6,
      },
      {
        keyword: "Tanah Us",
        variations: ["Berasal dari tanah Us", "Orang sebelah timur"],
        points: 5,
      },
      {
        keyword: "Kaya Raya (Pemilik Ribuan Ternak)",
        variations: ["Orang terkaya di timur", "Banyak unta dan domba"],
        points: 4,
      },
      {
        keyword: "Dihibur/Dihakimi Tiga Sahabat",
        variations: ["Elifas", "Bildad", "Zofar", "Istri suruh kutuki Allah"],
        points: 3,
      },
      {
        keyword: "Duduk di Tengah Abu / Beling",
        variations: ["Menggaruk badan pakai beling", "Duduk di abu"],
        points: 2,
      },
    ],
  },
  {
    id: "seed-q-yakub",
    categoryId: BIBLE_CATEGORY_ID,
    questionText: "Sebutkan 1 kata kunci yang paling menggambarkan sosok Yakub!",
    answers: [
      {
        keyword: "Cerdik / Licik / Penipu",
        variations: ["Suka menipu", "Licik di masa muda", "Pandai bersiasat"],
        points: 26,
      },
      {
        keyword: "Bapa 12 Suku Israel",
        variations: ["Punya 12 anak laki-laki", "Leluhur suku-suku Israel"],
        points: 18,
      },
      {
        keyword: "Berubah Nama Menjadi Israel",
        variations: ["Dinamai Israel oleh Tuhan", "Bergumul dan menang"],
        points: 13,
      },
      {
        keyword: "Kembar dengan Esau (Pemegang Tumit)",
        variations: ["Adik kembar Esau", "Lahir memegang tumit kakak"],
        points: 10,
      },
      {
        keyword: "Bergulat dengan Allah (Sungai Yabok)",
        variations: ["Bergulat dengan malaikat/Tuhan", "Tepi Sungai Yabok", "Pniel"],
        points: 8,
      },
      {
        keyword: "Mencuri Hak Kesulungan & Berkat",
        variations: ["Tukar kacang merah", "Tipu ayah Ishak pakai kulit kambing"],
        points: 7,
      },
      {
        keyword: "Mimpi Tangga ke Sorga (Betel)",
        variations: ["Mimpi malaikat turun naik tangga", "Bantal batu di Betel"],
        points: 6,
      },
      {
        keyword: "Mencintai Rahel (Bekerja 14 Tahun)",
        variations: ["Ditipu Laban nikahi Lea dulu", "Kerja keras demi Rahel"],
        points: 5,
      },
      {
        keyword: "Berjalan Pincang",
        variations: ["Pangkal paha terpelecok", "Kaki pincang"],
        points: 4,
      },
      {
        keyword: "Putra Ishak & Ribka / Pindah ke Mesir",
        variations: ["Cucu Abraham", "Menyusul Yusuf ke Mesir/Gosyen"],
        points: 3,
      },
    ],
  },
  {
    id: "seed-q-yohanes",
    categoryId: BIBLE_CATEGORY_ID,
    questionText: "Sebutkan 1 kata kunci yang paling menggambarkan sosok Yohanes Pembaptis!",
    answers: [
      {
        keyword: "Sungai Yordan",
        variations: ["Membaptis di Sungai Yordan", "Air Yordan"],
        points: 28,
      },
      {
        keyword: "Membaptis Yesus",
        variations: ["Pembaptis Tuhan Yesus", "Melihat merpati turun"],
        points: 20,
      },
      {
        keyword: "Padang Gurun (Yudea)",
        variations: ["Tinggal di padang gurun", "Suara berseru di padang gurun"],
        points: 14,
      },
      {
        keyword: "Makan Belalang dan Madu Hutan",
        variations: ["Makanan sederhana", "Belalang dan madu"],
        points: 10,
      },
      {
        keyword: "Menyerukan Pertobatan",
        variations: ["Khotbah bertobatlah", "Baptisan pertobatan", "Tegas"],
        points: 8,
      },
      {
        keyword: "Dipenggal Kepalanya",
        variations: ["Mati dipenggal Herodes", "Permintaan Herodias/Salome"],
        points: 6,
      },
      {
        keyword: "Perintis Jalan bagi Kristus",
        variations: ["Pembuka jalan Mesias", "Nabi terakhir Perjanjian Lama"],
        points: 5,
      },
      {
        keyword: "Jubah Bulu Unta & Ikat Pinggang Kulit",
        variations: ["Pakaian bulu unta", "Penampilan seperti Nabi Elia"],
        points: 4,
      },
      {
        keyword: "Anak Zakharia dan Elisabet",
        variations: ["Lahir dari ibu mandul", "Sepupu Yesus"],
        points: 3,
      },
      {
        keyword: "Rendah Hati",
        variations: ["Ia harus makin besar", "Merendahkan diri", "Tidak layak membuka tali kasut Yesus"],
        points: 2,
      },
    ],
  },
  {
    id: "seed-q-petrus",
    categoryId: BIBLE_CATEGORY_ID,
    questionText: "Sebutkan 1 kata kunci yang paling menggambarkan sosok Simon Petrus!",
    answers: [
      {
        keyword: "Nelayan Penjala Ikan",
        variations: ["Nelayan", "Penjala manusia", "Kerja menangkap ikan"],
        points: 25,
      },
      {
        keyword: "Menyangkal Yesus 3 Kali",
        variations: ["Menyangkal sebelum ayam berkokok", "Takut di halaman imam"],
        points: 20,
      },
      {
        keyword: "Batu Karang (Kefas)",
        variations: ["Kefas", "Dasar gereja", "Diberi nama Petrus oleh Yesus"],
        points: 14,
      },
      {
        keyword: "Berjalan di Atas Air",
        variations: ["Jalan di atas air menghampiri Yesus", "Lalu tenggelam"],
        points: 10,
      },
      {
        keyword: "Danau Galilea / Kapernaum",
        variations: ["Berasal dari Betsaida", "Tinggal di Kapernaum", "Danau Tiberias"],
        points: 8,
      },
      {
        keyword: "Impulsif / Emosional / Berani",
        variations: ["Spontan", "Temperamental", "Cepat bertindak", "Berani bicara"],
        points: 6,
      },
      {
        keyword: "Pemimpin Rasul / Pengkhotbah Pentakosta",
        variations: ["Murid utama Yesus", "Khotbah 3.000 orang bertobat"],
        points: 5,
      },
      {
        keyword: "Memotong Telinga Hamba Imam Besar",
        variations: ["Menebas telinga Malkhus", "Taman Getsemani"],
        points: 5,
      },
      {
        keyword: "Disalib Terbalik",
        variations: ["Mati martir di Roma", "Salib kepala di bawah"],
        points: 4,
      },
      {
        keyword: "Penulis Surat 1 & 2 Petrus / Kunci Sorga",
        variations: ["Diberi kunci Kerajaan Sorga", "Menggembalakan domba"],
        points: 3,
      },
    ],
  },
  {
    id: "seed-q-abraham",
    categoryId: BIBLE_CATEGORY_ID,
    questionText: "Sebutkan 1 kata kunci yang paling menggambarkan sosok Abraham!",
    answers: [
      {
        keyword: "Bapa Orang Beriman",
        variations: ["Bapa segala bangsa", "Bapa leluhur Israel", "Teladan iman"],
        points: 28,
      },
      {
        keyword: "Taat / Setia kepada Allah",
        variations: ["Patuh perintah Tuhan", "Pergi tanpa tahu arah"],
        points: 18,
      },
      {
        keyword: "Mempersembahkan Ishak",
        variations: ["Rela mengorbankan anak tunggal", "Ujian iman tertinggi"],
        points: 14,
      },
      {
        keyword: "Tanah Perjanjian (Kanaan)",
        variations: ["Masuk ke Kanaan", "Negeri yang dijanjikan Tuhan"],
        points: 10,
      },
      {
        keyword: "Gunung Moria",
        variations: ["Tempat persembahan Ishak", "Domba pengganti di semak"],
        points: 8,
      },
      {
        keyword: "Keturunan Seperti Bintang di Langit",
        variations: ["Janji keturunan sebanyak pasir di laut", "Perjanjian sunat"],
        points: 6,
      },
      {
        keyword: "Punya Anak di Usia 100 Tahun",
        variations: ["Suami Sara dan Hagar", "Ayah Ishak dan Ismael"],
        points: 5,
      },
      {
        keyword: "Berasal dari Ur-Kasdim",
        variations: ["Keluar dari Ur-Kasdim", "Tinggal di Haran", "Anak Terah"],
        points: 4,
      },
      {
        keyword: "Berubah Nama dari Abram",
        variations: ["Nama asal Abram diganti Abraham"],
        points: 4,
      },
      {
        keyword: "Sahabat Allah / Pendoa bagi Sodom",
        variations: ["Menawar keselamatan Sodom dan Gomora", "Paman Lot"],
        points: 3,
      },
    ],
  },
  {
    id: "seed-q-samuel",
    categoryId: BIBLE_CATEGORY_ID,
    questionText: "Sebutkan 1 kata kunci yang paling menggambarkan sosok Samuel!",
    answers: [
      {
        keyword: "Nabi Besar Israel",
        variations: ["Nabi Tuhan", "Nabi masa transisi", "Perkataannya tidak gugur"],
        points: 26,
      },
      {
        keyword: "Anak Jawaban Doa (Ibu Hana)",
        variations: ["Lahir dari doa Hana yang mandul", "Diserahkan ke Tuhan"],
        points: 19,
      },
      {
        keyword: "Mengurapi Raja Saul dan Daud",
        variations: ["Pengurap dua raja pertama Israel", "Mengurapi Daud di Betlehem"],
        points: 14,
      },
      {
        keyword: "Hakim Terakhir Israel",
        variations: ["Pemimpin umat setelah zaman hakim-hakim", "Mengadili Israel"],
        points: 10,
      },
      {
        keyword: "Kemah Suci di Silo",
        variations: ["Tinggal dan melayani di Bait Allah", "Kemah Suci Silo"],
        points: 8,
      },
      {
        keyword: "Mendengar Suara Tuhan di Malam Hari",
        variations: ["Dipanggil Tuhan waktu kecil", "Berbicaralah, hamba-Mu mendengar"],
        points: 7,
      },
      {
        keyword: "Diasuh oleh Imam Eli",
        variations: ["Murid Imam Eli", "Tumbuh bersama Hofni dan Pinehas"],
        points: 5,
      },
      {
        keyword: "Pendoa Syafaat / Berintegritas",
        variations: ["Setia mendoakan bangsa", "Jujur", "Tidak pernah terima suap"],
        points: 4,
      },
      {
        keyword: "Berasal dari Rama (Anak Elkana)",
        variations: ["Putra Elkana dan Hana", "Menetap dan wafat di Rama"],
        points: 4,
      },
      {
        keyword: "Imam / Penulis Kitab Samuel",
        variations: ["Mempersembahkan korban bakaran", "Tokoh Kitab 1 Samuel"],
        points: 3,
      },
    ],
  },
  {
    id: "seed-q-musa",
    categoryId: BIBLE_CATEGORY_ID,
    questionText:
      "Kami sudah mensurvei 100 orang: Sebutkan 1 kata kunci yang paling menggambarkan sosok Musa!",
    answers: [
      {
        keyword: "Membelah Laut Merah (Laut Teberau)",
        variations: ["Membelah lautan", "Menyeberangkan bangsa Israel dari Mesir"],
        points: 25,
      },
      {
        keyword: "Sepuluh Perintah Allah (Loh Batu)",
        variations: ["Menerima Hukum Taurat", "Dua loh batu", "Pemberi hukum"],
        points: 19,
      },
      {
        keyword: "Membebaskan Bangsa Israel dari Mesir",
        variations: ["Keluar dari Mesir (Eksodus)", "Pemimpin bangsa Israel", "Lawan Firaun"],
        points: 14,
      },
      {
        keyword: "Dihanyutkan di Sungai Nil (Keranjang Pandan)",
        variations: [
          "Bayi di keranjang pandan",
          "Ditemukan putri Firaun",
          "Selamat dari pembunuhan bayi",
        ],
        points: 10,
      },
      {
        keyword: "Tongkat Musa",
        variations: ["Tongkat jadi ular", "Tongkat memukul batu keluar air", "Tongkat mukjizat"],
        points: 8,
      },
      {
        keyword: "Gunung Sinai (Horeb)",
        variations: ["Tempat menerima loh batu", "Bertemu Tuhan di gunung", "Semak duri menyala"],
        points: 7,
      },
      {
        keyword: "Sepuluh Tulah di Mesir",
        variations: ["Mendatangkan tulah", "Air jadi darah", "Tulah katak/belalang/anak sulung"],
        points: 6,
      },
      {
        keyword: "Padang Gurun (40 Tahun)",
        variations: ["Memimpin 40 tahun di padang gurun", "Air pahit Mara", "Manna dan burung puyuh"],
        points: 5,
      },
      {
        keyword: "Sangat Rendah Hati / Lemah Lembut",
        variations: ["Orang paling lembut hatinya di bumi", "Gagap/berat mulut", "Dibantu Harun"],
        points: 3,
      },
      {
        keyword: "Tidak Masuk Tanah Perjanjian (Gunung Nebo)",
        variations: ["Hanya memandang Kanaan dari Gunung Nebo", "Wafat di tanah Moab", "Suku Lewi"],
        points: 3,
      },
    ],
  },
];

function keywordFragments(keyword: string): string[] {
  const fragments: string[] = [];
  const parts = keyword
    .split(/\s*[\/&]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length > 1) fragments.push(...parts);

  for (const match of keyword.matchAll(/\(([^)]+)\)/g)) {
    const inner = match[1]?.trim();
    if (inner) fragments.push(inner);
  }

  return fragments;
}

function uniqueAliases(
  keyword: string,
  variations: string[],
  reservedKeys: Set<string>,
): string[] {
  const aliases: string[] = [];
  const localKeys = new Set<string>([normalizeAnswerText(keyword)]);

  const addAlias = (raw: string, required: boolean) => {
    const alias = raw.trim();
    const key = normalizeAnswerText(alias);
    if (!alias || !key || localKeys.has(key)) return;
    if (reservedKeys.has(key)) {
      if (required) {
        throw new Error(`Alias seed "${alias}" bentrok pada jawaban "${keyword}".`);
      }
      return;
    }
    localKeys.add(key);
    reservedKeys.add(key);
    aliases.push(alias);
  };

  for (const variation of variations) addAlias(variation, true);
  for (const fragment of keywordFragments(keyword)) addAlias(fragment, false);

  return aliases;
}

export function buildSeedRecords(now: number = Date.now()) {
  const categories: Category[] = SEED_CATEGORIES.map((category, index) => ({
    id: category.id,
    name: category.name,
    description: category.description,
    createdAt: now + index,
    updatedAt: now + index,
  }));

  const questions: Question[] = [];
  const answers: Answer[] = [];

  SEED_QUESTIONS.forEach((question, questionIndex) => {
    questions.push({
      id: question.id,
      categoryId: question.categoryId,
      questionText: question.questionText,
      surveyCount: 100,
      createdAt: now + questionIndex,
      updatedAt: now + questionIndex,
    });

    const reservedKeys = new Set(
      question.answers.map((answer) => normalizeAnswerText(answer.keyword)).filter(Boolean),
    );

    question.answers.forEach((answer, answerIndex) => {
      answers.push({
        id: `seed-a-${question.id.replace(/^seed-q-/, "")}-${answerIndex + 1}`,
        questionId: question.id,
        answerText: answer.keyword,
        aliases: uniqueAliases(answer.keyword, answer.variations, reservedKeys),
        points: answer.points,
        displayOrder: answerIndex + 1,
      });
    });
  });

  return { categories, questions, answers };
}

export async function seedDatabase(database: Family100Database): Promise<void> {
  const { categories, questions, answers } = buildSeedRecords();
  await database.categories.bulkAdd(categories);
  await database.questions.bulkAdd(questions);
  await database.answers.bulkAdd(answers);
}
