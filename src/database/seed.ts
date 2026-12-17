import type { Answer, Category, Question } from "@/types";

import type { Family100Database } from "./schema";

export const SEED_VERSION = "1";

interface SeedCategory {
  id: string;
  name: string;
  description: string;
}

interface SeedAnswer {
  answerText: string;
  aliases: string[];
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
    id: "seed-cat-daily",
    name: "Sehari-hari",
    description: "Kebiasaan, benda, dan situasi yang dekat dengan keseharian.",
  },
  {
    id: "seed-cat-food",
    name: "Makanan & Minuman",
    description: "Dari nasi goreng sampai es teh, semua yang bikin lapar.",
  },
  {
    id: "seed-cat-entertainment",
    name: "Hiburan",
    description: "Film, aplikasi, dan cara seru menghabiskan waktu luang.",
  },
  {
    id: "seed-cat-indonesia",
    name: "Indonesia",
    description: "Pulau, tokoh, dan ikon Nusantara.",
  },
  {
    id: "seed-cat-travel",
    name: "Tempat & Perjalanan",
    description: "Destinasi favorit dan hal-hal yang disiapkan sebelum berangkat.",
  },
];

export const SEED_QUESTIONS: SeedQuestion[] = [
  {
    id: "seed-q-travel",
    categoryId: "seed-cat-daily",
    questionText: "Sebutkan sesuatu yang biasa dibawa saat bepergian.",
    answers: [
      { answerText: "Handphone", aliases: ["HP", "Ponsel", "Telepon genggam"], points: 30 },
      { answerText: "Dompet", aliases: ["Wallet"], points: 25 },
      { answerText: "Kunci", aliases: ["Kunci rumah"], points: 20 },
      { answerText: "Botol minum", aliases: ["Tumbler", "Botol"], points: 15 },
      { answerText: "Tas", aliases: ["Ransel", "Backpack"], points: 10 },
    ],
  },
  {
    id: "seed-q-bedroom",
    categoryId: "seed-cat-daily",
    questionText: "Sebutkan barang yang biasanya ada di kamar tidur.",
    answers: [
      { answerText: "Kasur", aliases: ["Tempat tidur", "Ranjang"], points: 30 },
      { answerText: "Bantal", aliases: ["Guling"], points: 25 },
      { answerText: "Selimut", aliases: ["Bed cover"], points: 20 },
      { answerText: "Lemari", aliases: ["Lemari pakaian"], points: 15 },
      { answerText: "Lampu", aliases: ["Lampu tidur"], points: 10 },
    ],
  },
  {
    id: "seed-q-exercise",
    categoryId: "seed-cat-daily",
    questionText: "Sebutkan alasan seseorang malas berolahraga.",
    answers: [
      { answerText: "Lelah", aliases: ["Capek", "Kurang energi"], points: 30 },
      { answerText: "Sibuk", aliases: ["Tidak ada waktu", "Banyak kerjaan"], points: 25 },
      { answerText: "Malas", aliases: ["Mager"], points: 20 },
      { answerText: "Tidak ada teman", aliases: ["Sendirian"], points: 15 },
      { answerText: "Cuaca", aliases: ["Panas", "Hujan"], points: 10 },
    ],
  },
  {
    id: "seed-q-food",
    categoryId: "seed-cat-food",
    questionText: "Sebutkan makanan khas Indonesia yang populer.",
    answers: [
      { answerText: "Nasi goreng", aliases: ["Nasgor"], points: 30 },
      { answerText: "Rendang", aliases: ["Rendang daging"], points: 25 },
      { answerText: "Sate", aliases: ["Sate ayam"], points: 20 },
      { answerText: "Soto", aliases: ["Soto ayam"], points: 15 },
      { answerText: "Bakso", aliases: ["Bakso sapi"], points: 10 },
    ],
  },
  {
    id: "seed-q-cold-drinks",
    categoryId: "seed-cat-food",
    questionText: "Sebutkan minuman yang paling nikmat disajikan dingin.",
    answers: [
      { answerText: "Es teh", aliases: ["Teh dingin", "Es teh manis"], points: 30 },
      { answerText: "Kopi", aliases: ["Es kopi", "Kopi susu"], points: 25 },
      { answerText: "Jus", aliases: ["Jus buah"], points: 20 },
      { answerText: "Air mineral", aliases: ["Air putih"], points: 15 },
      { answerText: "Soda", aliases: ["Minuman bersoda"], points: 10 },
    ],
  },
  {
    id: "seed-q-pizza",
    categoryId: "seed-cat-food",
    questionText: "Sebutkan topping favorit untuk pizza.",
    answers: [
      { answerText: "Keju", aliases: ["Cheese"], points: 30 },
      { answerText: "Sosis", aliases: ["Pepperoni", "Salami"], points: 25 },
      { answerText: "Jamur", aliases: ["Mushroom"], points: 20 },
      { answerText: "Daging", aliases: ["Daging sapi", "Beef"], points: 15 },
      { answerText: "Nanas", aliases: ["Pineapple"], points: 10 },
    ],
  },
  {
    id: "seed-q-vacation",
    categoryId: "seed-cat-entertainment",
    questionText: "Sebutkan hal yang dilakukan orang saat liburan.",
    answers: [
      { answerText: "Jalan-jalan", aliases: ["Traveling", "Travelling", "Liburan"], points: 30 },
      { answerText: "Makan", aliases: ["Kuliner", "Makan enak"], points: 25 },
      { answerText: "Belanja", aliases: ["Shopping"], points: 20 },
      { answerText: "Foto", aliases: ["Berfoto", "Foto-foto"], points: 15 },
      { answerText: "Tidur", aliases: ["Istirahat"], points: 10 },
    ],
  },
  {
    id: "seed-q-film",
    categoryId: "seed-cat-entertainment",
    questionText: "Sebutkan jenis film yang banyak disukai orang.",
    answers: [
      { answerText: "Komedi", aliases: ["Comedy"], points: 30 },
      { answerText: "Horor", aliases: ["Horror"], points: 25 },
      { answerText: "Action", aliases: ["Aksi"], points: 20 },
      { answerText: "Animasi", aliases: ["Kartun"], points: 15 },
      { answerText: "Romantis", aliases: ["Romance"], points: 10 },
    ],
  },
  {
    id: "seed-q-apps",
    categoryId: "seed-cat-entertainment",
    questionText: "Sebutkan aplikasi yang paling sering dibuka di ponsel.",
    answers: [
      { answerText: "WhatsApp", aliases: ["WA"], points: 30 },
      { answerText: "Instagram", aliases: ["IG"], points: 25 },
      { answerText: "TikTok", aliases: ["Tik Tok"], points: 20 },
      { answerText: "YouTube", aliases: ["YT"], points: 15 },
      { answerText: "Game", aliases: ["Games"], points: 10 },
    ],
  },
  {
    id: "seed-q-islands",
    categoryId: "seed-cat-indonesia",
    questionText: "Sebutkan pulau yang ada di Indonesia.",
    answers: [
      { answerText: "Jawa", aliases: ["Java"], points: 30 },
      { answerText: "Sumatra", aliases: ["Sumatera"], points: 25 },
      { answerText: "Bali", aliases: [], points: 20 },
      { answerText: "Kalimantan", aliases: ["Borneo"], points: 15 },
      { answerText: "Sulawesi", aliases: ["Celebes"], points: 10 },
    ],
  },
  {
    id: "seed-q-city",
    categoryId: "seed-cat-travel",
    questionText: "Sebutkan destinasi liburan favorit di Indonesia.",
    answers: [
      { answerText: "Bali", aliases: ["Denpasar"], points: 30 },
      { answerText: "Yogyakarta", aliases: ["Jogja", "Yogya"], points: 25 },
      { answerText: "Bandung", aliases: [], points: 20 },
      { answerText: "Jakarta", aliases: [], points: 15 },
      { answerText: "Surabaya", aliases: [], points: 10 },
    ],
  },
  {
    id: "seed-q-prepare",
    categoryId: "seed-cat-travel",
    questionText: "Sebutkan hal yang harus disiapkan sebelum bepergian jauh.",
    answers: [
      { answerText: "Tiket", aliases: ["Tiket pesawat", "Tiket kereta"], points: 30 },
      { answerText: "Uang", aliases: ["Duit", "Budget"], points: 25 },
      { answerText: "Pakaian", aliases: ["Baju"], points: 20 },
      { answerText: "Dokumen", aliases: ["KTP", "Paspor"], points: 15 },
      { answerText: "Obat", aliases: ["Obat-obatan"], points: 10 },
    ],
  },
  {
    id: "seed-q-heroes",
    categoryId: "seed-cat-indonesia",
    questionText: "Sebutkan pahlawan nasional Indonesia.",
    answers: [
      { answerText: "Soekarno", aliases: ["Ir. Soekarno", "Bung Karno"], points: 30 },
      { answerText: "Mohammad Hatta", aliases: ["Bung Hatta", "Hatta"], points: 25 },
      { answerText: "Cut Nyak Dien", aliases: ["Cut Nyak Dhien"], points: 20 },
      { answerText: "Jenderal Sudirman", aliases: ["Sudirman"], points: 15 },
      { answerText: "Pattimura", aliases: ["Thomas Matulessy"], points: 10 },
    ],
  },
];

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

    question.answers.forEach((answer, answerIndex) => {
      answers.push({
        id: `seed-a-${question.id.replace(/^seed-q-/, "")}-${answerIndex + 1}`,
        questionId: question.id,
        answerText: answer.answerText,
        aliases: [...answer.aliases],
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
