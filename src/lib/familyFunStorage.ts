export interface SpinWheelPreset {
  id: string;
  label: string;
  options: string[];
}

export interface FamilyMovieItem {
  id: string;
  title: string;
  mood: 'anak' | 'komedi' | 'keluarga' | 'dokumenter' | 'anime';
  durationLabel: string;
  watched: boolean;
  rating: number; // 0..5
  notes: string;
  createdAt: string;
}

export interface FinancialQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DailyFunQuote {
  id: string;
  quote: string;
  author: string;
}

export interface MiniSavingsChallenge {
  id: string;
  title: string;
  savingEstimate: number;
  tip: string;
}

export interface FunHighScores {
  memoryBestMoves: number; // 0 means not yet set
  memoryBestSeconds: number;
  quizBestScore: number;
  completedChallengesCount: number;
}

export const DEFAULT_SPIN_PRESETS: SpinWheelPreset[] = [
  {
    id: 'makan_malam',
    label: 'Makan Malam',
    options: [
      'Nasi Goreng Kampung',
      'Soto Ayam Hangat',
      'Sayur Sop & Tempe',
      'Mie Goreng Telur',
      'Ikan Bakar & Sambal',
      'Capcay Kuah',
    ],
  },
  {
    id: 'akhir_pekan',
    label: 'Akhir Pekan',
    options: [
      'Piknik di Taman Kota',
      'Nobar Film di Rumah',
      'Masak Bareng Keluarga',
      'Main Board Game',
      'Bersepeda Pagi',
      'Kunjungi Rumah Nenek',
    ],
  },
  {
    id: 'tugas_rumah',
    label: 'Giliran Tugas',
    options: [
      'Cuci Piring Malam',
      'Sapu & Pel Ruang Tamu',
      'Siram Tanaman Pagi',
      'Lipat Pakaian',
      'Rapikan Meja Makan',
      'Buang Sampah',
    ],
  },
  {
    id: 'hadiah_hemat',
    label: 'Hadiah Hemat',
    options: [
      'Es Krim Sore Bareng',
      'Bebas Pilih Menu',
      'Nambah 15 Menit Game',
      'Kopi Susu Spesial',
      'Voucher Peluk & Pijat',
      'Simpan ke Celengan',
    ],
  },
];

export const FINANCIAL_QUIZ_QUESTIONS: FinancialQuizQuestion[] = [
  {
    id: 'q1',
    question: 'Apa arti dari prinsip "bayar diri sendiri dulu" saat gajian?',
    options: [
      'Langsung belanja barang yang diinginkan',
      'Menyisihkan tabungan di awal sebelum belanja',
      'Membayar utang teman terlebih dahulu',
      'Menunggu sisa uang di akhir bulan',
    ],
    correctIndex: 1,
    explanation: 'Menyisihkan tabungan di awal bulan membuat target keluarga lebih konsisten tercapai.',
  },
  {
    id: 'q2',
    question: 'Jika ingin membeli mainan Rp100.000 dan kamu menabung Rp10.000 per hari, berapa hari yang dibutuhkan?',
    options: ['5 hari', '8 hari', '10 hari', '14 hari'],
    correctIndex: 2,
    explanation: 'Rp100.000 dibagi Rp10.000 per hari sama dengan tepat 10 hari menabung rutin.',
  },
  {
    id: 'q3',
    question: 'Manakah yang termasuk "kebutuhan" bukan sekadar "keinginan"?',
    options: [
      'Mainan edisi terbaru',
      'Makanan bergizi dan air minum',
      'Minuman boba setiap sore',
      'Stiker koleksi langka',
    ],
    correctIndex: 1,
    explanation: 'Kebutuhan adalah hal pokok yang wajib dipenuhi agar tubuh sehat dan aman.',
  },
  {
    id: 'q4',
    question: 'Kenapa keluarga perlu punya Dana Darurat?',
    options: [
      'Untuk belanja saat ada diskon besar',
      'Sebagai pegangan saat ada kejadian mendadak',
      'Supaya saldo rekening terlihat ramai',
      'Untuk ditukar hadiah ulang tahun',
    ],
    correctIndex: 1,
    explanation: 'Dana darurat melindungi keluarga dari utang ketika ada kebutuhan tak terduga seperti biaya berobat.',
  },
  {
    id: 'q5',
    question: 'Saat uang saku mingguan Rp50.000 dan terpakai Rp35.000, berapa sisa yang bisa ditabung?',
    options: ['Rp10.000', 'Rp15.000', 'Rp20.000', 'Rp25.000'],
    correctIndex: 1,
    explanation: 'Rp50.000 dikurangi Rp35.000 menyisakan Rp15.000 yang bisa masuk ke celengan.',
  },
  {
    id: 'q6',
    question: 'Aturan 24 jam sebelum belanja barang tidak wajib berguna untuk...',
    options: [
      'Mencari toko yang paling jauh',
      'Mencegah belanja impulsif karena lapar mata',
      'Menunggu harga barang menjadi naik',
      'Membuat daftar belanja makin panjang',
    ],
    correctIndex: 1,
    explanation: 'Memberi jeda 24 jam membantu kita menilai apakah barang tersebut benar-benar dibutuhkan.',
  },
  {
    id: 'q7',
    question: 'Berapa persen umumnya porsi tabungan ideal dari penghasilan bulanan (aturan 50/30/20)?',
    options: ['5%', '10%', '20%', '50%'],
    correctIndex: 2,
    explanation: 'Dalam pola 50/30/20: 50% kebutuhan, 30% keinginan, dan 20% tabungan atau pelunasan utang.',
  },
  {
    id: 'q8',
    question: 'Mengapa mencatat pengeluaran kecil seperti parkir dan jajan tetap penting?',
    options: [
      'Supaya buku kas terlihat penuh',
      'Karena pengeluaran kecil sering menumpuk jadi besar',
      'Agar bisa dipamerkan ke tetangga',
      'Tidak penting, cukup catat yang mahal saja',
    ],
    correctIndex: 1,
    explanation: 'Jajan Rp15.000 setiap hari ternyata mencapai Rp450.000 dalam satu bulan!',
  },
];

export const DAILY_FUN_QUOTES: DailyFunQuote[] = [
  {
    id: 'fq1',
    quote: 'Uang tidak selalu membeli kebahagiaan, tapi menabung bersama membuat rumah terasa jauh lebih tenang.',
    author: 'Catatan Kas Keluarga',
  },
  {
    id: 'fq2',
    quote: 'Bukan soal seberapa besar gaji bulan ini, melainkan seberapa tenang kita tidur di tanggal 25.',
    author: 'Pepatah Rumah Tangga',
  },
  {
    id: 'fq3',
    quote: 'Diskon 50% tetap berarti keluar uang 50% kalau barangnya memang tidak sedang dibutuhkan.',
    author: 'Pengingat Belanja Santai',
  },
  {
    id: 'fq4',
    quote: 'Anak-anak tidak hanya belajar menabung dari nasihat, mereka meniru cara orang tua merawat uang.',
    author: 'Inspirasi Keluarga',
  },
  {
    id: 'fq5',
    quote: 'Satu cangkir kopi seduhan rumah hari ini adalah satu langkah kecil menuju liburan keluarga tahun depan.',
    author: 'Semangat Hemat',
  },
  {
    id: 'fq6',
    quote: 'Dompet sehat itu seperti kebun: dirawat sedikit setiap hari, dipanen hasilnya saat dibutuhkan.',
    author: 'Filosofi Finansial',
  },
  {
    id: 'fq7',
    quote: 'Kebahagiaan sederhana di meja makan keluarga jauh lebih bernilai daripada gengsi di media sosial.',
    author: 'Catatan Hangat',
  },
];

export const MINI_SAVINGS_CHALLENGES: MiniSavingsChallenge[] = [
  {
    id: 'ch1',
    title: 'Hari Tanpa Pesan Makan Online',
    savingEstimate: 45000,
    tip: 'Masak menu sederhana dari bahan yang sudah ada di kulkas hari ini.',
  },
  {
    id: 'ch2',
    title: 'Bawa Botol Minum & Bekal Kerja',
    savingEstimate: 25000,
    tip: 'Siapkan air minum dan camilan ringan dari rumah sebelum berangkat.',
  },
  {
    id: 'ch3',
    title: 'Tantangan Celengan Receh Rp15.000',
    savingEstimate: 15000,
    tip: 'Kumpulkan uang kembalian atau pindahkan nominal kecil ke tabungan.',
  },
  {
    id: 'ch4',
    title: 'Audit 1 Langganan Digital',
    savingEstimate: 35000,
    tip: 'Cek aplikasi atau langganan yang jarang terpakai bulan ini.',
  },
  {
    id: 'ch5',
    title: 'Ngopi / Minum Manis di Rumah',
    savingEstimate: 20000,
    tip: 'Seduh kopi atau teh favorit sendiri di dapur sambil putar musik santai.',
  },
  {
    id: 'ch6',
    title: 'Sore Hemat di Rumah Bareng Keluarga',
    savingEstimate: 50000,
    tip: 'Ganti jalan ke mal dengan nobar film atau main tebak-tebakan bersama.',
  },
];

export const DEFAULT_MOVIE_WISHLIST: FamilyMovieItem[] = [
  {
    id: 'mv-1',
    title: 'Big Buck Bunny',
    mood: 'anak',
    durationLabel: '10 mnt',
    watched: false,
    rating: 0,
    notes: 'Animasi keluarga lucu & bebas iklan',
    createdAt: '2026-12-21',
  },
  {
    id: 'mv-2',
    title: "Gulliver's Travels (1939)",
    mood: 'keluarga',
    durationLabel: '76 mnt',
    watched: false,
    rating: 0,
    notes: 'Animasi klasik cocok buat akhir pekan',
    createdAt: '2026-12-21',
  },
  {
    id: 'mv-3',
    title: 'Dokumenter Antariksa NASA+',
    mood: 'dokumenter',
    durationLabel: '45 mnt',
    watched: false,
    rating: 0,
    notes: 'Seru ditonton bareng anak sebelum tidur',
    createdAt: '2026-12-21',
  },
];

function getKey(prefix: string, uid: string): string {
  return `${prefix}_${uid || 'default'}`;
}

export function getSavedMovieWishlist(uid: string): FamilyMovieItem[] {
  try {
    const raw = window.localStorage.getItem(getKey('kas_keluarga_fun_movies_v1', uid));
    if (!raw) return DEFAULT_MOVIE_WISHLIST;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as FamilyMovieItem[]) : DEFAULT_MOVIE_WISHLIST;
  } catch {
    return DEFAULT_MOVIE_WISHLIST;
  }
}

export function saveMovieWishlist(uid: string, items: FamilyMovieItem[]): void {
  try {
    window.localStorage.setItem(
      getKey('kas_keluarga_fun_movies_v1', uid),
      JSON.stringify(items.slice(0, 80)),
    );
  } catch {
    // ignore storage errors
  }
}

export function getSavedFunHighScores(uid: string): FunHighScores {
  try {
    const raw = window.localStorage.getItem(getKey('kas_keluarga_fun_scores_v1', uid));
    if (!raw) {
      return {
        memoryBestMoves: 0,
        memoryBestSeconds: 0,
        quizBestScore: 0,
        completedChallengesCount: 0,
      };
    }
    const parsed = JSON.parse(raw) as Partial<FunHighScores>;
    return {
      memoryBestMoves: Number(parsed.memoryBestMoves) || 0,
      memoryBestSeconds: Number(parsed.memoryBestSeconds) || 0,
      quizBestScore: Number(parsed.quizBestScore) || 0,
      completedChallengesCount: Number(parsed.completedChallengesCount) || 0,
    };
  } catch {
    return {
      memoryBestMoves: 0,
      memoryBestSeconds: 0,
      quizBestScore: 0,
      completedChallengesCount: 0,
    };
  }
}

export function saveFunHighScores(uid: string, scores: FunHighScores): void {
  try {
    window.localStorage.setItem(getKey('kas_keluarga_fun_scores_v1', uid), JSON.stringify(scores));
  } catch {
    // ignore storage errors
  }
}

export function getSavedSpinHistory(uid: string): Array<{ id: string; label: string; result: string; time: string }> {
  try {
    const raw = window.localStorage.getItem(getKey('kas_keluarga_fun_spin_hist_v1', uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

export function saveSpinHistory(
  uid: string,
  items: Array<{ id: string; label: string; result: string; time: string }>,
): void {
  try {
    window.localStorage.setItem(
      getKey('kas_keluarga_fun_spin_hist_v1', uid),
      JSON.stringify(items.slice(0, 12)),
    );
  } catch {
    // ignore storage errors
  }
}
