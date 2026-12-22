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
    id: 'monthly-ai-summary-and-source-anim-v3160',
    name: 'Ringkasan Bulanan Otomatis AI & Animasi Saldo Sumber Dana',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Analisis keuangan bulanan berbasis teks AI yang diperbarui otomatis di halaman Ringkasan, dipadukan dengan efek animasi halus setiap kali saldo rekening atau dompet berubah.',
    highlights: [
      'Label status otomatis (Hemat/Seimbang/Perlu Waspada/Defisit), narasi, 3 temuan & 3 saran praktis',
      'Cache lokal per bulan agar cepat dibuka, lengkap dengan tombol Perbarui, Salin & Lipat/Buka',
      'Animasi angka bergulir, kilau hijau/merah & lencana selisih sementara saat saldo sumber dana berubah',
    ],
    addedVersion: 'v3.16.0',
    updatedDate: '2026-12-22',
    isNewUpdate: true,
  },
  {
    id: 'shared-board-checklists-reactions-edits-v3150',
    name: 'Checklist Bersama, Reaksi Emoji & Edit Papan Catatan',
    group: 'otomasi_kolaborasi',
    groupLabel: 'Otomasi & Kolaborasi',
    summary:
      'Tingkatkan Papan Catatan keluarga dengan daftar centang kolaboratif real-time, reaksi emoji cepat, serta edit isi catatan tanpa menghilangkan balasan maupun progres centang.',
    highlights: [
      'Mode Daftar Checklist interaktif dengan bilah progres selesai & salin berformat ☑/☐',
      'Reaksi emoji cepat (👍 ✅ ❤️ 🙏 🔥) tersinkronisasi real-time antar anggota ruang',
      'Edit catatan oleh penulis/pemilik ruang tanpa merusak balasan & tetap tanpa ubah aturan Firestore',
    ],
    addedVersion: 'v3.15.0',
    updatedDate: '2026-12-22',
    isNewUpdate: true,
  },
  {
    id: 'ledger-sort-undo-low-balance-v3150',
    name: 'Urutkan Buku Kas, Ringkasan Kategori, Undo 6 Detik & Saldo Menipis',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Kontrol lebih rapi untuk transaksi dan rekening harian lewat pengurutan kolom, ringkasan total per kategori aktif, tombol Batalkan Hapus 6 detik, dan pengingat saldo menipis per sumber dana.',
    highlights: [
      'Urutkan Tanggal/Kategori/Nominal (desktop & dropdown mobile) + kartu ringkasan per kategori',
      'Toast Batalkan Hapus (Undo) 6 detik dengan pemulihan langsung ke Firestore',
      'Batas minimum saldo per Sumber Dana yang otomatis memicu peringatan di ikon lonceng',
    ],
    addedVersion: 'v3.15.0',
    updatedDate: '2026-12-22',
    isNewUpdate: true,
  },
  {
    id: 'app-tour-and-ledger-ux-v3140',
    name: 'Tur Interaktif, Multi-Select & Filter Cepat Kategori + Animasi Buku Kas',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Panduan sorotan interaktif 7 langkah untuk pengguna baru, filter banyak kategori sekaligus & tombol cepat satu ketukan di Buku Kas, serta animasi tambah/hapus baris transaksi.',
    highlights: [
      'Tur interaktif 7 langkah (desktop & mobile) dari Ringkasan, Panduan Pakai, atau Ctrl+K',
      'Multi-select kategori + strip filter cepat 1-ketukan dengan penanda masuk/keluar & jumlah transaksi',
      'Animasi masuk/keluar baris Buku Kas dengan highlight transaksi baru & dukungan reduced motion',
    ],
    addedVersion: 'v3.14.0',
    updatedDate: '2026-12-22',
    isNewUpdate: true,
  },
  {
    id: 'shared-family-notes-board-v3130',
    name: 'Papan Catatan Bersama (Shared Notes Board)',
    group: 'otomasi_kolaborasi',
    groupLabel: 'Otomasi & Kolaborasi',
    summary:
      'Papan tempel kolaboratif real-time di dalam menu Obrolan & Catatan untuk berbagi daftar belanja, pengingat, ide, dan balasan pesan antar anggota ruang keluarga.',
    highlights: [
      'Kartu catatan 6 warna lembut, 5 kategori (Penting/Belanja/Tagihan/Ide/Umum) & filter cepat',
      'Balasan real-time per catatan, pencarian isi/balasan, salin 1-klik & sematkan lokal',
      'Berbagi kode ruang keluarga yang sama tanpa perubahan aturan keamanan Firestore',
    ],
    addedVersion: 'v3.13.0',
    updatedDate: '2026-12-22',
    isNewUpdate: true,
  },
  {
    id: 'native-mobile-experience-v3120',
    name: 'Tampilan & Navigasi Rasa Aplikasi Mobile Native',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Pengalaman layar ponsel satu tangan dengan navigasi bawah frosted, tombol Catat FAB di tengah, header kembali otomatis, banner atas ringkas, kartu saldo penuh, dan bottom sheet.',
    highlights: [
      'Bottom bar transparan dengan penanda pil aktif, FAB (+) tengah & dukungan safe-area',
      'Banner ringkas tetap di atas diikuti kartu Total Saldo Dana layar penuh & snap carousel',
      'Bottom sheet mobile untuk Cari Cepat, Catat Transaksi, Notifikasi & Semua Layanan',
    ],
    addedVersion: 'v3.12.0',
    updatedDate: '2026-12-22',
    isNewUpdate: true,
  },
  {
    id: 'quick-command-palette-v3110',
    name: 'Command Palette (Ctrl+K) & Catat Ulang 1-Klik',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Pencarian global dan navigasi cepat via Ctrl+K / ⌘K untuk lompat menu, jalankan aksi cepat, cari transaksi lintas bulan, serta duplikat transaksi rutin dalam 1 klik.',
    highlights: [
      'Pintasan Ctrl+K / ⌘K atau tombol Cari di header dengan navigasi keyboard penuh',
      'Cari transaksi lintas bulan dan jalankan aksi cepat (Catat, Transfer, Wrapped, PDF)',
      'Tombol Catat Ulang (Duplikat) 1-klik di Ringkasan maupun Command Palette',
    ],
    addedVersion: 'v3.11.0',
    updatedDate: '2026-12-22',
    isNewUpdate: true,
  },
  {
    id: 'smooth-month-chart-sync-v3110',
    name: 'Transisi Grafik Pindah Bulan, Sync Tangguh & Memoization',
    group: 'otomasi_kolaborasi',
    groupLabel: 'Otomasi & Kolaborasi',
    summary:
      'Animasi transisi arah halus saat berpindah bulan di Ringkasan, sinkronisasi cloud 14 modul lokal dengan cadangan konflik & antrean offline, serta perluasan unit test.',
    highlights: [
      'Transisi arah otomatis pada 6 grafik Ringkasan & rincian kategori (dukung reduced motion)',
      'Deteksi perubahan lokal (hash), backup konflik otomatis, antrean offline & auto-sync',
      'Optimasi kalkulasi Ringkasan (useMemo) dan 9/9 unit test logika keuangan lulus',
    ],
    addedVersion: 'v3.11.0',
    updatedDate: '2026-12-22',
    isNewUpdate: true,
  },
  {
    id: 'guide-migration-auth-v3101',
    name: 'Panduan Lengkap 55 Topik, Migrasi npm & Diagnostik Login',
    group: 'keamanan_media',
    groupLabel: 'Keamanan & Media',
    summary:
      'Pembaruan dokumentasi Panduan Pengguna menyeluruh untuk seluruh modul v3.4.0–v3.10.x, normalisasi build npm/Node.js, serta panduan perbaikan error domain login Google.',
    highlights: [
      '8 bagian panduan baru: WA Web 2-Arah, Streak/Wrapped, Dapur, Brankas, Merchant/Kendaraan, Misi Anak, What-If & Auth',
      'Solusi cepat auth/unauthorized-domain & referensi konfigurasi GEMINI_API_KEY',
      'Verifikasi migrasi npm, TypeScript, Vite build, dan health check server port 3000',
    ],
    addedVersion: 'v3.10.1',
    updatedDate: '2026-12-22',
    isNewUpdate: true,
  },
  {
    id: 'family-fun-games-wheel-raffle',
    name: 'Roda Putar, Mini-Game & Kocok Arisan Keluarga',
    group: 'keamanan_media',
    groupLabel: 'Keamanan & Media',
    summary:
      'Hiburan interaktif keluarga di tab Seru & Game: roda keberuntungan SVG, Memory Match, kuis finansial anak dengan rekor lokal, serta mesin kocok arisan beranimasi.',
    highlights: [
      'Roda putar 2–12 opsi dengan tarik otomatis dari jadwal Menu Dapur',
      'Memory Match 4×4 & Kuis Finansial Anak 8 soal dengan penjelasan dan skor terbaik',
      'Kocok undian bergulir terhubung ke daftar peserta Arisan yang belum menang',
    ],
    addedVersion: 'v3.10.0',
    updatedDate: '2026-12-22',
    isNewUpdate: true,
  },
  {
    id: 'family-fun-ambient-movie-challenge',
    name: 'Suara Santai, Nobar Film & Kartu Tantangan Hemat',
    group: 'keamanan_media',
    groupLabel: 'Keamanan & Media',
    summary:
      'Lengkapi waktu santai di rumah dengan mixer suara relaksasi offline (Web Audio API), pencatat & pengacak tontonan keluarga, serta quote & tantangan hemat harian.',
    highlights: [
      '6 saluran suara latar tanpa kuota streaming + 3 preset suasana instan',
      'Wishlist Nobar Film dengan filter mood, rating bintang, dan pengacak malam ini',
      'Quote keuangan harian siap salin & misi hemat ringan dengan penghitung selesai',
    ],
    addedVersion: 'v3.10.0',
    updatedDate: '2026-12-22',
    isNewUpdate: true,
  },
  {
    id: 'reconcile-balance-live-fx',
    name: 'Cocokkan Saldo Nyata & Kurs Valas Ter-cache Server',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Samakan saldo tercatat aplikasi dengan saldo riil rekening/dompet beserta penyesuaian 1-klik, dan perbarui kurs 8 mata uang asing lewat endpoint server ter-cache 30 menit.',
    highlights: [
      'Hitung selisih saldo otomatis per kartu rekening di menu Sumber Dana',
      'Tombol 1-klik buka Catat Transaksi penyesuaian pemasukan/pengeluaran',
      'Pengambilan kurs live melalui /api/fx-rates terautentikasi & rate-limited',
    ],
    addedVersion: 'v3.9.0',
    updatedDate: '2026-12-22',
  },
  {
    id: 'full-backup-v2-archive',
    name: 'Backup & Restore Arsip Penuh v2 (1-File .JSON)',
    group: 'keamanan_media',
    groupLabel: 'Keamanan & Media',
    summary:
      'Cadangkan dan pulihkan seluruh data keuangan inti sekaligus 14 modul lokal keluarga dalam satu file .json dengan dukungan penuh file paket lama (v1).',
    highlights: [
      'Menyimpan transaksi, rekening, anggaran, tabungan, utang, aset & 14 modul lokal',
      'Validasi ukuran dan skema otomatis sebelum memulihkan data ke perangkat & cloud',
      'Kompatibel mundur dengan ekspor paket keluarga versi sebelumnya (v1)',
    ],
    addedVersion: 'v3.9.0',
    updatedDate: '2026-12-22',
  },
  {
    id: 'shared-household-workspace',
    name: 'Shared Household Workspace (Multi-Akun Opt-In)',
    group: 'otomasi_kolaborasi',
    groupLabel: 'Otomasi & Kolaborasi',
    summary:
      'Hubungkan beberapa akun Google anggota keluarga ke satu identitas rumah tangga melalui kode undangan HH-XXXX dengan manajemen peran admin dan member yang aman.',
    highlights: [
      'Bersifat opt-in sehingga data pribadi lama setiap akun tetap aman utuh',
      'Gabung cepat via kode undangan tanpa membuka akses baca ke non-anggota',
      'Atur peran admin/member dan dukung keluar mandiri atau hapus oleh pemilik',
    ],
    addedVersion: 'v3.9.0',
    updatedDate: '2026-12-22',
  },
  {
    id: 'cloud-sync-local-modules',
    name: 'Sinkronisasi Cloud Otomatis Modul Lokal',
    group: 'otomasi_kolaborasi',
    groupLabel: 'Otomasi & Kolaborasi',
    summary:
      'Cadangkan dan sinkronkan 14 modul lokal keluarga (Transaksi Berulang, Log Kendaraan, Menu Makan, Misi Anak, Arisan, Tutup Buku, Kategori/Tag Kustom, Template, Aturan Impor, Streak Hemat, Rollover & Haul Zakat) langsung ke Cloud Firestore.',
    highlights: [
      'Hydrate otomatis saat login Google dengan aturan konflik berbasis timestamp terbaru',
      'Pengiriman perubahan otomatis di latar belakang (debounced) hemat kuota',
      'Aturan keamanan Firestore terisolasi ketat per akun pemilik',
    ],
    addedVersion: 'v3.8.0',
    updatedDate: '2026-12-22',
  },
  {
    id: 'csv-automatch-multicurrency',
    name: 'Auto-Match Impor CSV & Transaksi Multi-Mata Uang',
    group: 'keuangan_harian',
    groupLabel: 'Keuangan Harian',
    summary:
      'Cegah pencatatan dobel transfer internal serta kenali pembayaran tagihan dan cicilan otomatis saat impor mutasi CSV, plus input transaksi langsung dalam mata uang asing.',
    highlights: [
      'Deteksi pasangan debit/kredit & nama rekening sendiri dengan tombol lewati 1-klik',
      'Badge kecocokan otomatis terhadap Pengingat Tagihan dan Hutang/Piutang aktif',
      'Konversi otomatis valas (USD, SAR, SGD, MYR, JPY, EUR, GBP, AUD) ke Rupiah',
    ],
    addedVersion: 'v3.8.0',
    updatedDate: '2026-12-22',
  },
  {
    id: 'budget-rollover-zakat-haul',
    name: 'Budget Rollover, Zakat Mal Terintegrasi & Pelacak Haul',
    group: 'perencanaan_kebiasaan',
    groupLabel: 'Rencana & Kebiasaan',
    summary:
      'Teruskan sisa anggaran bulan lalu ke bulan berikutnya, tarik langsung saldo kas, emas, investasi, & utang ke Zakat Mal, serta pantau hitung mundur Haul 354 hari Hijriyah.',
    highlights: [
      'Carry-over surplus anggaran per kategori dengan opsi hitung defisit',
      'Tarik data Aset, harga emas terbaru, Kas, dan Utang aktif ke Zakat Mal dalam 1 klik',
      'Progres visual masa Haul 1 tahun Hijriyah beserta reset tahun baru',
    ],
    addedVersion: 'v3.8.0',
    updatedDate: '2026-12-22',
  },
  {
    id: 'simple-mode-perf-wa-guide',
    name: 'Mode Ringkas Keluarga, Lazy-Loading & Panduan Reconnect WA',
    group: 'keamanan_media',
    groupLabel: 'Keamanan & Media',
    summary:
      'Sederhanakan navigasi hanya ke 6 menu inti untuk anggota keluarga baru, percepat loading awal dengan lazy-loading 14 halaman, serta tampilkan panduan scan ulang QR WA Web yang jelas.',
    highlights: [
      'Sakelar Simple Mode instan di Pengaturan Tampilan',
      'Pemisahan bundle otomatis (React.lazy) agar lebih ringan di perangkat seluler',
      'Banner status koneksi & panduan scan ulang QR bila sesi WA Web terputus',
    ],
    addedVersion: 'v3.8.0',
    updatedDate: '2026-12-22',
  },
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
    latestVersion: latestEntry?.version || 'v3.16.0',
    latestDate: latestEntry?.date || '2026-12-22',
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
