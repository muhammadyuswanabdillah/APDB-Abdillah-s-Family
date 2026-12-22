import { ActiveTab } from '../types/finance';

export interface GuideSection {
  id: string;
  order: string;
  title: string;
  summary: string;
  targetTab: ActiveTab;
  targetLabel: string;
  steps: Array<{
    title: string;
    detail: string;
  }>;
  tips: string[];
}

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'start-login',
    order: '01',
    title: 'Memulai Aplikasi & Masuk dengan Akun Google',
    summary:
      'Langkah pertama membuka aplikasi, menghubungkan akun Google, dan menyiapkan data awal keluarga.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Masuk menggunakan Google',
        detail:
          'Pada halaman awal, klik tombol "Masuk dengan Google". Pilih akun Google yang akan digunakan untuk menyimpan seluruh buku kas keluarga Anda secara terenkripsi di Firestore.',
      },
      {
        title: 'Uji coba cepat dengan Contoh Data (Opsional)',
        detail:
          'Jika baru pertama kali memakai aplikasi dan data masih kosong, klik tombol "Muat Contoh Data" di halaman Ringkasan. Sistem akan membuat contoh rekening, dompet tunai, serta transaksi bulan berjalan.',
      },
      {
        title: 'Pilih bulan laporan di bagian atas',
        detail:
          'Gunakan panah kiri dan kanan pada pemilih bulan di header atas untuk berpindah antar periode bulan.',
      },
    ],
    tips: [
      'Gunakan satu akun Google keluarga yang sama agar catatan Ayah, Ibu, dan pengeluaran Bersama terkumpul dalam satu buku kas.',
      'Jika muncul pesan "auth/unauthorized-domain" saat membuka aplikasi dari domain preview baru, lihat panduan nomor 55 untuk menambahkan domain ke Authorized domains Firebase Authentication.',
    ],
  },
  {
    id: 'header-banner',
    order: '02',
    title: 'Mengganti Nama Header, Tema & Slideshow Banner',
    summary:
      'Cara mempersonalisasi nama aplikasi pada header, memilih layout dan tema warna, serta mengatur slideshow banner beranda.',
    targetTab: 'overview',
    targetLabel: 'Lihat Banner di Ringkasan',
    steps: [
      {
        title: 'Buka pengaturan Tampilan, Header & Banner',
        detail:
          'Klik tombol "Layout & Tema" di sidebar kiri, tombol "Tampilan" di bar atas, atau klik langsung teks nama aplikasi pada header.',
      },
      {
        title: 'Ganti nama aplikasi & subjudul',
        detail:
          'Pada tab "Header & Banner", ubah kolom Nama Header / Aplikasi (misalnya "Kas Keluarga Abdillah") dan subjudul sesuai selera. Perubahan langsung tersimpan dan memperbarui judul browser.',
      },
      {
        title: 'Kelola Slideshow Banner',
        detail:
          'Aktifkan atau nonaktifkan slideshow banner, atur kecepatan putar otomatis (4, 7, atau 10 detik), edit teks slide yang ada, atau tambahkan slide baru dengan tautan gambar atau latar gradasi.',
      },
      {
        title: 'Pilih Layout & Tema Warna',
        detail:
          'Pindah ke tab "Layout & Tema" untuk memilih antara Sidebar Klasik, Atas Terpadu, atau Ringkas & Padat serta 4 tema warna termasuk Mode Malam Gelap.',
      },
    ],
    tips: [
      'Anda juga dapat menekan tombol "Atur Banner" langsung di pojok kanan bawah slideshow pada halaman Ringkasan.',
    ],
  },
  {
    id: 'funding-sources',
    order: '03',
    title: 'Mengelola Sumber Dana (Rekening, Tunai & Dompet)',
    summary:
      'Cara mendaftarkan rekening bank, uang tunai, dompet digital, dan tabungan keluarga agar saldo selalu akurat.',
    targetTab: 'sources',
    targetLabel: 'Buka Sumber Dana',
    steps: [
      {
        title: 'Buka menu Sumber Dana',
        detail:
          'Pilih menu "Sumber Dana" pada navigasi utama untuk melihat seluruh kantong keuangan keluarga beserta rincian total masuk, total keluar, dan saldo terkini.',
      },
      {
        title: 'Tambah Sumber Dana baru',
        detail:
          'Klik "+ Tambah Sumber Dana", lalu isi nama akun (misalnya "BCA Utama" atau "Dompet Tunai Rumah"), pilih jenis akun (Rekening Bank, Uang Tunai, Dompet Digital, atau Tabungan), dan masukkan Saldo Awal.',
      },
      {
        title: 'Perbarui atau rapikan daftar sumber dana',
        detail:
          'Gunakan ikon pensil untuk mengubah nama atau saldo awal jika ada penyesuaian, atau ikon tempat sampah untuk menghapus sumber dana yang tidak lagi dipakai.',
      },
    ],
    tips: [
      'Saldo saat ini dihitung otomatis dari Saldo Awal + Total Pemasukan - Total Pengeluaran yang terhubung ke sumber dana tersebut.',
    ],
  },
  {
    id: 'ledger-transactions',
    order: '04',
    title: 'Mencatat Pemasukan & Pengeluaran di Buku Kas',
    summary:
      'Panduan mencatat transaksi harian, menyaring berdasarkan pos pengeluaran, dan mencari catatan lama.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Klik tombol Catat Transaksi',
        detail:
          'Tombol utama "+ Catat Transaksi" selalu tersedia di pojok kanan atas layar dari halaman mana pun.',
      },
      {
        title: 'Pilih jenis, kategori, dan sumber dana',
        detail:
          'Pilih "Pengeluaran" atau "Pemasukan", tentukan kategori (9 pos rutin rumah tangga atau 5 kategori pemasukan), pilih sumber dana, tanggal, anggota keluarga (Ayah/Ibu/Bersama), nominal, serta keterangan singkat.',
      },
      {
        title: 'Saring dan cari di Buku Kas',
        detail:
          'Masuk ke menu "Buku Kas" untuk menyaring transaksi berdasarkan bulan terpilih, jenis transaksi, kategori, sumber dana, atau kata kunci keterangan.',
      },
      {
        title: 'Klik grafik donat untuk filter cepat',
        detail:
          'Di halaman Ringkasan, Anda dapat menyentuh potongan grafik donat atau baris kategori untuk langsung melompat ke Buku Kas yang sudah tersaring pada kategori tersebut.',
      },
    ],
    tips: [
      'Pastikan sumber dana sudah dibuat terlebih dahulu sebelum mencatat transaksi agar saldo tiap rekening terhitung tepat.',
    ],
  },
  {
    id: 'budgets',
    order: '05',
    title: 'Menetapkan Batas Anggaran Bulanan',
    summary:
      'Cara mengatur pagu belanja bulanan pada 9 pos pengeluaran keluarga agar arus kas tetap terkendali.',
    targetTab: 'budgets',
    targetLabel: 'Buka Anggaran',
    steps: [
      {
        title: 'Buka menu Anggaran',
        detail:
          'Pilih "Anggaran" untuk melihat daftar 9 kategori pengeluaran beserta total yang sudah terpakai pada bulan terpilih.',
      },
      {
        title: 'Isi batas anggaran tiap pos',
        detail:
          'Masukkan nominal batas bulanan pada kolom kategori (misalnya Rp 2.500.000 untuk Keperluan Rumah Tangga), lalu klik "Simpan".',
      },
      {
        title: 'Pantau status warna indikator',
        detail:
          'Indikator hijau menandakan pengeluaran aman, kuning berarti mendekati batas (>=85%), dan merah menandakan pengeluaran sudah melewati anggaran.',
      },
    ],
    tips: [
      'Isi angka 0 lalu simpan jika Anda ingin menonaktifkan batas anggaran pada kategori tertentu.',
    ],
  },
  {
    id: 'reminders',
    order: '06',
    title: 'Mengatur Pengingat Tagihan Rutin & Notifikasi',
    summary:
      'Cara menjadwalkan tagihan bulanan seperti KPR, listrik, dan internet lengkap dengan notifikasi pengingat.',
    targetTab: 'reminders',
    targetLabel: 'Buka Pengingat',
    steps: [
      {
        title: 'Buat jadwal pengingat baru',
        detail:
          'Buka menu "Pengingat", klik "+ Tambah Pengingat" (atau "Muat Contoh Tagihan" untuk isi cepat), lalu masukkan nama tagihan, kategori, estimasi nominal, tanggal jatuh tempo (1–31), dan berapa hari sebelumnya ingin diingatkan.',
      },
      {
        title: 'Aktifkan notifikasi browser (Opsional)',
        detail:
          'Klik tombol notifikasi di halaman Pengingat untuk mengizinkan browser memunculkan pemberitahuan saat ada tagihan jatuh tempo atau terlambat.',
      },
      {
        title: 'Bayar tagihan dalam satu klik',
        detail:
          'Saat tagihan sudah dibayar, klik tombol "Bayar Sekarang" pada kartu tagihan. Formulir transaksi akan terisi otomatis dan status tagihan langsung berubah menjadi Lunas Bulan Ini.',
      },
    ],
    tips: [
      'Ikon lonceng di header atas selalu menampilkan jumlah peringatan aktif termasuk tagihan mendesak dan anggaran yang melebihi batas.',
    ],
  },
  {
    id: 'google-sheets',
    order: '07',
    title: 'Sinkronisasi Laporan ke Google Sheets',
    summary:
      'Panduan mengekspor seluruh ringkasan keuangan, buku kas, sumber dana, dan anggaran ke spreadsheet Google Drive Anda.',
    targetTab: 'sheets',
    targetLabel: 'Buka Google Sheets',
    steps: [
      {
        title: 'Hubungkan akses Google Sheets',
        detail:
          'Buka menu "Google Sheets" dan klik "Hubungkan Google Sheets" untuk memberikan izin baca/tulis spreadsheet pada sesi ini.',
      },
      {
        title: 'Buat spreadsheet baru atau tautkan file lama',
        detail:
          'Pilih "Buat & Ekspor Laporan" untuk membuat file baru otomatis berisi 4 tab (Ringkasan, Buku Kas, Sumber Dana, Anggaran), atau tempel URL Google Sheets yang sudah Anda miliki.',
      },
      {
        title: 'Sinkronkan & pratinjau isi sheet',
        detail:
          'Setiap kali ada pembaruan transaksi, klik "Sinkronkan Laporan Sekarang" lalu konfirmasi. Anda dapat memeriksa isi tiap tab langsung di bagian Pratinjau Isi Sheet.',
      },
    ],
    tips: [
      'Melepas tautan di aplikasi ("Putuskan") tidak akan menghapus file spreadsheet asli yang ada di Google Drive Anda.',
    ],
  },
  {
    id: 'media-player',
    order: '08',
    title: 'Menggunakan Pemutar Musik, Radio & YouTube',
    summary:
      'Cara memutar audio relaksasi, lagu lokal, siaran radio online, maupun video YouTube sambil tetap mencatat keuangan.',
    targetTab: 'media',
    targetLabel: 'Buka Pemutar Media',
    steps: [
      {
        title: 'Pilih jenis media di menu Media',
        detail:
          'Buka menu "Media" lalu pilih tab Musik, Radio, atau YouTube sesuai kebutuhan keluarga.',
      },
      {
        title: 'Putar Musik atau unggah lagu sendiri',
        detail:
          'Putar salah satu dari 4 musik ambient bawaan yang bekerja tanpa internet, atau tambahkan file MP3/WAV dari perangkat serta URL audio ke daftar putar pribadi.',
      },
      {
        title: 'Dengarkan Radio Streaming & tambah stasiun',
        detail:
          'Pilih stasiun radio yang tersedia atau tambahkan URL stream radio favorit keluarga. Musik dan radio tetap berputar melalui mini-player meski Anda berpindah ke tab Ringkasan atau Buku Kas.',
      },
      {
        title: 'Tonton video YouTube langsung di aplikasi',
        detail:
          'Pada tab YouTube, tempelkan tautan video YouTube atau ID video (contoh: youtube.com/watch?v=...) untuk langsung memutar dan menyimpannya ke daftar putar.',
      },
    ],
    tips: [
      'Gunakan penggeser volume di bagian atas pemutar media atau tombol jeda pada mini-player mengambang untuk kontrol cepat.',
    ],
  },
  {
    id: 'changelog',
    order: '09',
    title: 'Memantau Riwayat Pembaruan di Log Update',
    summary:
      'Cara menelusuri catatan versi sejak awal aplikasi dibuat menggunakan fitur pencarian, filter kategori, dan pagination.',
    targetTab: 'changelog',
    targetLabel: 'Buka Log Update',
    steps: [
      {
        title: 'Buka menu Log Update',
        detail:
          'Pilih "Log Update" untuk melihat daftar kronologis pembaruan aplikasi lengkap dengan nomor versi, tanggal rilis, dan rincian perubahan.',
      },
      {
        title: 'Gunakan pencarian & filter kategori',
        detail:
          'Ketik kata kunci (misalnya "Google Sheets", "2026", atau "v1.5") pada kolom pencarian, atau pilih kategori Fitur Baru, Peningkatan, Keamanan, dan Perbaikan.',
      },
      {
        title: 'Navigasi halaman & catat update kustom',
        detail:
          'Gunakan kontrol pagination di bagian bawah untuk berpindah halaman, ubah jumlah tampilan (5 atau 10 per halaman), atau klik "+ Catat Update" untuk menambah catatan rilis keluarga Anda sendiri.',
      },
    ],
    tips: [
      'Semua perubahan fitur sejak versi pertama v1.0.0 terdokumentasi urut dari yang terbaru hingga awal pembuatan aplikasi.',
    ],
  },
  {
    id: 'ai-receipt-scan',
    order: '10',
    title: 'Scan Struk Belanja & Screenshot Marketplace (AI)',
    summary:
      'Cara mencatat pengeluaran atau pemasukan lebih cepat dengan memindai foto struk kasir atau tangkapan layar checkout Shopee, Tokopedia, TikTok Shop, dan transfer bank.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Buka formulir Catat Transaksi',
        detail:
          'Klik tombol "+ Catat Transaksi" di pojok kanan atas atau dari halaman Buku Kas.',
      },
      {
        title: 'Unggah foto struk atau screenshot checkout',
        detail:
          'Pada kotak "Scan Struk / Screenshot Belanja (AI)" di bagian atas formulir, pilih foto struk belanja atau screenshot pesanan marketplace dari galeri HP/komputer Anda.',
      },
      {
        title: 'Periksa hasil pengisian otomatis & simpan',
        detail:
          'Sistem AI akan mengisi Jenis Transaksi, Kategori, Nominal, Tanggal, dan Keterangan toko secara otomatis. Pastikan nominal dan sumber dana sudah sesuai lalu klik "Simpan Transaksi".',
      },
    ],
    tips: [
      'Gunakan gambar yang terang dan menampilkan total pembayaran agar pembacaan nominal oleh AI lebih akurat.',
    ],
  },
  {
    id: 'csv-marketplace-import',
    order: '11',
    title: 'Impor CSV Belanja Marketplace & Mutasi Bank',
    summary:
      'Cara mengimpor puluhan hingga ratusan riwayat pesanan Shopee/Tokopedia/TikTok Shop atau mutasi rekening bank sekaligus melalui file CSV.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas & Impor',
    steps: [
      {
        title: 'Unduh file CSV dari marketplace atau e-banking',
        detail:
          'Ekspor riwayat pesanan/penjualan dari Shopee Seller, Tokopedia, TikTok Shop, atau unduh mutasi rekening (.csv/.tsv) dari layanan perbankan Anda.',
      },
      {
        title: 'Buka modal Impor CSV / Marketplace',
        detail:
          'Masuk ke menu "Buku Kas", lalu klik tombol "Impor CSV / Marketplace" di sebelah tombol Unduh CSV.',
      },
      {
        title: 'Sesuaikan pemetaan kolom & pratinjau',
        detail:
          'Pilih file CSV, tentukan jenis laporan (Deteksi Otomatis, Belanja Marketplace, atau Pencairan Toko), pilih Sumber Dana tujuan, periksa baris yang dicentang pada tabel pratinjau, lalu klik "Impor Transaksi".',
      },
    ],
    tips: [
      'Anda dapat mengubah kategori per baris langsung di tabel pratinjau sebelum data masuk ke Buku Kas.',
    ],
  },
  {
    id: 'savings-goals',
    order: '12',
    title: 'Merencanakan Target Tabungan Keluarga',
    summary:
      'Cara menetapkan target Dana Darurat, Pendidikan Anak, Liburan, atau Qurban lengkap dengan hitungan setoran bulanan otomatis.',
    targetTab: 'goals',
    targetLabel: 'Buka Target Tabungan',
    steps: [
      {
        title: 'Tambah target baru',
        detail:
          'Buka menu "Target Tabungan", klik "+ Tambah Target", lalu isi nama target, kategori, target nominal, dan bulan target tercapai.',
      },
      {
        title: 'Pilih mode pelacakan saldo',
        detail:
          'Anda bisa memilih "Catat Manual" untuk menambah progres setoran secara berkala, atau menautkan target ke salah satu Sumber Dana (misalnya rekening tabungan khusus) agar progres mengikuti saldo rekening secara otomatis.',
      },
      {
        title: 'Pantau saran sisihan bulanan',
        detail:
          'Jika bulan target diisi, aplikasi menghitung otomatis berapa Rupiah yang perlu disisihkan tiap bulan hingga target tercapai.',
      },
    ],
    tips: [
      'Memisahkan rekening khusus tabungan pada menu Sumber Dana memudahkan pelacakan target otomatis.',
    ],
  },
  {
    id: 'trends-pdf-report',
    order: '13',
    title: 'Melihat Grafik Tren 6–12 Bulan & Cetak PDF',
    summary:
      'Cara membandingkan kesehatan arus kas keluarga lintas bulan dan menyimpan laporan resmi dalam format PDF.',
    targetTab: 'reports',
    targetLabel: 'Buka Tren & PDF',
    steps: [
      {
        title: 'Pilih rentang 6 atau 12 bulan',
        detail:
          'Masuk ke menu "Tren & PDF", lalu pilih tombol "6 Bulan" atau "12 Bulan" untuk melihat perbandingan pemasukan dan pengeluaran per bulan.',
      },
      {
        title: 'Evaluasi rasio tabungan & pos terbesar',
        detail:
          'Periksa Rasio Tabungan di kartu KPI atas, tabel selisih bersih bulanan, serta daftar kategori pengeluaran terbesar selama periode tersebut.',
      },
      {
        title: 'Cetak atau Simpan sebagai PDF',
        detail:
          'Klik tombol "Cetak / Simpan PDF", lalu pilih "Save as PDF" pada dialog cetak browser untuk menyimpan dokumen laporan keuangan keluarga yang bersih.',
      },
    ],
    tips: [
      'Gunakan pemilih bulan di header atas jika ingin menggeser bulan akhir periode laporan.',
    ],
  },
  {
    id: 'family-multi-account',
    order: '14',
    title: 'Kelola Anggota Pencatat & Sinkronisasi Multi-Akun',
    summary:
      'Cara menambah nama anggota keluarga baru pada pilihan pencatat transaksi serta memindahkan/berbagi buku kas antar akun Google.',
    targetTab: 'collab',
    targetLabel: 'Buka Keluarga & Akun',
    steps: [
      {
        title: 'Tambah anggota keluarga kustom',
        detail:
          'Buka menu "Keluarga & Akun", masukkan nama anggota (misalnya "Kakak", "Adik", atau "Nenek") beserta perannya. Nama tersebut otomatis tersedia di dropdown pencatat transaksi.',
      },
      {
        title: 'Ekspor & Impor Paket Keluarga (.JSON)',
        detail:
          'Klik "Ekspor Paket Keluarga" untuk mengunduh seluruh sumber dana, transaksi, anggaran, pengingat, dan target tabungan ke satu file .json, lalu impor di akun Google pasangan atau perangkat cadangan.',
      },
      {
        title: 'Sinkronisasi real-time satu akun keluarga',
        detail:
          'Untuk pencatatan bersama yang langsung muncul seketika di dua ponsel tanpa ekspor manual, gunakan satu akun Google keluarga bersama di kedua perangkat.',
      },
    ],
    tips: [
      'Lakukan Ekspor Paket Keluarga secara berkala sebagai cadangan offline yang aman di penyimpanan pribadi Anda.',
    ],
  },
  {
    id: 'internal-transfer',
    order: '15',
    title: 'Transfer Saldo Antar Sumber Dana (Mutasi Internal)',
    summary:
      'Cara memindahkan saldo antar rekening, dompet tunai, atau e-wallet (misal tarik tunai ATM atau top-up e-wallet) tanpa merusak total laporan pengeluaran bulanan.',
    targetTab: 'sources',
    targetLabel: 'Buka Sumber Dana',
    steps: [
      {
        title: 'Klik tombol Transfer Saldo',
        detail:
          'Buka menu "Sumber Dana" (atau kartu Sumber Dana di Ringkasan) lalu klik "Transfer Saldo". Pastikan minimal terdapat 2 sumber dana terdaftar.',
      },
      {
        title: 'Pilih rekening asal, tujuan, dan nominal',
        detail:
          'Tentukan Sumber Asal (mis. BCA Utama), Sumber Tujuan (mis. Dompet Tunai / GoPay), nominal transfer, tanggal, dan catatan singkat.',
      },
      {
        title: 'Simpan mutasi & cek saldo otomatis',
        detail:
          'Saldo sumber asal langsung berkurang dan saldo tujuan langsung bertambah, sedangkan total pemasukan/pengeluaran bulanan tetap akurat.',
      },
    ],
    tips: [
      'Gunakan fitur ini setiap kali tarik tunai ATM, setor tunai, atau isi saldo e-wallet agar pencatatan tidak terhitung dobel.',
    ],
  },
  {
    id: 'ai-insights-qa',
    order: '16',
    title: 'Analisis & Tanya-Jawab Keuangan Keluarga (AI)',
    summary:
      'Cara mendapatkan evaluasi arus kas bulanan, peringatan lonjakan kategori, serta jawaban interaktif atas kondisi keuangan keluarga.',
    targetTab: 'reports',
    targetLabel: 'Buka Tren & PDF',
    steps: [
      {
        title: 'Buka menu Tren & PDF',
        detail:
          'Masuk ke menu "Tren & PDF" lalu gulir ke bagian "Asisten Analisis Keuangan Keluarga (AI)".',
      },
      {
        title: 'Pilih pertanyaan cepat atau tulis pertanyaan sendiri',
        detail:
          'Klik salah satu tombol saran (misalnya "Evaluasi bulan ini", "Pos paling boros", atau "Strategi tambah tabungan"), atau ketik pertanyaan spesifik Anda lalu klik kirim.',
      },
      {
        title: 'Ikuti sorotan & rekomendasi praktis',
        detail:
          'AI membaca ringkasan kas, anggaran, dan target tabungan keluarga Anda untuk menyajikan poin evaluasi singkat beserta 3 langkah aksi.',
      },
    ],
    tips: [
      'Bagian asisten AI otomatis disembunyikan saat Anda mencetak atau menyimpan PDF laporan resmi.',
    ],
  },
  {
    id: 'smart-quick-input',
    order: '17',
    title: 'Catat Cepat 1 Kalimat di Formulir Transaksi',
    summary:
      'Cara mencatat pemasukan atau pengeluaran cukup dengan mengetik satu kalimat santai dalam bahasa sehari-hari.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Buka formulir Catat Transaksi',
        detail:
          'Klik tombol "+ Catat Transaksi" di pojok kanan atas layar.',
      },
      {
        title: 'Ketik kalimat transaksi pada kotak Catat Cepat AI',
        detail:
          'Tulis kalimat seperti "Beli token listrik 200rb pakai BCA oleh Ibu" atau "Terima gaji 8jt ke Mandiri", lalu klik "Isi Form" atau tekan Enter.',
      },
      {
        title: 'Periksa pengisian otomatis lalu simpan',
        detail:
          'Jenis transaksi, nominal, kategori, sumber dana, anggota keluarga, dan deskripsi akan terisi otomatis. Periksa sekilas lalu klik "Simpan Transaksi".',
      },
    ],
    tips: [
      'Mendukung singkatan nominal seperti "rb", "ribu", "k", "jt", dan "juta" serta kata waktu seperti "kemarin" atau "hari ini".',
    ],
  },
  {
    id: 'shopping-wishlist',
    order: '18',
    title: 'Daftar Belanja & Wishlist Keluarga',
    summary:
      'Cara mencatat rencana belanja rutin, kebutuhan mendesak, dan barang impian keluarga agar pengeluaran terencana dan tidak impulsif.',
    targetTab: 'shopping',
    targetLabel: 'Buka Belanja & Wishlist',
    steps: [
      {
        title: 'Tambahkan item belanja atau wishlist',
        detail:
          'Buka menu "Belanja & Wishlist", klik "+ Tambah Item", isi nama barang, kategori, perkiraan harga satuan, jumlah, dan tingkat prioritas (Penting, Bulanan, atau Wishlist).',
      },
      {
        title: 'Saring prioritas & centang saat sudah dibeli',
        detail:
          'Gunakan filter prioritas saat berbelanja untuk memfokuskan anggaran pada pos Penting dan Bulanan terlebih dahulu.',
      },
      {
        title: 'Beli & Catat ke Buku Kas dalam 1 klik',
        detail:
          'Klik "Beli & Catat" pada item yang dibeli. Formulir transaksi langsung terisi dan item otomatis ditandai selesai begitu transaksi disimpan.',
      },
    ],
    tips: [
      'Estimasi total belanja tertunda di bagian atas membantu mencegah belanja melebihi sisa kas bulan ini.',
    ],
  },
  {
    id: 'zakat-thr-planner',
    order: '19',
    title: 'Kalkulator Zakat & Perencana Alokasi THR',
    summary:
      'Cara menghitung kewajiban Zakat Penghasilan dan Zakat Mal keluarga secara tepat serta membagi porsi dana THR agar tidak cepat habis.',
    targetTab: 'zakat',
    targetLabel: 'Buka Zakat & THR',
    steps: [
      {
        title: 'Hitung Zakat Penghasilan & Zakat Mal',
        detail:
          'Buka menu "Zakat & THR", sesuaikan harga emas per gram saat ini, lalu klik "Ambil dari Buku Kas" atau isi manual penghasilan/harta simpanan untuk melihat status wajib zakat dan nominal 2,5%.',
      },
      {
        title: 'Rencanakan pembagian dana THR',
        detail:
          'Pindah ke tab "Alokasi THR", masukkan total THR yang diterima, lalu atur persentase untuk Zakat/Sedekah, Orang Tua, Mudik, Lebaran, dan Simpanan hingga totalnya 100%.',
      },
      {
        title: 'Catat penyaluran ke Buku Kas',
        detail:
          'Klik tombol "Catat ke Buku Kas" pada kotak hasil Zakat atau di tiap pos THR untuk langsung membukukan pengeluarannya.',
      },
    ],
    tips: [
      'Mengunci porsi simpanan minimal 20% di awal pembagian THR menjaga kondisi kas tetap aman setelah hari raya.',
    ],
  },
  {
    id: 'debts-receivables',
    order: '20',
    title: 'Mencatat Hutang, Cicilan & Piutang Keluarga',
    summary:
      'Cara melacak sisa cicilan atau pinjaman yang wajib dibayar serta piutang yang dipinjam pihak lain agar arus kas tetap sehat.',
    targetTab: 'debts',
    targetLabel: 'Buka Hutang & Piutang',
    steps: [
      {
        title: 'Tambah catatan hutang atau piutang',
        detail:
          'Buka menu "Hutang & Piutang", klik "+ Catat Hutang / Piutang", pilih jenisnya, lalu isi nama pihak/lembaga, keperluan, total pokok, dan tanggal jatuh tempo jika ada.',
      },
      {
        title: 'Catat pembayaran cicilan atau penerimaan pelunasan',
        detail:
          'Klik tombol "Bayar Cicilan / Pelunasan" atau "Terima Pembayaran" pada kartu catatan, masukkan nominal yang dibayar, lalu centang opsi "Sekalian catat ke Buku Kas" agar saldo rekening ikut terbarui.',
      },
    ],
    tips: [
      'Gunakan filter "Hutang Aktif" dan "Piutang Aktif" untuk memeriksa tagihan yang mendekati tenggat waktu.',
    ],
  },
  {
    id: 'assets-net-worth',
    order: '21',
    title: 'Memantau Aset Emas & Kekayaan Bersih Keluarga',
    summary:
      'Cara menggabungkan saldo kas, simpanan emas, properti, kendaraan, dan investasi dikurangi hutang menjadi satu angka Kekayaan Bersih.',
    targetTab: 'assets',
    targetLabel: 'Buka Aset & Kekayaan',
    steps: [
      {
        title: 'Perbarui acuan harga emas per gram',
        detail:
          'Pada menu "Aset & Kekayaan", masukkan harga emas per gram saat ini lalu klik "Perbarui / gram". Seluruh aset emas yang dicatat dalam gram otomatis menyesuaikan nilainya.',
      },
      {
        title: 'Daftarkan aset non-kas keluarga',
        detail:
          'Klik "+ Tambah Aset" untuk mencatat emas/logam mulia, properti, kendaraan, reksadana, atau deposito. Kekayaan Bersih di bagian atas otomatis menghitung (Kas + Aset + Piutang - Hutang).',
      },
    ],
    tips: [
      'Gunakan tombol "Hitung Zakat Mal" di banner atas untuk meninjau kewajiban zakat tahunan dari total harta bersih.',
    ],
  },
  {
    id: 'ledger-member-duplicate',
    order: '22',
    title: 'Rekap per Anggota & Duplikat Transaksi Cepat',
    summary:
      'Cara memantau pengeluaran masing-masing anggota keluarga serta menyalin transaksi berulang di Buku Kas hanya dalam satu klik.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Filter & lihat Rekap per Anggota',
        detail:
          'Di menu "Buku Kas", pilih nama anggota pada kolom filter keempat atau klik tombol "Rekap per Anggota" untuk melihat total pemasukan dan pengeluaran tiap anggota keluarga.',
      },
      {
        title: 'Duplikat transaksi dengan 1 klik',
        detail:
          'Klik ikon salin (Catat ulang) di sisi kanan baris transaksi mana saja untuk langsung membuka formulir Catat Transaksi berisi rincian serupa dengan tanggal hari ini.',
      },
    ],
    tips: [
      'Mengetuk kartu anggota di dalam panel Rekap per Anggota langsung menyaring tabel Buku Kas untuk anggota tersebut.',
    ],
  },
  {
    id: 'quick-templates-daily-limit',
    order: '23',
    title: 'Template Transaksi Cepat & Batas Belanja Harian Aman',
    summary:
      'Cara mencatat pengeluaran rutin dalam 1 klik dengan template serta membaca jatah belanja harian aman di halaman Ringkasan.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Gunakan Template Transaksi Cepat di formulir Catat Transaksi',
        detail:
          'Buka "+ Catat Transaksi", klik salah satu chip Template Cepat (misalnya Token Listrik, Isi BBM, atau Belanja Dapur) untuk mengisi jenis, kategori, nominal, dan keterangan seketika.',
      },
      {
        title: 'Simpan template kustom milik keluarga',
        detail:
          'Isi kolom transaksi yang sering berulang lalu klik "Simpan jadi Template" di bagian bawah formulir agar muncul permanen di daftar chip cepat.',
      },
      {
        title: 'Pantau Batas Belanja Harian Aman di Ringkasan',
        detail:
          'Panel proyeksi di bawah kartu KPI Ringkasan menghitung sisa kas bulan berjalan dikurangi tagihan rutin yang belum lunas lalu membaginya dengan sisa hari hingga akhir bulan.',
      },
    ],
    tips: [
      'Menjaga belanja harian di bawah angka Batas Belanja Harian Aman membantu memastikan tagihan rutin akhir bulan tetap aman terbayar.',
    ],
  },
  {
    id: 'future-simulators',
    order: '24',
    title: 'Kalkulator Simulasi Pendidikan, Dana Darurat & KPR',
    summary:
      'Cara menyusun target jangka panjang menggunakan kalkulator simulasi di menu Target Tabungan.',
    targetTab: 'goals',
    targetLabel: 'Buka Target Tabungan',
    steps: [
      {
        title: 'Buka tab Simulasi & Kalkulator',
        detail:
          'Masuk ke menu "Target Tabungan" lalu pilih tab "Simulasi & Kalkulator" di kanan atas.',
      },
      {
        title: 'Pilih kalkulator yang dibutuhkan',
        detail:
          'Hitung Dana Pendidikan Anak (memperhitungkan inflasi tahunan), Dana Darurat Ideal (6x/9x/12x pengeluaran dari rata-rata Buku Kas), atau Simulasi Cicilan/KPR (bunga Efektif vs Flat beserta rasio aman terhadap pemasukan).',
      },
      {
        title: 'Simpan hasil simulasi dalam 1 klik',
        detail:
          'Klik "Jadikan Target Tabungan" untuk membuat target otomatis, atau "Simpan ke Hutang & Piutang" pada simulasi cicilan.',
      },
    ],
    tips: [
      'Usahakan porsi cicilan KPR atau kendaraan berada di batas aman ≤ 30% dari rata-rata pemasukan bulanan keluarga.',
    ],
  },
  {
    id: 'yearly-recap-csv',
    order: '25',
    title: 'Melihat Rekap Tahunan & Mengunduh CSV Tahunan',
    summary:
      'Cara meninjau ringkasan keuangan satu tahun penuh (Januari–Desember) dan mengunduhnya sebagai file spreadsheet CSV.',
    targetTab: 'reports',
    targetLabel: 'Buka Tren & PDF',
    steps: [
      {
        title: 'Gulir ke bagian Rekap Tahunan di menu Tren & PDF',
        detail:
          'Pilih tahun yang ingin ditinjau pada pemilih tahun di kanan atas kartu "Rekap Tahunan & Ekspor CSV".',
      },
      {
        title: 'Tinjau tabel 12 bulan & 5 pos pengeluaran teratas',
        detail:
          'Lihat pemasukan, pengeluaran, selisih bersih, jumlah transaksi tiap bulan dari Januari hingga Desember, serta 5 kategori pengeluaran terbesar sepanjang tahun tersebut.',
      },
      {
        title: 'Unduh CSV Tahunan untuk Excel / Google Sheets',
        detail:
          'Klik tombol "Unduh CSV Tahunan" untuk menyimpan tabel ringkasan bulanan sekaligus seluruh rincian transaksi tahun terpilih dalam satu file .csv siap olah.',
      },
    ],
    tips: [
      'File CSV sudah menyertakan format UTF-8 BOM sehingga kolom Rupiah dan teks terbaca rapi saat langsung dibuka di Microsoft Excel.',
    ],
  },
  {
    id: 'free-tv-film-streaming',
    order: '26',
    title: 'Menonton TV & Film Gratis Langsung di Dalam Aplikasi',
    summary:
      'Cara memutar film klasik, saluran TV publik HLS (.m3u8), dan siaran YouTube Live langsung di menu Media tanpa berpindah situs, serta cara membuka portal TV resmi lainnya.',
    targetTab: 'media',
    targetLabel: 'Buka Media',
    steps: [
      {
        title: 'Buka tab TV & Film di menu Media',
        detail:
          'Masuk ke menu "Media", lalu klik tab "TV & Film". Item berlabel "Putar di Aplikasi" (seperti film klasik Internet Archive, Big Buck Bunny, dan siaran YouTube Live) langsung memutar video di pemutar internal.',
      },
      {
        title: 'Muat daftar saluran TV publik (.m3u / .m3u8)',
        detail:
          'Klik tombol "Muat TV Publik Indonesia (.m3u)", unggah file .m3u/.m3u8 milik Anda, atau tempel URL stream .m3u8 / .mp4 / archive.org di "+ Tambah Link / .m3u8" untuk memutarnya langsung di pemutar video internal.',
      },
      {
        title: 'Cari ribuan film & kartun gratis untuk diputar langsung',
        detail:
          'Gulir ke bagian "Jelajah Film & Kartun Gratis Lainnya", pilih kategori (Film Panjang, Kartun & Animasi, Komedi Klasik, Sci-Fi & Misteri, atau TV Klasik) atau ketik kata kunci, lalu klik "Putar di Aplikasi".',
      },
    ],
    tips: [
      'Menempelkan link playlist YouTube (?list=...), archive.org/details/..., atau URL .m3u8 pada formulir tambah link otomatis terdeteksi sebagai video yang bisa diputar langsung di aplikasi.',
    ],
  },
  {
    id: 'privacy-pin-lock',
    order: '27',
    title: 'Pusat Keamanan: Mode Privasi, Kunci PIN & Auto-Lock Idle',
    summary:
      'Cara menyamarkan angka saldo, mengaktifkan kunci PIN anti-tebak, mengatur kunci otomatis saat idle, dan memantau log aktivitas keamanan.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Samarkan nominal secara instan atau saat pindah tab',
        detail:
          'Klik ikon mata di bar atas untuk menyembunyikan seluruh angka Rupiah menjadi Rp ••••••. Aktifkan opsi "Sensor Saldo Saat Pindah Tab Browser" di Pusat Keamanan agar angka otomatis disamarkan saat Anda membuka tab lain.',
      },
      {
        title: 'Aktifkan Kunci PIN 4–6 digit & Idle Auto-Lock',
        detail:
          'Buka Pusat Keamanan (ikon perisai/gembok di bar atas atau menu samping), buat PIN 4–6 digit, lalu pilih durasi Kunci Otomatis Saat Idle (3, 5, 15, atau 30 menit). Salah memasukkan PIN 5 kali memicu jeda keamanan otomatis.',
      },
      {
        title: 'Periksa status Perisai & Log Aktivitas',
        detail:
          'Gunakan tab Perisai untuk melihat lapisan perlindungan yang aktif dan tab Log untuk meninjau riwayat buka kunci, penguncian otomatis, atau percobaan PIN gagal pada perangkat ini.',
      },
    ],
    tips: [
      'Gunakan tombol "Kunci Sekarang" kapan saja di Pusat Keamanan sebelum meminjamkan ponsel atau laptop kepada orang lain.',
    ],
  },
  {
    id: 'cashflow-calendar-audit',
    order: '28',
    title: 'Kalender Arus Kas & Audit Tagihan Tahunan',
    summary:
      'Cara memantau tanggal masuk-keluar uang harian dan mengevaluasi total beban langganan dalam setahun.',
    targetTab: 'reminders',
    targetLabel: 'Buka Pengingat',
    steps: [
      {
        title: 'Buka tab Kalender Arus Kas di menu Pengingat',
        detail:
          'Ketuk tanggal mana saja pada kalender 1–31 untuk melihat pemasukan, pengeluaran, serta tagihan atau cicilan yang jatuh tempo pada tanggal tersebut.',
      },
      {
        title: 'Tinjau Audit Tahunan untuk evaluasi langganan',
        detail:
          'Pilih tab "Audit Tahunan" untuk melihat total biaya seluruh pos rutin jika dikalikan 12 bulan beserta persentasenya terhadap pemasukan keluarga.',
      },
    ],
    tips: [
      'Dari rincian tanggal di Kalender Arus Kas, Anda bisa menekan "Catat Transaksi di Tanggal Ini" dengan tanggal otomatis terisi.',
    ],
  },
  {
    id: 'event-mudik-budgets',
    order: '29',
    title: 'Merencanakan Anggaran Acara, Mudik & Liburan',
    summary:
      'Cara memisahkan dana acara khusus seperti mudik Lebaran, liburan sekolah, atau renovasi rumah.',
    targetTab: 'budgets',
    targetLabel: 'Buka Anggaran',
    steps: [
      {
        title: 'Pilih tab Anggaran Acara & Mudik di menu Anggaran',
        detail:
          'Klik "Buat Rencana Acara" (atau "Muat Contoh Rencana Mudik") untuk menentukan plafon anggaran acara beserta tanggal perkiraan.',
      },
      {
        title: 'Catat rincian pos dan pindahkan ke Buku Kas',
        detail:
          'Tambahkan pos pengeluaran (misal tiket, oleh-oleh, hotel), isi realisasi, lalu tekan "Catat ke Buku Kas" agar otomatis masuk ke laporan kas keluarga.',
      },
    ],
    tips: [
      'Pos yang sudah dibayar bisa ditandai centang agar sisa dana rencana acara selalu akurat.',
    ],
  },
  {
    id: 'warranty-stnk-fx',
    order: '30',
    title: 'Pelacak Garansi/Pajak STNK & Konverter Kurs',
    summary:
      'Cara mencatat tanggal jatuh tempo pajak kendaraan, garansi barang rumah, dan menghitung kurs valuta asing.',
    targetTab: 'assets',
    targetLabel: 'Buka Aset & Kekayaan',
    steps: [
      {
        title: 'Pantau STNK, SIM & Garansi Elektronik',
        detail:
          'Di menu "Aset & Kekayaan", buka tab "Garansi & Pajak STNK" untuk mencatat tanggal berlaku dan estimasi biayanya. Klik "Perpanjang +1 Thn" setelah Anda memperpanjang pajak.',
      },
      {
        title: 'Gunakan Konverter Kurs untuk tabungan valas/umrah',
        detail:
          'Buka tab "Konverter Kurs" untuk mengonversi USD, SAR, SGD, MYR, JPY, EUR, GBP, atau AUD ke Rupiah serta memperbarui kurs pasar terkini.',
      },
    ],
    tips: [
      'Item dengan sisa masa berlaku 30 hari atau kurang otomatis ditandai kuning sebagai pengingat dini.',
    ],
  },
  {
    id: 'pwa-install-offline',
    order: '31',
    title: 'Pasang Aplikasi ke Layar Utama HP (PWA) & Mode Offline',
    summary:
      'Cara memasang Kas Keluarga seperti aplikasi native di Android, iPhone, atau laptop sehingga tetap bisa dibuka dan mencatat transaksi saat sinyal terputus.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Pasang di Android atau Laptop (Chrome / Edge)',
        detail:
          'Klik tombol "Pasang App" di bar atas, "Pasang App ke HP" di sidebar kiri, atau lewat menu "Menu → Pasang Aplikasi ke Layar Utama" di ponsel untuk memasang ikon langsung ke beranda.',
      },
      {
        title: 'Pasang di iPhone / iPad (Safari)',
        detail:
          'Buka tombol "Bagikan (Share)" di Safari lalu pilih "Tambah ke Layar Utama (Add to Home Screen)" agar Kas Keluarga berjalan penuh layar tanpa bilah browser.',
      },
      {
        title: 'Gunakan saat offline dengan sinkronisasi otomatis',
        detail:
          'Saat koneksi internet terputus, spanduk Mode Offline akan muncul. Catatan Anda tetap aman tersimpan di cache lokal dan otomatis disinkronkan ke cloud begitu internet kembali.',
      },
    ],
    tips: [
      'Aset halaman aplikasi tersimpan otomatis oleh Service Worker sehingga terbuka cepat meski jaringan lambat.',
    ],
  },
  {
    id: 'cloud-sync-all-data',
    order: '32',
    title: 'Sinkronisasi Cloud Lintas Perangkat untuk Semua Modul',
    summary:
      'Cara memastikan target tabungan, amplop sinking fund, hutang-piutang, daftar belanja, aset emas, garansi, dan harga pokok ikut tersinkron otomatis di semua HP keluarga.',
    targetTab: 'collab',
    targetLabel: 'Buka Keluarga & Akun',
    steps: [
      {
        title: 'Masuk dengan akun Google keluarga yang sama',
        detail:
          'Cukup login menggunakan akun Google yang sama di HP Ayah, Ibu, atau laptop. Seluruh modul keuangan dan pengaturan seperti harga acuan emas dan kurs valas otomatis disinkronkan melalui Firestore.',
      },
      {
        title: 'Migrasi otomatis data perangkat lama',
        detail:
          'Data yang sebelumnya tercatat di penyimpanan perangkat otomatis diunggah sekali ke akun cloud Anda saat koleksi cloud masih kosong.',
      },
    ],
    tips: [
      'Periksa menu "Keluarga & Akun" jika ingin mengekspor atau mengimpor cadangan paket lengkap keluarga dalam format .json.',
    ],
  },
  {
    id: 'health-score-sinking-fund',
    order: '33',
    title: 'Skor Kesehatan Keuangan (0–100) & Amplop Sinking Fund',
    summary:
      'Cara membaca skor kesehatan finansial keluarga dari 5 pilar utama di Ringkasan serta menyisihkan dana tahunan rutin memakai Amplop Sinking Fund.',
    targetTab: 'goals',
    targetLabel: 'Buka Target & Sinking Fund',
    steps: [
      {
        title: 'Pantau Skor Kesehatan Keuangan di halaman Ringkasan',
        detail:
          'Skor 0–100 dihitung otomatis dari 5 pilar (20 poin per pilar): Arus Kas Bulanan, Rasio Tabungan, Beban Cicilan, Kesiapan Sinking Fund, dan Kepatuhan Anggaran, lengkap dengan saran perbaikan konkret.',
      },
      {
        title: 'Kelola Amplop Sinking Fund di menu Target Tabungan',
        detail:
          'Pilih tab "Amplop Sinking Fund" untuk membuat amplop khusus pengeluaran besar tahunan seperti Pajak PBB/STNK, Qurban, Servis Kendaraan, atau Biaya Sekolah (atau muat contoh siap pakai).',
      },
      {
        title: 'Sisihkan bulanan dalam 1 klik',
        detail:
          'Klik tombol "Sisihkan" untuk menambah saldo amplop, atau "Sisihkan & Catat Kas" agar sekaligus tercatat sebagai pengeluaran sisihan di Buku Kas.',
      },
    ],
    tips: [
      'Menyiapkan Amplop Sinking Fund rutin mencegah keuangan keluarga kaget saat musim daftar ulang sekolah, mudik, atau Qurban tiba.',
    ],
  },
  {
    id: 'salary-splitter-allowances',
    order: '34',
    title: 'Pembagi Gaji Otomatis (1-Klik) & Jatah Mingguan Keluarga',
    summary:
      'Cara membagi pemasukan bulanan ke seluruh pos anggaran dengan cepat serta mengontrol batas belanja mingguan tiap anggota keluarga.',
    targetTab: 'budgets',
    targetLabel: 'Buka Anggaran',
    steps: [
      {
        title: 'Buka tab Pembagi Gaji & Jatah di menu Anggaran',
        detail:
          'Masukkan total gaji/pemasukan bulan ini (atau pakai total pemasukan dari Buku Kas), pilih template seperti "50 / 30 / 20 Seimbang" atau ubah persentase tiap kategori sesuai kebutuhan.',
      },
      {
        title: 'Terapkan ke Anggaran Bulanan dalam 1 klik',
        detail:
          'Tekan "Terapkan ke Anggaran Bulanan" untuk langsung mengisi seluruh batas anggaran bulanan pada menu Anggaran tanpa mengetik satu per satu.',
      },
      {
        title: 'Atur Jatah Mingguan per Anggota Keluarga',
        detail:
          'Tambahkan batas belanja mingguan (Senin–Minggu) untuk Ayah, Ibu, Kakak, atau Adik dan pantau progres pemakaian real-time berdasarkan transaksi minggu berjalan.',
      },
    ],
    tips: [
      'Pastikan total persentase pos tidak melebihi 100% agar selalu tersisa porsi tabungan atau cadangan bulanan.',
    ],
  },
  {
    id: 'supermarket-cart-staple-prices',
    order: '35',
    title: 'Mode Keranjang Supermarket & Catatan Harga Pokok',
    summary:
      'Cara menggunakan Mode Troli interaktif saat berbelanja agar tidak melebihi plafon dan memantau kenaikan harga kebutuhan pokok dari waktu ke waktu.',
    targetTab: 'shopping',
    targetLabel: 'Buka Belanja & Wishlist',
    steps: [
      {
        title: 'Nyalakan Mode Troli di menu Belanja & Wishlist',
        detail:
          'Aktifkan sakelar "Mode Troli", atur Plafon Belanja (misal Rp 500.000), lalu centang barang yang sudah dimasukkan ke troli sambil menyesuaikan jumlah (Qty) dan harga aktual di rak.',
      },
      {
        title: 'Checkout semua isi troli ke Buku Kas dalam 1 klik',
        detail:
          'Klik "Checkout Troli ke Buku Kas", pilih Sumber Dana serta pencatat, lalu centang "Simpan ke Catatan Harga Pokok" agar seluruh transaksi dan harga terbaru langsung tercatat.',
      },
      {
        title: 'Pantau tren harga di tab Harga Pokok',
        detail:
          'Buka sub-tab "Catatan Harga Pokok" untuk melihat riwayat harga beras, minyak, telur, atau susu beserta indikator persentase kenaikan/penurunan dibandingkan catatan sebelumnya.',
      },
    ],
    tips: [
      'Bilah plafon belanja akan otomatis berubah merah apabila total barang di troli melebihi batas belanja yang Anda tentukan.',
    ],
  },
  {
    id: 'family-live-chat',
    order: '36',
    title: 'Live Chat Keluarga Antar Akun (Obrolan Akun)',
    summary:
      'Cara membuat ruang obrolan keluarga, mengundang akun Google lain dengan kode ruang, serta membagikan rincian transaksi dan tagihan secara real-time.',
    targetTab: 'chat',
    targetLabel: 'Buka Obrolan Akun',
    steps: [
      {
        title: 'Buat ruang baru atau gabung dengan kode',
        detail:
          'Buka menu "Obrolan Akun", buat ruang keluarga baru untuk mendapatkan kode unik (misalnya FAM-8K4M2P9X), lalu bagikan kode tersebut agar akun Google anggota keluarga lain bisa masuk lewat kolom "Gabung Ruang dengan Kode".',
      },
      {
        title: 'Kirim pesan & pantau kehadiran langsung',
        detail:
          'Pesan dikirim dan diterima secara real-time antar perangkat, lengkap dengan daftar akun yang sedang online dan status saat lawan bicara sedang mengetik.',
      },
      {
        title: 'Bagikan rincian transaksi atau tagihan',
        detail:
          'Klik tombol "Bagikan Kas" di sebelah kolom ketik pesan untuk mengirim catatan pengeluaran, pemasukan, atau tagihan rutin langsung ke ruang obrolan.',
      },
    ],
    tips: [
      'Pemilik ruang dapat mengubah nama ruang atau menghapus ruang kapan saja, sedangkan anggota lain dapat keluar dari ruang kapan pun.',
    ],
  },
  {
    id: 'shared-family-ledger',
    order: '37',
    title: 'Buku Kas Bersama Real-Time Lintas Akun Google',
    summary:
      'Cara beberapa akun Google berbeda mencatat pemasukan dan pengeluaran ke dalam satu Buku Kas Bersama secara real-time.',
    targetTab: 'collab',
    targetLabel: 'Buka Keluarga & Akun',
    steps: [
      {
        title: 'Buat atau gabung ke ruang grup keluarga',
        detail:
          'Buka menu "Keluarga & Akun" atau "Obrolan Akun". Jika belum memiliki ruang, buat ruang baru lalu bagikan kode FAM-... kepada akun Google anggota keluarga lain.',
      },
      {
        title: 'Catat transaksi bersama atau salin transaksi bulan ini',
        detail:
          'Gunakan tombol "Catat ke Kas Bersama" untuk menambah catatan yang langsung tampil seketika di semua akun anggota ruang, atau klik "Salin Transaksi ... ke Bersama" untuk menyalin catatan bulan berjalan.',
      },
    ],
    tips: [
      'Pembuat catatan dapat mengubah atau menghapus catatannya sendiri, sedangkan pemilik ruang dapat membersihkan catatan di ruang tersebut.',
    ],
  },
  {
    id: 'whatsapp-telegram-hub',
    order: '38',
    title: 'Berbagi Notifikasi & Rekap ke WhatsApp & Bot Telegram',
    summary:
      'Cara mengirim pengingat tagihan jatuh tempo dan rekap keuangan bulanan ke WhatsApp pasangan dalam satu klik, atau menarik catatan dari Bot Telegram.',
    targetTab: 'collab',
    targetLabel: 'Buka Hub WhatsApp & Telegram',
    steps: [
      {
        title: 'Kirim pengingat atau rekap 1-klik ke WhatsApp',
        detail:
          'Buka Pusat Notifikasi (ikon lonceng) lalu klik "Kirim ke WhatsApp", atau masuk ke menu "Keluarga & Akun" untuk mengirim ringkasan pemasukan/pengeluaran bulanan langsung ke nomor WA tujuan.',
      },
      {
        title: 'Gunakan Bot Telegram /catat (Opsional)',
        detail:
          'Jika server sudah dikonfigurasi dengan TELEGRAM_BOT_TOKEN, isi Telegram Chat ID Anda di "Keluarga & Akun" untuk mengirim rekap atau menarik pesan "/catat ..." menjadi transaksi Buku Kas.',
      },
    ],
    tips: [
      'Simpan nomor WA pasangan dalam format 628... agar tautan "Kirim ke WhatsApp" langsung membuka obrolan tujuan tanpa perlu mencari kontak.',
    ],
  },
  {
    id: 'marketplace-text-bank-import',
    order: '39',
    title: 'Impor Mutasi Bank Indonesia, E-Wallet & Pesanan Shopee/Tokped',
    summary:
      'Cara mengimpor file CSV mutasi bank/e-wallet serta membaca rincian pesanan Shopee, Tokopedia, atau TikTok Shop lewat teks atau screenshot.',
    targetTab: 'shopping',
    targetLabel: 'Buka Belanja & Wishlist',
    steps: [
      {
        title: 'Pilih preset Bank Indonesia atau Marketplace pada Impor CSV',
        detail:
          'Di menu "Buku Kas" klik "Impor CSV / Marketplace", lalu pilih preset Mutasi Bank (BCA/Mandiri/BRI/BNI), E-Wallet, atau Shopee/Tokopedia agar kolom Debit/Kredit (DB/CR) otomatis dikenali.',
      },
      {
        title: 'Tempel teks pesanan atau scan screenshot checkout',
        detail:
          'Pindah ke tab "Tempel / Scan Pesanan Marketplace" (juga bisa diakses dari menu Belanja & Wishlist), tempel rincian email/order atau unggah screenshot checkout, lalu centang opsi auto-check Wishlist sebelum menyimpan.',
      },
    ],
    tips: [
      'Barang pada menu Belanja & Wishlist yang namanya cocok dengan rincian pesanan marketplace akan otomatis dicentang selesai.',
    ],
  },
  {
    id: 'split-bill-arisan',
    order: '40',
    title: 'Kalkulator Split Bill & Pengelola Arisan Keluarga',
    summary:
      'Cara membagi tagihan patungan makan/belanja, membuat piutang otomatis, serta mencatat iuran dan pemenang putaran arisan keluarga.',
    targetTab: 'debts',
    targetLabel: 'Buka Split Bill & Arisan',
    steps: [
      {
        title: 'Buka tab Split Bill & Arisan di menu Hutang & Piutang',
        detail:
          'Masuk ke menu "Hutang & Piutang" lalu pilih tombol "Split Bill & Arisan" di bagian atas.',
      },
      {
        title: 'Hitung Split Bill & jadikan Piutang otomatis',
        detail:
          'Masukkan total tagihan, pilih pembayar utama dan peserta, pilih bagi Rata atau Kustom, lalu klik "Kirim Tagihan ke WA" atau "Jadikan Piutang Otomatis".',
      },
      {
        title: 'Kelola putaran Arisan Keluarga',
        detail:
          'Buat grup arisan, centang peserta yang sudah bayar, tandai pemenang putaran, dan klik "Catat Setoran ke Kas" untuk membukukan iuran ke Buku Kas.',
      },
    ],
    tips: [
      'Gunakan tombol "Putaran Berikutnya" setiap periode baru untuk mereset status pembayaran tanpa menghapus daftar peserta dan riwayat pemenang.',
    ],
  },
  {
    id: 'voice-receipt-autopost-pdf',
    order: '41',
    title: 'Catat Suara, Sub-Kategori & Tag, Auto-Post Berulang & Laporan PDF/Excel',
    summary:
      'Cara mencatat transaksi memakai suara atau foto struk multi-item, mengelompokkan dengan #tag, menjadwalkan transaksi rutin otomatis, serta mencetak PDF atau Excel.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Rekam suara atau scan struk belanja di form Catat Transaksi',
        detail:
          'Gunakan tombol mikrofon "Catat Suara" untuk mendikte transaksi atau unggah foto struk panjang agar kategori, sub-kategori, dan #tag terisi otomatis.',
      },
      {
        title: 'Jadwalkan Auto-Post Berulang & Kalender Gajian',
        detail:
          'Di menu Pengingat, atur jadwal transaksi berulang agar tercatat otomatis tiap bulan pada tanggalnya serta tandai tanggal gajian rutin keluarga.',
      },
      {
        title: 'Cetak Laporan PDF Bertanda Tangan atau Ekspor Excel (.xlsx)',
        detail:
          'Klik "Laporan PDF" di Buku Kas atau Tren & PDF untuk membuat laporan cetak A4 resmi lengkap dengan tanda tangan, atau ekspor workbook Excel siap olah.',
      },
    ],
    tips: [
      'Atur kata kunci aturan impor CSV di modal Impor agar deskripsi transaksi berulang otomatis mendapat kategori dan #tag yang tepat.',
    ],
  },
  {
    id: 'cloud-sync-simple-mode',
    order: '42',
    title: 'Sinkronisasi Cloud Modul Lokal, Performa Cepat & Mode Ringkas Keluarga',
    summary:
      'Cara menjaga seluruh modul tambahan tetap aman lintas perangkat lewat sinkronisasi Firestore otomatis serta mengaktifkan tampilan sederhana untuk anggota keluarga.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Sinkronisasi otomatis saat masuk akun Google',
        detail:
          'Begitu Anda masuk dengan Google, 14 modul lokal (Transaksi Berulang, Log Kendaraan, Menu Makan, Misi Anak, Arisan, Tutup Buku, Kategori/Sub-Kategori Kustom, Tag, Template, Aturan Impor CSV, Streak Hemat, Budget Rollover, dan Pelacak Haul Zakat) akan otomatis tersinkron ke Cloud Firestore.',
      },
      {
        title: 'Aktifkan Mode Ringkas Keluarga (Simple Mode)',
        detail:
          'Buka Pengaturan Tampilan (ikon palet / "Layout & Tema"), lalu centang "Mode Ringkas Keluarga (Simple Mode)" untuk menampilkan 6 menu inti saja: Ringkasan, Buku Kas, Sumber Dana, Pengingat, Anggaran, dan Belanja.',
      },
      {
        title: 'Sambung ulang WhatsApp Web bila server restart',
        detail:
          'Jika muncul banner kuning di panel Catat 2-Arah WA Web yang menandakan sesi belum aktif setelah server tidur/restart, cukup pindai ulang QR di menu Keluarga & Akun.',
      },
    ],
    tips: [
      'Halaman berat kini dimuat bertahap (lazy-loading) sehingga aplikasi lebih ringan dibuka pertama kali lewat jaringan seluler.',
    ],
  },
  {
    id: 'csv-automatch-multicurrency',
    order: '43',
    title: 'Auto-Match Impor CSV & Pencatatan Transaksi Multi-Mata Uang',
    summary:
      'Cara mencegah pencatatan ganda transfer antar rekening saat impor mutasi bank serta mencatat pengeluaran valas otomatis ke Rupiah.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Lewati dugaan transfer internal saat impor CSV',
        detail:
          'Saat pratinjau CSV muncul di modal Impor, baris yang terdeteksi sebagai pasangan debit/kredit nominal sama atau menyebut rekening sendiri akan diberi label "Transfer Internal". Klik tombol "Lewati Transfer Internal" untuk membatalkan centang otomatis.',
      },
      {
        title: 'Periksa kecocokan Tagihan & Cicilan otomatis',
        detail:
          'Baris pengeluaran CSV yang mirip dengan Pengingat Tagihan rutin atau Hutang/Piutang aktif akan menampilkan badge khusus di bawah keterangan agar Anda mudah meninjaunya.',
      },
      {
        title: 'Catat transaksi dalam mata uang asing',
        detail:
          'Pada formulir Catat Transaksi, ubah pemilih mata uang di samping "Nominal" dari IDR ke USD, SAR, SGD, MYR, JPY, EUR, GBP, atau AUD. Nominal akan otomatis dikonversi ke Rupiah memakai kurs dari menu Aset dan ditandai #valas-*.',
      },
    ],
    tips: [
      'Perbarui nilai tukar valas terbaru di menu Aset & Kekayaan agar konversi otomatis transaksi selalu akurat.',
    ],
  },
  {
    id: 'budget-rollover-zakat-haul',
    order: '44',
    title: 'Budget Rollover & Integrasi Aset ke Zakat Mal + Pelacak Haul',
    summary:
      'Cara meneruskan sisa anggaran bulan lalu ke bulan ini serta menarik langsung data kas, emas, investasi, dan utang ke kalkulator Zakat Mal lengkap dengan hitung mundur haul.',
    targetTab: 'zakat',
    targetLabel: 'Buka Zakat & THR',
    steps: [
      {
        title: 'Aktifkan Rollover Sisa Anggaran',
        detail:
          'Di menu Anggaran → tab Anggaran Bulanan, centang "Rollover sisa [bulan lalu]". Anda juga dapat mencentang "Hitung defisit" bila ingin kelebihan belanja bulan lalu mengurangi plafon bulan ini.',
      },
      {
        title: 'Tarik otomatis Aset, Kas & Utang ke Zakat Mal',
        detail:
          'Di menu Zakat & THR, klik tombol "Tarik dari Aset, Kas & Utang". Sistem otomatis menjumlahkan saldo kas, nilai emas berdasarkan harga per gram terbaru, investasi/tabungan, lalu menguranginya dengan utang aktif.',
      },
      {
        title: 'Pantau masa Haul 354 hari Hijriyah',
        detail:
          'Pilih tanggal saat harta bersih keluarga pertama kali mencapai nisab (atau klik "Mulai Hari Ini") pada kartu Pelacak Haul. Jika sudah genap 354 hari, klik "Tandai sudah dibayar & reset haul tahun baru".',
      },
    ],
    tips: [
      'Harga emas default pada kalkulator Zakat otomatis mengikuti nilai harga emas per gram yang terakhir Anda simpan di menu Aset & Kekayaan.',
    ],
  },
  {
    id: 'reconcile-and-live-fx',
    order: '45',
    title: 'Cocokkan Saldo Nyata (Reconcile) & Kurs Valas Otomatis',
    summary:
      'Cara menyamakan saldo aplikasi dengan saldo asli di aplikasi m-banking/dompet tunai serta memperbarui kurs mata uang asing dari server.',
    targetTab: 'sources',
    targetLabel: 'Buka Sumber Dana',
    steps: [
      {
        title: 'Cocokkan saldo nyata rekening atau dompet',
        detail:
          'Di menu Sumber Dana, klik ikon timbangan pada kartu rekening untuk membuka panel "Cocokkan Saldo Nyata". Masukkan nominal saldo asli saat ini untuk melihat selisih terhadap catatan aplikasi.',
      },
      {
        title: 'Catat penyesuaian selisih 1-klik',
        detail:
          'Jika ada selisih (misalnya biaya admin bank atau uang kembalian yang terlewat), klik tombol "Catat Penyesuaian Pemasukan" atau "Catat Penyesuaian Pengeluaran" agar formulir Catat Transaksi langsung terisi otomatis.',
      },
      {
        title: 'Perbarui kurs valas otomatis 1-klik',
        detail:
          'Di menu Aset & Kekayaan, klik tombol "Perbarui Kurs Live". Server akan mengambil data 8 mata uang asing secara ter-cache (30 menit) sehingga lebih cepat dan siap dipakai pada input transaksi valas.',
      },
    ],
    tips: [
      'Lakukan pencocokan saldo seminggu sekali atau menjelang Tutup Buku Bulanan agar laporan kekayaan bersih selalu presisi.',
    ],
  },
  {
    id: 'full-backup-and-household',
    order: '46',
    title: 'Backup Penuh 1-File (.JSON) & Shared Household Multi-Akun',
    summary:
      'Cara mencadangkan seluruh data beserta 14 modul lokal ke satu file JSON dan menghubungkan beberapa akun Google keluarga lewat Shared Household Mode.',
    targetTab: 'collab',
    targetLabel: 'Buka Kolaborasi & Backup',
    steps: [
      {
        title: 'Unduh & pulihkan Arsip Penuh v2 (.json)',
        detail:
          'Di menu Kolaborasi → bagian "Backup & Restore Penuh 1-File (.JSON)", klik "Unduh Arsip Penuh (.JSON)" untuk menyimpan data inti sekaligus 14 modul lokal dalam satu file. Gunakan "Restore dari File .JSON" kapan saja (mendukung file v2 maupun v1 lama).',
      },
      {
        title: 'Buat atau gabung Shared Household (Opt-In)',
        detail:
          'Pada panel "Shared Household Workspace", buat household baru untuk memperoleh kode undangan berformat HH-XXXX. Pasangan atau anggota keluarga dapat memasukkan kode tersebut untuk bergabung ke workspace yang sama tanpa menghapus data pribadi mereka.',
      },
      {
        title: 'Atur peran admin & member',
        detail:
          'Pemilik dan admin household dapat mengubah peran anggota lain antara admin dan member langsung dari daftar anggota. Anggota non-pemilik juga dapat keluar kapan saja.',
      },
    ],
    tips: [
      'Simpan file Arsip Penuh (.JSON) di tempat aman seperti Google Drive pribadi sebelum berganti perangkat atau melakukan reset data.',
    ],
  },
  {
    id: 'family-fun-hub',
    order: '47',
    title: 'Hiburan Keluarga: Roda Putar, Mini-Game, Suara Santai & Nobar Film',
    summary:
      'Cara menikmati 6 fitur hiburan keluarga langsung di tab "Seru & Game" dalam menu Media & Hiburan untuk mengisi waktu santai bersama anak dan pasangan.',
    targetTab: 'media',
    targetLabel: 'Buka Media & Hiburan',
    steps: [
      {
        title: 'Buka tab "Seru & Game" di menu Media & Hiburan',
        detail:
          'Masuk ke menu "Media & Hiburan" lalu pilih tombol "Seru & Game" di pojok kanan bar sub-tab untuk mengakses 6 modul hiburan: Roda Putar, Mini-Game, Suara Santai, Nobar Film, Kocok Arisan, dan Tantangan.',
      },
      {
        title: 'Putar Roda Keberuntungan & Kocok Arisan',
        detail:
          'Gunakan "Roda Putar" untuk mengundi menu makan malam, tugas rumah, atau ide akhir pekan (bisa menarik opsi langsung dari Menu Dapur). Untuk arisan, buka "Kocok Arisan" lalu tekan "Tarik Peserta Arisan" agar nama peserta belum menang otomatis terisi.',
      },
      {
        title: 'Mainkan Mini-Game, Suara Santai, Nobar Film & Tantangan Hemat',
        detail:
          'Latih daya ingat dan literasi uang anak lewat "Memory Match" dan "Kuis Finansial". Atur suasana rumah dengan 6 saluran "Suara Santai" tanpa kuota streaming, simpan wishlist film keluarga di "Nobar Film", dan tandai misi harian di "Tantangan".',
      },
    ],
    tips: [
      'Seluruh rekor mini-game, daftar tontonan, dan riwayat putaran disimpan ringan di perangkat masing-masing tanpa mengubah saldo Buku Kas.',
    ],
  },
  {
    id: 'wa-web-2way-automation',
    order: '48',
    title: 'WhatsApp Web: Pindai QR, Rekap Otomatis & Catat 2-Arah',
    summary:
      'Cara menghubungkan WhatsApp pribadi lewat pindai kode QR untuk mengirim ringkasan harian/tagihan otomatis serta mencatat transaksi langsung dari chat atau foto struk.',
    targetTab: 'collab',
    targetLabel: 'Buka Keluarga & Akun',
    steps: [
      {
        title: 'Hubungkan akun lewat pindai QR di Keluarga & Akun',
        detail:
          'Buka menu "Keluarga & Akun" pada bagian WhatsApp Web, lalu klik "Hubungkan / Muat QR". Pindai kode QR memakai WhatsApp di HP (Perangkat Tertaut → Tautkan Perangkat).',
      },
      {
        title: 'Atur jadwal ringkasan harian & pengingat otomatis',
        detail:
          'Pilih nomor tujuan, aktifkan jadwal pengiriman ringkasan pengeluaran harian sesuai jam yang diinginkan, serta aktifkan pengingat tagihan jatuh tempo dan dokumen yang masa berlakunya < 30 hari.',
      },
      {
        title: 'Kirim catatan atau foto struk 2-arah ke Buku Kas',
        detail:
          'Balas ke nomor sendiri atau kirim pesan dengan format "/catat Makan siang 45rb" maupun lampiran foto struk. Buka panel draf pesan masuk WA Web untuk meninjau hasil parsing dan menyimpannya ke Buku Kas.',
      },
    ],
    tips: [
      'Bila sesi WhatsApp Web terputus karena server restart atau tidur, cukup buka kembali menu Keluarga & Akun dan pindai ulang kode QR.',
    ],
  },
  {
    id: 'streak-hemat-finance-wrapped',
    order: '49',
    title: 'Streak Hemat, No-Spend Day & Keuangan Wrapped Bulanan',
    summary:
      'Cara membangun kebiasaan bebas belanja impulsif dengan kalender 30 hari, lencana pencapaian keluarga, celengan visual, dan slide cerita akhir bulan.',
    targetTab: 'streak',
    targetLabel: 'Buka Streak Hemat',
    steps: [
      {
        title: 'Pantau kalender No-Spend Day & target harian',
        detail:
          'Masuk ke menu "Streak Hemat" untuk melihat status 30 hari terakhir, rekor streak berturut-turut, estimasi uang yang berhasil dihemat, dan 8 lencana pencapaian keluarga.',
      },
      {
        title: 'Setor ke Celengan Visual',
        detail:
          'Gunakan celengan interaktif untuk menyisihkan sisa uang harian langsung ke Target Tabungan yang ditautkan.',
      },
      {
        title: 'Buka & bagikan Keuangan Wrapped Bulanan',
        detail:
          'Klik tombol "Lihat Wrapped" untuk membuka 6 slide cerita interaktif (kategori paling sering, hari paling hemat, perbandingan arus kas, dan apresiasi tabungan). Salin teks atau kirim langsung ke WhatsApp.',
      },
    ],
    tips: [
      'Atur batas pengeluaran harian fleksibel agar hari belanja kebutuhan pokok terencana tidak memutus motivasi streak keluarga.',
    ],
  },
  {
    id: 'meal-planner-leftover-advisor',
    order: '50',
    title: 'Perencana Menu Makan 7 Hari & Asisten Sisa Bahan Kulkas',
    summary:
      'Cara menyusun jadwal sarapan/siang/malam mingguan, mengirim bahan kurang ke Daftar Belanja, serta mencari ide masakan hemat dari bahan yang tersisa di rumah.',
    targetTab: 'mealplan',
    targetLabel: 'Buka Menu & Dapur',
    steps: [
      {
        title: 'Susun jadwal makan 7 hari di menu Menu & Dapur',
        detail:
          'Pilih hari Senin–Minggu untuk mengisi menu Sarapan, Makan Siang, dan Makan Malam atau gunakan preset masakan Nusantara siap pakai.',
      },
      {
        title: 'Kirim bahan otomatis ke Daftar Belanja',
        detail:
          'Tekan tombol agregasi bahan agar seluruh kebutuhan yang belum tersedia di rumah langsung masuk ke menu "Belanja & Wishlist" sekaligus dicek terhadap sisa anggaran dapur.',
      },
      {
        title: 'Gunakan Asisten Sisa Bahan Kulkas',
        detail:
          'Ketik bahan yang masih tersisa (misalnya telur, tahu, kol, wortel) pada panel Asisten Sisa Bahan untuk mendapat rekomendasi resep hemat, estimasi penghematan dibanding beli di luar, dan tombol pasang ke jadwal 7 hari.',
      },
    ],
    tips: [
      'Anda dapat menyalakan pemutar musik atau radio pagi yang tersedia di halaman Menu & Dapur sambil merencanakan belanja mingguan.',
    ],
  },
  {
    id: 'document-vault-expiry',
    order: '51',
    title: 'Brankas Arsip Dokumen & Pengingat Kedaluwarsa',
    summary:
      'Cara mencatat arsip penting keluarga (KTP, KK, Paspor, SIM, BPJS, STNK, Ijazah) lengkap dengan pengingat otomatis sebelum masa berlaku habis.',
    targetTab: 'documents',
    targetLabel: 'Buka Arsip Dokumen',
    steps: [
      {
        title: 'Tambahkan catatan dokumen baru',
        detail:
          'Masuk ke menu "Arsip Dokumen", pilih pemilik dokumen (anggota keluarga), jenis dokumen, nomor referensi, tanggal kedaluwarsa, serta lampiran bila diperlukan.',
      },
      {
        title: 'Pantau status masa berlaku < 30 hari',
        detail:
          'Dokumen yang akan berakhir dalam kurang dari 30 hari atau sudah kedaluwarsa otomatis diberi penanda peringatan dan muncul di Pusat Notifikasi aplikasi serta browser.',
      },
      {
        title: 'Kirim pengingat ke WhatsApp',
        detail:
          'Gunakan tombol kirim peringatan pada kartu dokumen atau aktifkan pengingat otomatis di WhatsApp Web agar perpanjangan SIM/STNK/Paspor tidak terlewat.',
      },
    ],
    tips: [
      'Hindari mengunggah file berukuran sangat besar; cukup simpan foto terkompresi atau ringkasan referensi penting yang mudah dicari saat dibutuhkan.',
    ],
  },
  {
    id: 'merchant-analytics-vehicle-log',
    order: '52',
    title: 'Analitik Toko/Merchant Favorit & Log Kendaraan Keluarga',
    summary:
      'Cara melihat peringkat toko tempat keluarga paling sering berbelanja di Laporan serta melacak efisiensi BBM (km/L) dan jadwal servis kendaraan di Aset.',
    targetTab: 'assets',
    targetLabel: 'Buka Aset & Kekayaan',
    steps: [
      {
        title: 'Cek peringkat toko di menu Tren & PDF',
        detail:
          'Gulir ke panel Analitik Toko/Merchant pada menu "Tren & PDF" untuk melihat grafik batang jumlah belanja, frekuensi kunjungan, rata-rata struk, serta perbandingan dengan bulan lalu.',
      },
      {
        title: 'Catat pengisian BBM & odometer di menu Aset & Kekayaan',
        detail:
          'Buka panel "Log Kendaraan Keluarga" di menu "Aset & Kekayaan". Masukkan kendaraan, kilometer odometer terkini, jumlah liter BBM, dan biaya pengisian.',
      },
      {
        title: 'Pantau efisiensi km/L & pengingat ganti oli',
        detail:
          'Sistem otomatis menghitung konsumsi BBM (km/L) serta biaya per kilometer dan memberi tahu ketika odometer mendekati jadwal ganti oli atau servis berkala.',
      },
    ],
    tips: [
      'Tuliskan nama toko atau marketplace secara konsisten di awal deskripsi transaksi (misalnya "Alfamart - ...") agar pengelompokan merchant lebih akurat.',
    ],
  },
  {
    id: 'kids-mission-itemized-split',
    order: '53',
    title: 'Papan Misi & Uang Saku Anak + Split Bill Per-Item',
    summary:
      'Cara memotivasi anak menabung lewat checklist misi harian di menu Anggaran serta menghitung patungan makan/belanja per item di Hutang & Piutang.',
    targetTab: 'budgets',
    targetLabel: 'Buka Anggaran',
    steps: [
      {
        title: 'Kelola Papan Misi & Uang Saku Anak di menu Anggaran',
        detail:
          'Tambahkan profil anak beserta daftar misi harian (ibadah, belajar, tugas rumah) dan nominal hadiahnya. Centang misi yang selesai untuk menghitung progres uang saku mingguan.',
      },
      {
        title: 'Setor hasil misi ke Target Tabungan',
        detail:
          'Tekan tombol setor pada kartu anak agar total imbalan misi langsung ditambahkan ke celengan Target Tabungan keluarga yang ditautkan.',
      },
      {
        title: 'Gunakan Split Bill Per-Item di menu Hutang & Piutang',
        detail:
          'Masukkan daftar pesanan beserta harga, centang siapa memesan item apa, lalu isi pajak, layanan, ongkir, atau diskon. Aplikasi membagi biaya tambahan secara proporsional dan siap mengirim tagihan personal via WhatsApp.',
      },
    ],
    tips: [
      'Gunakan tombol reset mingguan pada Papan Misi setiap Senin pagi agar target uang saku anak selalu segar di awal pekan.',
    ],
  },
  {
    id: 'whatif-simulator-anomaly-bulk',
    order: '54',
    title: 'Simulator Ketahanan Kas "What-If", Radar Anomali & Aksi Massal',
    summary:
      'Cara menguji skenario keuangan 12 bulan ke depan, mendeteksi lonjakan pengeluaran lebih dini, serta merapikan banyak transaksi sekaligus di Buku Kas.',
    targetTab: 'reports',
    targetLabel: 'Buka Tren & PDF',
    steps: [
      {
        title: 'Uji skenario 12 bulan di Simulator What-If',
        detail:
          'Di menu "Tren & PDF", geser kontrol perubahan pemasukan, penghematan pengeluaran, rencana cicilan baru, atau bonus/THR untuk membandingkan kurva Baseline vs Skenario.',
      },
      {
        title: 'Pantau Radar Kecepatan Anggaran & Anomali',
        detail:
          'Tinjau kategori yang pemakaiannya lebih cepat dari ritme hari berjalan serta transaksi bernilai di atas rata-rata agar anggaran tetap aman sebelum akhir bulan.',
      },
      {
        title: 'Rapikan transaksi ganda & jalankan Aksi Massal di Buku Kas',
        detail:
          'Di menu "Buku Kas", cek peringatan potensi transaksi ganda dan gunakan kotak centang untuk ubah kategori massal, ekspor baris terpilih, atau hapus massal sekaligus.',
      },
    ],
    tips: [
      'Gunakan pemilih rentang tanggal kustom (preset 7/30 hari) di Buku Kas saat melakukan evaluasi mingguan atau pengecekan mutasi rekening.',
    ],
  },
  {
    id: 'google-auth-domain-troubleshooting',
    order: '55',
    title: 'Mengatasi Error Login Google (auth/unauthorized-domain)',
    summary:
      'Langkah perbaikan jika muncul peringatan domain belum diotorisasi saat masuk menggunakan Google dari domain preview baru atau hasil impor GitHub.',
    targetTab: 'collab',
    targetLabel: 'Buka Keluarga & Akun',
    steps: [
      {
        title: 'Salin nama domain dari peringatan error',
        detail:
          'Pada banner error merah di bawah header halaman masuk, klik tombol "Salin Domain" untuk menyalin hostname aktif (misalnya *.run.app) yang sedang dibuka browser.',
      },
      {
        title: 'Tambahkan ke Authorized domains di Firebase Console',
        detail:
          'Jika Anda pemilik proyek Firebase yang terhubung di firebase-applet-config.json, buka Firebase Console → Authentication → Settings → Authorized domains, lalu tambahkan domain preview dev dan shared aplikasi.',
      },
      {
        title: 'Segarkan cache atau tautkan proyek Firebase baru',
        detail:
          'Setelah domain ditambahkan, klik "Segarkan Cache" di banner error lalu coba masuk kembali. Jika tidak memiliki akses ke proyek Firebase lama hasil impor, buat/tautkan proyek Firebase milik Anda sendiri melalui pengaturan Firebase.',
      },
    ],
    tips: [
      'Pastikan pop-up browser diizinkan untuk situs ini karena login Google menggunakan metode signInWithPopup.',
      'Untuk layanan AI sisi server (Scan Struk, Catat Cepat, Suara, Analisis), pastikan GEMINI_API_KEY sudah diisi di pengaturan environment/Secrets sesuai daftar pada .env.example.',
    ],
  },
  {
    id: 'quick-command-duplicate-animations',
    order: '56',
    title: 'Pencarian Cepat (Ctrl+K), Catat Ulang 1-Klik & Animasi Grafik Bulan',
    summary:
      'Cara berpindah menu, mencari transaksi lintas bulan, menyalin ulang transaksi rutin dalam 1 klik, serta menikmati transisi halus saat mengganti bulan pada grafik Ringkasan.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Buka Command Palette dengan Ctrl+K / ⌘K atau tombol "Cari"',
        detail:
          'Tekan Ctrl+K (Windows/Linux) atau ⌘K (Mac), atau klik tombol "Cari" di header atas saat aplikasi tidak terkunci. Ketik kata kunci untuk melompat ke menu mana saja, menjalankan aksi cepat (Catat Pengeluaran, Catat Pemasukan, Transfer, Keuangan Wrapped, Laporan PDF), atau mencari transaksi dari bulan mana pun.',
      },
      {
        title: 'Gunakan keyboard untuk navigasi lebih cepat',
        detail:
          'Gunakan tombol panah ↑/↓ untuk memilih hasil, Enter untuk langsung membuka menu/aksi, dan Esc untuk menutup jendela pencarian.',
      },
      {
        title: 'Catat Ulang (Duplikat) transaksi dalam 1 klik',
        detail:
          'Klik ikon salin (Duplikat) pada baris transaksi terbaru di halaman Ringkasan atau pada hasil transaksi di Command Palette. Formulir catat transaksi akan terbuka otomatis dengan nominal, kategori, sumber dana, dan keterangan yang sama agar siap disimpan.',
      },
      {
        title: 'Transisi arah otomatis saat berpindah bulan',
        detail:
          'Saat berpindah bulan ke kiri atau kanan di Ringkasan, grafik donat pengeluaran, perbandingan kategori, arus kas harian/kumulatif, rincian pemasukan, dan kategori teratas bergerak halus mengikuti arah navigasi. Jika perangkat mengaktifkan mode kurangi gerakan (reduced motion), animasi otomatis disederhanakan.',
      },
    ],
    tips: [
      'Gunakan tombol duplikat untuk transaksi rutin yang nominalnya sama seperti bayar kos, parkir bulanan, atau langganan keluarga.',
      'Command Palette mencari seluruh transaksi lintas bulan sehingga Anda tidak perlu berpindah-pindah bulan hanya untuk menemukan catatan lama.',
    ],
  },
  {
    id: 'cross-device-sync-conflict-protection',
    order: '57',
    title: 'Sinkronisasi Lintas Perangkat, Cadangan Konflik & Antrean Offline',
    summary:
      'Cara kerja perlindungan data otomatis saat 14 modul lokal disinkronkan antar perangkat ke cloud, termasuk penanganan offline dan cadangan bila terjadi konflik perubahan.',
    targetTab: 'collab',
    targetLabel: 'Buka Keluarga & Akun',
    steps: [
      {
        title: 'Sinkronisasi otomatis untuk 14 modul lokal',
        detail:
          'Saat masuk dengan akun Google, perubahan pada modul lokal (seperti transaksi berulang, log kendaraan, menu makan, misi anak, arisan, tutup buku, kategori/tag kustom, template, aturan impor, streak hemat, rollover, dan haul zakat) dideteksi lewat sidik perubahan lokal (hash) agar hanya modul yang benar-benar berubah yang dikirim ke cloud.',
      },
      {
        title: 'Perlindungan data lokal lama & cadangan konflik',
        detail:
          'Data lokal lama tanpa stempel waktu tidak akan tertimpa secara diam-diam. Jika perangkat mendeteksi perubahan berbeda antara data lokal dan data cloud pada modul yang sama, versi sebelumnya disimpan otomatis sebagai cadangan konflik di penyimpanan lokal perangkat sebelum pembaruan diterapkan.',
      },
      {
        title: 'Antrean kirim ulang saat offline',
        detail:
          'Jika koneksi terputus ketika menyimpan perubahan, modul tersebut masuk ke antrean kirim ulang. Begitu perangkat kembali online atau Anda kembali membuka tab aplikasi, sinkronisasi dijalankan otomatis dan tampilan data ikut diperbarui.',
      },
    ],
    tips: [
      'Tetap lakukan Backup Arsip Penuh (.json) secara berkala dari menu Keluarga & Akun sebagai lapisan cadangan tambahan di luar sinkronisasi cloud.',
      'Perhitungan inti seperti pembagian split bill per-item, batas diskon negatif, rollover anggaran, dan simulasi pelunasan utang kini diverifikasi lewat rangkaian unit test otomatis.',
    ],
  },
  {
    id: 'native-mobile-app-navigation',
    order: '58',
    title: 'Navigasi & Tampilan Aplikasi Mobile (Bottom Bar, FAB & Bottom Sheet)',
    summary:
      'Panduan menggunakan antarmuka mobile yang dirancang untuk operasi satu tangan dengan navigasi bawah, tombol kembali otomatis, geser horizontal fitur harian, dan jendela bottom sheet.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Berpindah menu lewat navigasi bawah & tombol kembali di header',
        detail:
          'Gunakan 4 tab utama di bagian bawah layar ponsel (Ringkasan, Buku Kas, Tagihan, dan Semua) untuk berpindah halaman dengan satu tangan. Saat berada di sub-menu selain Ringkasan, ketuk panah kembali (←) di pojok kiri atas header untuk langsung pulang ke Ringkasan.',
      },
      {
        title: 'Catat transaksi cepat dengan tombol (+) di tengah',
        detail:
          'Ketuk tombol (+) berwarna utama yang menonjol di tengah navigasi bawah untuk langsung membuka formulir Catat Transaksi dalam bentuk bottom sheet dari bawah layar.',
      },
      {
        title: 'Pantau banner, saldo penuh & geser kartu kebiasaan keluarga',
        detail:
          'Banner ringkas tetap berada di posisi teratas untuk akses cepat info & sinkronisasi, diikuti kartu Total Saldo Dana layar penuh, Pemasukan/Pengeluaran, grid layanan cepat, serta deretan kartu Streak Hemat, Keuangan Wrapped, dan Menu Makan yang bisa digeser ke samping.',
      },
      {
        title: 'Gunakan bottom sheet untuk Cari Cepat, Notifikasi & Semua Layanan',
        detail:
          'Tombol ikon Cari, Privasi, dan Lonceng di header atas mobile membuka panel ringkas dari bawah layar yang nyaman dijangkau ibu jari dan sudah menyesuaikan area aman layar ponsel (safe-area).',
      },
    ],
    tips: [
      'Tambahkan aplikasi ke layar utama ponsel (Install App / Add to Home Screen) agar terbuka layar penuh layaknya aplikasi mobile native tanpa bilah alamat browser.',
      'Di layar desktop dan tablet besar, tata letak sidebar/topnav dan urutan kartu tetap tampil penuh sesuai preferensi tampilan yang dipilih.',
    ],
  },
  {
    id: 'shared-family-notes-board',
    order: '59',
    title: 'Papan Catatan Bersama di Menu Obrolan & Catatan',
    summary:
      'Cara menulis, mengelompokkan, membalas, menyalin, dan menyematkan catatan bersama antar anggota keluarga secara real-time di dalam ruang yang sama.',
    targetTab: 'chat',
    targetLabel: 'Buka Obrolan & Catatan',
    steps: [
      {
        title: 'Pilih atau gabung ruang keluarga terlebih dahulu',
        detail:
          'Buka menu "Obrolan & Catatan" (bisa juga dicari lewat Ctrl+K dengan kata kunci "catatan" atau "note"). Buat ruang baru atau masukkan kode ruang undangan dari anggota keluarga lain.',
      },
      {
        title: 'Pindah ke tab "Papan Catatan"',
        detail:
          'Di bagian atas ruang aktif, pilih tab "Papan Catatan" di samping "Obrolan". Seluruh catatan tempel tersimpan di ruang yang sama dan langsung terlihat oleh semua anggota secara real-time tanpa mengganggu alur chat.',
      },
      {
        title: 'Tulis catatan baru dengan warna & kategori',
        detail:
          'Klik tombol "Tulis Catatan" (muncul sebagai bottom sheet di ponsel). Isi judul opsional dan pesan hingga 800 karakter, pilih kategori (Penting, Belanja, Tagihan, Ide, atau Umum), lalu pilih warna kartu yang diinginkan sebelum menekan "Tempel Catatan".',
      },
      {
        title: 'Balas catatan, cari, salin & sematkan',
        detail:
          'Ketuk "Tulis balasan" atau jumlah balasan pada kartu catatan untuk berdiskusi langsung di bawah catatan tersebut. Gunakan kolom pencarian dan filter kategori di atas papan untuk menemukan catatan lama, ikon salin untuk menyalin teks, atau ikon pin untuk menyematkan catatan di perangkat ini.',
      },
    ],
    tips: [
      'Anda dapat menghapus catatan dan balasan milik sendiri; pemilik ruang juga dapat menghapus catatan atau balasan mana pun di ruang tersebut.',
      'Sematan (pin) catatan disimpan secara lokal di masing-masing perangkat sehingga setiap anggota bebas menandai prioritasnya sendiri.',
    ],
  },
  {
    id: 'interactive-app-tour',
    order: '60',
    title: 'Tur Pengenalan Aplikasi Interaktif',
    summary:
      'Cara menjalankan panduan sorotan layar (spotlight) 7 langkah untuk mengenal area penting aplikasi di komputer maupun ponsel.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Mulai tur dari Ringkasan, Panduan, atau Ctrl+K',
        detail:
          'Pengguna baru akan melihat kartu ajakan ringan di halaman Ringkasan dengan tombol "Mulai Tur". Anda juga bisa memutar ulang tur kapan saja melalui tombol "Mulai Tur Interaktif" di bagian atas menu Panduan Pakai atau lewat pencarian cepat Ctrl+K (⌘K).',
      },
      {
        title: 'Ikuti 7 langkah sorotan visual',
        detail:
          'Layar akan menyorot area utama secara berurutan: sambutan awal, banner ringkas & status cloud, kartu saldo bulanan, tombol Catat Transaksi, pencarian cepat, notifikasi/semua layanan, hingga ajakan mencoba Papan Catatan Bersama.',
      },
      {
        title: 'Gunakan tombol layar atau pintasan keyboard',
        detail:
          'Tekan Lanjut/Kembali atau gunakan panah ←/→/Enter di keyboard untuk berpindah langkah. Tekan Esc atau tombol Lewati kapan saja jika ingin langsung kembali ke aplikasi.',
      },
    ],
    tips: [
      'Di layar ponsel, kartu penjelasan otomatis berpindah ke atas atau bawah layar agar tidak menutupi tombol yang sedang disorot.',
    ],
  },
  {
    id: 'ledger-multi-filter-animations',
    order: '61',
    title: 'Filter Kategori Multi-Select, Tombol Cepat & Animasi Baris Buku Kas',
    summary:
      'Cara menyaring beberapa kategori pemasukan atau pengeluaran sekaligus menggunakan filter cepat satu ketukan maupun dropdown centang di Buku Kas.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Gunakan tombol filter kategori cepat di bagian atas',
        detail:
          'Ketuk salah satu tombol kategori di strip horizontal atas Buku Kas (geser ke samping di ponsel) untuk langsung memfilter dalam satu ketukan. Penanda panah dan angka di setiap tombol menunjukkan arah masuk/keluar serta jumlah transaksi pada rentang aktif.',
      },
      {
        title: 'Pilih beberapa kategori sekaligus lewat dropdown Multi-Select',
        detail:
          'Buka dropdown kategori di sebelah kolom pencarian untuk mencentang lebih dari satu kategori pengeluaran atau pemasukan sekaligus. Gunakan kotak pencarian di dalamnya atau tombol "Pilih Semua / Batal Semua" per kelompok.',
      },
      {
        title: 'Hapus filter atau lihat animasi transaksi baru & terhapus',
        detail:
          'Ketuk tombol "Semua Kategori" atau "Hapus (n)" untuk membersihkan pilihan kategori. Saat transaksi baru ditambahkan, barisnya muncul dengan sorotan lembut sekitar 1,5 detik; saat dihapus, baris memudar dan bergeser keluar dengan halus.',
      },
    ],
    tips: [
      'Filter kategori cepat dan dropdown multi-select selalu sinkron, sehingga kategori yang dipilih dari Ringkasan juga bisa langsung ditambah atau dikurangi dari strip atas Buku Kas.',
      'Di ponsel, dropdown multi-select terbuka sebagai bottom sheet yang nyaman dijangkau ibu jari.',
    ],
  },
  {
    id: 'shared-board-checklist-reactions-edit',
    order: '62',
    title: 'Checklist Bersama, Reaksi Emoji & Edit di Papan Catatan',
    summary:
      'Cara membuat daftar belanja atau tugas yang bisa dicentang bersama, memberi reaksi emoji cepat, serta mengedit catatan tanpa kehilangan balasan.',
    targetTab: 'chat',
    targetLabel: 'Buka Obrolan & Catatan',
    steps: [
      {
        title: 'Pilih mode "Daftar Checklist" saat menulis catatan',
        detail:
          'Di tab "Papan Catatan", klik "Tulis Catatan" lalu pilih tab "Daftar Checklist". Tulis satu butir per baris—setiap anggota ruang dapat langsung mengetuk butir untuk mencentang atau membatalkan centang secara real-time, lengkap dengan indikator progres selesai.',
      },
      {
        title: 'Kirim reaksi emoji cepat pada kartu catatan',
        detail:
          'Ketuk tombol emoji pada bagian bawah kartu catatan untuk menambahkan reaksi cepat (👍, ✅, ❤️, 🙏, 🔥). Mengetuk reaksi yang sama sekali lagi akan membatalkan pilihan Anda.',
      },
      {
        title: 'Edit catatan tanpa menghapus balasan',
        detail:
          'Penulis catatan atau pemilik ruang dapat menekan ikon edit (pensil) pada kartu untuk memperbaiki judul atau isi. Seluruh balasan, status centang checklist, dan reaksi yang sudah ada tetap terjaga, dan kartu otomatis menampilkan penanda "Diedit".',
      },
    ],
    tips: [
      'Saat menyalin catatan checklist, teks otomatis menyertakan simbol ☑ dan ☐ sehingga rapi ditempel ke WhatsApp atau aplikasi catatan lain.',
      'Seluruh pembaruan checklist, reaksi, dan edit tersinkronisasi real-time di dalam ruang keluarga yang sama tanpa pengaturan tambahan.',
    ],
  },
  {
    id: 'ledger-sort-summary-undo',
    order: '63',
    title: 'Urutkan Kolom, Ringkasan Kategori & Batalkan Hapus (Undo)',
    summary:
      'Cara mengurutkan daftar transaksi, membaca total per kategori yang sedang difilter, dan memulihkan transaksi yang tidak sengaja terhapus.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Urutkan berdasarkan Tanggal, Kategori, atau Nominal',
        detail:
          'Di layar desktop, klik judul kolom Tanggal, Kategori, atau Nominal untuk beralih antara urutan naik dan turun. Di layar ponsel, gunakan menu dropdown "Urutkan:" tepat di atas daftar kartu transaksi.',
      },
      {
        title: 'Lihat ringkasan otomatis saat memfilter kategori',
        detail:
          'Begitu satu atau beberapa kategori dipilih di Buku Kas, deretan kartu ringkasan akan muncul otomatis menampilkan total Pemasukan, total Pengeluaran, serta jumlah transaksi untuk masing-masing kategori tersebut.',
      },
      {
        title: 'Pulihkan transaksi terhapus dalam 6 detik',
        detail:
          'Saat menghapus satu transaksi, pemberitahuan gelap dengan garis waktu 6 detik akan muncul di bagian bawah layar. Tekan tombol "Batalkan" sebelum waktu habis untuk langsung mengembalikan transaksi tersebut beserta nominal, kategori, sumber dana, dan catatannya.',
      },
    ],
    tips: [
      'Fitur Undo 6 detik berlaku untuk penghapusan satu transaksi. Untuk penghapusan massal (banyak transaksi sekaligus), pastikan daftar pilihan sudah sesuai sebelum menekan konfirmasi.',
    ],
  },
  {
    id: 'low-balance-alerts',
    order: '64',
    title: 'Pengingat Saldo Menipis per Sumber Dana',
    summary:
      'Cara menetapkan batas saldo minimum untuk tiap rekening atau dompet agar aplikasi mengingatkan otomatis lewat ikon lonceng.',
    targetTab: 'sources',
    targetLabel: 'Buka Sumber Dana',
    steps: [
      {
        title: 'Buka pengaturan batas pada kartu Sumber Dana',
        detail:
          'Di menu Sumber Dana, tekan ikon lonceng pada kartu rekening atau dompet yang ingin dipantau. Panel kecil "Pengingat Saldo Menipis" akan terbuka langsung di dalam kartu tersebut.',
      },
      {
        title: 'Isi nominal minimum lalu simpan',
        detail:
          'Masukkan batas saldo aman (misalnya 500.000) lalu tekan "Simpan Batas". Untuk menonaktifkan pengingat pada rekening tersebut, tekan tombol "Matikan" atau simpan dalam keadaan kosong.',
      },
      {
        title: 'Pantau peringatan di kartu dan ikon lonceng',
        detail:
          'Saat saldo sumber dana menyentuh atau turun di bawah batas yang ditentukan (berdasarkan transaksi dan transfer antar rekening), angka saldo dan kartu menampilkan penanda peringatan serta muncul otomatis di jendela Notifikasi lengkap dengan tombol "Cek Sumber Dana".',
      },
    ],
    tips: [
      'Batas minimum saldo disimpan secara lokal di perangkat ini sehingga Anda dapat mengatur ambang pengingat sesuai kebutuhan pemantauan masing-masing.',
      'Jika saldo sampai berada di bawah Rp0, aplikasi tetap menampilkan peringatan "Saldo Minus" terpisah.',
    ],
  },
  {
    id: 'monthly-ai-summary-and-source-motion',
    order: '65',
    title: 'Ringkasan Bulanan Otomatis AI & Animasi Saldo Sumber Dana',
    summary:
      'Cara membaca, memperbarui, dan menyalin analisis teks keuangan bulanan otomatis di Ringkasan serta memahami indikator animasi saat saldo rekening berubah.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Buka halaman Ringkasan pada bulan yang memiliki transaksi',
        detail:
          'Kartu "Ringkasan Bulanan AI" tampil otomatis di bawah ringkasan kas harian. Saat pertama kali dibuka atau setelah ada perubahan transaksi, aplikasi menyusun analisis teks otomatis berisi status (Hemat, Seimbang, Perlu Waspada, atau Defisit), narasi singkat, 3 temuan utama, dan 3 saran praktis.',
      },
      {
        title: 'Salin, perbarui, atau lipat kartu analisis',
        detail:
          'Gunakan tombol ikon salin untuk menyalin teks ringkasan ke pesan/catatan, ikon putar ulang untuk meminta analisis terbaru kapan saja, atau ikon panah untuk melipat kartu agar layar tetap ringkas.',
      },
      {
        title: 'Pantau animasi perubahan pada kartu Sumber Dana Keluarga',
        detail:
          'Saat saldo rekening atau dompet berubah akibat transaksi baru, edit, hapus, atau transfer, nominal akan bergulir halus disertai kilau lembut (hijau jika bertambah, merah jika berkurang) dan indikator selisih sementara (±Rp...) tepat di bawah angka saldo.',
      },
    ],
    tips: [
      'Hasil ringkasan AI disimpan sementara (cache) per bulan di perangkat ini agar cepat dibuka tanpa meminta ulang ke server setiap kali berpindah tab.',
      'Efek animasi dan kilau otomatis mengikuti pengaturan pengurangan gerakan (reduced motion) di perangkat Anda.',
    ],
  },
];



