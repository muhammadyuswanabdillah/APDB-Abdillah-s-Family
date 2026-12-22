import { BUILTIN_CHANGELOG_ENTRIES, getCustomChangelogEntries } from './changelogData';

export type FeatureDomainGroup =
  | 'keuangan_harian'
  | 'perencanaan_kebiasaan'
  | 'otomasi_kolaborasi'
  | 'keamanan_media';

export interface FeatureCatalogItem {
  id: string;
  name: string;
  group: FeatureDomainGroup;
  groupLabel: string;
  summary: string;
  highlights: readonly string[];
  addedVersion: string;
  updatedDate: string;
  isNewUpdate?: boolean;
}

export const FEATURE_GROUP_TABS: ReadonlyArray<{
  id: 'all' | FeatureDomainGroup;
  label: string;
}> = [
  { id: 'all', label: 'Semua Fitur' },
  { id: 'keuangan_harian', label: 'Keuangan Harian' },
  { id: 'perencanaan_kebiasaan', label: 'Rencana & Kebiasaan' },
  { id: 'otomasi_kolaborasi', label: 'Otomasi & Kolaborasi' },
  { id: 'keamanan_media', label: 'Keamanan & Media' },
];

export const FEATURE_CATALOG_ITEMS: readonly FeatureCatalogItem[] = [
  {
    id: 'whatsapp-web-2way-capture',
    name: 'Catat Transaksi 2-Arah via WhatsApp Web',
    group: 'otomasi_kolaborasi',
    groupLabel: 'Otomasi & Kolaborasi',
    summary:
      'Kirim catatan pengeluaran/pemasukan atau foto struk langsung lewat chat WhatsApp, ubah menjadi draf Buku Kas dengan AI atau parser cepat, lengkap dengan balasan konfirmasi otomatis.',
    highlights: [
      'Tangkap pesan nominal, perintah /catat, dan lampiran foto struk dari chat pribadi',
      'Kirim balasan konfirmasi pencatatan otomatis ke chat pengirim',
      'Tinjau draf dan simpan satuan maupun massal langsung ke Buku Kas',
    ],
    addedVersion: 'v3.7.0',
    updatedDate: '2026-12-21',
    isNewUpdate: true,
  },
  {
    id: 'merchant-analytics-vehicle-log',
    name: 'Analitik Toko/Merchant & Log Kendaraan Keluarga',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Pantau ke mana saja uang paling sering mengalir per toko/merchant secara otomatis di Laporan serta lacak pengisian BBM, efisiensi km/L, dan jadwal ganti oli/servis kendaraan di Aset.',
    highlights: [
      'Grafik batang Recharts & tabel peringkat toko dengan perbandingan bulan lalu',
      'Kalkulasi efisiensi BBM (km/L) dan estimasi biaya per kilometer',
      'Pengingat odometer untuk jadwal servis dan ganti oli berkala',
    ],
    addedVersion: 'v3.7.0',
    updatedDate: '2026-12-21',
    isNewUpdate: true,
  },
  {
    id: 'leftover-meal-advisor',
    name: 'Asisten Menu Dapur Hemat Berbasis Sisa Bahan',
    group: 'perencanaan_kebiasaan',
    groupLabel: 'Rencana & Kebiasaan',
    summary:
      'Masukkan bahan yang tersisa di kulkas untuk mendapat saran resep Nusantara paling hemat sesuai sisa anggaran dapur mingguan, lengkap dengan tombol pasang ke jadwal 7 hari.',
    highlights: [
      'Skor kecocokan resep lokal & dukungan saran cerdas berbasis anggaran',
      'Estimasi penghematan dibanding makan di luar dan tambahan biaya bahan',
      'Kirim bahan kurang langsung ke Daftar Belanja dalam 1 klik',
    ],
    addedVersion: 'v3.7.0',
    updatedDate: '2026-12-21',
    isNewUpdate: true,
  },
  {
    id: 'kids-mission-allowance-board',
    name: 'Papan Misi & Uang Saku Anak',
    group: 'perencanaan_kebiasaan',
    groupLabel: 'Rencana & Kebiasaan',
    summary:
      'Hubungkan tugas rumah, ibadah, belajar, dan kebaikan anak dengan target uang saku mingguan serta setor otomatis hasil misi ke celengan Target Tabungan keluarga.',
    highlights: [
      'Profil & papan misi terpisah untuk tiap anak dengan reset mingguan',
      'Progres visual pencapaian uang saku mingguan secara real-time',
      'Setor langsung saldo misi selesai ke Target Tabungan yang ditautkan',
    ],
    addedVersion: 'v3.7.0',
    updatedDate: '2026-12-21',
    isNewUpdate: true,
  },
  {
    id: 'itemized-split-bill-wa',
    name: 'Split Bill Per-Item + Kirim Tagihan WA Otomatis',
    group: 'otomasi_kolaborasi',
    groupLabel: 'Otomasi & Kolaborasi',
    summary:
      'Hitung patungan makan atau belanja dengan mencentang siapa memesan item apa; pajak, layanan, ongkir, dan diskon dibagi proporsional lalu kirim rincian personal ke WhatsApp.',
    highlights: [
      'Distribusi proporsional pajak, biaya layanan, ongkir, dan diskon dengan pembulatan akurat',
      'Kirim tagihan personal via WhatsApp Web 1-klik atau tautan buka WA',
      'Simpan bagian peserta yang belum membayar langsung ke daftar Piutang',
    ],
    addedVersion: 'v3.7.0',
    updatedDate: '2026-12-21',
    isNewUpdate: true,
  },
  {
    id: 'whatsapp-web-automation',
    name: 'WhatsApp Web Login & Pengiriman Otomatis',
    group: 'otomasi_kolaborasi',
    groupLabel: 'Otomasi & Kolaborasi',
    summary:
      'Masuk ke WhatsApp Web melalui pindai kode QR terisolasi per akun untuk mengirim laporan ringkasan pengeluaran harian dan pengingat tagihan otomatis langsung ke chat pribadi atau nomor keluarga.',
    highlights: [
      'Penjadwalan pengiriman ringkasan pengeluaran harian sesuai jam pilihan',
      'Pengingat otomatis tagihan jatuh tempo & dokumen penting < 30 hari',
      'Kirim rekap bulanan, Keuangan Wrapped, dan notifikasi langsung dalam 1 klik',
    ],
    addedVersion: 'v3.6.0',
    updatedDate: '2026-12-16',
    isNewUpdate: true,
  },
  {
    id: 'streak-hemat-celengan',
    name: 'Streak Hemat & Tantangan No-Spend Day',
    group: 'perencanaan_kebiasaan',
    groupLabel: 'Rencana & Kebiasaan',
    summary:
      'Pantau berapa hari berturut-turut keluarga berhasil bebas pengeluaran impulsif dengan batas harian fleksibel, lencana pencapaian, dan celengan kaca visual untuk target impian.',
    highlights: [
      'Kalender 30 hari status harian, rekor streak, dan estimasi dana tersimpan',
      '8 lencana pencapaian keluarga dari langkah awal hingga konsistensi 30 hari',
      'Celengan visual interaktif yang menyetor langsung ke Target Tabungan',
    ],
    addedVersion: 'v3.6.0',
    updatedDate: '2026-12-16',
    isNewUpdate: true,
  },
  {
    id: 'keuangan-wrapped',
    name: 'Ringkasan Keuangan Wrapped Bulanan',
    group: 'perencanaan_kebiasaan',
    groupLabel: 'Rencana & Kebiasaan',
    summary:
      'Tampilan slide cerita interaktif akhir bulan yang merangkum kategori transaksi paling sering muncul, hari paling hemat, perbandingan dengan bulan lalu, dan progres tabungan.',
    highlights: [
      '6 slide interaktif dengan navigasi ketuk maupun papan ketik',
      'Analisis pola jam & hari belanja paling tenang dalam sebulan',
      'Salin teks atau bagikan ringkasan langsung ke WhatsApp Web',
    ],
    addedVersion: 'v3.6.0',
    updatedDate: '2026-12-16',
    isNewUpdate: true,
  },
  {
    id: 'meal-planner-dapur',
    name: 'Perencana Menu Makan & Daftar Belanja Dapur',
    group: 'perencanaan_kebiasaan',
    groupLabel: 'Rencana & Kebiasaan',
    summary:
      'Rencanakan menu makan 7 hari (Sarapan, Makan Siang, Makan Malam) yang terhubung otomatis dengan daftar belanja dapur, anggaran keperluan rumah tangga, serta pemutar musik dan radio pagi.',
    highlights: [
      'Preset masakan Nusantara siap pakai & editor bahan per hidangan',
      'Kirim daftar bahan yang belum tersedia ke Daftar Belanja dalam 1 klik',
      'Pemutar lagu & stasiun radio tersemat saat merencanakan aktivitas pagi',
    ],
    addedVersion: 'v3.6.0',
    updatedDate: '2026-12-16',
    isNewUpdate: true,
  },
  {
    id: 'quick-ai-ledger',
    name: 'Buku Kas & Catat Cepat AI (Teks, Suara, Struk)',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Catat pemasukan dan pengeluaran cukup ketik kalimat alami, rekam suara mikrofon, atau pindai foto struk belanja multi-item dengan pengelompokan kategori otomatis.',
    highlights: [
      'Dukungan sub-kategori, tagar kustom, dan template transaksi 1-klik',
      'Deteksi potensi transaksi ganda dan ubah/hapus banyak baris sekaligus',
      'Transaksi berulang otomatis (Auto-Post) sesuai tanggal bulanan',
    ],
    addedVersion: 'v3.5.0',
    updatedDate: '2026-12-13',
  },
  {
    id: 'overview-analytics-health',
    name: 'Ringkasan Arus Kas & Skor Kesehatan Keuangan',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Dasbor utama yang merangkum saldo bersih, grafik pie chart Recharts perbandingan pengeluaran antarkategori dan antarbulan, arus kas harian kumulatif, batas belanja aman harian, dan skor kesehatan keuangan keluarga.',
    highlights: [
      'Grafik pie chart Recharts perbandingan porsi kategori & pembanding bulan lalu',
      'Evaluasi 5 pilar keuangan keluarga dengan rentang skor 0–100',
      'Proyeksi sisa kas akhir bulan & penutupan buku bulanan',
    ],
    addedVersion: 'v3.6.0',
    updatedDate: '2026-12-16',
    isNewUpdate: true,
  },
  {
    id: 'multi-sources-transfers',
    name: 'Sumber Dana Multi-Rekening & Mutasi Transfer',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Kelola saldo terpisah untuk rekening bank, dompet digital, dan uang tunai dengan pencatatan transfer antarkantong tanpa tercatat ganda sebagai pengeluaran.',
    highlights: [
      'Saldo awal dan saldo riil terhitung otomatis dari seluruh transaksi',
      'Transfer saldo antar rekening dengan catatan biaya admin terpisah',
      'Riwayat mutasi lengkap per sumber dana',
    ],
    addedVersion: 'v3.0.0',
    updatedDate: '2026-12-09',
  },
  {
    id: 'budgets-salary-split',
    name: 'Anggaran Bulanan, Pembagi Gaji & Jatah Mingguan',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Atur plafon pengeluaran per kategori, bagi penghasilan bulanan secara otomatis menggunakan templat 50/30/20 atau kustom, serta pantau jatah mingguan anggota keluarga.',
    highlights: [
      'Peringatan dini saat realisasi mendekati atau melewati plafon',
      'Radar kecepatan belanja & anggaran acara khusus (mudik, syukuran)',
      'Dukungan tambah kategori pengeluaran dan pemasukan kustom',
    ],
    addedVersion: 'v3.3.0',
    updatedDate: '2026-12-10',
  },
  {
    id: 'shopping-trolley-staples',
    name: 'Daftar Belanja, Mode Troli & Pantau Harga Pokok',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Kelola daftar belanja rutin maupun wishlist dengan mode keranjang supermarket real-time, checkout 1-klik ke Buku Kas, dan catatan riwayat harga bahan pokok.',
    highlights: [
      'Kalkulator total belanja aktif saat berbelanja di toko/pasar',
      'Impor daftar pesanan marketplace (Shopee / Tokopedia)',
      'Grafik perbandingan riwayat harga bahan pokok antarwaktu',
    ],
    addedVersion: 'v3.3.0',
    updatedDate: '2026-12-10',
  },
  {
    id: 'goals-sinking-simulators',
    name: 'Target Tabungan, Sinking Fund & Simulator Masa Depan',
    group: 'perencanaan_kebiasaan',
    groupLabel: 'Rencana & Kebiasaan',
    summary:
      'Wujudkan dana impian dan pos pengeluaran tahunan (PBB, STNK, Qurban, pendidikan) dilengkapi kalkulator proyeksi dana pendidikan anak, dana darurat ideal, dan simulasi KPR.',
    highlights: [
      'Amplop Sinking Fund terpisah dari kas harian rumah tangga',
      'Kurva proyeksi inflasi vs imbal hasil investasi jangka panjang',
      'Simulasi cicilan flat & efektif yang bisa disimpan ke rencana',
    ],
    addedVersion: 'v3.4.0',
    updatedDate: '2026-12-13',
  },
  {
    id: 'wealth-debts-zakat',
    name: 'Kekayaan Bersih, Split Bill, Arisan & Kalkulator Zakat',
    group: 'perencanaan_kebiasaan',
    groupLabel: 'Rencana & Kebiasaan',
    summary:
      'Hitung kekayaan bersih (likuid, logam mulia emas, properti dikurangi utang), kelola patungan Split Bill & putaran arisan keluarga, hingga hitung Zakat Mal dan alokasi THR.',
    highlights: [
      'Pelacak garansi barang, pajak STNK, dan konverter 8 mata uang asing',
      'Proyeksi perkembangan Net Worth keluarga 5 tahun ke depan',
      'Kalkulator Zakat Penghasilan & Zakat Mal mengikuti nisab terkini',
    ],
    addedVersion: 'v3.0.0',
    updatedDate: '2026-12-09',
  },
  {
    id: 'reminders-cashflow-calendar',
    name: 'Kalender Arus Kas, Tagihan & Audit Langganan',
    group: 'otomasi_kolaborasi',
    groupLabel: 'Otomasi & Kolaborasi',
    summary:
      'Pantau jadwal tagihan bulanan dan tanggal gajian pada kalender 1–31, hitung beban langganan tahunan, serta terima pengingat browser otomatis sebelum jatuh tempo.',
    highlights: [
      'Indikator intensitas belanja harian & catat cepat langsung dari tanggal',
      'Bayar tagihan 1-klik yang otomatis tercatat ke Buku Kas',
      'Ringkasan total komitmen langganan tahunan',
    ],
    addedVersion: 'v3.1.0',
    updatedDate: '2026-12-09',
  },
  {
    id: 'sheets-pdf-reports',
    name: 'Sinkronisasi Google Sheets, PDF A4 & Simulator What-If',
    group: 'otomasi_kolaborasi',
    groupLabel: 'Otomasi & Kolaborasi',
    summary:
      'Hubungkan buku kas ke Google Sheets pribadi, unduh laporan PDF bulanan lengkap dengan kolom tanda tangan, ekspor CSV/Excel, serta uji skenario ketahanan kas 12 bulan.',
    highlights: [
      'Kirim kartu laporan ringkas bulanan langsung ke WhatsApp atau PDF siap cetak',
      'Simulator Ketahanan Kas "What-If" untuk skenario cicilan/bonus baru',
      'Impor mutasi bank (BCA, Mandiri, BRI, BNI) dan dompet digital (GoPay, OVO, DANA)',
    ],
    addedVersion: 'v3.5.0',
    updatedDate: '2026-12-13',
  },
  {
    id: 'family-collab-live-chat',
    name: 'Buku Kas Bersama Real-Time & Obrolan Akun Keluarga',
    group: 'otomasi_kolaborasi',
    groupLabel: 'Otomasi & Kolaborasi',
    summary:
      'Kolaborasi lintas akun Google dalam satu ruang keluarga melalui kode undangan untuk mencatat bersama secara real-time, berbagi rincian transaksi, dan berdiskusi.',
    highlights: [
      'Sinkronisasi cloud penuh antarperangkat untuk seluruh modul data',
      'Obrolan langsung antaranggota dengan status daring & bagikan kas 1-klik',
      'Integrasi opsional Bot Telegram (/catat) & impor/ekspor paket keluarga',
    ],
    addedVersion: 'v3.3.0',
    updatedDate: '2026-12-10',
  },
  {
    id: 'document-vault-expiry',
    name: 'Brankas Arsip Dokumen & Notifikasi Kedaluwarsa',
    group: 'keamanan_media',
    groupLabel: 'Keamanan & Media',
    summary:
      'Simpan catatan arsip dokumen penting keluarga (KTP, KK, Paspor, SIM, BPJS, STNK, Ijazah) dengan peringatan otomatis di aplikasi dan browser jika masa berlaku tersisa < 30 hari.',
    highlights: [
      'Deteksi masa berlaku habis atau mendekati 30 hari secara otomatis',
      'Integrasi pengiriman peringatan dokumen penting via WhatsApp Web',
      'Simpan lampiran gambar/PDF dokumen secara terorganisir per anggota',
    ],
    addedVersion: 'v3.6.0',
    updatedDate: '2026-12-16',
    isNewUpdate: true,
  },
  {
    id: 'pin-security-privacy-pwa',
    name: 'Kunci PIN Anti-Brute-Force, Mode Privasi & PWA Offline',
    group: 'keamanan_media',
    groupLabel: 'Keamanan & Media',
    summary:
      'Lindungi akses perangkat bersama memakai kunci PIN PBKDF2, sensor saldo instan saat membuka di tempat umum, auto-lock idle, serta instalasi aplikasi PWA dengan dukungan offline.',
    highlights: [
      'Enkripsi PIN 100.000 putaran dengan jeda proteksi salah input & log keamanan',
      'Sensor angka otomatis saat berpindah atau meminimalkan tab browser',
      'Dapat dipasang di Android, iOS, dan desktop lengkap dengan cache offline',
    ],
    addedVersion: 'v3.3.0',
    updatedDate: '2026-12-10',
  },
  {
    id: 'media-music-radio-youtube-tv',
    name: 'Pemutar Lagu, Radio, Playlist YouTube & TV Keluarga',
    group: 'keamanan_media',
    groupLabel: 'Keamanan & Media',
    summary:
      'Temani aktivitas keuangan dengan musik santai, radio siaran langsung, daftar putar tautan YouTube yang tersimpan permanen, pemutar file perangkat, serta saluran TV & film domain publik.',
    highlights: [
      'Audio terus berjalan mulus tanpa terputus saat berpindah menu',
      'Simpan tautan YouTube langsung sebagai playlist keluarga + Equalizer',
      'Mini-player melayang & pengatur waktu tidur (Sleep Timer) global',
    ],
    addedVersion: 'v3.5.0',
    updatedDate: '2026-12-13',
  },
];

/**
 * Merges static curated feature items with custom or newer changelog entries
 * so every new update recorded in changelogData or custom updates automatically appears in Menu Fitur.
 */
export function getSyncedFeatureCatalog(): {
  items: FeatureCatalogItem[];
  latestVersion: string;
  latestDate: string;
  latestSummary: string;
  recentUpdates: Array<{
    id: string;
    version: string;
    date: string;
    title: string;
    summary: string;
  }>;
} {
  const customEntries = getCustomChangelogEntries();
  const allEntries = [...customEntries, ...BUILTIN_CHANGELOG_ENTRIES];
  const latestEntry = allEntries[0];

  const existingVersions = new Set(FEATURE_CATALOG_ITEMS.map((item) => item.addedVersion));
  const autoDerivedItems: FeatureCatalogItem[] = [];

  for (const entry of allEntries) {
    const isCustom = !BUILTIN_CHANGELOG_ENTRIES.some((b) => b.id === entry.id);
    if (isCustom || !existingVersions.has(entry.version)) {
      const targetGroup: FeatureDomainGroup =
        entry.category === 'keamanan'
          ? 'keamanan_media'
          : entry.category === 'peningkatan'
            ? 'otomasi_kolaborasi'
            : 'perencanaan_kebiasaan';
      const groupLabel =
        FEATURE_GROUP_TABS.find((t) => t.id === targetGroup)?.label || 'Pembaruan';
      autoDerivedItems.push({
        id: `sync-${entry.id}`,
        name: entry.title,
        group: targetGroup,
        groupLabel,
        summary: entry.summary,
        highlights: entry.items.slice(0, 3),
        addedVersion: entry.version,
        updatedDate: entry.date,
        isNewUpdate: true,
      });
    }
  }

  return {
    items: [...autoDerivedItems, ...FEATURE_CATALOG_ITEMS],
    latestVersion: latestEntry?.version || 'v3.6.0',
    latestDate: latestEntry?.date || '2026-12-16',
    latestSummary: latestEntry?.summary || '',
    recentUpdates: allEntries.slice(0, 4).map((e) => ({
      id: e.id,
      version: e.version,
      date: e.date,
      title: e.title,
      summary: e.summary,
    })),
  };
}
