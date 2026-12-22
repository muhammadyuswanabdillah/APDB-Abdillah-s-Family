import { ChangelogEntry } from '../types/finance';

export const BUILTIN_CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    id: 'v3.16.0',
    version: 'v3.16.0',
    date: '2026-12-22',
    title: 'Ringkasan Bulanan Otomatis AI & Animasi Pembaruan Kartu Sumber Dana',
    category: 'fitur',
    summary:
      'Menambahkan kartu analisis keuangan bulanan bertenaga AI yang berjalan otomatis di halaman Ringkasan berdasarkan transaksi bulan berjalan, serta efek animasi halus saat saldo tiap rekening atau sumber dana mengalami perubahan.',
    items: [
      'Ringkasan Bulanan Otomatis AI: Menyusun teks analisis otomatis di halaman Ringkasan berisi label status (Hemat, Seimbang, Perlu Waspada, atau Defisit), narasi perbandingan dengan bulan lalu, 3 temuan utama, dan 3 saran praktis. Mendukung cache lokal per bulan, tombol Perbarui, Salin, dan Lipat/Buka.',
      'Pemrosesan AI Sisi Server yang Aman: Analisis dihasilkan lewat endpoint server terautentikasi yang memverifikasi sesi login, membatasi laju permintaan per akun, serta menjaga kunci API tetap berada di server.',
      'Animasi Pembaruan Saldo Sumber Dana: Setiap kali saldo rekening atau dompet berubah (dari transaksi, transfer, atau penyesuaian), nominal bergulir halus (rolling digits) disertai kilau warna lembut (hijau saat naik, merah saat turun) dan indikator selisih sementara (±Rp...). Otomatis menghormati mode kurangi gerakan (reduced motion).',
    ],
  },
  {
    id: 'v3.15.0',
    version: 'v3.15.0',
    date: '2026-12-22',
    title: 'Checklist Bersama, Reaksi & Edit Catatan, Urutkan Buku Kas, Undo Hapus 6 Detik & Pengingat Saldo Menipis',
    category: 'fitur',
    summary:
      'Memperkaya kolaborasi di Papan Catatan dengan daftar checklist interaktif, reaksi emoji cepat, serta edit catatan tanpa menghapus balasan. Di sisi pengelolaan kas, Buku Kas kini mendukung pengurutan kolom dan ringkasan per kategori, penghapusan transaksi dilengkapi tombol Batalkan (Undo) 6 detik, dan setiap Sumber Dana bisa diberi batas minimum pengingat saldo menipis.',
    items: [
      'Checklist Bersama di Papan Catatan: Beralih antara mode "Catatan Biasa" dan "Daftar Checklist" saat menulis catatan baru. Setiap anggota ruang dapat mencentang/batal centang butir secara real-time lengkap dengan bilah progres selesai serta hasil salin bertanda ☑/☐.',
      'Reaksi Emoji Cepat & Edit Catatan Tanpa Hilang Balasan: Tambahkan reaksi cepat (👍 ✅ ❤️ 🙏 🔥) pada setiap kartu catatan secara real-time. Penulis catatan (atau pemilik ruang) dapat mengedit isi catatan langsung sambil tetap menjaga seluruh balasan, centang checklist, dan reaksi yang sudah ada, lengkap dengan penanda "Diedit".',
      'Urutkan Kolom & Ringkasan Kategori di Buku Kas: Klik header Tanggal, Kategori, atau Nominal di layar desktop—atau gunakan pilihan "Urutkan" di layar ponsel—untuk mengurutkan naik/turun. Saat satu atau lebih kategori dipilih, ringkasan total masuk, keluar, dan jumlah transaksi tampil otomatis per kategori.',
      'Mode Undo (Batalkan Hapus) 6 Detik: Setelah menghapus satu transaksi di Buku Kas atau Ringkasan, pemberitahuan mengambang dengan penanda waktu 6 detik akan muncul di bagian bawah layar (aman di atas navigasi mobile) lengkap dengan tombol "Batalkan" untuk memulihkan transaksi langsung ke Firestore.',
      'Pengingat Saldo Menipis per Sumber Dana: Tekan ikon lonceng pada kartu Sumber Dana untuk menetapkan batas saldo minimum (tersimpan lokal di perangkat). Jika saldo menyentuh atau turun di bawah batas tersebut, penanda peringatan tampil di kartu dan masuk otomatis ke panel Notifikasi lonceng dengan pintasan "Cek Sumber Dana".',
    ],
  },
  {
    id: 'v3.14.0',
    version: 'v3.14.0',
    date: '2026-12-22',
    title: 'Tur Pengenalan Interaktif, Filter Kategori Multi-Select & Cepat, serta Animasi Baris Buku Kas',
    category: 'peningkatan',
    summary:
      'Mempermudah pengguna baru mengenal aplikasi lewat tur sorotan (spotlight) interaktif, mempercepat penyaringan transaksi di Buku Kas dengan multi-select kategori dan tombol filter cepat satu ketukan, serta menghadirkan animasi halus saat baris transaksi ditambahkan atau dihapus.',
    items: [
      'Tur Pengenalan Aplikasi Interaktif (7 Langkah): Panduan sorotan visual yang otomatis menyesuaikan tampilan desktop maupun ponsel, mendukung navigasi keyboard (←/→/Enter/Esc), dapat dimulai dari ajakan ringan di Ringkasan, tombol "Mulai Tur Interaktif" di Panduan Pakai, maupun pencarian cepat Ctrl+K.',
      'Filter Kategori Multi-Select di Buku Kas: Dropdown baru dengan kotak centang yang dikelompokkan (Pengeluaran & Pemasukan), pencarian nama kategori, jumlah transaksi pada rentang aktif, tombol Pilih Semua / Batal Semua per kelompok, tombol hapus per kategori aktif, serta tampilan bottom sheet di ponsel.',
      'Badge Filter Kategori Cepat 1-Ketukan: Deretan tombol kategori di bagian atas Buku Kas yang dapat digeser ke samping di ponsel, menampilkan penanda arah masuk/keluar, jumlah transaksi, serta langsung sinkron dengan filter multi-select.',
      'Animasi Transisi Baris Buku Kas: Baris transaksi baru masuk halus dengan highlight lembut selama sekitar 1,5 detik, sedangkan baris yang dihapus memudar dan bergeser keluar sementara baris lainnya merapat mulus (otomatis menghormati mode kurangi gerakan / reduced motion).',
    ],
  },
  {
    id: 'v3.13.0',
    version: 'v3.13.0',
    date: '2026-12-22',
    title: 'Papan Catatan Bersama (Shared Notes Board) di Ruang Keluarga',
    category: 'fitur',
    summary:
      'Menambahkan papan catatan tempel kolaboratif di dalam menu Obrolan & Catatan agar anggota keluarga yang tergabung dalam satu ruang dapat menulis, mengelompokkan, membalas, menyalin, dan menyematkan catatan bersama secara real-time tanpa mengubah aturan database yang sudah berjalan.',
    items: [
      'Sub-tab Obrolan & Papan Catatan: Beralih cepat antara obrolan langsung dan papan tempel catatan dalam ruang keluarga yang sama, lengkap dengan jumlah pesan/catatan dan pemisahan otomatis agar obrolan tetap rapi.',
      'Kartu Catatan Berwarna & Kategori: Buat catatan dengan judul opsional, isi hingga 800 karakter, 6 pilihan warna kartu lembut (ramah mode terang/gelap), serta 5 kategori (Penting, Belanja, Tagihan, Ide, Umum).',
      'Balasan Real-Time di Bawah Catatan: Setiap anggota ruang dapat membalas catatan secara langsung dan seluruh balasan tersinkronisasi real-time lewat ruang Firestore yang sama.',
      'Pencarian, Filter Kategori, Salin & Sematkan: Cari isi catatan atau balasan, saring per kategori, salin teks 1-klik, hapus catatan sendiri (atau pemilik ruang menghapus apa saja), serta sematkan (pin) catatan favorit secara lokal di perangkat.',
      'Form Mobile Bottom Sheet & Pencarian Cepat: Di layar ponsel, form tulis catatan tampil sebagai bottom sheet dengan safe-area. Menu "Obrolan & Catatan" juga diperbarui kata kuncinya agar mudah ditemukan lewat Ctrl+K / menu Semua.',
    ],
  },
  {
    id: 'v3.12.0',
    version: 'v3.12.0',
    date: '2026-12-22',
    title: 'Tampilan & Navigasi Rasa Aplikasi Mobile Native, Bottom Sheet & Banner Ringkas',
    category: 'peningkatan',
    summary:
      'Merancang ulang pengalaman layar ponsel agar terasa seperti aplikasi mobile sungguhan tanpa mengubah tata letak desktop: navigasi bawah transparan dengan tombol Catat menonjol di tengah, header atas dengan tombol kembali otomatis di sub-menu, kartu saldo layar penuh di bawah banner yang tetap berada di atas, daftar transaksi berikon bulat, serta dukungan bottom sheet dan safe-area layar.',
    items: [
      'Navigasi Bawah Native & Tombol Catat FAB: Bar navigasi bawah berlapis kaca buram (frosted) dengan penanda tab aktif berbentuk pil halus, tombol tambah transaksi (+) menonjol di tengah zona ibu jari, lencana jumlah tagihan, serta jarak aman (safe-area) untuk ponsel berponi/home indicator.',
      'Top App Bar Otomatis di Mobile: Header atas lebih ringkas (52px) dengan ikon aksi tanpa bingkai berlebih. Saat membuka sub-menu di luar Ringkasan, tombol kembali (←) dan judul halaman tampil otomatis di sisi kiri.',
      'Banner Tetap di Atas & Lebih Proporsional: Banner slideshow tetap berada di posisi paling atas di mobile maupun desktop dengan tipografi, tinggi kartu, tombol Atur, dan kontrol slide yang dirapikan agar lebih ringkas di layar ponsel.',
      'Kartu Saldo Layar Penuh & Rak Fitur Geser Horizontal: Kartu Total Saldo Dana kini membentang penuh di mobile tepat di bawah banner, diikuti kartu Pemasukan/Pengeluaran berdampingan, Arus Kas Bersih, grid layanan cepat, serta rak kartu kebiasaan keluarga (Streak Hemat, Wrapped, Menu Dapur) yang dapat digeser horizontal (snap scroll).',
      'Daftar Transaksi & Bottom Sheet Mobile: Baris transaksi terbaru di mobile dilengkapi ikon bulat masuk/keluar yang mudah dipindai, sementara jendela Cari Cepat, Catat Transaksi, Notifikasi, dan Semua Layanan tampil sebagai bottom sheet dengan bilah geser (drag handle) dan bantalan safe-area.',
    ],
  },
  {
    id: 'v3.11.0',
    version: 'v3.11.0',
    date: '2026-12-22',
    title: 'Command Palette (Ctrl+K), Duplikat 1-Klik, Transisi Grafik Pindah Bulan & Sinkronisasi Cloud Lebih Tangguh',
    category: 'fitur',
    summary:
      'Meningkatkan kecepatan navigasi dan keandalan data harian melalui pencarian global/Command Palette (Ctrl+K / ⌘K), fitur catat ulang transaksi 1-klik, animasi transisi arah saat berpindah bulan pada grafik ringkasan, penguatan sinkronisasi lintas perangkat untuk 14 modul lokal, optimasi performa halaman Ringkasan, serta perluasan unit test logika keuangan.',
    items: [
      'Pencarian Cepat & Command Palette (Ctrl+K / ⌘K): Akses lewat pintasan keyboard atau tombol "Cari" di header untuk lompat cepat ke menu mana pun, menjalankan aksi cepat (Catat Pengeluaran/Pemasukan, Transfer, Wrapped, Laporan PDF), mencari transaksi lintas bulan, serta dukungan navigasi penuh dengan keyboard (↑↓, Enter, Esc).',
      'Catat Ulang (Duplikat) Transaksi 1-Klik: Tombol salin cepat pada daftar transaksi terbaru di Ringkasan maupun hasil pencarian Command Palette untuk langsung membuka formulir transaksi baru dengan isian nominal, kategori, dan keterangan yang sama.',
      'Animasi Transisi Grafik Pindah Bulan: Transisi arah yang halus (mendukung preferensi reduced motion) saat berpindah bulan pada 6 grafik Ringkasan, perbandingan kategori, rincian pemasukan, dan kategori teratas.',
      'Sinkronisasi Cloud Lintas Perangkat Lebih Tangguh: Memperkuat sinkronisasi 14 modul lokal ke Firestore dengan deteksi perubahan lokal (hash), perlindungan data lokal lama tanpa stempel waktu, cadangan otomatis saat terjadi konflik, antrean kirim ulang ketika offline, serta auto-sync saat koneksi kembali online atau tab dibuka kembali.',
      'Optimasi Performa Ringkasan & Perluasan Unit Test: Memakai memoization (useMemo) untuk perhitungan grafik, saldo, pengingat, dan skor kesehatan di Ringkasan, serta menambah pengujian otomatis edge-case (pembulatan split bill per-item, batas diskon negatif, pelunasan utang kosong/lump-sum, dan rollover anggaran). Total 9/9 pengujian lulus.',
    ],
  },
  {
    id: 'v3.10.1',
    version: 'v3.10.1',
    date: '2026-12-22',
    title: 'Pembaruan Panduan Lengkap, Migrasi npm & Panduan Otorisasi Domain Login Google',
    category: 'peningkatan',
    summary:
      'Melengkapi Panduan Pengguna dengan 8 topik baru untuk fitur v3.4.0–v3.10.x (WA Web 2-Arah, Streak Hemat & Wrapped, Menu & Dapur, Arsip Dokumen, Analitik Merchant & Kendaraan, Misi Anak & Split Bill Per-Item, Simulator What-If & Radar Anomali, serta solusi error login Google), sekaligus merapikan konfigurasi migrasi Node.js/npm.',
    items: [
      'Panduan Pengguna Diperluas (55 Topik): Menambahkan bagian panduan khusus untuk WhatsApp Web 2-Arah & QR otomatis, Streak Hemat & Keuangan Wrapped, Menu Makan 7 Hari & Asisten Sisa Bahan, Brankas Arsip Dokumen, Analitik Merchant & Log Kendaraan, Misi Uang Saku Anak, Split Bill Per-Item, serta Simulator Ketahanan Kas "What-If" & Radar Anomali.',
      'Panduan Solusi Login Google (`auth/unauthorized-domain`): Menjelaskan penyebab dan langkah perbaikan saat domain preview baru hasil impor GitHub belum terdaftar di Authorized domains Firebase Authentication.',
      'Normalisasi Lingkungan npm & Node.js: Membersihkan lockfile non-npm (`bun.lock`), memverifikasi build Vite & pemeriksaan TypeScript tanpa error, serta memastikan endpoint server berjalan sehat di port 3000.',
      'Dokumentasi Variabel Lingkungan (`.env.example`): Menambahkan `GEMINI_API_KEY=` agar kebutuhan konfigurasi layanan AI sisi server tercatat lengkap bersama `GITHUB_TOKEN`, `TELEGRAM_BOT_TOKEN`, dan kredensial WhatsApp Cloud.',
    ],
  },
  {
    id: 'v3.10.0',
    version: 'v3.10.0',
    date: '2026-12-22',
    title: 'Hub Hiburan Keluarga "Seru & Game": Roda Putar, Mini-Game, Suara Santai, Nobar Film, Kocok Arisan & Tantangan Hemat',
    category: 'fitur',
    summary:
      'Menghadirkan 6 fitur hiburan keluarga ringan langsung di tab baru "Seru & Game" dalam menu Media & Hiburan. Seluruh game, daftar tontonan, dan riwayat putaran berjalan lokal di perangkat tanpa memengaruhi catatan kas keluarga.',
    items: [
      'Roda Keberuntungan Keluarga (Spin Wheel): Roda SVG beranimasi halus dengan preset siap pakai (Makan Malam, Akhir Pekan, Giliran Tugas, Hadiah Hemat), tombol "Tarik dari Menu Dapur", tambah/hapus opsi kustom, dan riwayat putaran.',
      'Mini-Game Keluarga (Memory Match & Kuis Finansial Anak): Permainan cocokkan 8 pasang kartu ikon rumah tangga/keuangan lengkap dengan penghitung langkah/waktu serta kuis literasi finansial 8 soal berpenjelasan dan rekor terbaik lokal.',
      'Mixer Suara Relaksasi (Ambient Soundboard): Synthesizer suara latar offline berbasis Web Audio API (Hujan, Ombak Laut, Api Unggun, Angin Malam, Kafe Santai, Suara Putih) dengan 3 preset suasana dan tombol matikan semua.',
      'Pencatat & Pengacak Tontonan (Family Movie Night): Kelola daftar film/serial keluarga dengan filter mood & status belum ditonton, rating bintang 1–5, dan tombol "Acak Pilihan Malam Ini".',
      'Mesin Kocok Undian & Arisan Beranimasi: Undian gaya slot bergulir yang dapat langsung menarik daftar peserta belum menang dari grup Arisan tersimpan, lengkap dengan opsi hapus pemenang untuk putaran berikutnya.',
      'Kartu Tantangan Hemat & Quote Harian: Kutipan keuangan keluarga harian dengan tombol salin cepat serta misi hemat acak lengkap dengan penghitung tantangan selesai.',
    ],
  },
  {
    id: 'v3.9.0',
    version: 'v3.9.0',
    date: '2026-12-22',
    title: 'Rekonsiliasi Saldo Nyata, Kurs Valas Ter-cache Server, Backup Penuh v2, Shared Household & Unit Test',
    category: 'fitur',
    summary:
      'Menghadirkan pencocokan saldo rekening nyata (reconcile) dengan pencatatan penyesuaian 1-klik, pembaruan kurs valas otomatis lewat endpoint server terautentikasi dan ter-cache, Arsip Penuh Backup & Restore v2 (.json) yang mencakup seluruh 14 modul lokal, ruang kerja Shared Household multi-akun opsional (opt-in) dengan peran admin/member, modularisasi backend Express, serta unit test otomatis untuk logika finansial inti.',
    items: [
      'Cocokkan Saldo Nyata (Reconcile Rekening): Bandingkan saldo tercatat di aplikasi dengan saldo riil bank/dompet pada menu Sumber Dana, lihat selisih instan, lalu buat transaksi penyesuaian pemasukan/pengeluaran dalam 1 klik.',
      'Update Kurs Valas Otomatis Ter-cache Server (`/api/fx-rates`): Permintaan kurs 8 mata uang asing di menu Aset kini melewati backend terautentikasi dengan cache 30 menit dan pembatasan laju per akun agar lebih cepat dan stabil.',
      'Backup & Restore Arsip Penuh v2 (1-File `.JSON`): Unduh dan pulihkan seluruh data inti sekaligus 14 modul lokal (transaksi berulang, log kendaraan, menu makan, misi anak, arisan, tutup buku, kategori/tag kustom, template, aturan impor, streak hemat, rollover & haul zakat) dengan kompatibilitas mundur file paket v1.',
      'Shared Household Workspace (Multi-Akun Opt-In): Hubungkan beberapa akun Google keluarga ke satu identitas rumah tangga dengan kode undangan `HH-...` serta kontrol peran `admin` dan `member` tanpa mengubah data pribadi masing-masing akun.',
      'Modularisasi Backend & Unit Test Logika Finansial: Pemisahan utilitas dan rute server ke folder `server/`, disertai pengujian otomatis (`npm test`) untuk auto-match CSV, budget rollover, pelacak haul zakat, simulasi pelunasan utang, dan kalkulator split bill per-item.',
    ],
  },
  {
    id: 'v3.8.0',
    version: 'v3.8.0',
    date: '2026-12-22',
    title: 'Sinkronisasi Cloud Modul Lokal, Auto-Match CSV, Multi-Mata Uang, Zakat Haul, Budget Rollover & Mode Ringkas',
    category: 'fitur',
    summary:
      'Menghadirkan sinkronisasi cloud otomatis ke Firestore untuk seluruh modul lokal (Transaksi Berulang, Log Kendaraan, Menu Makan, Misi Anak, Arisan, Tutup Buku, Kategori/Tag Kustom, Template, Aturan Impor, Streak Hemat, Rollover & Haul Zakat), deteksi transfer internal dan kecocokan tagihan/cicilan saat impor CSV, input transaksi valas otomatis ke Rupiah, integrasi Aset/Emas/Utang langsung ke Zakat Mal beserta pelacak Haul 354 hari Hijriyah, Budget Rollover sisa anggaran bulan lalu, Mode Ringkas Keluarga, lazy-loading halaman berat, serta panduan reconnect WhatsApp Web.',
    items: [
      'Sinkronisasi Cloud Otomatis Modul Lokal: 14 modul yang sebelumnya tersimpan di perangkat kini dicadangkan dan disinkronkan otomatis ke Firestore (`userModules`) saat masuk dengan akun Google.',
      'Auto-Match Impor CSV (Transfer Internal, Tagihan & Cicilan): Deteksi otomatis dugaan transfer antar rekening sendiri dengan tombol lewati 1-klik agar tidak tercatat dobel, serta penanda kecocokan dengan tagihan rutin dan cicilan aktif.',
      'Input Transaksi Multi-Mata Uang: Pilih mata uang asing (USD, SAR, SGD, MYR, JPY, EUR, GBP, AUD) langsung di form Catat Transaksi untuk konversi otomatis ke Rupiah berdasarkan kurs tersimpan dan penanda `#valas-*`.',
      'Integrasi Aset, Emas & Utang ke Zakat Mal + Pelacak Haul: Tarik otomatis saldo kas, nilai emas berdasarkan harga per gram terbaru, tabungan/investasi, dan pengurang utang aktif ke kalkulator Zakat Mal lengkap dengan progres 354 hari Hijriyah.',
      'Budget Rollover (Carry-Over Anggaran): Teruskan sisa anggaran bulan sebelumnya ke plafon bulan berjalan (dengan opsi ikut menghitung defisit) di menu Anggaran.',
      'Mode Ringkas Keluarga (Simple Mode): Opsi di Pengaturan Tampilan untuk menyederhanakan navigasi hanya ke 6 menu inti harian agar lebih nyaman bagi orang tua dan anggota keluarga baru.',
      'Optimasi Kecepatan & Panduan Reconnect WA Web: 14 halaman berat kini dimuat dengan lazy-loading (`React.lazy`) agar loading awal lebih cepat di HP, disertai banner panduan pindai ulang QR saat sesi WA Web terputus setelah server restart.',
    ],
  },
  {
    id: 'v3.7.0',
    version: 'v3.7.0',
    date: '2026-12-21',
    title: 'Catat WA 2-Arah, Analitik Merchant & Kendaraan, Asisten Sisa Bahan, Misi Anak & Split Bill Per-Item',
    category: 'fitur',
    summary:
      'Menghadirkan pencatatan transaksi 2-arah langsung dari chat/foto struk WhatsApp Web, analitik toko/merchant favorit & log BBM/servis kendaraan keluarga, asisten menu dapur hemat berbasis sisa bahan kulkas, papan misi uang saku anak yang terhubung ke Target Tabungan, serta kalkulator Split Bill per-item dengan pembagian pajak/ongkir proporsional dan kirim WA otomatis.',
    items: [
      'Catat Transaksi 2-Arah via WhatsApp Web: Balas chat ke nomor sendiri atau kirim perintah /catat beserta foto struk di WA, ubah menjadi draf transaksi otomatis dengan konfirmasi balasan, lalu simpan langsung ke Buku Kas.',
      'Analitik Toko/Merchant Favorit: Grafik batang Recharts dan tabel peringkat toko otomatis dari riwayat transaksi lengkap dengan jumlah kunjungan, rata-rata belanja, dan perbandingan bulan lalu.',
      'Log Kendaraan Keluarga (BBM, Odometer & Servis): Lacak pengisian BBM, efisiensi km/L, biaya per km, serta pengingat jadwal ganti oli dan servis berkala di menu Aset.',
      'Asisten Menu Dapur Hemat Berbasis Sisa Bahan: Masukkan bahan yang tersisa di kulkas untuk mendapat saran menu hemat beserta estimasi penghematan dan pasang langsung ke jadwal makan 7 hari.',
      'Papan Misi & Uang Saku Anak: Checklist misi harian anak yang bisa langsung disetor ke celengan Target Tabungan keluarga di menu Anggaran.',
      'Split Bill Per-Item + Kirim Tagihan WA Otomatis: Centang pesanan per orang dengan distribusi pajak, layanan, ongkir, dan diskon proporsional serta kirim rincian langsung via WhatsApp Web.',
    ],
  },
  {
    id: 'v3.6.0',
    version: 'v3.6.0',
    date: '2026-12-16',
    title: 'WhatsApp Web Login Otomatis, Streak Hemat, Keuangan Wrapped, Menu Dapur & Katalog Fitur Publik',
    category: 'fitur',
    summary:
      'Menghadirkan login WhatsApp Web via scan QR untuk kirim ringkasan harian & pengingat tagihan otomatis, gamifikasi Streak Hemat & Celengan Impian, slide cerita Keuangan Wrapped Bulanan, Perencana Menu Makan & Dapur yang terhubung ke Daftar Belanja & pemutar lagu, serta Menu Fitur berilustrasi di halaman publik.',
    items: [
      'Integrasi WhatsApp Web QR Login & Pengiriman Otomatis: Hubungkan akun WhatsApp pribadi per keluarga, kirim ringkasan pengeluaran harian, pengingat tagihan jatuh tempo, dan dokumen mendekati masa berlaku secara otomatis sesuai jam yang diatur.',
      'Streak Hemat & Tantangan No-Spend Day: Pelacakan hari berturut-turut bebas pengeluaran impulsif, 8 lencana pencapaian keluarga, serta celengan visual interaktif yang terhubung langsung ke Target Tabungan.',
      'Keuangan Wrapped Bulanan: Rangkuman 6 slide interaktif akhir bulan berisi kategori paling sering muncul, hari paling hemat, perbandingan arus kas terhadap bulan sebelumnya, apresiasi tabungan, dan bagikan ke WhatsApp Web.',
      'Perencana Menu Makan & Daftar Belanja Dapur: Jadwal makan 7 hari (Sarapan, Siang, Malam) dengan template masakan Nusantara, agregasi bahan belanja 1-klik ke Daftar Belanja, cek plafon anggaran dapur, dan pemutar musik/radio teman pagi.',
      'Halaman Publik Berilustrasi & Menu Fitur Terpusat: Ilustrasi tematik keluarga serta katalog Menu Fitur interaktif yang selalu diperbarui otomatis setiap kali rilis atau catatan pembaruan ditambahkan.',
    ],
  },
  {
    id: 'v3.5.0',
    version: 'v3.5.0',
    date: '2026-12-13',
    title: 'Simulator Ketahanan Kas "What-If", Radar Anomali & Aksi Massal Buku Kas',
    category: 'fitur',
    summary:
      'Menghadirkan Simulator Ketahanan Kas 12 bulan interaktif di Laporan untuk menguji skenario pemasukan/pengeluaran/cicilan/bonus, Radar Kecepatan Anggaran & Kebiasaan Belanja, serta Detektor Transaksi Ganda dan Pilih Massal di Buku Kas.',
    items: [
      'Simulator Ketahanan Kas 12 Bulan ("What-If"): Uji skenario perubahan pemasukan, efisiensi pengeluaran, cicilan baru, dan bonus/THR dengan grafik perbandingan Baseline vs Skenario serta hitung daya tahan kas otomatis.',
      'Radar Kecepatan Anggaran & Anomali: Pantau kecepatan pemakaian anggaran terhadap ritme hari berjalan, daftar kebiasaan/merchant paling sering, serta deteksi lonjakan transaksi bernilai di atas rata-rata.',
      'Detektor Transaksi Ganda & Aksi Massal Buku Kas: Temukan potensi input ganda secara otomatis di Buku Kas dan pilih banyak transaksi sekaligus untuk ubah kategori massal, ekspor terpilih, atau hapus massal secara atomik.',
      'Pemilih Rentang Tanggal Kustom & Menu Mobile Ringkas: Saring periode tanggal spesifik di Buku Kas (dengan preset cepat 7/30 hari) serta tampilan header mobile yang lebih bersih.',
    ],
  },
  {
    id: 'v3.4.0',
    version: 'v3.4.0',
    date: '2026-12-13',
    title: 'Bilah Catat Cepat AI (Teks, Suara & Scan Struk), Grafik Interaktif Recharts & Kalender Keuangan Bulanan',
    category: 'fitur',
    summary:
      'Menghadirkan bilah Catat Cepat AI langsung di Ringkasan dan Buku Kas (bahasa alami, rekam suara, dan scan struk belanja multi-item 1-klik), grafik interaktif Recharts di Ringkasan serta simulator Dana Darurat & Pendidikan Anak, dan Kalender Keuangan Bulanan yang lebih informatif.',
    items: [
      'Catat Cepat AI (Bahasa Alami, Suara & Scan Struk): Ketik kalimat santai, rekam ucapan, atau unggah foto struk belanja langsung dari Ringkasan maupun Buku Kas dengan pilihan rekening/anggota dan simpan 1-klik atau ubah detail beserta daftar item.',
      'Grafik Recharts Interaktif Ringkasan & Aset: Diagram Donat/Pie proporsi pengeluaran kategori, grafik garis tren arus kas harian kumulatif, proyeksi Net Worth 5 tahun di menu Aset, serta efek hover dan transisi halus pada kartu saldo utama.',
      'Kalender Keuangan Bulanan Diperkaya: Menampilkan ringkasan pemasukan, pengeluaran, tagihan belum lunas, puncak belanja harian yang dapat diklik, indikator intensitas belanja per tanggal, catatan transfer antar rekening, dan tombol lompat cepat Hari Ini.',
      'Grafik Proyeksi Simulator Dana Darurat & Biaya Pendidikan Anak: Dilengkapi kurva akumulasi dan perbandingan inflasi vs imbal hasil investasi interaktif serta penyimpanan pengaturan simulator otomatis di browser.',
    ],
  },
  {
    id: 'v3.3.0',
    version: 'v3.3.0',
    date: '2026-12-10',
    title: 'Aplikasi PWA & Offline Cache, Sinkronisasi Cloud Penuh, Skor Kesehatan, Sinking Fund, Pembagi Gaji & Mode Troli',
    category: 'fitur',
    summary:
      'Menyatukan seluruh fitur GitHub v2.9.0–v3.2.0 dengan 5 fitur unggulan tambahan: instalasi PWA & cache offline Firestore, sinkronisasi cloud lintas perangkat penuh, Skor Kesehatan Keuangan (0–100) & Amplop Sinking Fund, Pembagi Gaji 1-klik & Jatah Mingguan, serta Mode Troli Supermarket & Pelacak Harga Pokok.',
    items: [
      'Aplikasi PWA Installable & Mode Offline Penuh: Pasang Kas Keluarga sebagai aplikasi mandiri di Android, iPhone, atau desktop melalui tombol Pasang App, lengkap dengan cache offline Firestore & penanda status offline otomatis.',
      'Sinkronisasi Cloud Lintas Perangkat (Semua Modul): Seluruh Target Tabungan, Amplop Sinking Fund, Jatah Mingguan, Hutang & Piutang, Aset & Emas, Transfer, Daftar Belanja, Harga Pokok, Anggaran Acara, Garansi/STNK, Kurs Valas, dan Anggota Keluarga tersinkron otomatis ke Cloud Firestore.',
      'Skor Kesehatan Keuangan (0–100) & Amplop Sinking Fund: Nilai kesehatan finansial keluarga dari 5 pilar utama (Arus Kas, Rasio Tabungan, Beban Cicilan, Dana Darurat/Sinking Fund, Kepatuhan Anggaran) di Ringkasan, serta manajemen Amplop Sinking Fund (PBB, STNK, Qurban, Servis, Pendidikan) di menu Target Tabungan.',
      'Pembagi Gaji Otomatis (1-Klik) & Jatah Mingguan Keluarga: Bagi penghasilan bulanan ke 9 pos anggaran dengan template 50/30/20 atau kustom lalu terapkan langsung ke Anggaran Bulanan, serta pantau batas belanja mingguan per anggota keluarga di menu Anggaran.',
      'Mode Keranjang Supermarket & Catatan Harga Pokok: Nyalakan Mode Troli saat berbelanja dengan kalkulator real-time, plafon belanja, checkout 1-klik semua barang masuk troli ke Buku Kas sekaligus simpan riwayat harga pokok untuk memantau kenaikan harga.',
    ],
  },
  {
    id: 'v3.2.0',
    version: 'v3.2.0',
    date: '2026-12-10',
    title: 'Catat Suara & Struk Multi-Item, Sub-Kategori/Tag, Auto-Post Berulang, Aturan Impor & Grafik Tren Kategori',
    category: 'fitur',
    summary:
      'Menghadirkan pencatatan suara langsung lewat mikrofon, rincian item struk belanja, sub-kategori kustom dan #tag transaksi, transaksi berulang otomatis (Auto-Post), aturan pemetaan CSV pintar, grafik tren kategori 6/12 bulan, serta upgrade simulator Dana Pendidikan Anak dan Dana Darurat.',
    items: [
      'Catat Pakai Suara & Scan Struk Multi-Item (AI): Rekam ucapan langsung di formulir Catat Transaksi untuk pengisian otomatis serta lihat rincian item dari foto struk belanja.',
      'Sub-Kategori Kustom & #Tag Transaksi: Kelompokkan transaksi lebih detail memakai sub-kategori dan tag bebas, lengkap dengan penyaring di Buku Kas dan rincian diagram donat Ringkasan.',
      'Transaksi Berulang Otomatis (Auto-Post) & Aturan Impor CSV: Jadwalkan pemasukan/pengeluaran rutin agar tercatat otomatis tiap bulan pada tanggalnya, dan atur kata kunci otomatis saat impor mutasi CSV.',
      'Grafik Tren Kategori 6/12 Bulan & Simulator Dana Pendidikan/Darurat: Bandingkan tren hingga 5 kategori antarbulan di Tren & PDF serta hitung proyeksi tahun-ke-tahun Dana Pendidikan Anak dengan asumsi imbal hasil investasi dan kesiapan Dana Darurat.',
    ],
  },
  {
    id: 'v3.1.0',
    version: 'v3.1.0',
    date: '2026-12-09',
    title: 'Tampilan Marketplace HP/Tablet, Aplikasi PWA Installable, Kalender Gajian & Kartu Laporan WhatsApp',
    category: 'fitur',
    summary:
      'Menghadirkan antarmuka menu layanan bergaya marketplace untuk handphone dan tablet, dukungan pasang aplikasi ke layar utama (PWA + indikator offline), penanda tanggal gajian di Kalender Tagihan, serta pengiriman kartu laporan bulanan ke WhatsApp.',
    items: [
      'Menu Layanan Marketplace HP & Tablet: Grid ikon cepat di halaman Ringkasan, navigasi bawah 5 slot dengan tombol utama + Catat di tengah, serta laci Semua Layanan dengan pencarian fitur instan.',
      'Pasang Aplikasi ke Layar Utama (PWA): Dilengkapi ikon aplikasi khusus (termasuk dukungan iOS Safari & Android maskable), service worker pembaruan otomatis, dan banner indikator saat perangkat sedang offline.',
      'Kalender Tagihan & Jadwal Gajian: Atur tanggal gajian rutin bulanan langsung di Kalender Arus Kas, catat pemasukan gajian atau tandai tagihan lunas langsung dari detail tanggal.',
      'Kirim Ringkasan & Struk Laporan ke WhatsApp: Bagikan kartu ringkasan pemasukan, pengeluaran, rasio tabungan, 3 pos terboros, dan sorotan AI dari menu Tren & PDF langsung ke WhatsApp atau salin teksnya.',
    ],
  },
  {
    id: 'v3.0.0',
    version: 'v3.0.0',
    date: '2026-12-09',
    title: 'Hub WhatsApp & Telegram, Impor Marketplace/Bank ID, Buku Kas Bersama & Split Bill/Arisan',
    category: 'fitur',
    summary:
      'Menghadirkan integrasi pengiriman ringkasan & notifikasi 1-klik ke WhatsApp/Telegram, impor teks & CSV mutasi bank/e-wallet/marketplace Indonesia, Buku Kas Bersama real-time lintas akun Google, serta Kalkulator Split Bill dan Arisan Keluarga.',
    items: [
      'Hub WhatsApp & Bot Telegram: Kirim rekap keuangan bulanan, peringatan tagihan jatuh tempo, dan tagihan split bill langsung ke WhatsApp dalam 1 klik, serta dukungan opsional Bot Telegram (/catat) dan WhatsApp Cloud API via server aman.',
      'Impor Marketplace & Mutasi Bank Indonesia: Preset pembacaan CSV khusus BCA/Mandiri/BRI/BNI (otomatis deteksi DB/CR), GoPay/OVO/DANA, dan laporan belanja/seller Shopee & Tokopedia, plus pemindaian teks rincian pesanan & centang otomatis ke Wishlist.',
      'Buku Kas Bersama Real-Time Lintas Akun: Beberapa akun Google berbeda dalam satu ruang grup keluarga kini bisa langsung mencatat, menyunting, dan menyinkronkan Buku Kas Bersama secara real-time di menu Keluarga & Akun.',
      'Split Bill & Arisan Keluarga (di menu Hutang & Piutang): Hitung pembagian tagihan patungan rata atau kustom, bagikan ke WA, ubah menjadi catatan Piutang otomatis, serta kelola putaran iuran & pemenang arisan keluarga.',
    ],
  },
  {
    id: 'v2.9.0',
    version: 'v2.9.0',
    date: '2026-12-09',
    title: 'Live Chat Keluarga Antar Akun Real-Time & Berbagi Catatan Kas',
    category: 'fitur',
    summary:
      'Menambahkan menu Obrolan Akun untuk berkomunikasi langsung antar akun Google keluarga dengan kode ruang, status online WebSocket, indikator sedang mengetik, dan tombol bagikan transaksi/tagihan.',
    items: [
      'Ruang Obrolan Multi-Akun dengan Kode Undangan: Buat ruang keluarga dan bagikan kodenya (FAM-XXXXXXXX) agar akun Google pasangan atau anak dapat bergabung secara instan.',
      'Sinkronisasi Real-Time & Kehadiran Langsung: Pesan tersimpan aman di Firestore dan diperbarui seketika, dilengkapi status anggota yang sedang online serta indikator sedang mengetik lewat WebSocket.',
      'Bagikan Transaksi & Tagihan ke Chat: Kirim rincian transaksi atau jadwal tagihan bulanan langsung ke obrolan dalam 1 klik lewat tombol Bagikan Kas.',
    ],
  },
  {
    id: 'v2.8.0',
    version: 'v2.8.0',
    date: '2026-12-09',
    title: 'Pusat Keamanan Berlapis: Anti-Tebak PIN, Auto-Lock Idle, Log Aktivitas & Proteksi Server',
    category: 'keamanan',
    summary:
      'Memperkuat perlindungan akun dan perangkat dengan enkripsi PIN acak PBKDF2, blokir sementara saat salah input, kunci otomatis saat idle, sensor layar saat pindah tab, pembatas laju server, dan log aktivitas keamanan.',
    items: [
      'Enkripsi PIN PBKDF2 & Anti-Brute-Force: PIN 4–6 digit kini diproses 100.000 putaran dengan jeda tunggu otomatis (30–300 detik) jika salah memasukkan PIN 5 kali berturut-turut.',
      'Kunci Otomatis Saat Idle & Sensor Pindah Tab: Atur waktu tunggu (3–30 menit) untuk mengunci aplikasi otomatis saat ditinggal, serta samarkan saldo otomatis saat tab browser diminimalkan.',
      'Pusat Keamanan & Log Aktivitas: Ketuk ikon perisai/gembok di bar atas atau sidebar untuk memeriksa status lapisan keamanan dan riwayat aktivitas buka kunci.',
      'Pembatas Laju & Validasi Server: Endpoint server kini dilengkapi header keamanan HTTP, pembatasan jumlah permintaan per pengguna/IP, validasi keaslian file gambar unggahan, dan isolasi sandbox pada pemutar video tersemat.',
    ],
  },
  {
    id: 'v2.7.0',
    version: 'v2.7.0',
    date: '2026-12-09',
    title: 'Mode Privasi & Kunci PIN, Kalender Arus Kas, Audit Langganan, Anggaran Acara & Pelacak Garansi/Kurs',
    category: 'fitur',
    summary:
      'Menambahkan paket 5 fitur utilitas harian sekaligus: proteksi privasi nominal & kunci PIN aplikasi, kalender arus kas, audit tagihan tahunan, anggaran acara/mudik, serta pelacak garansi/STNK & konverter kurs.',
    items: [
      'Mode Privasi Nominal & Kunci PIN Aplikasi: Samarkan seluruh angka Rupiah menjadi Rp •••••• dengan 1 klik di header atas, serta lindungi akses aplikasi di perangkat bersama memakai PIN 4–6 digit.',
      'Kalender Arus Kas & Jatuh Tempo (di menu Pengingat): Lihat pemasukan, pengeluaran, dan tanggal jatuh tempo tagihan/hutang per hari dari tanggal 1–31 beserta tombol catat transaksi langsung di tanggal terpilih.',
      'Audit Langganan & Biaya Rutin Tahunan (di menu Pengingat): Hitung total komitmen rutin setahun penuh (×12 bulan), porsi terhadap rata-rata pemasukan, dan jeda langganan non-esensial dengan cepat.',
      'Anggaran Acara, Mudik & Liburan Keluarga (di menu Anggaran): Rencanakan plafon acara khusus beserta rincian pos estimasi vs realisasi dan tombol Catat ke Buku Kas 1-klik.',
      'Pelacak Garansi/Pajak STNK & Konverter Kurs (di menu Aset & Kekayaan): Pantau masa berlaku STNK, SIM, asuransi, dan garansi elektronik serta hitung konversi 8 mata uang asing (USD, SAR, SGD, MYR, JPY, EUR, GBP, AUD) ke Rupiah.',
    ],
  },
  {
    id: 'v2.6.2',
    version: 'v2.6.2',
    date: '2026-12-09',
    title: 'Jelajah Ribuan Film & Kartun Gratis Langsung di Aplikasi',
    category: 'fitur',
    summary:
      'Menambahkan mesin pencari katalog film panjang, kartun keluarga, komedi klasik, sci-fi, dan serial TV domain publik dari Internet Archive yang semuanya langsung diputar di pemutar internal aplikasi.',
    items: [
      'Bagian Jelajah Film & Kartun Gratis di tab TV & Film: Pilih kategori (Film Panjang, Kartun & Animasi, Komedi Klasik, Sci-Fi & Misteri, TV Klasik) atau cari judul tertentu langsung dari aplikasi.',
      'Putar Langsung & Simpan Favorit: Klik Putar di Aplikasi untuk memutar film penuh di pemutar video internal tanpa berpindah situs, serta simpan judul favorit ke daftar keluarga.',
    ],
  },
  {
    id: 'v2.6.1',
    version: 'v2.6.1',
    date: '2026-12-09',
    title: 'Pemutar TV & Film Gratis Langsung di Aplikasi (HLS .m3u8, Archive.org & YouTube)',
    category: 'fitur',
    summary:
      'Menambahkan tab TV & Film Gratis di menu Media lengkap dengan pemutar video internal (HLS .m3u8, MP4, film klasik Internet Archive, dan YouTube Live) serta pemuat daftar saluran TV publik Indonesia.',
    items: [
      'Putar Langsung di Aplikasi: Film klasik domain publik (Charade, His Girl Friday, Gulliver’s Travels, Big Buck Bunny), anime resmi Muse ID Koleksi & Muse ID Dub TV, siaran YouTube Live 24 jam, playlist YouTube, serta URL .m3u8/.mp4 langsung diputar tanpa membuka situs luar.',
      'Muat TV Publik Indonesia (.m3u) & Impor File .m3u: Tambahkan puluhan saluran TV streaming langsung (.m3u8) dalam 1 klik atau unggah playlist .m3u keluarga untuk diputar lewat pemutar HLS terintegrasi.',
      'Direktori Portal Resmi Anime, TV & Film: Akses TVRI Klik, KompasTV, CNN Indonesia, MetroTV, Vidio, RCTI+, Muse Indonesia, Ani-One Indonesia/Asia, Bstation, NASA+, Plex, Tubi, dan Pluto TV.',
    ],
  },
  {
    id: 'v2.6.0',
    version: 'v2.6.0',
    date: '2026-12-09',
    title: 'Template Transaksi Cepat, Batas Belanja Harian Aman, Simulasi Masa Depan & Rekap Tahunan',
    category: 'fitur',
    summary:
      'Menambah otomasi pencatatan harian 1 klik, proyeksi arus kas akhir bulan, kalkulator simulasi jangka panjang, serta rekap dan ekspor CSV tahunan.',
    items: [
      'Template Transaksi Cepat 1-Klik: Pilih preset rutin (Token Listrik, Isi BBM, Belanja Dapur, Tiket & Parkir, Kiriman Orang Tua) atau simpan template kustom langsung di formulir Catat Transaksi.',
      'Batas Belanja Harian Aman & Proyeksi Akhir Bulan: Hitung otomatis sisa hari bulan berjalan, tagihan rutin yang belum dibayar, proyeksi sisa kas akhir bulan, dan jatah belanja aman per hari di Ringkasan.',
      'Simulasi & Kalkulator Masa Depan (di Target Tabungan): Hitung Dana Pendidikan Anak dengan inflasi tahunan, Dana Darurat Ideal (6x/9x/12x pengeluaran), serta Simulasi Cicilan / KPR (Efektif & Flat) lengkap dengan tombol simpan langsung ke Target Tabungan atau Hutang & Piutang.',
      'Rekap Tahunan & Ekspor CSV Tahunan: Tinjau akumulasi Januari–Desember per tahun beserta 5 pos pengeluaran teratas dan unduh file CSV tahunan di menu Tren & PDF.',
    ],
  },
  {
    id: 'v2.5.0',
    version: 'v2.5.0',
    date: '2026-12-09',
    title: 'Hutang & Piutang, Aset & Kekayaan Bersih, Rekap Anggota & Duplikat Transaksi',
    category: 'fitur',
    summary:
      'Melengkapi manajemen keuangan keluarga dengan pencatatan cicilan/hutang-piutang, pelacak aset emas & kekayaan bersih, serta peningkatan Buku Kas untuk rekap per anggota dan duplikat cepat.',
    items: [
      'Menu Hutang & Piutang: Catat pinjaman/cicilan keluarga dan dana yang dipinjam orang lain lengkap dengan tenggat waktu, riwayat cicilan, dan tombol bayar yang langsung mencatat ke Buku Kas.',
      'Menu Aset & Kekayaan Bersih: Hitung total kekayaan bersih keluarga secara otomatis (Kas + Aset Non-Kas + Piutang - Hutang), termasuk valuasi Emas otomatis berdasarkan berat gram dan harga emas terkini.',
      'Rekap per Anggota & Filter Anggota di Buku Kas: Saring transaksi berdasarkan nama anggota pencatat dan lihat total pemasukan/pengeluaran masing-masing anggota.',
      'Tombol Catat Ulang / Duplikat Transaksi: Salin transaksi berulang di Buku Kas dengan 1 klik tanpa perlu mengetik ulang dari awal.',
    ],
  },
  {
    id: 'v2.4.0',
    version: 'v2.4.0',
    date: '2026-12-09',
    title: 'Transfer Antar Sumber Dana, Tanya Keuangan AI, Catat Cepat, Belanja & Zakat/THR',
    category: 'fitur',
    summary:
      'Menghadirkan mutasi saldo antar rekening, asisten analisis keuangan AI, input transaksi satu kalimat, daftar belanja & wishlist keluarga, serta kalkulator Zakat dan alokasi THR.',
    items: [
      'Transfer Antar Sumber Dana (Mutasi Internal): Pindahkan saldo antar rekening, tunai, atau e-wallet tanpa menggelembungkan total pemasukan/pengeluaran bulanan.',
      'Asisten Analisis & Tanya Keuangan Keluarga (AI): Dapatkan ringkasan kesehatan kas, sorotan pos pengeluaran, saran praktis, dan tanya-jawab interaktif di menu Tren & PDF.',
      'Catat Cepat 1 Kalimat (AI): Ketik kalimat singkat seperti "Beli token listrik 200rb pakai BCA oleh Ibu" di formulir transaksi untuk mengisi semua kolom secara otomatis.',
      'Menu Belanja & Wishlist: Catat kebutuhan prioritas hingga wishlist keluarga, pantau estimasi total, dan ubah langsung menjadi catatan Buku Kas dengan 1 klik.',
      'Menu Zakat & THR: Hitung Zakat Penghasilan dan Zakat Mal otomatis berdasarkan nisab 85 gram emas serta rencanakan pembagian dana THR keluarga.',
    ],
  },
  {
    id: 'v2.3.0',
    version: 'v2.3.0',
    date: '2026-12-09',
    title: 'Scan Struk AI, Impor CSV Marketplace, Target Tabungan, Grafik Tren PDF & Multi-Akun',
    category: 'fitur',
    summary:
      'Menghadirkan integrasi belanja marketplace via Scan Struk AI dan Impor CSV, perencanaan Target Tabungan, laporan grafik tren 6–12 bulan dengan ekspor PDF, serta manajemen anggota keluarga multi-akun.',
    items: [
      'Scan Struk & Screenshot Belanja (AI): Unggah foto struk minimarket atau screenshot checkout Shopee/Tokopedia/TikTok Shop di formulir transaksi untuk mengisi nominal, tanggal, kategori, dan keterangan otomatis lewat server AI.',
      'Impor CSV Marketplace & Mutasi Bank: Unggah file .csv/.tsv dari Shopee, Tokopedia, TikTok Shop, mutasi bank, atau ekspor Kas Keluarga lengkap dengan pemetaan kolom, pratinjau, dan impor massal.',
      'Menu Target Tabungan: Buat target Dana Darurat, Pendidikan Anak, Liburan, atau Qurban lengkap dengan estimasi setoran bulanan dan penautan saldo rekening.',
      'Menu Tren & PDF: Visualisasi grafik perbandingan pemasukan vs pengeluaran 6 atau 12 bulan terakhir, rasio tabungan, pos pengeluaran terbesar, serta tombol Cetak / Simpan PDF.',
      'Menu Keluarga & Multi-Akun: Tambah anggota pencatat kustom (mis. Kakak, Adik, Nenek), salin kode keluarga, serta ekspor/impor paket data .json untuk sinkronisasi antar akun Google.',
    ],
  },
  {
    id: 'v2.2.0',
    version: 'v2.2.0',
    date: '2026-12-09',
    title: 'Menu Panduan Interaktif & Log Update Lengkap',
    category: 'fitur',
    summary:
      'Menambahkan halaman panduan langkah demi langkah untuk seluruh fitur aplikasi serta halaman riwayat pembaruan lengkap dengan pencarian dan pagination.',
    items: [
      'Menu Panduan dengan pencarian topik, daftar isi cepat, langkah bernomor, tips praktis, dan tombol pintasan ke halaman terkait.',
      'Menu Log Update yang mencatat seluruh riwayat pembaruan dari versi awal v1.0.0 hingga versi terbaru.',
      'Fitur pencarian teks, filter kategori pembaruan, pengaturan jumlah baris per halaman, dan navigasi halaman (pagination).',
      'Kemampuan menambahkan catatan update kustom keluarga langsung dari menu Log Update.',
    ],
  },
  {
    id: 'v2.1.0',
    version: 'v2.1.0',
    date: '2026-12-09',
    title: 'Pemutar Musik, Radio Streaming, dan YouTube',
    category: 'fitur',
    summary:
      'Menghadirkan pusat media terintegrasi dengan pemutar audio ambient, unggah lagu lokal, streaming radio online, dan pemutar YouTube.',
    items: [
      'Pemutar Musik bawaan dengan 4 soundscape relaksasi (Web Audio API) serta dukungan unggah file audio lokal (MP3/WAV/OGG) dan URL audio.',
      'Pemutar Radio Online dengan daftar stasiun siap putar dan formulir tambah stasiun radio kustom keluarga.',
      'Pemutar YouTube responsif untuk menempelkan tautan video/Shorts/ID dan menyimpannya ke daftar putar.',
      'Mini-player mengambang yang tetap aktif saat pengguna berpindah ke Ringkasan, Buku Kas, atau menu lain.',
    ],
  },
  {
    id: 'v2.0.0',
    version: 'v2.0.0',
    date: '2026-12-09',
    title: 'Kustomisasi Nama Header & Slideshow Banner Beranda',
    category: 'fitur',
    summary:
      'Pengguna kini dapat mengganti nama aplikasi pada header secara bebas serta menampilkan slideshow banner interaktif di halaman Ringkasan.',
    items: [
      'Pengaturan ganti nama aplikasi dan subjudul header dari modal Tampilan, Header & Banner maupun klik cepat di header.',
      'Slideshow Banner 16:9 dengan transisi halus, navigasi panah, indikator slide, jeda/putar otomatis, dan tombol aksi cepat.',
      'Editor Slide Banner untuk mengedit isi, menambah slide baru, mengatur interval otomatis, atau menyembunyikan banner.',
    ],
  },
  {
    id: 'v1.9.0',
    version: 'v1.9.0',
    date: '2026-12-08',
    title: 'Migrasi Repositori GitHub & Optimasi Build Vite',
    category: 'peningkatan',
    summary:
      'Menyelaraskan proyek dari repositori GitHub APDB-Abdillah-s-Family agar berjalan stabil di lingkungan Node.js dan Vite 8.',
    items: [
      'Standardisasi dependensi ke npm serta pembersihan lockfile non-npm.',
      'Verifikasi kompilasi TypeScript dan bundling Vite tanpa error pada seluruh komponen.',
    ],
  },
  {
    id: 'v1.8.5',
    version: 'v1.8.5',
    date: '2026-11-28',
    title: 'Penyempurnaan Navigasi Mobile & Angka Tabular',
    category: 'peningkatan',
    summary:
      'Menyesuaikan ukuran target sentuh minimal 44px pada perangkat seluler dan merapikan format angka Rupiah agar sejajar vertikal.',
    items: [
      'Penerapan font JetBrains Mono dengan tabular-nums di seluruh kartu KPI, tabel Buku Kas, dan rincian anggaran.',
      'Animasi angka saldo (AnimatedRupiah) dan transisi antar-tab menggunakan Motion dengan dukungan prefers-reduced-motion.',
    ],
  },
  {
    id: 'v1.8.0',
    version: 'v1.8.0',
    date: '2026-11-15',
    title: 'Penguatan Aturan Keamanan Firestore & Validasi Skema',
    category: 'keamanan',
    summary:
      'Memperketat aturan akses Cloud Firestore agar setiap dokumen transaksi, sumber dana, anggaran, dan pengingat terisolasi per akun pemilik.',
    items: [
      'Penambahan aturan validasi tipe data, batas panjang karakter, dan rentang nominal pada firestore.rules.',
      'Verifikasi kepemilikan fundingSourceId lintas koleksi saat menyimpan transaksi dan pengingat tagihan.',
      'Penyimpanan token akses Google Sheets secara ketat di memori sesi tanpa menyimpannya ke localStorage.',
    ],
  },
  {
    id: 'v1.7.0',
    version: 'v1.7.0',
    date: '2026-10-30',
    title: 'Pilihan 4 Tema Warna & 3 Tata Letak Workspace',
    category: 'fitur',
    summary:
      'Menambahkan modal pengaturan tampilan untuk memilih tema warna serta gaya tata letak yang sesuai dengan preferensi perangkat.',
    items: [
      'Empat tema warna: Zamrud Terang, Samudra Biru, Krem Hangat, dan Malam Gelap (dark mode penuh).',
      'Tiga tata letak: Sidebar Klasik, Atas Terpadu, dan Ringkas & Padat untuk pemindaian data cepat.',
    ],
  },
  {
    id: 'v1.6.0',
    version: 'v1.6.0',
    date: '2026-10-14',
    title: 'Integrasi Laporan Google Sheets Empat Tab',
    category: 'fitur',
    summary:
      'Menghubungkan aplikasi langsung ke Google Sheets API untuk membuat, menautkan, dan menyinkronkan laporan keuangan keluarga.',
    items: [
      'Pembuatan file Google Sheets otomatis dengan 4 tab terstruktur: Ringkasan, Buku Kas, Sumber Dana, dan Anggaran.',
      'Dukungan menautkan spreadsheet yang sudah ada melalui URL atau ID dan pratinjau langsung isi sheet di dalam aplikasi.',
      'Dialog konfirmasi eksplisit sebelum memperbarui data di Google Sheets.',
    ],
  },
  {
    id: 'v1.5.2',
    version: 'v1.5.2',
    date: '2026-09-29',
    title: 'Perbaikan Penentuan Bulan Tagihan Lunas & Selisih Zona Waktu',
    category: 'perbaikan',
    summary:
      'Memperbaiki perhitungan hari jatuh tempo tagihan pada akhir bulan serta konsistensi format tanggal lokal YYYY-MM-DD.',
    items: [
      'Menyelaraskan kalkulasi tanggal jatuh tempo untuk bulan berjumlah 28, 29, atau 30 hari.',
      'Memastikan tombol Bayar Tagihan langsung mengisi formulir transaksi dan menandai status lunas bulan berjalan.',
    ],
  },
  {
    id: 'v1.5.0',
    version: 'v1.5.0',
    date: '2026-09-18',
    title: 'Pengingat Tagihan Rutin & Pusat Notifikasi Langsung',
    category: 'fitur',
    summary:
      'Menambahkan jadwal pengingat tagihan bulanan seperti KPR, listrik, internet, dan kiriman orang tua beserta notifikasi browser.',
    items: [
      'Status otomatis untuk tagihan Terlambat, Jatuh Tempo Hari Ini, Mendatang, dan Lunas Bulan Ini.',
      'Pusat notifikasi langsung yang memantau tagihan mendesak, anggaran mendekati/melebihi batas, dan saldo negatif.',
      'Opsi izin notifikasi browser serta tombol muat contoh pengingat rutin.',
    ],
  },
  {
    id: 'v1.4.0',
    version: 'v1.4.0',
    date: '2026-09-02',
    title: 'Manajemen Anggaran Bulanan per Kategori',
    category: 'fitur',
    summary:
      'Menambahkan menu Anggaran agar keluarga dapat menetapkan batas maksimal pengeluaran bulanan pada tiap kategori.',
    items: [
      'Bilah progres realisasi anggaran terhadap batas bulanan dengan indikator Aman, Mendekati Batas, dan Melebihi Batas.',
      'Integrasi sisa atau selisih anggaran ke halaman Ringkasan dan laporan Google Sheets.',
    ],
  },
  {
    id: 'v1.3.0',
    version: 'v1.3.0',
    date: '2026-08-20',
    title: 'Grafik Donat Pengeluaran Interaktif',
    category: 'peningkatan',
    summary:
      'Menambahkan visualisasi grafik donat interaktif untuk memetakan porsi pengeluaran rumah tangga berdasarkan kategori.',
    items: [
      'Klik potongan grafik atau baris kategori untuk langsung menyaring transaksi terkait di Buku Kas.',
      'Menampilkan persentase kontribusi masing-masing dari 9 pos pengeluaran keluarga.',
    ],
  },
  {
    id: 'v1.2.0',
    version: 'v1.2.0',
    date: '2026-08-08',
    title: 'Buku Kas Lengkap, Filter Kategori, & Sumber Dana Terpisah',
    category: 'fitur',
    summary:
      'Menghadirkan manajemen sumber dana (Rekening Bank, Tunai, E-Wallet, Tabungan) dan pencatatan Buku Kas dengan filter pencarian.',
    items: [
      'Sembilan pos pengeluaran rumah tangga standar dan lima kategori pemasukan keluarga.',
      'Pencatatan anggota keluarga (Ayah, Ibu, Bersama) dan perhitungan saldo berjalan tiap sumber dana secara real-time.',
      'Tombol Muat Contoh Data untuk pengguna baru agar dapat langsung mencoba alur aplikasi.',
    ],
  },
  {
    id: 'v1.0.0',
    version: 'v1.0.0',
    date: '2026-07-25',
    title: 'Rilis Awal Fondasi Aplikasi Kas Keluarga',
    category: 'fitur',
    summary:
      'Peluncuran pertama aplikasi pencatatan keuangan keluarga berbasis React, TypeScript, Tailwind CSS, dan Firebase Cloud Firestore.',
    items: [
      'Halaman masuk aman menggunakan Google Authentication (AuthGate) dan pembuatan profil keluarga otomatis.',
      'Ringkasan 4 kartu KPI utama: Total Saldo Dana, Pemasukan Bulanan, Pengeluaran Bulanan, dan Arus Kas Bersih.',
      'Sinkronisasi data transaksi secara real-time menggunakan Firestore snapshot listener.',
    ],
  },
];

const CUSTOM_CHANGELOG_KEY = 'kas_keluarga_custom_changelog_v1';

export function getCustomChangelogEntries(): ChangelogEntry[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_CHANGELOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomChangelogEntries(entries: ChangelogEntry[]): void {
  try {
    window.localStorage.setItem(CUSTOM_CHANGELOG_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage errors
  }
}
