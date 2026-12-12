import { readFile } from 'node:fs/promises';

const articles = [
  {
    slug: 'wawancara-metode-star',
    category: 'wawancara-seleksi',
    title: 'Menjawab Pertanyaan Wawancara dengan Metode STAR',
    excerpt: 'Cara memilih pengalaman yang relevan dan menceritakan situasi, tugas, tindakan, serta hasil dengan jelas saat wawancara.'
  },
  {
    slug: 'kerja-pertama-fresh-graduate',
    category: 'awal-karier',
    title: 'Panduan Mencari Kerja Pertama untuk Fresh Graduate',
    excerpt: 'Pilih posisi yang sesuai, gali pengalaman dari proyek atau organisasi, dan susun pencarian kerja yang bisa dievaluasi.'
  },
  {
    slug: 'seleksi-cv-konsisten',
    category: 'rekrutmen',
    title: 'Cara HRD Menyeleksi CV dengan Kriteria yang Konsisten',
    excerpt: 'Panduan untuk menyepakati kebutuhan posisi, menyusun rubrik sederhana, dan membawa bukti dari CV ke tahap wawancara.'
  },
  {
    slug: 'onboarding-30-hari',
    category: 'operasional-hr',
    title: 'Menyusun Onboarding 30 Hari untuk Karyawan Baru',
    excerpt: 'Contoh tahapan onboarding dari persiapan hari pertama hingga evaluasi, dengan peran yang jelas untuk HRD dan atasan langsung.'
  },
  {
    slug: 'memilih-skill-untuk-karier',
    category: 'pengembangan-skill',
    title: 'Memilih Skill yang Tepat untuk Langkah Karier Berikutnya',
    excerpt: 'Gunakan contoh lowongan, latihan, dan umpan balik untuk menentukan keterampilan yang paling berguna bagi tujuan kariermu.'
  },
  {
    slug: 'memilih-lowongan-yang-cocok',
    category: 'pencarian-kerja',
    title: 'Cara Memilih Lowongan yang Cocok Sebelum Melamar',
    excerpt: 'Bandingkan tugas, syarat, lokasi, dan pola kerja sebelum menentukan lowongan yang akan diprioritaskan.'
  },
  {
    slug: 'portofolio-untuk-peran-nonkreatif',
    category: 'cv-portofolio',
    title: 'Membuat Portofolio untuk Pekerjaan Nonkreatif',
    excerpt: 'Pilih dan jelaskan contoh laporan, administrasi, atau proses kerja tanpa membagikan data internal.'
  },
  {
    slug: 'berpindah-bidang-karier',
    category: 'perencanaan-karier',
    title: 'Berpindah Bidang Karier dengan Langkah yang Terukur',
    excerpt: 'Uji tugas dunia kerja yang baru, terjemahkan pengalaman lama, dan cari jembatan menuju peran tujuan.'
  },
  {
    slug: 'magang-dengan-target-belajar',
    category: 'awal-karier',
    title: 'Cara Menjalani Magang dengan Target Belajar yang Jelas',
    excerpt: 'Panduan menyepakati target, meminta umpan balik, dan membawa bukti hasil belajar dari pengalaman magang.'
  },
  {
    slug: 'tes-kerja-take-home',
    category: 'wawancara-seleksi',
    title: 'Menyiapkan Tes Kerja Take-Home yang Mudah Dinilai',
    excerpt: 'Atur waktu, jelaskan asumsi, dan serahkan hasil tes yang dapat dibuka serta diperiksa dengan mudah.'
  },
  {
    slug: 'membahas-gaji-dengan-perekrut',
    category: 'kompensasi-benefit',
    title: 'Cara Membahas Ekspektasi Gaji dengan Perekrut',
    excerpt: 'Siapkan rentang, pertanyaan tentang komponen paket, dan catatan untuk membandingkan tawaran kerja.'
  },
  {
    slug: 'umpan-balik-satu-lawan-satu',
    category: 'kinerja-talent',
    title: 'Memberi Umpan Balik dalam Pertemuan Satu Lawan Satu',
    excerpt: 'Gunakan contoh kerja, dengarkan hambatan, dan sepakati tindakan serta dukungan yang bisa ditinjau kembali.'
  },
  {
    slug: 'prioritas-kerja-saat-permintaan-menumpuk',
    category: 'kehidupan-kerja',
    title: 'Menentukan Prioritas Saat Permintaan Kerja Menumpuk',
    excerpt: 'Susun antrean pekerjaan, bandingkan dampak, dan komunikasikan pilihan saat waktu dan kapasitas terbatas.'
  },
  {
    slug: 'menulis-iklan-lowongan-yang-jelas',
    category: 'rekrutmen',
    title: 'Cara Menulis Iklan Lowongan yang Jelas bagi Pelamar',
    excerpt: 'Praktik menyusun judul, tanggung jawab, syarat, lokasi, dan instruksi lamaran yang mudah dipahami.'
  },
  {
    slug: 'komunikasi-status-kandidat',
    category: 'employer-branding',
    title: 'Cara Memberi Kabar Status Lamaran kepada Kandidat',
    excerpt: 'Rancang pembaruan status, undangan, dan penutupan proses yang membantu kandidat merencanakan langkah berikutnya.'
  },
  {
    slug: 'serah-terima-pekerjaan-yang-rapi',
    category: 'operasional-hr',
    title: 'Membuat Serah Terima Pekerjaan yang Mudah Dilanjutkan',
    excerpt: 'Siapkan catatan status, prioritas, akses, dan pemilik keputusan saat tugas berpindah tangan.'
  },
  {
    slug: 'rapat-tim-dengan-keputusan-jelas',
    category: 'kepemimpinan-budaya',
    title: 'Menjalankan Rapat Tim yang Menghasilkan Keputusan',
    excerpt: 'Tentukan keluaran, bagi peran, dan catat apa yang diputuskan serta siapa yang menjalankan langkah berikutnya.'
  },
  {
    slug: 'kolaborasi-tim-hibrida',
    category: 'kehidupan-kerja',
    title: 'Menata Kolaborasi untuk Tim Hibrida',
    excerpt: 'Buat keputusan, bahan kerja, dan jalur komunikasi mudah diakses anggota tim di berbagai lokasi.'
  },
  {
    slug: 'delegasi-pekerjaan-dengan-jelas',
    category: 'kepemimpinan-budaya',
    title: 'Cara Mendelegasikan Pekerjaan dengan Batas yang Jelas',
    excerpt: 'Jelaskan hasil, kewenangan, dukungan, dan waktu pemeriksaan agar tanggung jawab bisa berpindah dengan jelas.'
  },
  {
    slug: 'metrik-funnel-rekrutmen',
    category: 'teknologi-hr',
    title: 'Menyusun Metrik Funnel Rekrutmen yang Bisa Ditindaklanjuti',
    excerpt: 'Definisikan tahap, waktu tunggu, dan ukuran yang dapat membantu mengurai hambatan proses seleksi.'
  },
  {
    slug: 'menyusun-wawancara-panel',
    category: 'rekrutmen',
    title: 'Menyusun Wawancara Panel yang Konsisten',
    excerpt: 'Bagikan tanggung jawab panelis, siapkan pertanyaan, dan bahas penilaian berdasarkan contoh jawaban kandidat.'
  },
  {
    slug: 'pelatihan-yang-terpakai-di-pekerjaan',
    category: 'pengembangan-skill',
    title: 'Merancang Pelatihan yang Terpakai di Pekerjaan',
    excerpt: 'Hubungkan kebutuhan belajar dengan praktik, dukungan atasan, dan perubahan yang dapat dilihat pada hasil kerja.'
  },
  {
    slug: 'mobilitas-karier-di-dalam-perusahaan',
    category: 'perencanaan-karier',
    title: 'Merencanakan Mobilitas Karier di Dalam Perusahaan',
    excerpt: 'Cari kesempatan lintas tim, tunjukkan kesiapan, dan sepakati transisi yang bisa dijalankan kedua unit.'
  },
  {
    slug: 'profil-perusahaan-yang-membantu-pelamar',
    category: 'employer-branding',
    title: 'Menulis Profil Perusahaan yang Membantu Pelamar',
    excerpt: 'Jelaskan bisnis, lokasi, cara tim bekerja, serta informasi yang dapat dipakai kandidat sebelum mengirim lamaran.'
  },
  {
    slug: 'menggunakan-ai-untuk-draf-kerja',
    category: 'tren-dunia-kerja',
    title: 'Menguji Penggunaan AI untuk Menyusun Draf Kerja',
    excerpt: 'Rancang percobaan terbatas, pilih bahan yang boleh dipakai, dan tinjau hasil sebelum digunakan di luar tim.'
  },
  {
    slug: 'membangun-jejaring-profesional',
    category: 'perencanaan-karier',
    title: 'Membangun Jejaring Profesional Tanpa Harus Datang ke Acara Besar',
    excerpt: 'Mulai dari pertanyaan yang spesifik, percakapan singkat, dan tindak lanjut yang menghargai waktu rekan.'
  },
  {
    slug: 'kembali-bekerja-setelah-jeda-karier',
    category: 'perencanaan-karier',
    title: 'Cara Kembali Bekerja Setelah Jeda Karier',
    excerpt: 'Kenali kondisi kerja yang sesuai, perbarui contoh pengalaman, dan uji kesiapan melalui langkah kecil.'
  },
  {
    slug: 'persiapan-wawancara-video',
    category: 'wawancara-seleksi',
    title: 'Persiapan Wawancara Kerja Lewat Video',
    excerpt: 'Siapkan perangkat, ruang kerja, bahan presentasi, dan cara melanjutkan percakapan bila koneksi terganggu.'
  },
  {
    slug: 'matriks-kompetensi-untuk-tim',
    category: 'pengembangan-skill',
    title: 'Membuat Matriks Kompetensi yang Berguna untuk Tim',
    excerpt: 'Petakan keterampilan, siapkan pengganti untuk tugas penting, dan hubungkan kebutuhan belajar dengan praktik.'
  },
  {
    slug: 'evaluasi-awal-karyawan-baru',
    category: 'kinerja-talent',
    title: 'Cara Menjalankan Evaluasi Awal Karyawan Baru',
    excerpt: 'Tinjau capaian dengan bukti kerja, periksa dukungan yang tersedia, dan sepakati langkah pengembangan berikutnya.'
  },
  {
    slug: 'tindak-lanjut-setelah-wawancara',
    category: 'wawancara-seleksi',
    title: 'Cara Menindaklanjuti Wawancara Kerja dengan Tepat',
    excerpt: 'Tentukan kapan menghubungi perekrut, apa yang perlu dikirim, dan bagaimana memakai waktu tunggu secara produktif.'
  },
  {
    slug: 'memilih-sertifikasi-profesional',
    category: 'pengembangan-skill',
    title: 'Memilih Sertifikasi yang Relevan dengan Tujuan Karier',
    excerpt: 'Periksa kebutuhan lowongan, cara penilaian, dan bukti kerja sebelum memutuskan mengikuti program sertifikasi.'
  },
  {
    slug: 'memilih-dan-menyiapkan-referensi-kerja',
    category: 'cv-portofolio',
    title: 'Cara Memilih dan Menyiapkan Referensi Kerja',
    excerpt: 'Pilih orang yang memahami kontribusimu, minta izin, dan bagikan konteks yang dibutuhkan sebelum mereka dihubungi.'
  },
  {
    slug: 'karier-spesialis-tanpa-menjadi-manajer',
    category: 'perencanaan-karier',
    title: 'Mengembangkan Karier sebagai Spesialis Tanpa Menjadi Manajer',
    excerpt: 'Bangun kedalaman keahlian dan perluas kontribusi melalui proyek, standar kerja, serta pendampingan rekan.'
  },
  {
    slug: 'menjadwalkan-seleksi-lintas-lokasi',
    category: 'rekrutmen',
    title: 'Menjadwalkan Seleksi Kandidat untuk Beberapa Lokasi',
    excerpt: 'Satukan jadwal, perjelas peran perekrut dan pengelola lokasi, dan siapkan cara menghadapi perubahan undangan.'
  },
  {
    slug: 'basis-pengetahuan-hr-untuk-karyawan',
    category: 'operasional-hr',
    title: 'Membangun Basis Pengetahuan HR untuk Pertanyaan Karyawan',
    excerpt: 'Buat jawaban yang mudah dicari, tetapkan pemilik informasi, dan perbarui panduan berdasarkan penggunaan nyata.'
  },
  {
    slug: 'percakapan-stay-interview',
    category: 'kinerja-talent',
    title: 'Cara Menjalankan Stay Interview yang Berguna bagi Tim',
    excerpt: 'Gali pengalaman kerja, pilih hambatan yang dapat ditindaklanjuti, dan sampaikan kembali hasil percakapan.'
  },
  {
    slug: 'menyelesaikan-perbedaan-pendapat-lintas-tim',
    category: 'kepemimpinan-budaya',
    title: 'Menyelesaikan Perbedaan Pendapat Antar Tim',
    excerpt: 'Petakan kebutuhan tiap bagian, sepakati kriteria keputusan, dan tentukan tanggung jawab setelah diskusi.'
  },
  {
    slug: 'pengalaman-seleksi-yang-mudah-diakses',
    category: 'employer-branding',
    title: 'Membuat Proses Seleksi yang Lebih Mudah Diakses Kandidat',
    excerpt: 'Perjelas undangan, sediakan jalur permintaan penyesuaian, dan jaga konsistensi bukti yang digunakan dalam penilaian.'
  },
  {
    slug: 'merancang-survei-pengalaman-karyawan',
    category: 'teknologi-hr',
    title: 'Merancang Survei Pengalaman Karyawan yang Bisa Ditindaklanjuti',
    excerpt: 'Pilih pertanyaan berdasarkan keputusan yang perlu dibuat serta rencanakan cara membaca dan menggunakan hasilnya.'
  },
  {
    slug: 'mencari-kerja-saat-masih-bekerja',
    category: 'pencarian-kerja',
    title: 'Mencari Kerja Baru Saat Masih Bekerja',
    excerpt: 'Susun waktu, jaga privasi pencarian, dan atur proses seleksi sambil memenuhi tanggung jawab pekerjaan sekarang.'
  },
  {
    slug: 'pencapaian-cv-tanpa-angka',
    category: 'cv-portofolio',
    title: 'Menulis Pencapaian di CV Saat Tidak Punya Angka',
    excerpt: 'Tunjukkan kontribusi melalui perubahan, hasil, dan pengguna hasil kerja ketika angka kinerja tidak tersedia.'
  },
  {
    slug: 'membahas-kenaikan-gaji-dengan-atasan',
    category: 'kompensasi-benefit',
    title: 'Mempersiapkan Pembahasan Kenaikan Gaji dengan Atasan',
    excerpt: 'Bawa bukti perubahan tanggung jawab, pahami jalur pembahasan, dan sepakati tindak lanjut yang jelas.'
  },
  {
    slug: 'belajar-melalui-job-shadowing',
    category: 'pengembangan-skill',
    title: 'Belajar Keterampilan Baru melalui Job Shadowing',
    excerpt: 'Amati keputusan dalam tugas nyata, susun pertanyaan, lalu ubah hasil pengamatan menjadi latihan yang bisa diperiksa.'
  },
  {
    slug: 'menyepakati-norma-kerja-tim-baru',
    category: 'kepemimpinan-budaya',
    title: 'Menyepakati Norma Kerja untuk Tim yang Baru Dibentuk',
    excerpt: 'Pilih kesepakatan awal tentang komunikasi, keputusan, dan bantuan, lalu uji saat pekerjaan mulai berjalan.'
  },
  {
    slug: 'simulasi-kerja-untuk-seleksi',
    category: 'rekrutmen',
    title: 'Merancang Simulasi Kerja untuk Seleksi Kandidat',
    excerpt: 'Buat contoh tugas yang relevan, sediakan bahan yang setara, dan sepakati rubrik sebelum menilai hasil.'
  },
  {
    slug: 'program-buddy-karyawan-baru',
    category: 'operasional-hr',
    title: 'Membangun Program Buddy untuk Karyawan Baru',
    excerpt: 'Tentukan peran pendamping, waktu bertanya, dan cara membantu karyawan baru sampai lebih mandiri.'
  },
  {
    slug: 'target-kinerja-tim-yang-bisa-ditinjau',
    category: 'kinerja-talent',
    title: 'Menyusun Target Kinerja Tim yang Bisa Ditinjau',
    excerpt: 'Hubungkan sasaran dengan hasil kerja, pilih ukuran yang dapat diperiksa, dan gunakan tinjauan untuk menyesuaikan tindakan.'
  },
  {
    slug: 'kalender-konten-karier-untuk-pelamar',
    category: 'employer-branding',
    title: 'Membuat Kalender Konten Karier yang Menjawab Pertanyaan Pelamar',
    excerpt: 'Rencanakan materi yang membantu orang memahami perusahaan dan proses seleksi pada saat mereka membutuhkannya.'
  },
  {
    slug: 'inventaris-alat-digital-hr',
    category: 'teknologi-hr',
    title: 'Membuat Inventaris Alat Digital yang Dipakai Tim HR',
    excerpt: 'Petakan fungsi alat, pemilik, perpindahan informasi, dan alternatif yang dapat dipakai saat proses terganggu.'
  },
  {
    slug: 'proyek-kuliah-sebagai-bukti-kerja',
    category: 'awal-karier',
    title: 'Mengubah Proyek Kuliah Menjadi Bukti Kesiapan Kerja',
    excerpt: 'Pilih tugas kuliah yang relevan, uraikan kontribusi pribadi, dan siapkan contoh yang mudah dipahami perekrut.'
  },
  {
    slug: 'batas-komunikasi-di-luar-jam-kerja',
    category: 'kehidupan-kerja',
    title: 'Menetapkan Batas Komunikasi di Luar Jam Kerja',
    excerpt: 'Sepakati jenis pesan yang dapat menunggu, jalur untuk hambatan mendesak, dan siapa yang menangani saat orang lain tidak tersedia.'
  },
  {
    slug: 'berpindah-alat-kerja-tanpa-menghambat-tim',
    category: 'tren-dunia-kerja',
    title: 'Berpindah Alat Kerja Tanpa Menghambat Pekerjaan Tim',
    excerpt: 'Uji perpindahan alat, periksa kualitas informasi, dan siapkan cara cadangan agar pekerjaan tetap berjalan.'
  },
  {
    slug: 'belajar-dari-proyek-dengan-retrospektif',
    category: 'pengembangan-skill',
    title: 'Belajar dari Proyek Selesai lewat Retrospektif',
    excerpt: 'Bandingkan rencana dan kejadian, pisahkan bukti dari dugaan, lalu pilih satu praktik yang dapat diuji pada proyek berikutnya.'
  },
  {
    slug: 'pertanyaan-untuk-calon-atasan-saat-wawancara',
    category: 'wawancara-seleksi',
    title: 'Pertanyaan yang Layak Diajukan kepada Calon Atasan saat Wawancara',
    excerpt: 'Gali contoh tanggung jawab, cara mengambil keputusan, dan dukungan untuk orang baru sebelum menilai kecocokan pekerjaan.'
  },
  {
    slug: 'wawancara-telepon-untuk-seleksi-awal',
    category: 'rekrutmen',
    title: 'Merancang Wawancara Telepon untuk Seleksi Awal',
    excerpt: 'Pilih informasi yang perlu dikonfirmasi, siapkan pertanyaan inti, dan catat bukti yang membantu tahap seleksi berikutnya.'
  },
  {
    slug: 'membahas-perubahan-tanggung-jawab-kerja',
    category: 'hubungan-kerja',
    title: 'Cara Membahas Perubahan Tanggung Jawab Kerja dengan Atasan',
    excerpt: 'Samakan pemahaman tentang tugas baru, batas kewenangan, kapasitas, serta dukungan dan waktu tinjauan.'
  },
  {
    slug: 'menangani-permintaan-hr-dari-banyak-lokasi',
    category: 'operasional-hr',
    title: 'Menangani Permintaan HR dari Banyak Lokasi',
    excerpt: 'Tetapkan jalur masuk, penanggung jawab, dan pembaruan status agar permintaan dapat dilanjutkan antar lokasi.'
  },
  {
    slug: 'cerita-karyawan-untuk-halaman-karier',
    category: 'employer-branding',
    title: 'Menulis Cerita Karyawan yang Berguna untuk Halaman Karier',
    excerpt: 'Pilih pengalaman kerja yang konkret, jaga persetujuan narasumber, dan beri konteks yang bisa dipakai pelamar.'
  },
  {
    slug: 'mencatat-lamaran-dengan-spreadsheet',
    category: 'pencarian-kerja',
    title: 'Mengelola Pencarian Kerja dengan Catatan Lamaran yang Rapi',
    excerpt: 'Susun catatan posisi, kontak, tenggat, dan tindak lanjut agar kamu tahu apa yang harus dilakukan setiap minggu.'
  },
  {
    slug: 'memeriksa-kronologi-pengalaman-di-cv',
    category: 'cv-portofolio',
    title: 'Merapikan Kronologi Pengalaman Kerja di CV',
    excerpt: 'Periksa tanggal, jabatan, proyek bersamaan, dan perpindahan internal agar pembaca mudah mengikuti perjalanan kariermu.'
  },
  {
    slug: 'menghadapi-diskusi-kelompok-seleksi-kerja',
    category: 'wawancara-seleksi',
    title: 'Cara Berkontribusi dalam Diskusi Kelompok Saat Seleksi Kerja',
    excerpt: 'Baca instruksi, libatkan peserta lain, dan bantu kelompok mencapai keputusan dalam waktu yang tersedia.'
  },
  {
    slug: 'latihan-rekonsiliasi-data-di-spreadsheet',
    category: 'pengembangan-skill',
    title: 'Belajar Rekonsiliasi Data dengan Latihan Spreadsheet',
    excerpt: 'Cocokkan dua daftar, cari selisih, dan buat catatan pemeriksaan menggunakan contoh transaksi fiktif.'
  },
  {
    slug: 'membandingkan-dua-tawaran-kerja-tertulis',
    category: 'kompensasi-benefit',
    title: 'Membandingkan Dua Tawaran Kerja Sebelum Memberi Jawaban',
    excerpt: 'Susun perbandingan gaji, benefit, jadwal, dan ruang belajar berdasarkan informasi tertulis serta prioritas pribadimu.'
  },
  {
    slug: 'memperbaiki-data-karyawan-di-hr',
    category: 'operasional-hr',
    title: 'Menangani Permintaan Koreksi Data Karyawan di HR',
    excerpt: 'Kelola perubahan data pribadi dan pekerjaan dengan pemeriksaan sumber, pencatatan, dan konfirmasi kepada pemohon.'
  },
  {
    slug: 'menyiapkan-permintaan-rekrutmen',
    category: 'rekrutmen',
    title: 'Menyusun Permintaan Rekrutmen Sebelum Lowongan Dibuka',
    excerpt: 'Bantu tim menjelaskan kebutuhan posisi, waktu perekrutan, dan siapa yang menyetujui pembukaan lowongan.'
  },
  {
    slug: 'membandingkan-penilaian-kinerja-antar-manajer',
    category: 'kinerja-talent',
    title: 'Menyelaraskan Penilaian Kinerja Antar Manajer',
    excerpt: 'Periksa contoh kerja, samakan penerapan standar, dan dokumentasikan alasan penilaian dengan jelas.'
  },
  {
    slug: 'memimpin-rekan-kerja-setelah-promosi',
    category: 'kepemimpinan-budaya',
    title: 'Memimpin Mantan Rekan Setim Setelah Promosi',
    excerpt: 'Bicarakan perubahan peran, jelaskan dasar pembagian pekerjaan, dan atur percakapan awal dengan anggota tim.'
  },
  {
    slug: 'merapikan-data-jabatan-untuk-laporan-hr',
    category: 'teknologi-hr',
    title: 'Merapikan Data Jabatan untuk Laporan HR',
    excerpt: 'Satukan penamaan peran, simpan riwayat perubahan, dan periksa hasil pemetaan sebelum menggunakan laporan.'
  },
  {
    slug: 'menilai-kesiapan-relokasi-kerja',
    category: 'perencanaan-karier',
    title: 'Menilai Kesiapan Relokasi untuk Pekerjaan di Kota Lain',
    excerpt: 'Periksa lokasi penempatan, rencana pindah, dan kebutuhan rumah tangga sebelum memutuskan bekerja di kota lain.'
  },
  {
    slug: 'meminta-bantuan-saat-pekerjaan-pertama',
    category: 'awal-karier',
    title: 'Cara Meminta Bantuan saat Menjalani Pekerjaan Pertama',
    excerpt: 'Kenali kapan tugas perlu dibicarakan, siapkan contoh, dan ajukan pertanyaan yang mudah ditanggapi rekan kerja.'
  },
  {
    slug: 'menata-ruang-fokus-di-kantor-terbuka',
    category: 'kehidupan-kerja',
    title: 'Menata Waktu Fokus di Kantor Terbuka',
    excerpt: 'Kenali pekerjaan yang perlu perhatian penuh dan atur waktu, ruang, serta cara rekan menghubungimu.'
  },
  {
    slug: 'menyiapkan-stand-perusahaan-di-bursa-kerja',
    category: 'employer-branding',
    title: 'Menyiapkan Stan Perusahaan yang Informatif di Bursa Kerja',
    excerpt: 'Bantu pengunjung memahami peran, berbicara dengan perwakilan tim, dan mengambil langkah berikutnya setelah acara.'
  },
  {
    slug: 'mengelola-perubahan-jadwal-bergilir',
    category: 'operasional-hr',
    title: 'Mengelola Perubahan Jadwal Kerja Bergilir',
    excerpt: 'Susun alur perubahan giliran kerja yang memperjelas waktu, cakupan petugas, dan konfirmasi dari tim terkait.'
  },
  {
    slug: 'membaca-grafik-untuk-keputusan-kerja',
    category: 'pengembangan-skill',
    title: 'Membaca Grafik untuk Mengambil Keputusan di Tempat Kerja',
    excerpt: 'Periksa sumbu, perbandingan, dan cakupan data sebelum menyimpulkan apa yang perlu dilakukan dari sebuah grafik.'
  },
  {
    slug: 'menjelaskan-keputusan-dalam-presentasi-seleksi',
    category: 'wawancara-seleksi',
    title: 'Menjelaskan Keputusan dalam Presentasi Seleksi Kerja',
    excerpt: 'Susun presentasi yang memperlihatkan pilihan, alasan, asumsi, dan cara menjawab pertanyaan dari penilai.'
  },
  {
    slug: 'memeriksa-dashboard-absensi-sebelum-dibagikan',
    category: 'teknologi-hr',
    title: 'Memeriksa Dashboard Absensi Sebelum Dibagikan ke Manajer',
    excerpt: 'Periksa kelengkapan, definisi status, serta tingkat rincian dashboard absensi sesuai kebutuhan pembaca.'
  },
  {
    slug: 'menata-program-rujukan-karyawan',
    category: 'rekrutmen',
    title: 'Menata Program Rujukan Kandidat dari Karyawan',
    excerpt: 'Sediakan jalur rujukan yang jelas, hormati privasi kandidat, dan gunakan standar penilaian yang konsisten.'
  },
  {
    slug: 'menyiapkan-pengganti-untuk-peran-kritis',
    category: 'kinerja-talent',
    title: 'Menyiapkan Pengganti untuk Peran Kritis dalam Tim',
    excerpt: 'Petakan keputusan dan tanggung jawab penting, siapkan kesempatan latihan, dan uji kesiapan pengganti melalui skenario.'
  }
];

export async function seedArticles(client) {
  const data = await Promise.all(articles.map(async article => {
    const file = new URL('./articles/' + article.slug + '.md', import.meta.url);
    const markdown = await readFile(file, 'utf8');
    const body = markdown.trim().split(/\r?\n\s*\r?\n/).map(block => block.startsWith('## ')
      ? { type: 'heading', text: block.slice(3).trim() }
      : { type: 'paragraph', text: block.trim() });
    return { ...article, body };
  }));

  const catalog = JSON.stringify(data);
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO articles (code, category_code)
       SELECT slug, category FROM jsonb_to_recordset($1::jsonb) AS catalog(slug text, category text)
       ON CONFLICT (code) DO NOTHING`,
      [catalog]
    );
    await client.query(
      `INSERT INTO article_translations (article_id, locale, slug, title, excerpt, body, published_at)
       SELECT articles.id, 'id', catalog.slug, catalog.title, catalog.excerpt, catalog.body, now()
       FROM jsonb_to_recordset($1::jsonb) AS catalog(slug text, title text, excerpt text, body jsonb)
       JOIN articles ON articles.code = catalog.slug
       ON CONFLICT (article_id, locale) DO NOTHING`,
      [catalog]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
