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
  },
  {
    slug: 'menulis-iklan-cari-kerja-untuk-posisi-operasional',
    category: 'pencarian-kerja',
    title: 'Menulis Iklan Cari Kerja untuk Posisi Operasional',
    excerpt: 'Pilih posisi dan wilayah yang jelas, tulis contoh tugas yang dikuasai, lalu atur cara pemberi kerja dapat menghubungi Anda.'
  },
  {
    slug: 'menulis-cv-saat-proyek-freelance-berbarengan',
    category: 'cv-portofolio',
    title: 'Cara Menulis CV Saat Proyek Freelance Berbarengan',
    excerpt: 'Kelompokkan proyek lepas dan jelaskan durasi, tanggung jawab, serta hasil agar pengalaman yang waktunya bertumpuk mudah dipahami.'
  },
  {
    slug: 'hari-pertama-kerja-sebagai-kasir',
    category: 'awal-karier',
    title: 'Menjalani Hari Pertama Kerja sebagai Kasir',
    excerpt: 'Pelajari urutan transaksi, kenali petugas yang bisa membantu, dan pilih latihan untuk giliran berikutnya.'
  },
  {
    slug: 'membahas-ketersediaan-jadwal-saat-wawancara',
    category: 'wawancara-seleksi',
    title: 'Membahas Ketersediaan Jadwal saat Wawancara Kerja',
    excerpt: 'Tanyakan contoh giliran kerja, pertimbangkan perjalanan, dan sampaikan jadwal yang sanggup Anda jalani.'
  },
  {
    slug: 'memeriksa-akses-saat-karyawan-pindah-tim',
    category: 'operasional-hr',
    title: 'Memeriksa Akses saat Karyawan Pindah Tim',
    excerpt: 'Petakan akses, dokumen, dan tanggung jawab yang harus dialihkan ketika karyawan berpindah ke tim lain.'
  },
  {
    slug: 'membuat-instruksi-kerja-yang-bisa-dicoba',
    category: 'pengembangan-skill',
    title: 'Membuat Instruksi Kerja yang Bisa Dicoba Orang Baru',
    excerpt: 'Tulis langkah yang dapat diikuti, jelaskan pengecualian, dan uji instruksi dengan orang yang belum mengerjakan tugasnya.'
  },
  {
    slug: 'memotret-tempat-kerja-untuk-halaman-karier',
    category: 'employer-branding',
    title: 'Memotret Tempat Kerja untuk Halaman Karier',
    excerpt: 'Pilih foto yang membantu pelamar memahami lokasi, perlengkapan, dan kegiatan kerja sehari-hari.'
  },
  {
    slug: 'menguji-pencarian-di-portal-karier',
    category: 'teknologi-hr',
    title: 'Menguji Pencarian Lowongan di Portal Karier',
    excerpt: 'Uji istilah pencarian, lokasi, status tayang, dan alur klik dari sudut pandang pelamar.'
  },
  {
    slug: 'merencanakan-rekrutmen-tenaga-musiman',
    category: 'rekrutmen',
    title: 'Merencanakan Rekrutmen Tenaga Musiman dari Pola Kerja',
    excerpt: 'Gunakan beban kerja dan jadwal giliran untuk menentukan jumlah posisi, waktu seleksi, dan persiapan kerja.'
  },
  {
    slug: 'menyelaraskan-instruksi-dari-dua-atasan',
    category: 'kepemimpinan-budaya',
    title: 'Menyelaraskan Instruksi dari Dua Atasan',
    excerpt: 'Cari titik benturan, usulkan susunan kerja yang bisa dijalankan, dan catat keputusan agar tim mendapat arahan yang sama.'
  },
  {
    slug: 'lamaran-tanpa-nama-perekrut',
    category: 'pencarian-kerja',
    title: 'Menyiapkan Lamaran Saat Nama Perekrut Tidak Tercantum',
    excerpt: 'Gunakan sapaan yang wajar, sebut posisi dan lokasi, lalu sertakan bukti pengalaman serta berkas yang mudah ditemukan.'
  },
  {
    slug: 'menulis-cv-untuk-dua-posisi-serumpun',
    category: 'cv-portofolio',
    title: 'Menyiapkan Dua Versi CV untuk Posisi yang Serumpun',
    excerpt: 'Susun satu catatan pengalaman dan pilih urutan bukti yang sesuai untuk dua posisi tanpa mengubah fakta riwayat kerja.'
  },
  {
    slug: 'menjelaskan-kesalahan-kerja-saat-wawancara',
    category: 'wawancara-seleksi',
    title: 'Cara Menceritakan Kesalahan Kerja saat Wawancara',
    excerpt: 'Pilih contoh yang dapat dijelaskan, uraikan dampaknya, dan tunjukkan kebiasaan kerja yang berubah setelah kejadian.'
  },
  {
    slug: 'mengelola-perlengkapan-kerja-pinjam-pakai',
    category: 'operasional-hr',
    title: 'Menata Daftar Pinjam Pakai Perlengkapan Kerja',
    excerpt: 'Tentukan barang yang perlu dilacak, catat kondisi saat diserahkan, dan siapkan alur pengembalian untuk tiap giliran.'
  },
  {
    slug: 'melanjutkan-seleksi-setelah-kandidat-mundur',
    category: 'rekrutmen',
    title: 'Melanjutkan Seleksi Setelah Kandidat Pilihan Mengundurkan Diri',
    excerpt: 'Tinjau kebutuhan posisi dan bukti seleksi sebelumnya, lalu putuskan kapan menghubungi kandidat lain atau membuka kembali iklan.'
  },
  {
    slug: 'memeriksa-data-kandidat-ganda',
    category: 'teknologi-hr',
    title: 'Memeriksa Data Kandidat Ganda di Sistem Rekrutmen',
    excerpt: 'Bedakan profil dari lamaran, periksa identitas dengan hati-hati, dan pertahankan riwayat seleksi saat mengoreksi data.'
  },
  {
    slug: 'membagi-kesempatan-bicara-dalam-rapat',
    category: 'kepemimpinan-budaya',
    title: 'Membagi Kesempatan Bicara dalam Rapat Tim',
    excerpt: 'Gunakan pertanyaan yang konkret, waktu menulis, dan giliran yang jelas untuk mengumpulkan masukan dari berbagai peran.'
  },
  {
    slug: 'berlatih-menjawab-email-pelanggan',
    category: 'pengembangan-skill',
    title: 'Cara Berlatih Menjawab Email Pelanggan dengan Jelas',
    excerpt: 'Kenali tujuan pelanggan, tulis langkah berikutnya, dan gunakan latihan singkat untuk memeriksa apakah jawaban mudah dipahami.'
  },
  {
    slug: 'dari-pramuniaga-ke-pengelola-persediaan',
    category: 'perencanaan-karier',
    title: 'Berpindah dari Pramuniaga ke Pekerjaan Persediaan',
    excerpt: 'Gunakan pengalaman di gerai untuk mempelajari alur stok dan menyiapkan bukti sebelum melamar ke bagian persediaan.'
  },
  {
    slug: 'mengatur-perjalanan-kerja-lintas-penempatan',
    category: 'kehidupan-kerja',
    title: 'Mengatur Perjalanan Kerja Saat Lokasi Penempatan Berganti',
    excerpt: 'Periksa titik masuk, hitung waktu perjalanan, dan sepakati cara mengabari tim ketika jadwal atau lokasi berubah.'
  },
  {
    slug: 'menanggapi-permintaan-sampel-kerja-lama',
    category: 'cv-portofolio',
    title: 'Saat Perekrut Meminta Sampel dari Pekerjaan Sebelumnya',
    excerpt: 'Pilih bukti yang ingin dinilai perekrut, gunakan materi publik yang sesuai, dan buat simulasi sendiri jika contoh lama memuat informasi internal.'
  },
  {
    slug: 'menangani-pertukaran-barang-di-gerai',
    category: 'awal-karier',
    title: 'Menangani Pertukaran Barang Saat Baru Bekerja di Gerai',
    excerpt: 'Pahami permintaan pelanggan, telusuri transaksi, dan catat pilihan pertukaran agar proses mudah dilanjutkan oleh petugas lain.'
  },
  {
    slug: 'mencatat-persetujuan-publikasi-testimoni',
    category: 'employer-branding',
    title: 'Mencatat Persetujuan Publikasi Testimoni Karyawan',
    excerpt: 'Tunjukkan konteks dan versi materi, simpan keputusan per kanal, serta siapkan cara menangani permintaan perubahan setelah terbit.'
  },
  {
    slug: 'menangani-ketidakhadiran-wawancara',
    category: 'rekrutmen',
    title: 'Apa yang Dilakukan HRD Saat Pelamar Belum Hadir Wawancara',
    excerpt: 'Periksa undangan, hubungi kandidat dengan pesan yang jelas, dan tentukan jadwal ulang berdasarkan langkah yang konsisten.'
  },
  {
    slug: 'membuat-daftar-pemeriksaan-serah-paket',
    category: 'pengembangan-skill',
    title: 'Membuat Daftar Pemeriksaan Sebelum Paket Diserahkan ke Kurir',
    excerpt: 'Cocokkan label, jumlah koli, dan tujuan pada titik serah terima. Gunakan alur terpisah untuk paket yang masih perlu diperiksa.'
  },
  {
    slug: 'mulai-bekerja-dengan-tim-lintas-bahasa',
    category: 'kepemimpinan-budaya',
    title: 'Cara Mulai Bekerja dengan Tim yang Menggunakan Beberapa Bahasa',
    excerpt: 'Pelajari istilah kerja, konfirmasi keputusan dengan kalimat singkat, dan jaga agar dokumen untuk tim berbeda tetap selaras.'
  },
  {
    slug: 'menguji-rencana-pengembangan-karyawan',
    category: 'kinerja-talent',
    title: 'Menguji Rencana Pengembangan Karyawan Lewat Pekerjaan Nyata',
    excerpt: 'Pilih satu kemampuan, siapkan kesempatan praktik, lalu gunakan contoh kerja untuk meninjau kemajuan dan kebutuhan dukungan.'
  },
  {
    slug: 'membuat-catatan-kunjungan-vendor',
    category: 'operasional-hr',
    title: 'Membuat Catatan Kunjungan Vendor yang Mudah Ditelusuri',
    excerpt: 'Catat kedatangan, penanggung jawab, dan status kunjungan agar resepsionis serta tim operasional bisa melanjutkan koordinasi.'
  },
  {
    slug: 'memilih-peran-pertama-di-ekspedisi',
    category: 'perencanaan-karier',
    title: 'Memilih Peran Pertama di Ekspedisi',
    excerpt: 'Bandingkan pekerjaan petugas loket, penyortir, kurir, dan admin pengiriman berdasarkan tugas sehari-hari sebelum memilih posisi.'
  },
  {
    slug: 'memperbarui-alamat-lowongan-setelah-tayang',
    category: 'teknologi-hr',
    title: 'Memperbarui Alamat Lowongan Setelah Iklan Tayang',
    excerpt: 'Bedakan lokasi kerja dan lokasi wawancara, cek filter wilayah di situs, dan perbarui undangan yang sudah diterima kandidat.'
  },
  {
    slug: 'menolak-tawaran-kerja-dengan-sopan',
    category: 'pencarian-kerja',
    title: 'Cara Menolak Tawaran Kerja dengan Sopan dan Jelas',
    excerpt: 'Siapkan keputusan, pilih penjelasan yang nyaman disampaikan, dan tanggapi pertanyaan perekrut tentang kemungkinan tawaran lain.'
  },
  {
    slug: 'menyusun-bukti-kerja-untuk-promosi',
    category: 'perencanaan-karier',
    title: 'Menyusun Bukti Kerja Sebelum Membahas Promosi',
    excerpt: 'Pahami tanggung jawab jabatan tujuan, kumpulkan contoh yang relevan, dan sepakati pengalaman yang perlu dicoba berikutnya.'
  },
  {
    slug: 'menjelaskan-proyek-yang-dihentikan-di-cv',
    category: 'cv-portofolio',
    title: 'Menjelaskan Proyek yang Dihentikan Sebelum Peluncuran di CV',
    excerpt: 'Tunjukkan tahap yang selesai, jelaskan kontribusi Anda, dan gunakan ruang lingkup yang tepat saat menuliskan hasil percobaan.'
  },
  {
    slug: 'membahas-hasil-tes-kerja-saat-wawancara',
    category: 'wawancara-seleksi',
    title: 'Membahas Hasil Tes Kerja Saat Wawancara',
    excerpt: 'Siapkan alasan di balik keputusan, jelaskan asumsi, dan bahas bagaimana hasil tes dapat diperbaiki ketika kondisi berubah.'
  },
  {
    slug: 'mengelola-jadwal-ruang-pelatihan',
    category: 'operasional-hr',
    title: 'Mengelola Jadwal Ruang Pelatihan Kantor',
    excerpt: 'Atur waktu persiapan, kebutuhan ruang, dan pembaruan undangan ketika beberapa kegiatan memakai tempat yang sama.'
  },
  {
    slug: 'meninjau-lamaran-mantan-karyawan',
    category: 'rekrutmen',
    title: 'Meninjau Lamaran dari Mantan Karyawan',
    excerpt: 'Nilai kesiapan untuk peran saat ini, gunakan riwayat kerja yang relevan, dan periksa pengalaman yang diperoleh sejak kandidat keluar.'
  },
  {
    slug: 'belajar-memeriksa-label-dan-satuan',
    category: 'pengembangan-skill',
    title: 'Cara Berlatih Memeriksa Label dan Satuan Barang',
    excerpt: 'Gunakan contoh produk untuk mencocokkan kode, varian, dan jumlah isi sebelum menerapkan pencatatan pada pekerjaan sehari-hari.'
  },
  {
    slug: 'menata-antrean-meja-layanan',
    category: 'kehidupan-kerja',
    title: 'Menata Antrean di Meja Layanan',
    excerpt: 'Bedakan pengunjung yang menunggu giliran dari permintaan yang masih diperiksa, lalu tentukan pembaruan yang perlu disampaikan.'
  },
  {
    slug: 'mencatat-sumber-lamaran-berbagai-kanal',
    category: 'teknologi-hr',
    title: 'Mencatat Sumber Lamaran dari Berbagai Kanal',
    excerpt: 'Tentukan definisi sumber, uji pelacakan tautan, dan baca jumlah lamaran bersama hasil pada tiap tahap seleksi.'
  },
  {
    slug: 'menyiapkan-kunjungan-tempat-kerja-kandidat',
    category: 'employer-branding',
    title: 'Menyiapkan Kunjungan Tempat Kerja untuk Calon Karyawan',
    excerpt: 'Pilih rute yang sesuai dengan posisi, jelaskan kegiatan sehari-hari, dan beri waktu bagi kandidat untuk bertanya.'
  },
  {
    slug: 'menyiapkan-hari-pertama-kerja-jarak-jauh',
    category: 'awal-karier',
    title: 'Menyiapkan Hari Pertama Kerja Jarak Jauh',
    excerpt: 'Konfirmasi agenda, siapkan jalur komunikasi cadangan, dan sepakati tugas pertama bersama tim.'
  },
  {
    slug: 'menulis-pelatihan-belum-selesai-di-cv',
    category: 'cv-portofolio',
    title: 'Cara Menulis Pelatihan yang Belum Selesai di CV',
    excerpt: 'Sebutkan status pelatihan dan pilih contoh praktik yang sudah bisa diperiksa oleh perekrut.'
  },
  {
    slug: 'menjawab-wawancara-tertulis',
    category: 'wawancara-seleksi',
    title: 'Menjawab Pertanyaan Wawancara Tertulis dengan Jelas',
    excerpt: 'Pilih contoh yang menjawab pertanyaan, jelaskan tindakan Anda, dan cek kembali jawaban sebelum dikirim.'
  },
  {
    slug: 'menilai-portofolio-desainer-dalam-seleksi',
    category: 'rekrutmen',
    title: 'Menilai Portofolio Desainer dalam Seleksi Kerja',
    excerpt: 'Gunakan kebutuhan posisi untuk menilai kontribusi, pilihan desain, dan cara kandidat menindaklanjuti masukan.'
  },
  {
    slug: 'mengelola-nama-panggilan-di-data-karyawan',
    category: 'operasional-hr',
    title: 'Mengelola Nama Panggilan dan Nama Resmi di Data Karyawan',
    excerpt: 'Tentukan cara mencatat dua jenis nama agar rekan mudah saling mengenali dan data administratif tetap dapat ditelusuri.'
  },
  {
    slug: 'belajar-memotret-produk-dengan-ponsel',
    category: 'pengembangan-skill',
    title: 'Belajar Memotret Produk untuk Katalog dengan Ponsel',
    excerpt: 'Pilih sudut dan pencahayaan berdasarkan pertanyaan pembeli, lalu uji hasilnya pada layar ponsel.'
  },
  {
    slug: 'membagi-pekerjaan-pendukung-yang-sering-luput',
    category: 'kepemimpinan-budaya',
    title: 'Membagi Pekerjaan Pendukung yang Sering Luput dari Perhatian',
    excerpt: 'Kenali tugas pendukung yang berulang, atur giliran atau pemilik tugas, dan tinjau dampaknya terhadap kapasitas tim.'
  },
  {
    slug: 'menyiapkan-jalur-karier-teknisi-servis',
    category: 'perencanaan-karier',
    title: 'Menyiapkan Langkah Awal Menjadi Teknisi Servis',
    excerpt: 'Kenali lingkungan servis, cari kesempatan praktik terarah, dan siapkan contoh pekerjaan untuk melamar posisi junior.'
  },
  {
    slug: 'menguji-formulir-lamaran-sambungan-lambat',
    category: 'teknologi-hr',
    title: 'Menguji Formulir Lamaran Saat Sambungan Internet Lambat',
    excerpt: 'Periksa pengisian, unggahan CV, dan konfirmasi pengiriman dari sudut pandang pelamar dengan jaringan tidak stabil.'
  },
  {
    slug: 'menjelaskan-perbedaan-cabang-di-halaman-karier',
    category: 'employer-branding',
    title: 'Menjelaskan Perbedaan Antar Cabang di Halaman Karier',
    excerpt: 'Tampilkan rutinitas, lokasi, dan jalur lamaran tiap cabang agar kandidat dapat memilih penempatan dengan informasi yang jelas.'
  },
  {
    slug: 'menyiapkan-simulasi-bahasa-inggris-saat-wawancara',
    category: 'wawancara-seleksi',
    title: 'Berlatih Simulasi Bahasa Inggris untuk Wawancara Kerja',
    excerpt: 'Pilih situasi dari deskripsi pekerjaan, latih cara memastikan informasi, dan beri jawaban yang bisa langsung ditindaklanjuti.'
  },
  {
    slug: 'menjalani-giliran-pertama-di-dapur-komersial',
    category: 'awal-karier',
    title: 'Menjalani Giliran Pertama di Dapur Komersial',
    excerpt: 'Kenali alur pesanan, batas tugas, dan cara memberi kabar saat pekerjaan berpindah antara persiapan, pengemasan, dan layanan.'
  },
  {
    slug: 'menilai-kandidat-tanpa-jabatan-formal',
    category: 'rekrutmen',
    title: 'Menilai Pengalaman Kandidat yang Tidak Memiliki Jabatan Formal',
    excerpt: 'Cari bukti dari tugas sehari-hari dan gali ruang lingkup keputusan kandidat melalui pertanyaan yang konkret.'
  },
  {
    slug: 'membuat-video-panduan-kerja-singkat',
    category: 'pengembangan-skill',
    title: 'Membuat Video Panduan Kerja Singkat yang Bisa Diikuti',
    excerpt: 'Pilih satu tugas, tunjukkan tanda setiap langkah berhasil, dan uji rekaman bersama rekan yang baru belajar.'
  },
  {
    slug: 'mengganti-rapat-rutin-dengan-pembaruan-tertulis',
    category: 'kepemimpinan-budaya',
    title: 'Mengganti Sebagian Rapat Rutin dengan Pembaruan Tertulis',
    excerpt: 'Alihkan laporan status ke format tertulis dan pertahankan waktu diskusi untuk keputusan yang membutuhkan beberapa orang.'
  },
  {
    slug: 'menata-daftar-kontak-petugas-lintas-giliran',
    category: 'operasional-hr',
    title: 'Menata Daftar Kontak Petugas Lintas Giliran Kerja',
    excerpt: 'Temukan penanggung jawab berdasarkan jenis kebutuhan, waktu bertugas, dan jalur cadangan saat kontak pertama tidak tersedia.'
  },
  {
    slug: 'menguji-email-konfirmasi-lamaran',
    category: 'teknologi-hr',
    title: 'Menguji Email Konfirmasi Lamaran Sebelum Portal Digunakan',
    excerpt: 'Periksa status, tujuan tautan, dan kemungkinan pesan ganda dari sudut pandang pelamar serta tim rekrutmen.'
  },
  {
    slug: 'mencatat-pengalaman-usaha-keluarga-di-cv',
    category: 'cv-portofolio',
    title: 'Mencatat Pengalaman Membantu Usaha Keluarga di CV',
    excerpt: 'Pilih tanggung jawab yang berkaitan dengan lowongan dan jelaskan periode serta hasil kerja tanpa mengubah peran yang pernah dijalani.'
  },
  {
    slug: 'beralih-dari-kasir-ke-layanan-pelanggan',
    category: 'perencanaan-karier',
    title: 'Menyiapkan Perpindahan dari Kasir ke Layanan Pelanggan',
    excerpt: 'Gunakan pengalaman menangani transaksi, berlatih mencatat kasus, dan siapkan contoh jawaban ketika informasi belum lengkap.'
  },
  {
    slug: 'menulis-faq-lowongan-untuk-pelamar-pertama',
    category: 'employer-branding',
    title: 'Menulis Tanya Jawab Lowongan untuk Orang yang Baru Pertama Melamar',
    excerpt: 'Susun jawaban dari pertanyaan pelamar, arahkan mereka ke langkah pertama, dan periksa isi saat proses seleksi berubah.'
  },
  {
    slug: 'menulis-profil-profesional-satu-paragraf',
    category: 'cv-portofolio',
    title: 'Menulis Profil Profesional dalam Satu Paragraf',
    excerpt: 'Pilih pengalaman yang relevan, beri satu contoh tindakan yang dapat diperiksa, dan sesuaikan kalimat pembuka dengan posisi tujuan.'
  },
  {
    slug: 'mengelola-usulan-perbaikan-dari-petugas-lapangan',
    category: 'kepemimpinan-budaya',
    title: 'Mengelola Usulan Perbaikan dari Petugas Lapangan',
    excerpt: 'Tinjau contoh masalah, uji saran dalam lingkup kecil, dan beri kabar kepada petugas tentang keputusan yang dibuat.'
  },
  {
    slug: 'menutup-magang-dan-menjaga-hubungan',
    category: 'awal-karier',
    title: 'Menutup Masa Magang dan Menjaga Hubungan Profesional',
    excerpt: 'Rapikan serah terima, minta umpan balik yang spesifik, dan sepakati cara menjaga kontak dengan pendamping magang.'
  },
  {
    slug: 'menguji-penyaring-skill-pada-portal-lowongan',
    category: 'teknologi-hr',
    title: 'Menguji Penyaring Skill pada Portal Lowongan',
    excerpt: 'Tentukan arti filter skill, buat contoh iklan dengan kebutuhan berbeda, dan periksa gabungannya dengan filter kota atau tipe kerja.'
  },
  {
    slug: 'membagi-lowongan-ke-perekrut-berdasarkan-kapasitas',
    category: 'rekrutmen',
    title: 'Membagi Lowongan ke Perekrut Berdasarkan Kapasitas Kerja',
    excerpt: 'Perhitungkan tahap seleksi, waktu penjadwalan, dan kebutuhan koordinasi sebelum menentukan penanggung jawab tiap posisi.'
  },
  {
    slug: 'menanggapi-ulasan-kandidat-tentang-rekrutmen',
    category: 'employer-branding',
    title: 'Menanggapi Ulasan Kandidat tentang Proses Rekrutmen',
    excerpt: 'Jawab masukan secara konkret, arahkan kasus pribadi ke jalur yang sesuai, dan gunakan temuan untuk memperbaiki proses.'
  },
  {
    slug: 'belajar-memeriksa-versi-dokumen-di-tim',
    category: 'pengembangan-skill',
    title: 'Belajar Memeriksa Versi Dokumen di Tempat Kerja',
    excerpt: 'Temukan sumber utama, bandingkan perubahan, dan beri kabar kepada rekan ketika versi yang mereka gunakan perlu diperbarui.'
  },
  {
    slug: 'merencanakan-istirahat-dalam-kerja-layanan',
    category: 'kehidupan-kerja',
    title: 'Merencanakan Istirahat Saat Bekerja di Meja Layanan',
    excerpt: 'Lihat pola antrean, sepakati pengganti, dan buat serah terima yang membantu pengunjung tetap mendapat layanan.'
  },
  {
    slug: 'menceritakan-keputusan-yang-kurang-populer-saat-wawancara',
    category: 'wawancara-seleksi',
    title: 'Menceritakan Keputusan yang Kurang Populer Saat Wawancara',
    excerpt: 'Pilih keputusan yang memang pernah Anda ambil, jelaskan pilihan yang tersedia, dan uraikan cara menangani keberatan.'
  },
  {
    slug: 'beralih-dari-pengasuh-anak-ke-asisten-kelas',
    category: 'perencanaan-karier',
    title: 'Menyiapkan Perpindahan dari Pengasuh Anak ke Asisten Kelas',
    excerpt: 'Pahami pembagian tugas di kelas, latih pendampingan kelompok, dan pilih bukti keterampilan dari pekerjaan pengasuhan.'
  },
  {
    slug: 'menarik-lamaran-sebelum-seleksi-selesai',
    category: 'pencarian-kerja',
    title: 'Cara Menarik Lamaran Sebelum Proses Seleksi Selesai',
    excerpt: 'Kenali tahap seleksi yang sedang berjalan sebelum menyampaikan keputusan. Sebutkan posisi dan jadwal yang perlu dibatalkan. Rapikan catatan Anda agar pencarian berikutnya lebih terarah.'
  },
  {
    slug: 'menjalani-hari-pertama-di-resepsionis',
    category: 'awal-karier',
    title: 'Menjalani Hari Pertama di Meja Resepsionis',
    excerpt: 'Ikuti cara tamu diterima, diarahkan, dan dijemput oleh orang yang dituju. Pelajari kontak serta ruangan yang paling sering digunakan. Siapkan kalimat singkat untuk beberapa permintaan yang datang bersamaan.'
  },
  {
    slug: 'menyelaraskan-versi-bahasa-iklan-lowongan',
    category: 'employer-branding',
    title: 'Menyelaraskan Dua Versi Bahasa dalam Satu Iklan Lowongan',
    excerpt: 'Sepakati fakta yang harus sama sebelum menerjemahkan lowongan. Minta pembaca dari kedua bahasa menjawab pertanyaan tentang pekerjaan. Perbarui kedua halaman saat syarat atau lokasi berubah.'
  },
  {
    slug: 'menjawab-skenario-yang-belum-pernah-dialami',
    category: 'wawancara-seleksi',
    title: 'Menjawab Skenario Wawancara yang Belum Pernah Anda Alami',
    excerpt: 'Tentukan informasi yang mengubah keputusan sebelum menjawab. Jelaskan tindakan pertama dan kapan perlu meminta persetujuan. Latih cara menyesuaikan jawaban ketika pewawancara mengubah situasinya.'
  },
  {
    slug: 'mengelola-biaya-perjalanan-wawancara',
    category: 'operasional-hr',
    title: 'Mengelola Penggantian Biaya Perjalanan untuk Wawancara',
    excerpt: 'Jelaskan biaya yang dapat diajukan sebelum kandidat memesan perjalanan. Sepakati siapa yang menangani perubahan jadwal. Gunakan petunjuk pengajuan yang sama dari undangan hingga pembayaran.'
  },
  {
    slug: 'menguji-ekspor-laporan-lowongan',
    category: 'teknologi-hr',
    title: 'Menguji Ekspor Laporan Lowongan dari Portal Rekrutmen',
    excerpt: 'Tentukan informasi yang diwakili oleh setiap baris laporan. Coba iklan dengan beberapa lokasi, judul kembar, dan jadwal berbeda. Cocokkan file yang diunduh dengan filter yang dipakai di portal.'
  },
  {
    slug: 'beralih-dari-administrasi-ke-pembelian',
    category: 'perencanaan-karier',
    title: 'Menyiapkan Perpindahan dari Administrasi ke Bagian Pembelian',
    excerpt: 'Telusuri satu permintaan pembelian dari spesifikasi hingga penerimaan barang. Latih cara membandingkan penawaran yang berbeda. Siapkan bukti pengalaman administrasi untuk dibahas saat wawancara.'
  },
  {
    slug: 'berlatih-menjelaskan-perbedaan-harga-di-kasir',
    category: 'pengembangan-skill',
    title: 'Berlatih Menjelaskan Perbedaan Harga di Rak dan Kasir',
    excerpt: 'Periksa kemasan dan syarat promosi sebelum menjawab pertanyaan pelanggan. Latih koordinasi dengan rekan ketika antrean panjang. Laporkan label yang perlu diperbaiki setelah transaksi selesai.'
  },
  {
    slug: 'mencatat-perubahan-proyek-freelance',
    category: 'kehidupan-kerja',
    title: 'Mencatat Permintaan Perubahan dari Klien Freelance',
    excerpt: 'Hubungkan permintaan terbaru dengan hasil yang sudah disepakati. Jelaskan pilihan jadwal dan biaya sebelum pekerjaan berubah. Cocokkan berkas penyerahan dengan keputusan terakhir.'
  },
  {
    slug: 'menulis-lowongan-pengganti-sementara',
    category: 'rekrutmen',
    title: 'Menulis Lowongan untuk Posisi Pengganti Sementara',
    excerpt: 'Pilih tugas yang perlu berjalan selama penugasan sementara. Jelaskan durasi, pola kerja, dan dukungan yang tersedia. Siapkan cara mengalihkan tanggung jawab ketika periode berakhir.'
  },
  {
    slug: 'menyiapkan-lamaran-walk-in-interview',
    category: 'pencarian-kerja',
    title: 'Menyiapkan Lamaran untuk Walk-In Interview',
    excerpt: 'Periksa waktu kedatangan dan dokumen yang perlu dibawa. Pilih contoh pengalaman yang dapat dijelaskan singkat. Catat posisi dan langkah lanjut setelah berbicara dengan perekrut.'
  },
  {
    slug: 'membaca-catatan-pesanan-laundry',
    category: 'pengembangan-skill',
    title: 'Membaca Catatan Pesanan Saat Bekerja di Laundry',
    excerpt: 'Cocokkan identitas dan jumlah barang sebelum membaca jenis layanan. Kenali kapan perubahan perlu dikonfirmasi. Periksa status tiap paket sebelum diserahkan kepada pelanggan.'
  },
  {
    slug: 'menjawab-pertanyaan-tugas-kurang-disukai',
    category: 'wawancara-seleksi',
    title: 'Cara Menjawab Pertanyaan tentang Tugas yang Kurang Disukai',
    excerpt: 'Pilih tugas yang benar-benar pernah Anda tangani. Ceritakan alasan dan cara Anda tetap menyelesaikan pekerjaan. Tanyakan seberapa sering tugas itu muncul pada posisi yang dilamar.'
  },
  {
    slug: 'menulis-panduan-perjalanan-ke-lokasi-kerja',
    category: 'employer-branding',
    title: 'Menulis Panduan Perjalanan ke Lokasi Kerja di Halaman Karier',
    excerpt: 'Periksa alamat, pintu masuk, dan lokasi yang ditunjukkan peta. Jelaskan pilihan perjalanan sesuai giliran kerja. Uji petunjuk dengan pembaca yang belum pernah datang.'
  },
  {
    slug: 'menutup-seleksi-karena-posisi-dibatalkan',
    category: 'rekrutmen',
    title: 'Menutup Proses Seleksi Saat Posisi Dibatalkan',
    excerpt: 'Pastikan posisi dan jadwal yang terdampak sebelum menyampaikan kabar. Sesuaikan pesan dengan tahap kandidat. Perbarui status iklan, undangan, dan formulir yang terhubung.'
  },
  {
    slug: 'menguji-template-surat-penawaran-kerja',
    category: 'teknologi-hr',
    title: 'Menguji Template Surat Penawaran Kerja dengan Data Contoh',
    excerpt: 'Tentukan sumber isian sebelum membuat draf. Uji nama, alamat, dan tanggal dengan beberapa contoh fiktif. Cocokkan hasil unduhan dengan keputusan yang sudah disetujui.'
  },
  {
    slug: 'beralih-dari-teknisi-ke-penjadwal-servis',
    category: 'perencanaan-karier',
    title: 'Menyiapkan Transisi dari Teknisi ke Penjadwal Servis',
    excerpt: 'Gunakan pengalaman lapangan untuk memperkirakan kebutuhan kunjungan. Latih cara menyusun jadwal pengganti saat kunjungan teknisi tertunda. Tanyakan pembagian peran sebelum menerima pekerjaan.'
  },
  {
    slug: 'menyiapkan-alur-kerja-saat-sistem-dipelihara',
    category: 'kehidupan-kerja',
    title: 'Menyiapkan Alur Kerja Saat Sistem Pencatatan Dipelihara',
    excerpt: 'Pilih tugas yang bisa berjalan selama pemeliharaan. Gunakan satu tempat untuk mencatat permintaan sementara. Periksa data yang masuk setelah sistem tersedia kembali.'
  },
  {
    slug: 'memeriksa-tautan-portofolio-sebelum-melamar',
    category: 'cv-portofolio',
    title: 'Memeriksa Tautan Portofolio Sebelum Mengirim Lamaran',
    excerpt: 'Buka tautan dari PDF dengan akses yang sama seperti penerima. Cek file, pengaturan izin, dan tampilan ponsel. Pastikan karya yang disebut di CV mudah ditemukan.'
  },
  {
    slug: 'memimpin-uji-coba-prosedur-satu-giliran',
    category: 'kepemimpinan-budaya',
    title: 'Memimpin Uji Coba Prosedur Baru pada Satu Giliran Kerja',
    excerpt: 'Pilih satu perubahan yang dapat diamati selama pekerjaan berjalan. Beri dukungan kepada petugas yang mencoba langkah baru. Gunakan temuan dari giliran tersebut untuk menentukan perbaikan.'
  },
  {
    slug: 'menulis-jurusan-dan-mata-pelajaran-di-cv',
    category: 'cv-portofolio',
    title: 'Cara Menulis Jurusan dan Mata Pelajaran yang Relevan di CV',
    excerpt: 'Pilih mata pelajaran yang berkaitan dengan tugas dalam lowongan. Jelaskan praktik yang benar-benar Anda kerjakan. Sesuaikan contoh sambil menjaga nama jurusan dan jenjang tetap konsisten.'
  },
  {
    slug: 'menyusun-jadwal-pembersihan-kantor-aktif',
    category: 'pengembangan-skill',
    title: 'Menyusun Jadwal Pembersihan Saat Kantor Tetap Beroperasi',
    excerpt: 'Amati kapan lobi, pantry, dan ruang rapat paling sering dipakai. Pilih waktu pembersihan berdasarkan kegiatan kantor. Sepakati cara menangani permintaan di luar jadwal.'
  },
  {
    slug: 'membaca-jadwal-di-lowongan-paruh-waktu',
    category: 'pencarian-kerja',
    title: 'Membaca Keterangan Jadwal pada Lowongan Paruh Waktu',
    excerpt: 'Periksa hari, jam, dan lokasi yang sudah tercantum di iklan. Tanyakan bagaimana giliran kerja ditentukan dan diubah. Bandingkan jadwalnya dengan waktu yang benar-benar tersedia.'
  },
  {
    slug: 'meminta-penjelasan-istilah-saat-wawancara',
    category: 'wawancara-seleksi',
    title: 'Cara Meminta Penjelasan Istilah yang Belum Dikenal saat Wawancara',
    excerpt: 'Tentukan istilah yang memengaruhi jawaban Anda. Tanyakan bagaimana istilah tersebut dipakai dalam pekerjaan. Gunakan penjelasan pewawancara untuk memilih contoh yang sesuai.'
  },
  {
    slug: 'mendampingi-pewawancara-baru-dalam-satu-sesi',
    category: 'rekrutmen',
    title: 'Mendampingi Pewawancara Baru dalam Satu Sesi Seleksi',
    excerpt: 'Tentukan bagian yang akan dipimpin pewawancara baru. Latih pertanyaan lanjutan dan cara mencatat bukti dari jawaban. Bahas teknik wawancara setelah kandidat selesai mengikuti sesi.'
  },
  {
    slug: 'menjadwalkan-perkenalan-karyawan-baru-lintas-tim',
    category: 'operasional-hr',
    title: 'Menjadwalkan Perkenalan Lintas Tim untuk Karyawan Baru',
    excerpt: 'Pilih rekan yang berhubungan dengan tugas pertama karyawan. Beri tujuan singkat untuk setiap pertemuan. Periksa apakah karyawan tahu siapa yang perlu dihubungi saat mulai bekerja.'
  },
  {
    slug: 'menguji-ringkasan-lamaran-sebelum-dikirim',
    category: 'teknologi-hr',
    title: 'Menguji Halaman Ringkasan Lamaran Sebelum Dikirim',
    excerpt: 'Coba ubah lokasi, jawaban, dan lampiran setelah membuka ringkasan. Periksa apakah halaman memuat pilihan terakhir. Cocokkan hasilnya dengan lamaran yang diterima perekrut.'
  },
  {
    slug: 'menjelaskan-seragam-dan-perlengkapan-di-halaman-karier',
    category: 'employer-branding',
    title: 'Menjelaskan Seragam dan Perlengkapan Kerja di Halaman Karier',
    excerpt: 'Tulis kebutuhan pakaian dan perlengkapan yang berlaku untuk tiap posisi. Jelaskan apa yang diberikan perusahaan dan kapan tersedia. Cocokkan panduan dengan undangan dan petunjuk hari pertama.'
  },
  {
    slug: 'mendengarkan-masukan-tim-giliran-malam',
    category: 'kepemimpinan-budaya',
    title: 'Mendengarkan Masukan dari Tim Giliran Malam',
    excerpt: 'Pilih waktu yang memungkinkan petugas malam menjelaskan kendalanya. Telusuri satu contoh bersama giliran lain. Beri kabar tentang keputusan dan kapan hasilnya akan diperiksa.'
  },
  {
    slug: 'beralih-dari-gudang-ke-pemeriksaan-kualitas',
    category: 'perencanaan-karier',
    title: 'Menyiapkan Perpindahan dari Gudang ke Pemeriksaan Kualitas',
    excerpt: 'Cari pengalaman gudang yang menunjukkan ketelitian saat memeriksa barang. Latih pencatatan temuan dengan contoh sederhana. Tanyakan standar dan tanggung jawab pada posisi tujuan.'
  },
  {
    slug: 'menulis-kemampuan-bahasa-di-cv',
    category: 'cv-portofolio',
    title: 'Menulis Kemampuan Bahasa di CV dengan Contoh Pemakaian',
    excerpt: 'Periksa bagaimana bahasa digunakan pada pekerjaan yang dituju. Pilih contoh percakapan, tulisan, atau bacaan dari pengalaman nyata. Siapkan jawaban yang menjelaskan cakupan kemampuan Anda.'
  },
  {
    slug: 'latihan-mencatat-instruksi-dari-telepon',
    category: 'pengembangan-skill',
    title: 'Berlatih Mencatat Instruksi Kerja dari Telepon',
    excerpt: 'Catat tujuan, waktu, dan tindakan yang perlu dilakukan. Ulangi bagian yang masih perlu dikonfirmasi. Susun ringkasan yang bisa dipakai rekan untuk menindaklanjuti permintaan.'
  },
  {
    slug: 'memilih-posisi-di-iklan-dengan-beberapa-jabatan',
    category: 'pencarian-kerja',
    title: 'Memilih Posisi Saat Satu Iklan Memuat Beberapa Jabatan',
    excerpt: 'Cari tahu apakah jabatan dibuka terpisah atau memiliki tanggung jawab gabungan. Bandingkan tugas, syarat, dan penempatan. Tegaskan pilihan utama saat mengirim lamaran.'
  },
  {
    slug: 'menjelaskan-alasan-memilih-perusahaan-kecil',
    category: 'wawancara-seleksi',
    title: 'Menjelaskan Alasan Memilih Perusahaan Kecil saat Wawancara',
    excerpt: 'Hubungkan alasan melamar dengan pekerjaan yang dibuka. Beri satu contoh tugas serupa yang pernah Anda jalani. Tanyakan pembagian tanggung jawab yang masih perlu dipahami.'
  },
  {
    slug: 'menilai-mantan-penyelia-untuk-peran-pelaksana',
    category: 'rekrutmen',
    title: 'Menilai Kandidat Mantan Penyelia untuk Peran Pelaksana',
    excerpt: 'Jelaskan tugas rutin serta batas kewenangan posisi. Minta contoh pekerjaan yang dilakukan kandidat sendiri. Bahas alasan perpindahan dan kesiapan mengikuti prosedur tim.'
  },
  {
    slug: 'menyiapkan-perpindahan-meja-kerja-satu-tim',
    category: 'operasional-hr',
    title: 'Menyiapkan Perpindahan Meja Kerja untuk Satu Tim',
    excerpt: 'Tentukan kegiatan yang perlu tetap berjalan saat meja dipindah. Beri penanda pada perlengkapan dan dokumen. Uji satu alur kerja setelah tim menempati ruang baru.'
  },
  {
    slug: 'menguji-zona-waktu-undangan-wawancara',
    category: 'teknologi-hr',
    title: 'Menguji Tampilan Zona Waktu pada Undangan Wawancara',
    excerpt: 'Buat undangan uji untuk akun dengan pengaturan waktu berbeda. Bandingkan email, kalender, dan pengingat. Ulangi pemeriksaan ketika jadwal wawancara dipindah.'
  },
  {
    slug: 'menjelaskan-pendampingan-kerja-di-halaman-karier',
    category: 'employer-branding',
    title: 'Menjelaskan Pendampingan Karyawan Baru di Halaman Karier',
    excerpt: 'Tunjukkan bantuan yang benar-benar diterima saat mulai bekerja. Bedakan tanggung jawab pendamping dan atasan. Gunakan contoh tugas awal yang bisa dibayangkan pelamar.'
  },
  {
    slug: 'menata-keputusan-saat-penyelia-tidak-hadir',
    category: 'kepemimpinan-budaya',
    title: 'Menata Pengambilan Keputusan Saat Penyelia Tidak Hadir',
    excerpt: 'Kelompokkan keputusan menurut dampaknya. Tetapkan pengganti dan informasi yang perlu disampaikan. Ringkas hasil agar penyelia dapat melanjutkan pekerjaan saat kembali.'
  },
  {
    slug: 'beralih-dari-admin-sekolah-ke-operasional-kursus',
    category: 'perencanaan-karier',
    title: 'Beralih dari Administrasi Sekolah ke Operasional Lembaga Kursus',
    excerpt: 'Kenali alur pendaftaran serta perubahan jadwal kelas. Pilih pengalaman sekolah yang menunjukkan ketelitian dan kemampuan berkoordinasi. Latih cara memberi pembaruan kepada pengajar dan peserta.'
  },
  {
    slug: 'membuat-catatan-kerja-operator-fotokopi',
    category: 'awal-karier',
    title: 'Membuat Catatan Kerja Saat Baru Menjadi Operator Fotokopi',
    excerpt: 'Susun pertanyaan untuk jenis pesanan yang berbeda. Periksa cetakan pertama dan catat perubahan sebelum proses diteruskan. Gunakan contoh latihan untuk menyiapkan giliran yang ramai.'
  },
  {
    slug: 'memilih-lowongan-dengan-tanggung-jawab-berkeliling',
    category: 'pencarian-kerja',
    title: 'Menilai Lowongan yang Memerlukan Kunjungan ke Banyak Lokasi',
    excerpt: 'Cari tahu titik mulai, cakupan wilayah, dan cara menyusun jadwal. Tanyakan perlengkapan serta dukungan yang tersedia. Gunakan gambaran satu hari untuk menilai kesiapan Anda.'
  },
  {
    slug: 'menjawab-simulasi-rekomendasi-produk-pramuniaga',
    category: 'wawancara-seleksi',
    title: 'Menjawab Simulasi Rekomendasi Produk Saat Seleksi Pramuniaga',
    excerpt: 'Tanyakan kebutuhan sebelum menawarkan pilihan. Jelaskan perbedaan barang berdasarkan informasi yang tersedia. Sesuaikan rekomendasi ketika pelanggan mengubah permintaan.'
  },
  {
    slug: 'beralih-dari-pramuniaga-ke-penataan-tampilan-produk',
    category: 'perencanaan-karier',
    title: 'Beralih dari Pramuniaga ke Penataan Tampilan Produk',
    excerpt: 'Hubungkan pertanyaan pelanggan dengan cara barang ditata. Latih satu perubahan susunan dan periksa hasilnya. Siapkan contoh yang memperlihatkan bagaimana tampilan membantu pengunjung serta petugas toko.'
  },
  {
    slug: 'menulis-penugasan-internal-lintas-divisi',
    category: 'rekrutmen',
    title: 'Menulis Pengumuman Penugasan Internal Lintas Divisi',
    excerpt: 'Sebutkan hasil proyek dan waktu yang perlu disediakan. Jelaskan bagaimana pekerjaan asal akan dibagi. Beri petunjuk tentang pengajuan minat, keputusan, dan penutupan penugasan.'
  },
  {
    slug: 'meninjau-kandidat-saat-kebutuhan-posisi-berubah',
    category: 'rekrutmen',
    title: 'Meninjau Kandidat Saat Kebutuhan Posisi Berubah di Tengah Seleksi',
    excerpt: 'Tentukan tugas yang berubah dan bukti yang masih relevan. Jelaskan perubahan kepada peserta sebelum melanjutkan. Gunakan penilaian tambahan hanya untuk kebutuhan yang belum diperiksa.'
  },
  {
    slug: 'menguji-pemulihan-draf-iklan-lowongan',
    category: 'teknologi-hr',
    title: 'Menguji Pemulihan Draf Iklan Lowongan Setelah Halaman Ditutup',
    excerpt: 'Coba menyimpan, menutup, dan membuka kembali iklan fiktif. Periksa nilai yang diubah dan bidang yang dikosongkan. Pastikan versi yang benar tersedia saat pengelola siap menerbitkan.'
  },
  {
    slug: 'mengumumkan-jam-layanan-hr-saat-libur',
    category: 'operasional-hr',
    title: 'Mengumumkan Perubahan Jam Layanan HR Selama Libur',
    excerpt: 'Tulis periode perubahan dengan tanggal lengkap. Jelaskan jalur untuk permintaan biasa dan pertanyaan yang perlu ditangani segera. Cocokkan pengumuman dengan jadwal petugas.'
  },
  {
    slug: 'menjelaskan-pembagian-kerja-kantor-dan-lapangan',
    category: 'employer-branding',
    title: 'Menjelaskan Pembagian Kerja Kantor dan Lapangan di Halaman Karier',
    excerpt: 'Gambarkan satu alur dari permintaan hingga laporan. Tunjukkan bagaimana kegiatan dan waktu dibagi. Periksa contoh bersama petugas yang menjalankan kedua bagian pekerjaan.'
  },
  {
    slug: 'mengatur-giliran-menyampaikan-hasil-kerja-tim',
    category: 'kepemimpinan-budaya',
    title: 'Mengatur Giliran Anggota Tim untuk Menyampaikan Hasil Kerja',
    excerpt: 'Pilih topik yang dekat dengan tanggung jawab penyampai. Siapkan bahan singkat dan bantuan untuk pertanyaan lanjutan. Gunakan tanggapan audiens untuk memperbaiki giliran berikutnya.'
  },
  {
    slug: 'menulis-kontribusi-acara-satu-hari-di-cv',
    category: 'cv-portofolio',
    title: 'Menuliskan Kontribusi pada Acara Satu Hari di CV',
    excerpt: 'Pilih kegiatan yang menunjukkan keterampilan yang dibutuhkan. Tulis nama peran, periode, dan tindakan yang bisa dijelaskan. Siapkan contoh untuk membahas kontribusi Anda saat wawancara.'
  },
  {
    slug: 'menilai-ketelitian-dan-kecepatan-administrasi',
    category: 'kinerja-talent',
    title: 'Menilai Ketelitian dan Kecepatan dalam Pekerjaan Administrasi',
    excerpt: 'Tentukan kapan dokumen siap dipakai. Bandingkan kasus yang memiliki tingkat kesulitan serupa. Gunakan masukan penerima untuk memilih perbaikan yang bisa diuji.'
  },
  {
    slug: 'mengatur-meja-kerja-bersama-di-kantor',
    category: 'kehidupan-kerja',
    title: 'Mengatur Pemakaian Meja Kerja Bersama di Kantor',
    excerpt: 'Tentukan kebutuhan tempat serta perlengkapan sebelum membuat jadwal. Sepakati cara memesan dan melepas meja. Beri petunjuk agar rekan berikutnya dapat segera bekerja.'
  },
  {
    slug: 'menyiapkan-lamaran-kerja-dari-ponsel',
    category: 'pencarian-kerja',
    title: 'Menyiapkan dan Mengirim Lamaran Kerja dari Ponsel',
    excerpt: 'Rapikan berkas agar mudah dipilih. Simpan informasi iklan serta jawaban yang perlu ditinjau. Periksa lampiran dan bukti setelah mengirim.'
  },
  {
    slug: 'menjawab-pertanyaan-tentang-mengajari-rekan-baru',
    category: 'wawancara-seleksi',
    title: 'Menjawab Pertanyaan Wawancara tentang Mengajari Rekan Baru',
    excerpt: 'Pilih satu pekerjaan yang benar-benar pernah diajarkan. Ceritakan cara memberi contoh, mendampingi percobaan, dan memeriksa hasil. Siapkan penjelasan tentang peran Anda.'
  },
  {
    slug: 'beralih-dari-operator-ke-admin-produksi',
    category: 'perencanaan-karier',
    title: 'Menyiapkan Perpindahan dari Operator ke Admin Produksi',
    excerpt: 'Kenali cara catatan produksi dibuat serta digunakan. Pilih pengalaman operator yang memperlihatkan ketelitian. Latih pencatatan selisih dan ringkasan dengan data contoh.'
  },
  {
    slug: 'berlatih-menyalin-nama-dan-alamat-dari-formulir',
    category: 'pengembangan-skill',
    title: 'Berlatih Menyalin Nama dan Alamat dari Formulir',
    excerpt: 'Pahami letak setiap bagian informasi sebelum menyalin. Tandai ejaan atau angka yang belum dapat dipastikan. Latih pemeriksaan ulang dengan nama serta alamat fiktif.'
  },
  {
    slug: 'menguji-pencarian-kandidat-dengan-variasi-penulisan-nama',
    category: 'teknologi-hr',
    title: 'Menguji Pencarian Kandidat dengan Variasi Penulisan Nama',
    excerpt: 'Tentukan variasi penulisan yang perlu didukung. Buat contoh kandidat fiktif dengan nama serupa dan posisi berbeda. Periksa apakah hasil dapat dibedakan sebelum membuka detail.'
  },
  {
    slug: 'menyiapkan-kunjungan-supervisor-ke-cabang',
    category: 'kepemimpinan-budaya',
    title: 'Menyiapkan Kunjungan Supervisor ke Kantor Cabang',
    excerpt: 'Pilih satu proses yang perlu diamati. Atur waktu untuk mendengar petugas yang menjalankan pekerjaan. Sepakati tindakan dan waktu untuk memeriksa hasil.'
  },
  {
    slug: 'menjadwalkan-pemeriksaan-arsip-personalia-aktif',
    category: 'operasional-hr',
    title: 'Menjadwalkan Pemeriksaan Arsip Personalia yang Masih Aktif',
    excerpt: 'Tentukan kelompok berkas dan tujuan pemeriksaan. Siapkan jalur untuk permintaan yang masuk selama pengecekan. Catat ketersediaan dan tindak lanjut sebelum beralih ke kelompok berikutnya.'
  },
  {
    slug: 'mengonfirmasi-dua-undangan-dari-satu-perusahaan',
    category: 'pencarian-kerja',
    title: 'Mengonfirmasi Dua Undangan Wawancara dari Satu Perusahaan',
    excerpt: 'Cocokkan posisi, tahap, dan waktu pada kedua pesan. Ajukan satu pertanyaan yang menjelaskan perbedaan jadwal. Simpan undangan serta persiapan sesuai proses yang sudah dikonfirmasi.'
  },
  {
    slug: 'membahas-permintaan-kerja-tanpa-tenggat',
    category: 'kehidupan-kerja',
    title: 'Membahas Permintaan Kerja yang Belum Memiliki Tenggat',
    excerpt: 'Tanyakan kapan hasil akan digunakan dan bagian apa yang dibutuhkan lebih dulu. Bahas waktu pengerjaan bersama tugas yang sudah berjalan. Catat kesepakatan untuk memudahkan pembaruan.'
  },
  {
    slug: 'membuat-denah-rak-gudang-untuk-petugas-baru',
    category: 'pengembangan-skill',
    title: 'Membuat Denah Rak Gudang yang Bisa Dipakai Petugas Baru',
    excerpt: 'Pilih satu rute yang sering digunakan. Cocokkan penanda denah dengan tulisan yang terlihat di gudang. Uji petunjuk bersama orang yang belum mengenal lokasi.'
  },
  {
    slug: 'beralih-dari-admin-toko-daring-ke-pengelola-katalog',
    category: 'perencanaan-karier',
    title: 'Beralih dari Admin Toko Daring ke Pengelola Katalog Produk',
    excerpt: 'Gunakan pertanyaan pembeli untuk menemukan informasi produk yang membingungkan. Latih pemeriksaan judul, gambar, dan variasi. Siapkan contoh pembaruan untuk dibahas saat seleksi.'
  },
  {
    slug: 'menguji-penempatan-setelah-menyalin-iklan-lowongan',
    category: 'teknologi-hr',
    title: 'Menguji Perubahan Penempatan Setelah Menyalin Iklan Lowongan',
    excerpt: 'Periksa bidang yang ikut disalin dari iklan asal. Ganti kota, alamat, atau sebagian penempatan pada draf uji. Cocokkan hasil formulir, halaman detail, dan pencarian publik.'
  },
  {
    slug: 'menjelaskan-alur-masukan-pelanggan-di-halaman-karier',
    category: 'employer-branding',
    title: 'Menjelaskan Alur Masukan Pelanggan di Halaman Karier',
    excerpt: 'Pilih contoh dari pekerjaan layanan sehari-hari. Jelaskan tanggung jawab petugas, supervisor, dan bagian yang memakai catatan. Tunjukkan bagaimana satu masukan dapat menghasilkan perbaikan.'
  },
  {
    slug: 'menceritakan-tugas-yang-dipelajari-sendiri-saat-wawancara',
    category: 'wawancara-seleksi',
    title: 'Menceritakan Tugas yang Dipelajari Sendiri Saat Wawancara',
    excerpt: 'Jelaskan kebutuhan yang mendorong Anda belajar. Ceritakan petunjuk, percobaan, dan bantuan yang digunakan. Tunjukkan bagaimana hasil diperiksa dan dipakai.'
  },
  {
    slug: 'menyiapkan-wawancara-kerja-dengan-juru-bahasa',
    category: 'rekrutmen',
    title: 'Menyiapkan Wawancara Kerja dengan Bantuan Juru Bahasa',
    excerpt: 'Konfirmasikan bentuk dukungan sebelum menjadwalkan sesi. Sepakati giliran bicara serta cara meminta klarifikasi. Nilai bukti yang berkaitan dengan pekerjaan yang ditawarkan.'
  },
  {
    slug: 'menata-papan-informasi-untuk-dua-giliran',
    category: 'kepemimpinan-budaya',
    title: 'Menata Papan Informasi untuk Dua Giliran Kerja',
    excerpt: 'Pilih perubahan yang perlu diketahui kedua giliran. Tulis tindakan dan masa berlakunya. Uji apakah petugas dapat melanjutkan tugas hanya dengan membaca petunjuk yang tersedia.'
  },
  {
    slug: 'menulis-pengalaman-menggantikan-rekan-sementara-di-cv',
    category: 'cv-portofolio',
    title: 'Menulis Pengalaman Menggantikan Rekan Sementara di CV',
    excerpt: 'Jelaskan periode penugasan dan tanggung jawab yang memang Anda pegang. Pilih hasil yang relevan bagi posisi tujuan. Siapkan cerita tentang cara menjaga pekerjaan tetap berjalan.'
  },
  {
    slug: 'mencatat-perlengkapan-katering-yang-harus-kembali',
    category: 'pengembangan-skill',
    title: 'Mencatat Perlengkapan Katering yang Harus Diambil Kembali',
    excerpt: 'Tulis barang, jumlah, dan lokasi pengambilan. Jaga catatan tetap dapat dibaca ketika tugas berpindah petugas. Periksa selisih sebelum menutup pesanan.'
  },
  {
    slug: 'memakai-masukan-rekan-pengganti-untuk-memperbaiki-catatan',
    category: 'kinerja-talent',
    title: 'Memakai Masukan Rekan Pengganti untuk Memperbaiki Catatan Kerja',
    excerpt: 'Tanyakan tindakan yang hendak dilakukan rekan saat membaca catatan. Periksa informasi yang hilang atau sulit ditemukan. Uji satu perubahan pada pergantian giliran berikutnya.'
  },
  {
    slug: 'memperkenalkan-diri-pada-hari-pertama-di-tim-besar',
    category: 'awal-karier',
    title: 'Memperkenalkan Diri pada Hari Pertama di Tim Besar',
    excerpt: 'Sampaikan nama, bagian, dan satu kegiatan awal secara singkat. Kenali rekan dari pekerjaan yang mereka tangani. Gunakan pertemuan lanjutan untuk memahami alur pertama Anda.'
  },
  {
    slug: 'menyusun-jadwal-pengambilan-kartu-identitas-karyawan',
    category: 'operasional-hr',
    title: 'Menyusun Jadwal Pengambilan Kartu Identitas Karyawan',
    excerpt: 'Kelompokkan penyerahan berdasarkan lokasi serta giliran. Jelaskan tanggal, tempat, dan jalur konfirmasi. Pisahkan pengambilan yang tertunda dari data yang perlu dikoreksi.'
  },
  {
    slug: 'beralih-dari-penjahit-ke-pemeriksa-hasil-jahit',
    category: 'perencanaan-karier',
    title: 'Menyiapkan Perpindahan dari Penjahit ke Pemeriksa Hasil Jahit',
    excerpt: 'Kenali tahap pemeriksaan yang dibutuhkan posisi. Pilih pengalaman yang menunjukkan ketelitian pada ukuran atau bagian jahitan. Latih pencatatan temuan agar bisa diperiksa kembali.'
  },
  {
    slug: 'menilai-simulasi-berpasangan-dengan-peran-berbeda',
    category: 'rekrutmen',
    title: 'Menilai Simulasi Kerja Berpasangan dengan Dua Peran Berbeda',
    excerpt: 'Rancang tugas yang perlu pertukaran informasi. Siapkan bukti yang dapat dilihat dari masing-masing peserta. Bahas hasil bersama tanpa kehilangan jejak kontribusi individu.'
  },
  {
    slug: 'latihan-memperkirakan-waktu-untuk-pekerjaan-berulang',
    category: 'pengembangan-skill',
    title: 'Berlatih Memperkirakan Waktu untuk Pekerjaan Berulang',
    excerpt: 'Pisahkan waktu aktif dari waktu menunggu informasi. Bandingkan durasi beberapa tugas yang sejenis. Sampaikan perkiraan berdasarkan cakupan dan kondisi yang dapat diperiksa.'
  },
  {
    slug: 'menyelaraskan-petunjuk-kerja-saat-dua-cabang-bergabung',
    category: 'kepemimpinan-budaya',
    title: 'Menyelaraskan Petunjuk Kerja Saat Dua Cabang Bergabung',
    excerpt: 'Bandingkan cara kedua tim menangani satu permintaan. Tentukan langkah, istilah, dan penanggung jawab bersama. Uji petunjuk pada beberapa pekerjaan rutin sebelum diterapkan lebih luas.'
  },
  {
    slug: 'menulis-dua-penempatan-di-satu-perusahaan-pada-cv',
    category: 'cv-portofolio',
    title: 'Menulis Dua Penempatan dalam Satu Perusahaan di CV',
    excerpt: 'Jelaskan hubungan antara perusahaan, periode, dan lokasi kerja. Pilih contoh yang membedakan tugas pada tiap penempatan. Periksa apakah riwayatnya mudah dipahami perekrut.'
  },
  {
    slug: 'menguji-pencarian-lowongan-dengan-nama-lokasi-alternatif',
    category: 'teknologi-hr',
    title: 'Menguji Pencarian Lowongan dengan Nama Lokasi Alternatif',
    excerpt: 'Tentukan variasi nama yang perlu didukung. Bandingkan saran lokasi serta hasil iklan dari beberapa isian. Periksa apakah pilihan dapat dibedakan sebelum membuka detail.'
  },
  {
    slug: 'menjaga-urutan-halaman-saat-memindai-dokumen',
    category: 'pengembangan-skill',
    title: 'Menjaga Urutan Halaman Saat Memindai Dokumen Kerja',
    excerpt: 'Tentukan susunan sesuai kebutuhan penerima sebelum mulai memindai. Periksa halaman pertama, terakhir, dan yang diganti. Uji apakah lampiran dapat ditemukan tanpa dokumen asli.'
  },
  {
    slug: 'menjalani-hari-pertama-di-meja-peminjaman-perpustakaan',
    category: 'awal-karier',
    title: 'Menjalani Hari Pertama di Meja Peminjaman Perpustakaan',
    excerpt: 'Ikuti satu buku dari peminjaman hingga pengembalian. Pelajari cara membantu pengunjung mencari judul. Catat pertanyaan yang perlu diteruskan kepada pendamping.'
  },
  {
    slug: 'beralih-dari-barista-ke-pelatih-tim-kedai',
    category: 'perencanaan-karier',
    title: 'Menyiapkan Perpindahan dari Barista ke Pelatih Tim Kedai',
    excerpt: 'Pilih pengalaman mendampingi rekan dalam satu tugas. Buat latihan yang hasilnya dapat dilihat. Tanyakan bagaimana pelatih membagi waktu antara pendampingan dan pekerjaan kedai.'
  },
  {
    slug: 'menjawab-simulasi-dua-pelanggan-meminta-bantuan',
    category: 'wawancara-seleksi',
    title: 'Menjawab Simulasi Saat Dua Pelanggan Meminta Bantuan Bersamaan',
    excerpt: 'Periksa pekerjaan yang sedang berlangsung dan kebutuhan pelanggan berikutnya. Beri kabar tentang waktu tunggu atau jalur bantuan. Latih pilihan tindakan saat kondisi berubah.'
  },
  {
    slug: 'menulis-kredit-kontribusi-pada-portofolio-tim',
    category: 'cv-portofolio',
    title: 'Menuliskan Kredit dan Kontribusi pada Portofolio Proyek Tim',
    excerpt: 'Jelaskan bagian yang Anda tangani serta pekerjaan yang dilakukan rekan. Pilih materi yang boleh ditampilkan. Periksa apakah pembaca bisa memahami tanggung jawab setiap orang.'
  },
  {
    slug: 'merapikan-persiapan-saat-karyawan-batal-mulai',
    category: 'operasional-hr',
    title: 'Merapikan Persiapan Hari Pertama Saat Calon Karyawan Batal Mulai',
    excerpt: 'Konfirmasikan apakah jadwal dibatalkan atau ditunda. Tinjau undangan, perlengkapan, dan permintaan internal yang sudah dibuat. Catat tindakan yang selesai serta yang masih menunggu.'
  },
  {
    slug: 'menguji-pencarian-lowongan-menggunakan-papan-ketik',
    category: 'teknologi-hr',
    title: 'Menguji Alur Pencarian Lowongan dengan Papan Ketik',
    excerpt: 'Coba memilih lokasi, memakai filter, dan membuka iklan tanpa perangkat penunjuk. Periksa tanda fokus ketika daftar berubah. Catat titik yang membuat pengguna sulit melanjutkan.'
  },
  {
    slug: 'menjelaskan-serah-terima-giliran-di-halaman-karier',
    category: 'employer-branding',
    title: 'Menjelaskan Serah Terima Giliran Kerja di Halaman Karier',
    excerpt: 'Pilih contoh pergantian yang memang terjadi pada posisi tujuan. Jelaskan informasi, tugas, dan bantuan yang diterima petugas. Minta orang dari kedua giliran meninjau contohnya.'
  },
  {
    slug: 'menanyakan-waktu-mulai-saat-lowongan-bertuliskan-segera',
    category: 'pencarian-kerja',
    title: 'Menanyakan Tanggal Mulai Saat Lowongan Bertuliskan Segera',
    excerpt: 'Pisahkan jadwal seleksi dari kesiapan masuk kerja. Tawarkan tanggal yang dapat dipenuhi dan tanyakan kebutuhan perusahaan. Simpan konfirmasi terakhir untuk persiapan hari pertama.'
  },
  {
    slug: 'mengukur-pekerjaan-ulang-dari-koreksi-yang-berulang',
    category: 'kinerja-talent',
    title: 'Mengukur Waktu yang Tersita oleh Koreksi Berulang',
    excerpt: 'Tentukan pekerjaan yang kembali diperiksa setelah dianggap selesai. Catat waktu dan dampak pada pengguna hasil. Uji apakah perbaikan mengurangi koreksi tanpa menambah hambatan baru.'
  },
  {
    slug: 'membagi-tanggung-jawab-acara-kantor-lintas-bagian',
    category: 'kepemimpinan-budaya',
    title: 'Membagi Tanggung Jawab pada Acara Kantor Lintas Bagian',
    excerpt: 'Petakan kegiatan peserta dan pekerjaan yang harus tetap berjalan. Tetapkan pemilik tugas serta keputusan yang perlu disetujui. Uji satu perubahan jadwal sebelum acara dimulai.'
  },
  {
    slug: 'menata-permintaan-surat-keterangan-kerja-yang-bersamaan',
    category: 'operasional-hr',
    title: 'Menata Permintaan Surat Keterangan Kerja yang Masuk Bersamaan',
    excerpt: 'Gunakan penanda yang membuat setiap pengajuan mudah ditemukan. Pisahkan permintaan siap diproses dari yang belum lengkap. Periksa versi surat dan status sebelum diserahkan.'
  },
  {
    slug: 'beralih-dari-operator-cetak-ke-petugas-penawaran',
    category: 'perencanaan-karier',
    title: 'Beralih dari Operator Cetak ke Petugas Penawaran Pesanan',
    excerpt: 'Gunakan pengetahuan produksi untuk menyusun pertanyaan awal. Latih ringkasan permintaan dengan pesanan fiktif. Tanyakan siapa yang memeriksa rincian sebelum penawaran diberikan.'
  },
  {
    slug: 'menilai-calon-admin-yang-memakai-alat-berbeda',
    category: 'rekrutmen',
    title: 'Menilai Calon Admin yang Terbiasa Memakai Alat Kerja Berbeda',
    excerpt: 'Identifikasi proses yang dikuasai kandidat di balik nama aplikasi. Beri latihan dengan instruksi dan kriteria yang sama. Tentukan dukungan yang diperlukan untuk memulai pekerjaan.'
  },
  {
    slug: 'mengelola-dua-kotak-masuk-tanpa-mencatat-ganda',
    category: 'kehidupan-kerja',
    title: 'Mengelola Dua Kotak Masuk tanpa Mencatat Permintaan Dua Kali',
    excerpt: 'Jelaskan fungsi setiap jalur dan cara mengenali pesan yang sama. Tentukan pemilik jawaban ketika permintaan diteruskan. Periksa status sebelum menutup giliran.'
  },
  {
    slug: 'menguji-tautan-kode-qr-untuk-acara-rekrutmen',
    category: 'teknologi-hr',
    title: 'Menguji Tautan dari Kode QR pada Acara Rekrutmen',
    excerpt: 'Pindai dari bahan yang akan dipakai di lokasi. Periksa halaman tujuan dan langkah setelahnya dengan data fiktif. Siapkan petunjuk cadangan jika peserta sulit membuka tautan.'
  },
  {
    slug: 'memilih-contoh-kedua-untuk-pertanyaan-wawancara',
    category: 'wawancara-seleksi',
    title: 'Memilih Contoh Kedua Saat Diminta Menjelaskan Pengalaman',
    excerpt: 'Tanyakan bagian yang ingin diperjelas pewawancara. Pilih kejadian dengan kondisi yang berbeda. Ceritakan tindakan yang memberikan bukti baru tentang kemampuan Anda.'
  },
  {
    slug: 'evaluasi-setelah-karyawan-menangani-tugas-di-luar-bidang',
    category: 'kinerja-talent',
    title: 'Mengevaluasi Penugasan Sementara di Luar Bidang Utama Karyawan',
    excerpt: 'Tinjau tugas yang disepakati dan dampaknya pada pekerjaan asal. Gunakan contoh untuk membahas hasil serta dukungan. Tentukan langkah pengembangan yang dapat diperiksa pada kegiatan berikutnya.'
  },
  {
    slug: 'menguji-undangan-lamaran-setelah-nama-merek-berubah',
    category: 'teknologi-hr',
    title: 'Menguji Undangan Rekrutmen Setelah Nama Merek Berubah',
    excerpt: 'Periksa identitas perusahaan pada pesan, kalender, dan halaman tujuan. Uji undangan baru serta jadwal yang sudah dibuat sebelumnya. Pastikan kandidat mengetahui jalur bantuan yang benar.'
  },
  {
    slug: 'menyiapkan-galeri-acara-karier-yang-bermanfaat',
    category: 'employer-branding',
    title: 'Menyusun Galeri Acara Karier yang Membantu Calon Peserta',
    excerpt: 'Pilih foto yang menjawab pertanyaan peserta. Beri keterangan mengenai kegiatan serta konteks waktunya. Arahkan pembaca ke jadwal dan petunjuk yang masih berlaku.'
  },
  {
    slug: 'menulis-pengalaman-mengajar-privat-di-cv',
    category: 'cv-portofolio',
    title: 'Menulis Pengalaman Mengajar Privat di CV',
    excerpt: 'Ubah catatan mengajar menjadi uraian kerja yang menunjukkan cara Anda menyiapkan materi, mengatur jadwal, dan memantau perkembangan murid.'
  },
  {
    slug: 'menangani-perubahan-tanggal-reservasi-hotel',
    category: 'awal-karier',
    title: 'Cara Petugas Reservasi Hotel Menangani Perubahan Tanggal Menginap',
    excerpt: 'Pelajari cara membaca ulang tanggal kedatangan dan kepulangan, memeriksa ketersediaan kamar, serta mengirim konfirmasi perubahan yang mudah dipahami tamu.'
  },
  {
    slug: 'latihan-menulis-notulen-dari-percakapan',
    category: 'pengembangan-skill',
    title: 'Latihan Menulis Notulen Saat Usulan Berubah di Tengah Rapat',
    excerpt: 'Coba rangkum percakapan pendek tentang pembukaan stan dan periksa apakah pembaca bisa membedakan usulan, keputusan, dan pekerjaan yang masih menunggu jawaban.'
  },
  {
    slug: 'membaca-lowongan-penjaga-stan-pameran',
    category: 'pencarian-kerja',
    title: 'Hal yang Perlu Ditanyakan Saat Melamar sebagai Penjaga Stan Pameran',
    excerpt: 'Cari tahu jam persiapan, pembagian tugas selama acara, dan kewajiban setelah stan tutup sebelum menyatakan siap bekerja.'
  },
  {
    slug: 'simulasi-wawancara-memandu-tur-singkat',
    category: 'wawancara-seleksi',
    title: 'Menghadapi Simulasi Wawancara Pemandu Wisata dalam Tiga Menit',
    excerpt: 'Susun pembukaan, ajak peserta mengamati satu detail, lalu tutup tur dengan petunjuk yang jelas. Gunakan contoh tur galeri untuk berlatih.'
  },
  {
    slug: 'beralih-dari-perangkai-bunga-ke-dekorator-acara',
    category: 'perencanaan-karier',
    title: 'Dari Perangkai Bunga di Toko ke Dekorator Acara',
    excerpt: 'Gunakan pengalaman merangkai buket untuk mencoba proyek dekorasi meja, menghitung kebutuhan bahan, dan menyusun portofolio pertama.'
  },
  {
    slug: 'mengelola-daftar-tunggu-pelatihan-karyawan',
    category: 'operasional-hr',
    title: 'Mengelola Daftar Tunggu Saat Kelas Pelatihan Karyawan Penuh',
    excerpt: 'Tentukan urutan penawaran kursi, batas waktu menjawab, dan cara memperbarui daftar hadir ketika peserta membatalkan keikutsertaan.'
  },
  {
    slug: 'menilai-audisi-pembawa-acara-internal',
    category: 'rekrutmen',
    title: 'Cara Menilai Audisi Pembawa Acara untuk Kegiatan Perusahaan',
    excerpt: 'Susun audisi singkat dengan perubahan susunan acara dan gunakan bukti dari penampilan kandidat untuk membahas kejelasan, ketepatan, serta pengelolaan waktu.'
  },
  {
    slug: 'menyusun-contoh-hasil-kerja-di-halaman-karier',
    category: 'employer-branding',
    title: 'Menampilkan Contoh Hasil Kerja di Halaman Karier Perusahaan',
    excerpt: 'Bantu pelamar memahami tugas lewat contoh buatan tim, mulai dari permintaan awal hingga hasil yang digunakan rekan kerja.'
  },
  {
    slug: 'belajar-menyusun-indeks-rekaman-wawancara',
    category: 'pengembangan-skill',
    title: 'Belajar Membuat Indeks Rekaman Wawancara dengan Penanda Waktu',
    excerpt: 'Latih keterampilan asisten produksi dengan menandai awal topik, membedakan bagian yang berulang, dan menguji apakah potongan suara mudah ditemukan.'
  },
  {
    slug: 'mencoba-peran-penata-buku-dari-meja-kasir',
    category: 'perencanaan-karier',
    title: 'Dari Kasir Toko Buku ke Penata Koleksi dan Pajangan',
    excerpt: 'Coba kelola satu meja buku tematik untuk melatih pemilihan judul, penataan ruang, dan cara membaca tanggapan pengunjung.'
  },
  {
    slug: 'menafsirkan-syarat-domisili-pada-lowongan',
    category: 'pencarian-kerja',
    title: 'Bolehkah Melamar Jika Domisili Berbeda dari Lokasi Lowongan?',
    excerpt: 'Kenali maksud keterangan domisili dan susun pesan yang menjelaskan kesiapan hadir atau pindah tanpa menyamarkan alamat saat ini.'
  },
  {
    slug: 'portofolio-penyunting-naskah-sebelum-dan-sesudah',
    category: 'cv-portofolio',
    title: 'Membuat Portofolio Penyunting Naskah dengan Contoh Sebelum dan Sesudah',
    excerpt: 'Tunjukkan satu perubahan kalimat, alasan penyuntingan, dan pertanyaan untuk penulis lewat contoh pengumuman kelas yang membingungkan.'
  },
  {
    slug: 'menjawab-pertanyaan-jika-tidak-setuju-dengan-pelanggan',
    category: 'wawancara-seleksi',
    title: 'Menjawab Pertanyaan Wawancara Saat Selera Anda Berbeda dari Pelanggan',
    excerpt: 'Gunakan simulasi pesanan kue untuk menunjukkan cara menggali selera pelanggan, memberi pilihan, dan menghormati keputusan akhir.'
  },
  {
    slug: 'giliran-pertama-di-tempat-sewa-kostum',
    category: 'awal-karier',
    title: 'Giliran Pertama Menjaga Tempat Penyewaan Kostum',
    excerpt: 'Ikuti perjalanan satu set kostum dari ruang coba hingga pengembalian dan pelajari cara mencatat aksesori yang sering tertukar.'
  },
  {
    slug: 'latihan-memeriksa-tabel-ukuran-pakaian',
    category: 'pengembangan-skill',
    title: 'Latihan Memeriksa Tabel Ukuran Pakaian untuk Admin Katalog',
    excerpt: 'Temukan kesalahan salin pada tabel ukuran dengan membandingkan angka antarbaris, membaca cara pengukuran, dan menelusuri catatan sumber.'
  },
  {
    slug: 'menjaga-konsentrasi-saat-sering-disela-di-meja-layanan',
    category: 'kehidupan-kerja',
    title: 'Cara Melanjutkan Pekerjaan Setelah Sering Disela di Meja Layanan',
    excerpt: 'Gunakan catatan singkat untuk mengingat langkah terakhir, menghindari pencatatan ganda, dan kembali bekerja setelah melayani pengunjung.'
  },
  {
    slug: 'menanyakan-rute-antar-jemput-karyawan',
    category: 'kompensasi-benefit',
    title: 'Menilai Fasilitas Antar-Jemput Karyawan dari Rute dan Jam Kerja',
    excerpt: 'Cocokkan jadwal kendaraan dengan giliran kerja, lokasi pemberhentian, dan perjalanan pulang sebelum mengandalkan fasilitas perusahaan.'
  },
  {
    slug: 'membahas-perbedaan-catatan-tukar-giliran',
    category: 'hubungan-kerja',
    title: 'Menyelesaikan Perbedaan Catatan Setelah Bertukar Giliran Kerja',
    excerpt: 'Susun urutan kejadian, ajak rekan memeriksa bagian yang berbeda, dan minta penanggung jawab jadwal memastikan hasil koreksi.'
  },
  {
    slug: 'menyaring-lamaran-ketika-sampel-tulisan-berbeda-panjang',
    category: 'rekrutmen',
    title: 'Membandingkan Sampel Tulisan Kandidat yang Panjangnya Berbeda',
    excerpt: 'Nilai keterampilan penulis melalui tujuan naskah, bagian yang ia kerjakan, dan tugas singkat yang setara bila bukti awal belum cukup.'
  },
  {
    slug: 'menulis-kabar-seleksi-yang-tertunda',
    category: 'employer-branding',
    title: 'Cara Memberi Kabar kepada Kandidat Saat Hasil Seleksi Tertunda',
    excerpt: 'Susun pesan yang mengakui jadwal awal, menjelaskan status kandidat, dan memberi kepastian kapan perekrut akan menghubungi lagi.'
  },
  {
    slug: 'mengatur-sesi-foto-kartu-pegawai',
    category: 'operasional-hr',
    title: 'Mengatur Sesi Foto Kartu Pegawai tanpa Mengosongkan Meja Layanan',
    excerpt: 'Hitung kapasitas sesi, bagi waktu kedatangan per unit, dan siapkan cara menangani foto ulang saat petugas tetap harus melayani pengunjung.'
  },
  {
    slug: 'menilai-kemandirian-staf-saat-menangani-retur',
    category: 'kinerja-talent',
    title: 'Mengukur Kemandirian Staf Baru Saat Menangani Retur Barang',
    excerpt: 'Pakai tiga contoh retur untuk melihat kapan staf mampu bekerja sendiri, kapan ia memerlukan petunjuk, dan kapan ia tepat meminta persetujuan.'
  },
  {
    slug: 'mengundang-pendapat-berbeda-sebelum-keputusan-tim',
    category: 'kepemimpinan-budaya',
    title: 'Membuka Ruang untuk Pendapat Berbeda Sebelum Tim Mengambil Keputusan',
    excerpt: 'Coba cara sederhana agar anggota tim bisa menguji usulan atasan, menyampaikan risiko, dan mengetahui pengaruh masukannya pada keputusan akhir.'
  },
  {
    slug: 'menguji-penghentian-notifikasi-lowongan',
    category: 'teknologi-hr',
    title: 'Menguji Pilihan Berhenti Menerima Notifikasi Lowongan',
    excerpt: 'Periksa apakah perubahan langganan berlaku untuk pencarian yang dipilih dan apakah pemberitahuan lain masih mengikuti pengaturan pengguna.'
  },
  {
    slug: 'membaca-tren-keterampilan-dari-iklan-lowongan',
    category: 'tren-dunia-kerja',
    title: 'Cara Membaca Tren Keterampilan dari Kumpulan Iklan Lowongan',
    excerpt: 'Bandingkan dua periode pencarian kerja dengan memperhitungkan iklan berulang, variasi istilah, dan jumlah perusahaan yang membuka posisi.'
  },
  {
    slug: 'mengirim-koreksi-lampiran-lamaran',
    category: 'pencarian-kerja',
    title: 'Cara Mengirim Koreksi Saat Salah Melampirkan CV',
    excerpt: 'Perbaiki lampiran lamaran dengan pesan yang mudah dikenali perekrut dan pastikan versi pengganti bisa dibuka sebelum dikirim.'
  },
  {
    slug: 'menjelaskan-karya-kerajinan-pesanan-di-portofolio',
    category: 'cv-portofolio',
    title: 'Menyusun Portofolio Kerajinan dari Satu Pesanan Suvenir',
    excerpt: 'Tampilkan proses membuat barang dalam jumlah banyak melalui foto contoh, catatan revisi, dan pemeriksaan hasil sebelum pengemasan.'
  },
  {
    slug: 'menanyakan-fasilitas-kursus-bahasa-karyawan',
    category: 'kompensasi-benefit',
    title: 'Pertanyaan Penting tentang Fasilitas Kursus Bahasa untuk Karyawan',
    excerpt: 'Cari tahu cara penempatan kelas, jadwal belajar, dan kesempatan memakai keterampilan bahasa dalam pekerjaan sehari-hari.'
  },
  {
    slug: 'latihan-menyusun-urutan-putar-siaran-radio',
    category: 'pengembangan-skill',
    title: 'Belajar Menyusun Urutan Siaran Radio agar Selesai Tepat Waktu',
    excerpt: 'Rancang segmen radio sepuluh menit, hitung durasi setiap bagian, dan latih pilihan pemangkasan saat percakapan melewati jadwal.'
  },
  {
    slug: 'dari-petugas-bioskop-ke-penyusun-jadwal-tayang',
    category: 'perencanaan-karier',
    title: 'Dari Petugas Bioskop ke Penyusun Jadwal Tayang',
    excerpt: 'Coba susun jadwal dua studio dengan memperhitungkan durasi film, waktu persiapan, dan arus penonton di lobi.'
  },
  {
    slug: 'mencari-lowongan-dengan-nama-jabatan-berbeda',
    category: 'pencarian-kerja',
    title: 'Mencari Lowongan Saat Nama Jabatan Berbeda di Setiap Toko',
    excerpt: 'Mulai pencarian dari pekerjaan yang Anda kuasai, lalu kumpulkan istilah jabatan yang dipakai perusahaan untuk tugas serupa.'
  },
  {
    slug: 'menulis-pengalaman-menjadi-bendahara-komunitas-di-cv',
    category: 'cv-portofolio',
    title: 'Menulis Pengalaman Bendahara Komunitas di CV',
    excerpt: 'Pilih contoh pencatatan iuran, pemeriksaan bukti, dan penyusunan laporan yang relevan untuk lamaran staf administrasi.'
  },
  {
    slug: 'menjawab-pertanyaan-tentang-perkiraan-yang-meleset',
    category: 'wawancara-seleksi',
    title: 'Cara Menjawab Pertanyaan Wawancara tentang Perkiraan Waktu yang Meleset',
    excerpt: 'Jelaskan dasar perkiraan awal, tanda pertama keterlambatan, dan pilihan yang Anda sampaikan kepada orang yang menunggu hasil.'
  },
  {
    slug: 'hari-pertama-di-meja-pendaftaran-lomba',
    category: 'awal-karier',
    title: 'Panduan Petugas Baru di Meja Pendaftaran Lomba Lari',
    excerpt: 'Pelajari cara mencocokkan peserta dengan nomor dada, memisahkan kasus khusus, dan memeriksa sisa paket pada akhir giliran.'
  },
  {
    slug: 'latihan-mengoreksi-teks-pada-poster-acara',
    category: 'pengembangan-skill',
    title: 'Latihan Mengoreksi Teks Poster Acara Sebelum Dicetak',
    excerpt: 'Bandingkan contoh poster dengan arahan penyelenggara dan tulis koreksi yang mudah ditemukan oleh desainer.'
  },
  {
    slug: 'mengakhiri-hari-kerja-saat-tugas-belum-tuntas',
    category: 'kehidupan-kerja',
    title: 'Mengakhiri Hari Kerja Saat Masih Ada Tugas yang Menggantung',
    excerpt: 'Pilah tugas yang perlu diteruskan hari ini dan siapkan langkah pertama untuk esok pagi dengan contoh pesanan yang belum lengkap.'
  },
  {
    slug: 'menilai-fasilitas-makan-saat-bekerja-bergilir',
    category: 'kompensasi-benefit',
    title: 'Cara Memeriksa Cakupan Fasilitas Makan untuk Pekerja Bergilir',
    excerpt: 'Tanyakan waktu layanan, mekanisme pemesanan, dan pilihan yang tersedia ketika giliran kerja berubah mendadak.'
  },
  {
    slug: 'meluruskan-pembagian-kredit-atas-ide-tim',
    category: 'hubungan-kerja',
    title: 'Membicarakan Kontribusi yang Terlewat dalam Laporan Tim',
    excerpt: 'Gunakan riwayat pekerjaan untuk meminta koreksi yang spesifik sambil tetap mengakui peran rekan dalam mengembangkan ide.'
  },
  {
    slug: 'menyeleksi-pelamar-saat-tes-memiliki-dua-jawaban-benar',
    category: 'rekrutmen',
    title: 'Apa yang Harus Dilakukan Perekrut Saat Soal Tes Punya Dua Jawaban Benar?',
    excerpt: 'Telusuri sumber ambiguitas, periksa dampaknya pada peserta lain, dan dokumentasikan cara tim memperbaiki penilaian.'
  },
  {
    slug: 'menampilkan-ruang-istirahat-di-halaman-karier',
    category: 'employer-branding',
    title: 'Menjelaskan Fasilitas Ruang Istirahat di Halaman Karier',
    excerpt: 'Lengkapi foto ruang istirahat dengan informasi tentang letak, waktu penggunaan, dan fasilitas yang tersedia bagi tiap tim.'
  },
  {
    slug: 'menyiapkan-daftar-pengucapan-nama-untuk-orientasi',
    category: 'operasional-hr',
    title: 'Menyiapkan Panduan Pengucapan Nama untuk Acara Orientasi',
    excerpt: 'Beri peserta kesempatan menyampaikan cara menyebut nama mereka dan bantu pembawa acara berlatih sebelum sesi perkenalan.'
  },
  {
    slug: 'mengukur-hasil-pelatihan-dari-pertanyaan-pelanggan-berulang',
    category: 'kinerja-talent',
    title: 'Menilai Hasil Pelatihan Layanan dari Pertanyaan Ulang Pelanggan',
    excerpt: 'Telusuri percakapan lanjutan untuk mengetahui apakah staf sudah menjelaskan langkah berikutnya dengan lebih baik setelah pelatihan.'
  },
  {
    slug: 'memimpin-tim-saat-ide-percobaan-harus-dihentikan',
    category: 'kepemimpinan-budaya',
    title: 'Cara Menghentikan Percobaan Tim tanpa Mematahkan Semangat Pengusul',
    excerpt: 'Bahas hasil yang meleset, pertahankan bagian yang bermanfaat, dan jelaskan bagaimana tim kembali ke cara kerja sebelumnya.'
  },
  {
    slug: 'menguji-pratinjau-cv-dua-kolom',
    category: 'teknologi-hr',
    title: 'Menguji Urutan Bacaan CV Dua Kolom di Portal Rekrutmen',
    excerpt: 'Gunakan dua CV rekaan dengan isi identik untuk menemukan pengalaman, tanggal, atau keterampilan yang berpindah tempat dalam pratinjau.'
  },
  {
    slug: 'membedakan-lowongan-baru-dan-iklan-yang-diperbarui',
    category: 'tren-dunia-kerja',
    title: 'Membedakan Lowongan Baru dan Iklan yang Kembali Muncul',
    excerpt: 'Pelajari cara mencatat riwayat iklan agar posisi yang muncul berulang kali tidak langsung dihitung sebagai tambahan kebutuhan tenaga kerja.'
  },
  {
    slug: 'membuat-contoh-suara-untuk-lamaran-pengisi-suara',
    category: 'cv-portofolio',
    title: 'Merekam Contoh Suara Pertama untuk Lamaran Pengisi Suara',
    excerpt: 'Buat tiga rekaman pendek dari naskah sendiri dan bantu pendengar menemukan gaya penyampaian yang diminta dalam lowongan.'
  },
  {
    slug: 'simulasi-wawancara-memilih-rute-kunjungan',
    category: 'wawancara-seleksi',
    title: 'Menjelaskan Pilihan Rute Kunjungan Saat Wawancara Staf Lapangan',
    excerpt: 'Gunakan batas waktu tiga pelanggan untuk berlatih menghitung perjalanan, menjelaskan asumsi, dan mengubah urutan kunjungan.'
  },
  {
    slug: 'mencatat-titipan-barang-di-loker-pengunjung',
    category: 'awal-karier',
    title: 'Belajar Menjaga Loket Penitipan Barang Pengunjung',
    excerpt: 'Kenali cara mencocokkan tanda titip, menangani pengambilan sebagian, dan memeriksa loker yang masih terisi saat berganti giliran.'
  },
  {
    slug: 'berlatih-menulis-deskripsi-foto-untuk-katalog',
    category: 'pengembangan-skill',
    title: 'Berlatih Menulis Teks Alternatif untuk Foto Produk di Toko Daring',
    excerpt: 'Pilih detail visual yang membantu pembeli membedakan produk dan susun keterangan berbeda untuk foto depan, bagian dalam, serta variasi warna.'
  },
  {
    slug: 'dari-petugas-loket-ke-penyusun-paket-wisata',
    category: 'perencanaan-karier',
    title: 'Dari Petugas Loket Wisata ke Penyusun Paket Perjalanan',
    excerpt: 'Latih cara merancang kunjungan setengah hari dengan memakai pertanyaan wisatawan, waktu tempuh, dan jadwal masuk tempat tujuan.'
  },
  {
    slug: 'menanyakan-kesempatan-kerja-ke-usaha-yang-belum-memasang-iklan',
    category: 'pencarian-kerja',
    title: 'Cara Menanyakan Kesempatan Kerja Saat Usaha Belum Memasang Lowongan',
    excerpt: 'Kirim pertanyaan singkat melalui kontak yang sesuai dan tawarkan contoh keterampilan yang relevan dengan kegiatan usaha.'
  },
  {
    slug: 'menulis-kenaikan-jabatan-di-cv',
    category: 'cv-portofolio',
    title: 'Cara Menulis Riwayat Kenaikan Jabatan di Satu Perusahaan pada CV',
    excerpt: 'Susun periode kerja dan pilih contoh tanggung jawab yang menunjukkan apa yang berubah setelah Anda mendapat promosi.'
  },
  {
    slug: 'menjawab-pertanyaan-alasan-melamar-kembali',
    category: 'wawancara-seleksi',
    title: 'Menjawab Pertanyaan Mengapa Anda Melamar Kembali Setelah Pernah Ditolak',
    excerpt: 'Pilih satu perubahan yang bisa ditunjukkan sejak seleksi terdahulu dan hubungkan dengan kebutuhan posisi yang dibuka kembali.'
  },
  {
    slug: 'menerima-naskah-di-meja-redaksi-majalah',
    category: 'awal-karier',
    title: 'Tugas Pertama Anak Magang di Meja Redaksi Majalah',
    excerpt: 'Ikuti perjalanan naskah dari kotak masuk hingga diserahkan kepada penyunting dan pelajari cara mengenali kiriman revisi.'
  },
  {
    slug: 'latihan-menyusun-denah-kursi-dari-daftar-tamu',
    category: 'pengembangan-skill',
    title: 'Belajar Menyusun Denah Tempat Duduk dari Daftar Tamu',
    excerpt: 'Atur kelompok tamu ke beberapa meja, uji satu perubahan mendadak, lalu periksa konsistensi denah dengan daftar penerima tamu.'
  },
  {
    slug: 'menyepakati-jam-fokus-di-kantor-terbuka',
    category: 'kehidupan-kerja',
    title: 'Menyepakati Jam Fokus di Kantor Terbuka',
    excerpt: 'Coba waktu kerja tenang bersama rekan satu ruangan sambil menjaga agar pertanyaan mendesak tetap mendapat jawaban.'
  },
  {
    slug: 'memahami-fasilitas-peminjaman-laptop-karyawan',
    category: 'kompensasi-benefit',
    title: 'Pertanyaan tentang Fasilitas Laptop Kerja Sebelum Mulai Bertugas',
    excerpt: 'Pastikan kapan perangkat tersedia, aplikasi apa yang disiapkan, dan ke mana meminta bantuan bila pekerjaan pertama sudah dijadwalkan.'
  },
  {
    slug: 'menyepakati-pembagian-pelanggan-antara-dua-staf',
    category: 'hubungan-kerja',
    title: 'Menyelesaikan Tumpang Tindih Penanganan Pelanggan oleh Dua Staf',
    excerpt: 'Satukan riwayat percakapan, tentukan siapa yang menghubungi pelanggan, dan sepakati kapan tanggung jawab berpindah.'
  },
  {
    slug: 'mengatur-wawancara-panel-agar-pertanyaan-tidak-berulang',
    category: 'rekrutmen',
    title: 'Membagi Pertanyaan Wawancara Panel agar Kandidat Tidak Mengulang Cerita',
    excerpt: 'Bagi waktu dan topik antarpanelis serta tentukan cara menindaklanjuti jawaban yang sudah mencakup beberapa kompetensi.'
  },
  {
    slug: 'menjelaskan-proses-uji-keterampilan-di-halaman-karier',
    category: 'employer-branding',
    title: 'Informasi yang Dicari Pelamar Sebelum Mengikuti Tes Praktik',
    excerpt: 'Terangkan bentuk latihan, alat yang tersedia, dan cara penilaian melalui contoh tes membungkus hadiah untuk posisi petugas toko.'
  },
  {
    slug: 'menyiapkan-seragam-dengan-sesi-coba-ukuran',
    category: 'operasional-hr',
    title: 'Mengatur Sesi Coba Ukuran Seragam untuk Karyawan Baru',
    excerpt: 'Susun alur pemilihan ukuran, pencatatan per jenis pakaian, dan konfirmasi akhir sebelum pesanan seragam dikirim ke penyedia.'
  },
  {
    slug: 'menilai-kemampuan-mentor-dari-hasil-latihan-mandiri',
    category: 'kinerja-talent',
    title: 'Menilai Cara Mentor Mengajar lewat Latihan Mandiri Peserta',
    excerpt: 'Gunakan tugas baru yang setara untuk melihat bagian penjelasan mentor yang sudah dipahami dan bagian yang masih perlu diperagakan.'
  },
  {
    slug: 'menerima-kabar-buruk-dari-anggota-tim',
    category: 'kepemimpinan-budaya',
    title: 'Cara Atasan Menanggapi Kabar Buruk yang Disampaikan Lebih Awal',
    excerpt: 'Tanggapi laporan awal tentang pesanan yang terancam terlambat dengan pertanyaan yang membantu tim mengambil keputusan meski informasi belum lengkap.'
  },
  {
    slug: 'menguji-penyimpanan-filter-laporan-rekrutmen',
    category: 'teknologi-hr',
    title: 'Menguji Apakah Filter Laporan Rekrutmen Tetap Aktif Saat Berpindah Halaman',
    excerpt: 'Buat data contoh lintas cabang untuk memeriksa apakah judul laporan, angka ringkasan, dan daftar kandidat tetap menunjukkan pilihan yang sama.'
  },
  {
    slug: 'memetakan-perubahan-tugas-setelah-pemesanan-mandiri',
    category: 'tren-dunia-kerja',
    title: 'Memetakan Perubahan Tugas Kasir Saat Gerai Mencoba Pemesanan Mandiri',
    excerpt: 'Amati perjalanan satu pesanan untuk mengenali pekerjaan yang berkurang, berpindah tangan, atau baru muncul selama uji coba layanan mandiri.'
  },
  {
    slug: 'melamar-bersama-teman',
    category: 'pencarian-kerja',
    title: 'Melamar Bersama Teman Saat Satu Lowongan Membutuhkan Beberapa Orang',
    excerpt: 'Siapkan lamaran masing-masing dan bahas kebutuhan penempatan secara terbuka bila Anda mengandalkan perjalanan bersama.'
  },
  {
    slug: 'membuat-portofolio-dari-peta-petunjuk-arah',
    category: 'cv-portofolio',
    title: 'Membuat Portofolio Desain Petunjuk Arah untuk Gedung Bertingkat',
    excerpt: 'Tunjukkan proses memilih titik pemasangan, menguji keterbacaan tanda, dan memperbaiki rute berdasarkan pengalaman pengunjung.'
  },
  {
    slug: 'menjawab-simulasi-menyampaikan-barang-habis',
    category: 'wawancara-seleksi',
    title: 'Simulasi Wawancara Saat Barang Pesanan Pelanggan Ternyata Habis',
    excerpt: 'Latih cara menyampaikan kabar stok kosong, memeriksa kebutuhan utama pelanggan, dan menawarkan pilihan yang benar-benar tersedia.'
  },
  {
    slug: 'latihan-membuat-daftar-pengambilan-gambar-produk',
    category: 'pengembangan-skill',
    title: 'Menyusun Daftar Pengambilan Gambar untuk Video Demo Produk',
    excerpt: 'Ubah petunjuk pemakaian menjadi urutan gambar dan periksa apakah setiap perubahan penting dapat diikuti tanpa penjelasan suara.'
  },
  {
    slug: 'dari-petugas-laundry-ke-pengatur-linen-hotel',
    category: 'perencanaan-karier',
    title: 'Dari Petugas Laundry ke Pengelola Persediaan Linen Hotel',
    excerpt: 'Coba hitung kebutuhan seprai untuk satu lantai hotel dan telusuri ke mana perginya stok yang belum kembali ke lemari.'
  },
  {
    slug: 'menghubungi-alumni-untuk-mengenal-pekerjaan',
    category: 'pencarian-kerja',
    title: 'Cara Menghubungi Alumni untuk Mengenal Pekerjaan yang Anda Incar',
    excerpt: 'Susun pesan perkenalan dan pilih pertanyaan yang membantu Anda memahami tugas sehari-hari sebelum melamar.'
  },
  {
    slug: 'menulis-pengalaman-kuliah-yang-belum-selesai-di-cv',
    category: 'cv-portofolio',
    title: 'Menulis Riwayat Kuliah yang Belum Selesai di CV',
    excerpt: 'Bedakan status masih aktif, sedang mengambil jeda, dan sudah berhenti kuliah dengan contoh penulisan periode serta proyek yang relevan.'
  },
  {
    slug: 'menjawab-pertanyaan-saat-tidak-tahu-jawaban-pelanggan',
    category: 'wawancara-seleksi',
    title: 'Cara Menjawab Pertanyaan Wawancara Saat Anda Belum Tahu Jawaban untuk Pelanggan',
    excerpt: 'Latih percakapan singkat yang memperlihatkan cara memperjelas kebutuhan, mencari informasi, dan menepati janji untuk memberi kabar.'
  },
  {
    slug: 'menerima-pesanan-di-toko-bingkai',
    category: 'awal-karier',
    title: 'Hari Pertama Menerima Pesanan di Toko Bingkai',
    excerpt: 'Pelajari cara membedakan ukuran gambar, bukaan karton, dan sisi luar bingkai lewat satu contoh pesanan pelanggan.'
  },
  {
    slug: 'latihan-membuat-takarir-video-pelatihan',
    category: 'pengembangan-skill',
    title: 'Latihan Membuat Takarir untuk Video Pelatihan Kerja',
    excerpt: 'Gunakan rekaman pendek untuk berlatih membagi kalimat, menandai bunyi penting, dan memeriksa waktu munculnya teks.'
  },
  {
    slug: 'kembali-bekerja-setelah-cuti-panjang',
    category: 'kehidupan-kerja',
    title: 'Menata Pagi Pertama Kembali Bekerja Setelah Cuti Panjang',
    excerpt: 'Cari perubahan yang memengaruhi pekerjaan hari ini, cocokkan janji yang dibuat selama Anda pergi, dan pilih pesan yang perlu dijawab dahulu.'
  },
  {
    slug: 'menanyakan-cara-menggunakan-anggaran-buku-karyawan',
    category: 'kompensasi-benefit',
    title: 'Cara Memanfaatkan Anggaran Buku dari Perusahaan',
    excerpt: 'Pilih buku berdasarkan tugas yang sedang dihadapi dan pastikan jalur persetujuan, format buku, serta aturan penggunaannya sebelum memesan.'
  },
  {
    slug: 'menyepakati-cara-memberi-koreksi-di-grup-kerja',
    category: 'hubungan-kerja',
    title: 'Membahas Cara Memberi Koreksi di Grup Kerja',
    excerpt: 'Pisahkan informasi yang harus segera dibetulkan untuk seluruh tim dari pembicaraan pribadi tentang penyebab kesalahan.'
  },
  {
    slug: 'menilai-contoh-panggilan-telepon-calon-resepsionis',
    category: 'rekrutmen',
    title: 'Menilai Simulasi Panggilan Telepon Calon Resepsionis',
    excerpt: 'Gunakan satu skenario penelepon yang mengubah pesan untuk menilai ketepatan mendengar, mengonfirmasi, dan meneruskan informasi.'
  },
  {
    slug: 'menjelaskan-rotasi-magang-di-halaman-karier',
    category: 'employer-branding',
    title: 'Menjelaskan Rotasi Magang di Halaman Karier Perusahaan',
    excerpt: 'Tampilkan contoh perjalanan peserta dari satu bagian ke bagian lain agar pelamar memahami tugas, pilihan penempatan, dan hasil yang diharapkan.'
  },
  {
    slug: 'mengatur-peminjaman-ruang-wawancara-mendadak',
    category: 'operasional-hr',
    title: 'Menyiapkan Ruang Cadangan Saat Wawancara Sebelumnya Belum Selesai',
    excerpt: 'Atur perpindahan ruangan agar kandidat berikutnya mendapat petunjuk yang konsisten dan panel tetap memiliki waktu persiapan.'
  },
  {
    slug: 'menilai-perkembangan-staf-pembuat-penawaran',
    category: 'kinerja-talent',
    title: 'Menilai Kemajuan Staf Pembuat Penawaran dari Jenis Revisi',
    excerpt: 'Kelompokkan alasan perubahan penawaran agar permintaan baru pelanggan dan kesalahan penyusunan dapat dibahas secara terpisah.'
  },
  {
    slug: 'memimpin-rapat-dengan-peserta-di-ruang-dan-daring',
    category: 'kepemimpinan-budaya',
    title: 'Memimpin Rapat Saat Sebagian Peserta Bergabung dari Cabang Lain',
    excerpt: 'Atur penggunaan papan tulis, percakapan samping, dan pengambilan keputusan agar rekan di layar dapat mengikuti pembahasan di ruangan.'
  },
  {
    slug: 'menguji-pesan-kesalahan-formulir-lamaran',
    category: 'teknologi-hr',
    title: 'Menguji Pesan Kesalahan Formulir Lamaran dari Sudut Pandang Pelamar',
    excerpt: 'Periksa apakah pengguna dapat menemukan kolom bermasalah, memahami cara memperbaikinya, dan mengirim lamaran tanpa mengulang isian yang benar.'
  },
  {
    slug: 'membaca-perbedaan-pola-kerja-hibrida',
    category: 'tren-dunia-kerja',
    title: 'Apa Arti Kerja Hibrida di Dua Lowongan yang Tampak Serupa?',
    excerpt: 'Bandingkan siapa yang memilih hari masuk kantor, seberapa sering jadwal berubah, dan kegiatan apa yang tetap memerlukan kehadiran langsung.'
  },
  {
    slug: 'menindaklanjuti-perkenalan-di-kelas-keterampilan',
    category: 'pencarian-kerja',
    title: 'Menindaklanjuti Perkenalan di Kelas Keterampilan untuk Mencari Kerja',
    excerpt: 'Gunakan hasil latihan bersama untuk membuka percakapan lanjutan dan meminta petunjuk tentang jalur lamaran yang tepat.'
  },
  {
    slug: 'portofolio-penerjemah-menu-restoran',
    category: 'cv-portofolio',
    title: 'Menyusun Portofolio Penerjemah dari Contoh Menu Restoran',
    excerpt: 'Tunjukkan cara menjaga nama hidangan, menjelaskan istilah lokal, dan menandai bahan yang masih perlu ditanyakan kepada pemilik menu.'
  },
  {
    slug: 'menjawab-pertanyaan-tentang-menerima-kritik-pelanggan',
    category: 'wawancara-seleksi',
    title: 'Menceritakan Kritik Pelanggan yang Mengubah Cara Anda Bekerja',
    excerpt: 'Pilih satu komentar yang memicu perbaikan nyata dan jelaskan cara Anda memeriksa apakah perubahan tersebut membantu pelanggan berikutnya.'
  },
  {
    slug: 'latihan-membaca-daftar-pesanan-buket-wisuda',
    category: 'pengembangan-skill',
    title: 'Latihan Mengelompokkan Pesanan Buket Wisuda Berdasarkan Jam Ambil',
    excerpt: 'Coba susun urutan pengerjaan tiga pesanan dengan mempertimbangkan jam pengambilan, kesiapan kartu ucapan, dan waktu pengemasan.'
  },
  {
    code: 'lamaran-kerja-dari-sudut-pandang-hrd',
    slug: 'cara-menyiapkan-lamaran-kerja-dari-sudut-pandang-hrd',
    category: 'pencarian-kerja',
    title: 'Cara Menyiapkan Lamaran Kerja dari Sudut Pandang HRD',
    excerpt: 'Panduan membaca lowongan, menyusun CV yang relevan, dan menyiapkan contoh pengalaman yang mudah dinilai saat proses rekrutmen.'
  },
  {
    slug: 'dari-petugas-penginapan-ke-penyusun-informasi-tamu',
    category: 'perencanaan-karier',
    title: 'Dari Resepsionis Penginapan ke Penulis Panduan Tamu',
    excerpt: 'Ubah pertanyaan yang sering muncul di meja depan menjadi contoh panduan singkat untuk menunjukkan kemampuan menulis informasi layanan.'
  },
  {
    slug: 'memilih-sesi-bursa-kerja-dengan-jadwal-bertabrakan',
    category: 'pencarian-kerja',
    title: 'Memilih Sesi Bursa Kerja Saat Dua Agenda Berlangsung Bersamaan',
    excerpt: 'Bandingkan kesempatan yang hanya tersedia di lokasi dengan informasi yang bisa diperoleh setelah acara sebelum menyusun rute kunjungan.'
  },
  {
    slug: 'mencantumkan-nama-perusahaan-yang-berubah-di-cv',
    category: 'cv-portofolio',
    title: 'Menulis Pengalaman Kerja di CV Saat Perusahaan Berganti Nama',
    excerpt: 'Hubungkan nama lama dan nama baru dengan periode kerja yang tepat agar perekrut dapat mencocokkan CV dengan dokumen pengalaman.'
  },
  {
    slug: 'menjawab-pertanyaan-apa-yang-ingin-dipelajari-dalam-sebulan',
    category: 'wawancara-seleksi',
    title: 'Menjawab Pertanyaan tentang Hal yang Ingin Dipelajari pada Bulan Pertama',
    excerpt: 'Pilih satu tugas inti dari lowongan dan jelaskan bagaimana Anda akan belajar, mencoba, serta meminta pemeriksaan hasil.'
  },
  {
    slug: 'giliran-pertama-di-meja-peminjaman-alat-musik',
    category: 'awal-karier',
    title: 'Menjaga Meja Peminjaman Alat Musik di Studio Latihan',
    excerpt: 'Pelajari cara membedakan alat milik studio dan milik penyewa serta mencatat perpindahan perlengkapan antarruang.'
  },
  {
    slug: 'latihan-menghitung-kebutuhan-kertas-untuk-brosur',
    category: 'pengembangan-skill',
    title: 'Latihan Menghitung Kebutuhan Kertas dari Susunan Brosur',
    excerpt: 'Gunakan pesanan rekaan untuk membedakan jumlah brosur, lembar cetak, dan sisa ruang ketika beberapa desain dicetak bersama.'
  },
  {
    slug: 'menyesuaikan-rutinitas-saat-rekan-semeja-sering-rapat-daring',
    category: 'kehidupan-kerja',
    title: 'Berbagi Ruang Kerja di Rumah Saat Jadwal Rapat Bertabrakan',
    excerpt: 'Susun cara berbagi meja, ruangan, dan waktu persiapan ketika dua orang di rumah perlu mengikuti panggilan penting secara bersamaan.'
  },
  {
    slug: 'menanyakan-fasilitas-parkir-karyawan',
    category: 'kompensasi-benefit',
    title: 'Memeriksa Fasilitas Parkir Karyawan Sebelum Membawa Kendaraan',
    excerpt: 'Cari tahu cara memperoleh akses, lokasi parkir yang tersedia, dan pilihan ketika Anda masuk sebelum gedung utama dibuka.'
  },
  {
    slug: 'membahas-perubahan-kesepakatan-kerja-berpasangan',
    category: 'hubungan-kerja',
    title: 'Menyepakati Ulang Pembagian Tugas Saat Rekan Kerja Berganti',
    excerpt: 'Gunakan contoh pekerjaan harian untuk membicarakan kebiasaan lama, mengisi tugas yang belum terpegang, dan menentukan waktu serah terima.'
  },
  {
    slug: 'menilai-tes-mengurutkan-pesanan-untuk-staf-dapur',
    category: 'rekrutmen',
    title: 'Merancang Tes Urutan Pesanan untuk Calon Pencatat Pesanan Dapur',
    excerpt: 'Gunakan kartu pesanan rekaan untuk melihat cara kandidat membaca waktu, menandai perubahan, dan meneruskan urutan kepada tim.'
  },
  {
    slug: 'menulis-profil-tim-kecil-di-halaman-karier',
    category: 'employer-branding',
    title: 'Menulis Profil Tim Kecil yang Membantu Pelamar Membayangkan Perannya',
    excerpt: 'Pakai satu contoh pekerjaan bersama untuk menjelaskan dengan siapa pegawai baru akan bekerja dan kapan ia perlu meminta bantuan.'
  },
  {
    slug: 'mengatur-pengiriman-paket-orientasi-ke-cabang',
    category: 'operasional-hr',
    title: 'Menyiapkan Paket Orientasi Karyawan untuk Beberapa Cabang',
    excerpt: 'Cocokkan isi paket umum dan materi khusus lokasi, lalu telusuri penerimaan sampai setiap peserta mendapat perlengkapan yang sesuai.'
  },
  {
    slug: 'menilai-latihan-membuat-ringkasan-untuk-dua-pembaca',
    category: 'kinerja-talent',
    title: 'Menilai Kemampuan Staf Menulis Ringkasan untuk Dua Pembaca',
    excerpt: 'Gunakan catatan kejadian yang sama untuk menilai cara staf memilih informasi bagi petugas lapangan dan pimpinan cabang.'
  },
  {
    slug: 'menentukan-kapan-anggota-tim-boleh-menghentikan-rapat',
    category: 'kepemimpinan-budaya',
    title: 'Kapan Anggota Tim Perlu Meminta Jeda dalam Rapat?',
    excerpt: 'Kenali tanda bahwa peserta memakai asumsi berbeda dan gunakan pertanyaan singkat untuk memastikan keputusan dibuat dari informasi yang sama.'
  },
  {
    slug: 'menguji-paginasi-daftar-lowongan',
    category: 'teknologi-hr',
    title: 'Menguji Urutan Lowongan di Batas Dua Halaman Pencarian',
    excerpt: 'Buat iklan uji dengan waktu terbit yang sama untuk menemukan hasil yang terlewat atau muncul dua kali ketika pengguna berpindah halaman.'
  },
  {
    slug: 'mengenali-peran-ganda-dalam-lowongan-siaran-belanja',
    category: 'tren-dunia-kerja',
    title: 'Membaca Pembagian Kerja Host dan Operator dalam Lowongan Siaran Belanja',
    excerpt: 'Telusuri tugas sebelum, selama, dan sesudah siaran untuk mengetahui apakah satu posisi juga mencakup pengelolaan produk di layar.'
  },
  {
    slug: 'menanyakan-kelayakan-melamar-sebelum-ijazah-terbit',
    category: 'pencarian-kerja',
    title: 'Melamar Kerja Saat Sudah Lulus tetapi Ijazah Belum Terbit',
    excerpt: 'Sampaikan status kelulusan dan tanyakan dokumen sementara yang bisa diterima pada setiap tahap seleksi.'
  },
  {
    slug: 'menyusun-portofolio-penata-hidangan',
    category: 'cv-portofolio',
    title: 'Membuat Portofolio Penataan Hidangan dengan Satu Menu Sederhana',
    excerpt: 'Tunjukkan cara mengatur porsi, memilih wadah, dan mengulang susunan pada beberapa piring lewat satu proyek latihan di rumah.'
  },
  {
    slug: 'menjawab-simulasi-menerima-dua-instruksi-berurutan',
    category: 'wawancara-seleksi',
    title: 'Menjawab Tes Instruksi Lisan yang Berubah di Tengah Pengerjaan',
    excerpt: 'Coba latihan menata berkas dengan satu perubahan aturan dan pelajari cara memeriksa bagian yang sudah terlanjur dikerjakan.'
  },
  {
    slug: 'membaca-daftar-permintaan-lagu-di-acara',
    category: 'awal-karier',
    title: 'Menangani Permintaan Lagu Saat Menjadi Asisten Acara',
    excerpt: 'Susun catatan yang membedakan permintaan tamu, pilihan yang sudah disetujui, dan lagu yang terikat pada urutan acara.'
  },
  {
    slug: 'dari-petugas-tiket-ke-pengelola-keanggotaan-museum',
    category: 'perencanaan-karier',
    title: 'Dari Petugas Tiket ke Pengelola Keanggotaan Museum',
    excerpt: 'Gunakan pengalaman melayani pengunjung untuk berlatih menjelaskan manfaat keanggotaan dan merancang kegiatan yang membuat anggota ingin kembali.'
  },
  {
    slug: 'meminta-waktu-menjawab-tawaran-kerja',
    category: 'pencarian-kerja',
    title: 'Cara Meminta Tambahan Waktu untuk Menjawab Tawaran Kerja',
    excerpt: 'Sampaikan permintaan sebelum tenggat, usulkan tanggal jawaban yang jelas, dan siapkan keputusan bila jadwal perusahaan tidak bisa berubah.'
  },
  {
    slug: 'menulis-pengalaman-kerja-musiman-berulang-di-cv',
    category: 'cv-portofolio',
    title: 'Menulis Pengalaman Kerja Musiman yang Berulang Setiap Tahun di CV',
    excerpt: 'Gabungkan beberapa musim kerja pada pemberi kerja yang sama sambil memperlihatkan jeda dan perubahan tanggung jawab antarmusim.'
  },
  {
    slug: 'meluruskan-informasi-saat-pewawancara-keliru-membaca-cv',
    category: 'wawancara-seleksi',
    title: 'Cara Meluruskan Informasi Saat Pewawancara Keliru Membaca CV',
    excerpt: 'Koreksi lama pengalaman, jabatan, atau cakupan tugas dengan kalimat singkat agar percakapan kembali ke kemampuan yang ingin dinilai.'
  },
  {
    slug: 'giliran-pertama-di-meja-pengambilan-foto-studio',
    category: 'awal-karier',
    title: 'Hari Pertama Menyerahkan Hasil Cetak di Studio Foto',
    excerpt: 'Cocokkan nomor pesanan, ukuran cetak, dan jumlah salinan ketika satu pelanggan mengambil beberapa paket foto sekaligus.'
  },
  {
    slug: 'latihan-membaca-kode-lokasi-kursi-pertunjukan',
    category: 'pengembangan-skill',
    title: 'Latihan Membaca Nomor Kursi Ganjil dan Genap di Gedung Pertunjukan',
    excerpt: 'Buat denah dua blok kursi dan coba arahkan penonton dari pintu masuk yang berbeda tanpa tertukar sisi.'
  },
  {
    slug: 'memilih-cara-mencatat-ide-saat-dalam-perjalanan',
    category: 'kehidupan-kerja',
    title: 'Mengelola Catatan Kerja yang Tersebar di Buku, Ponsel, dan Pesan Pribadi',
    excerpt: 'Pilih satu daftar tindakan dan latih cara memindahkan catatan lepas tanpa mengubah setiap gagasan menjadi tugas baru.'
  },
  {
    slug: 'memeriksa-fasilitas-tempat-tinggal-karyawan',
    category: 'kompensasi-benefit',
    title: 'Hal yang Perlu Ditanyakan tentang Mess Karyawan Sebelum Pindah',
    excerpt: 'Pastikan ketersediaan kamar, perlengkapan yang harus dibawa, dan cara mencapai tempat kerja sebelum mengatur keberangkatan.'
  },
  {
    slug: 'meminta-rekan-mengembalikan-barang-pribadi-di-kantor',
    category: 'hubungan-kerja',
    title: 'Cara Membicarakan Peminjaman Barang Pribadi di Tempat Kerja',
    excerpt: 'Sampaikan kebutuhan Anda saat barang yang sering dipinjam sulit ditemukan dan sepakati pilihan perlengkapan bersama untuk tim.'
  },
  {
    slug: 'meninjau-tugas-rumah-seleksi-sebelum-dikirim',
    category: 'rekrutmen',
    title: 'Menguji Beban Tugas Rumah Seleksi Sebelum Dikirim kepada Kandidat',
    excerpt: 'Coba kerjakan tugas dengan bahan yang benar-benar diterima pelamar dan ukur waktu membaca, mengolah data, serta menyiapkan berkas akhir.'
  },
  {
    slug: 'menjelaskan-proses-melamar-ulang-di-halaman-karier',
    category: 'employer-branding',
    title: 'Kapan Kandidat Boleh Melamar Lagi? Panduan untuk Penulis Halaman Karier',
    excerpt: 'Bantu mantan peserta seleksi mengetahui kapan mereka bisa mencoba lagi, berkas apa yang perlu diperbarui, dan cara memilih pembukaan yang tepat.'
  },
  {
    slug: 'menyusun-kamus-singkatan-kantor-untuk-pegawai-baru',
    category: 'operasional-hr',
    title: 'Menyusun Kamus Singkatan Kantor untuk Minggu Pertama Karyawan',
    excerpt: 'Pilih istilah yang dibutuhkan pegawai saat menjalankan tugas pertama dan berikan contoh pemakaian yang menjelaskan tindakan berikutnya.'
  },
  {
    slug: 'menilai-ketepatan-perkiraan-stok-oleh-staf-toko',
    category: 'kinerja-talent',
    title: 'Melatih Staf Toko Memperkirakan Kebutuhan Isi Ulang Rak',
    excerpt: 'Bandingkan perkiraan awal dengan barang yang benar-benar diambil pembeli dan bahas pengaruh stok kosong terhadap penilaian.'
  },
  {
    slug: 'mengajak-anggota-tim-memimpin-rapat-bergiliran',
    category: 'kepemimpinan-budaya',
    title: 'Melatih Anggota Tim Memimpin Rapat Singkat Secara Bergiliran',
    excerpt: 'Tentukan bagian rapat yang boleh diputuskan pemimpin sesi dan latih cara mengembalikan pembahasan ketika percakapan melebar.'
  },
  {
    slug: 'menguji-hitung-mundur-batas-lamaran',
    category: 'teknologi-hr',
    title: 'Menguji Batas Pendaftaran Saat Pelamar Masih Mengisi Formulir',
    excerpt: 'Periksa pengalaman pelamar yang membuka formulir sebelum tenggat dan mencoba mengirim setelah lowongan ditutup.'
  },
  {
    slug: 'membaca-lowongan-untuk-layanan-ambil-di-toko',
    category: 'tren-dunia-kerja',
    title: 'Bagaimana Pesanan Ambil di Toko Mengubah Tugas Pramuniaga?',
    excerpt: 'Telusuri perjalanan pesanan daring yang diambil di gerai dan kenali tugas yang mungkin muncul dalam lowongan pramuniaga.'
  },
  {
    slug: 'menyampaikan-perubahan-nomor-kontak-setelah-melamar',
    category: 'pencarian-kerja',
    title: 'Mengganti Nomor Kontak Setelah Mengirim Lamaran Kerja',
    excerpt: 'Telusuri lamaran yang masih aktif, perbarui profil, dan kirim pemberitahuan terarah agar undangan seleksi berikutnya sampai kepada Anda.'
  },
  {
    slug: 'menulis-pengalaman-moderator-komunitas-daring-di-cv',
    category: 'cv-portofolio',
    title: 'Contoh Uraian Tugas Moderator Forum Daring untuk CV',
    excerpt: 'Pilih contoh pengelolaan diskusi, penyusunan panduan, dan koordinasi dengan moderator lain untuk melamar posisi layanan atau pengelola komunitas.'
  },
  {
    slug: 'menjawab-simulasi-menjelaskan-produk-tanpa-istilah-teknis',
    category: 'wawancara-seleksi',
    title: 'Menjelaskan Produk tanpa Istilah Teknis Saat Wawancara Penjualan',
    excerpt: 'Latih cara mengubah spesifikasi koper menjadi penjelasan yang sesuai dengan rencana perjalanan pelanggan.'
  },
  {
    slug: 'latihan-membuat-daftar-isi-berkas-proyek',
    category: 'pengembangan-skill',
    title: 'Membuat Daftar Isi Berkas Proyek yang Bisa Dipakai Rekan Baru',
    excerpt: 'Susun petunjuk pencarian berdasarkan pertanyaan pengguna dan uji apakah orang lain dapat menemukan dokumen yang tepat tanpa bantuan.'
  },
  {
    slug: 'dari-pemandu-museum-ke-perancang-kegiatan-sekolah',
    category: 'perencanaan-karier',
    title: 'Dari Pemandu Museum ke Perancang Kegiatan untuk Rombongan Sekolah',
    excerpt: 'Ubah satu penjelasan koleksi menjadi kegiatan pengamatan yang bisa dijalankan guru bersama murid dalam waktu singkat.'
  },
  {
    slug: 'membaca-syarat-pengalaman-kerja-yang-tumpang-tindih',
    category: 'pencarian-kerja',
    title: 'Menghitung Pengalaman Kerja Saat Dua Pekerjaan Berjalan Bersamaan',
    excerpt: 'Gunakan garis waktu untuk membedakan lama bekerja, durasi tiap penugasan, dan pengalaman yang relevan dengan persyaratan lowongan.'
  },
  {
    slug: 'menampilkan-karya-yang-tidak-menang-lomba-di-portofolio',
    category: 'cv-portofolio',
    title: 'Memasukkan Karya Lomba yang Belum Menang ke Portofolio',
    excerpt: 'Pilih bagian karya yang menunjukkan keterampilan untuk posisi incaran dan jelaskan hasil seleksi secara wajar.'
  },
  {
    slug: 'wawancara-ketika-pengalaman-melebihi-syarat-posisi',
    category: 'wawancara-seleksi',
    title: 'Menjawab Kekhawatiran Perekrut Saat Pengalaman Anda Melebihi Syarat Posisi',
    excerpt: 'Jelaskan alasan memilih lingkup kerja yang lebih sempit dan tunjukkan bahwa Anda memahami tugas hariannya.'
  },
  {
    slug: 'menjaga-meja-penukaran-kupon-bazar',
    category: 'awal-karier',
    title: 'Giliran Pertama Menjaga Meja Penukaran Kupon Bazar',
    excerpt: 'Ikuti satu transaksi dari pemeriksaan kupon sampai penyerahan barang dan pelajari cara mencocokkan stok pada akhir acara.'
  },
  {
    slug: 'latihan-membaca-lembar-panggilan-produksi-video',
    category: 'pengembangan-skill',
    title: 'Belajar Membaca Jadwal Kehadiran Kru Produksi Video',
    excerpt: 'Bedakan jam berkumpul, waktu persiapan, dan awal pengambilan gambar dengan latihan membaca jadwal satu hari produksi.'
  },
  {
    slug: 'mengatur-batas-saat-sering-diminta-memeriksa-pekerjaan-rekan',
    category: 'kehidupan-kerja',
    title: 'Saat Semua Rekan Meminta Anda Memeriksa Pekerjaan Mereka',
    excerpt: 'Atur waktu pemeriksaan, sepakati bagian yang perlu dibaca, dan bantu rekan memeriksa sendiri kesalahan yang berulang.'
  },
  {
    slug: 'menanyakan-tunjangan-komunikasi-untuk-kerja-lapangan',
    category: 'kompensasi-benefit',
    title: 'Pertanyaan tentang Tunjangan Komunikasi untuk Pekerjaan Lapangan',
    excerpt: 'Cocokkan kebutuhan telepon dan data dengan fasilitas perusahaan, terutama ketika pekerjaan dimulai di tengah periode pemakaian.'
  },
  {
    slug: 'menyepakati-urutan-memakai-alat-bersama',
    category: 'hubungan-kerja',
    title: 'Menyelesaikan Benturan Jadwal Pemakaian Alat Bersama',
    excerpt: 'Gunakan contoh satu mesin penjilid untuk membahas giliran, pekerjaan mendesak, dan waktu pengembalian alat kepada rekan.'
  },
  {
    slug: 'menyeleksi-sampel-kerja-tanpa-nama-kandidat',
    category: 'rekrutmen',
    title: 'Menyiapkan Penilaian Sampel Kerja dengan Nama Kandidat Disembunyikan',
    excerpt: 'Pisahkan identitas dari lembar penilaian dan uji apakah penilai masih memiliki konteks yang diperlukan untuk memahami kontribusi pelamar.'
  },
  {
    slug: 'menjelaskan-alasan-posisi-dibuka-di-iklan-kerja',
    category: 'employer-branding',
    title: 'Menjelaskan Alasan Posisi Dibuka dalam Iklan Kerja',
    excerpt: 'Beri pelamar konteks tentang kebutuhan tim dan pekerjaan awal tanpa mengungkap urusan pribadi karyawan sebelumnya.'
  },
  {
    slug: 'menyusun-sesi-susulan-orientasi-yang-terlewat',
    category: 'operasional-hr',
    title: 'Menyiapkan Orientasi Susulan bagi Karyawan yang Melewatkan Satu Sesi',
    excerpt: 'Petakan kegiatan yang terlewat, pilih pengganti yang sesuai, dan pastikan peserta bisa mengikuti agenda berikutnya.'
  },
  {
    slug: 'menilai-kemampuan-mengajari-pelanggan-menggunakan-produk',
    category: 'kinerja-talent',
    title: 'Mengukur Kejelasan Demonstrasi Produk lewat Percobaan Pelanggan',
    excerpt: 'Amati langkah yang bisa diulangi pelanggan setelah demonstrasi untuk membantu staf memperbaiki penjelasan berikutnya.'
  },
  {
    slug: 'membagi-kesempatan-mewakili-tim-di-pertemuan-klien',
    category: 'kepemimpinan-budaya',
    title: 'Memberi Anggota Tim Kesempatan Pertama Bertemu Klien',
    excerpt: 'Siapkan satu bagian pertemuan yang bisa dipimpin rekan baru dan sepakati kapan pendamping perlu ikut menjawab.'
  },
  {
    slug: 'menguji-draf-lowongan-yang-diedit-dua-perekrut',
    category: 'teknologi-hr',
    title: 'Menguji Draf Lowongan Saat Dua Perekrut Mengedit Bersamaan',
    excerpt: 'Coba dua urutan penyimpanan untuk melihat apakah perubahan rekan terlihat dan bagaimana pengguna memulihkan tulisan yang belum masuk ke draf.'
  },
  {
    slug: 'membaca-lowongan-admin-dengan-balasan-otomatis',
    category: 'tren-dunia-kerja',
    title: 'Apa Tugas Admin Toko Ketika Pesan Awal Dijawab Otomatis?',
    excerpt: 'Telusuri percakapan yang beralih dari balasan otomatis ke petugas untuk mengenali keterampilan yang perlu disiapkan pelamar.'
  },
  {
    slug: 'membaca-lowongan-dengan-masa-pelatihan-di-kota-lain',
    category: 'pencarian-kerja',
    title: 'Melamar Pekerjaan dengan Pelatihan Awal di Kota Lain',
    excerpt: 'Pisahkan jadwal pelatihan dari penempatan akhir dan pastikan bagaimana perjalanan antarkota akan diatur sebelum menyatakan siap.'
  },
  {
    slug: 'menulis-keterampilan-membaca-gambar-kerja-di-cv',
    category: 'cv-portofolio',
    title: 'Menunjukkan Kemampuan Membaca Gambar Kerja di CV Lulusan SMK',
    excerpt: 'Pilih satu gambar latihan untuk menjelaskan ukuran yang Anda baca, pemeriksaan yang dilakukan, dan bagian yang masih memerlukan arahan.'
  },
  {
    slug: 'menjawab-pertanyaan-kapan-perlu-mengubah-pendapat',
    category: 'wawancara-seleksi',
    title: 'Menceritakan Saat Anda Berubah Pikiran Karena Masukan Rekan',
    excerpt: 'Pilih kejadian ketika informasi baru mengubah keputusan kerja dan tunjukkan cara Anda menguji saran sebelum menerapkannya.'
  },
  {
    slug: 'menerima-barang-konsinyasi-di-toko-kerajinan',
    category: 'awal-karier',
    title: 'Pertama Kali Menerima Barang Titipan Jual di Toko Kerajinan',
    excerpt: 'Pelajari cara memisahkan barang dari dua perajin, mencatat jumlah yang diterima, dan melacak barang yang kembali kepada pemiliknya.'
  },
  {
    slug: 'dari-penjaga-kebun-bibit-ke-petugas-pengadaan-tanaman',
    category: 'perencanaan-karier',
    title: 'Dari Penjaga Kebun Bibit ke Petugas Pengadaan Tanaman',
    excerpt: 'Latih cara menerjemahkan permintaan penata taman menjadi spesifikasi yang bisa dijawab beberapa pemasok.'
  },
  {
    slug: 'menyikapi-lowongan-yang-ditutup-sebelum-tenggat',
    category: 'pencarian-kerja',
    title: 'Apa yang Bisa Dilakukan Saat Lowongan Ditutup Lebih Awal?',
    excerpt: 'Periksa status pendaftaran dan pilih langkah yang sesuai jika iklan menghilang ketika Anda masih menyiapkan lamaran.'
  },
  {
    slug: 'menulis-pengalaman-menguji-aplikasi-sebagai-pengguna',
    category: 'cv-portofolio',
    title: 'Menampilkan Pengalaman Uji Coba Aplikasi di Portofolio Pemula',
    excerpt: 'Susun satu temuan dari latihan menggunakan aplikasi menjadi laporan yang bisa diikuti pembaca lain.'
  },
  {
    slug: 'menjawab-pertanyaan-tentang-hasil-yang-sulit-diukur',
    category: 'wawancara-seleksi',
    title: 'Menjelaskan Pekerjaan Pencegahan Saat Pewawancara Meminta Bukti Hasil',
    excerpt: 'Gunakan jejak pemeriksaan untuk menunjukkan masalah yang sempat Anda temukan tanpa menebak kerugian yang mungkin terjadi.'
  },
  {
    slug: 'bertugas-di-meja-daftar-tunggu-restoran',
    category: 'awal-karier',
    title: 'Giliran Pertama Mengelola Daftar Tunggu Restoran',
    excerpt: 'Pelajari cara mencatat ukuran rombongan, menjelaskan waktu tunggu, dan menangani meja yang tersedia untuk jumlah tamu berbeda.'
  },
  {
    slug: 'latihan-menghitung-kebutuhan-label-dari-gulungan',
    category: 'pengembangan-skill',
    title: 'Berapa Gulung Label yang Perlu Disiapkan untuk Satu Giliran?',
    excerpt: 'Latih cara menghitung kebutuhan label ketika ada sisa gulungan, pencetakan percobaan, dan dua desain yang tidak bisa saling menggantikan.'
  },
  {
    slug: 'menolak-undangan-rapat-yang-hanya-memerlukan-data',
    category: 'kehidupan-kerja',
    title: 'Ketika Anda Diundang Rapat Hanya untuk Menyampaikan Satu Angka',
    excerpt: 'Periksa kebutuhan penyelenggara dan tawarkan cara memberi data tanpa kehilangan kesempatan menjawab pertanyaan penting.'
  },
  {
    slug: 'menanyakan-skema-penggantian-biaya-pameran-profesi',
    category: 'kompensasi-benefit',
    title: 'Memakai Fasilitas Konferensi Karyawan untuk Mengikuti Acara Profesi',
    excerpt: 'Bedakan persetujuan hadir, cakupan biaya, dan tugas setelah acara sebelum memilih tiket konferensi.'
  },
  {
    slug: 'menyelesaikan-perbedaan-definisi-pekerjaan-selesai',
    category: 'hubungan-kerja',
    title: 'Saat Rekan Menganggap Tugas Sudah Selesai tetapi Anda Masih Menunggu',
    excerpt: 'Gunakan satu contoh serah terima untuk menyepakati arti status selesai dan bukti yang dibutuhkan penerima pekerjaan.'
  },
  {
    slug: 'menilai-kandidat-yang-mengajukan-pertanyaan-saat-tes',
    category: 'rekrutmen',
    title: 'Cara Menilai Pertanyaan Klarifikasi Kandidat dalam Tes Praktik',
    excerpt: 'Siapkan jawaban yang konsisten untuk permintaan informasi dan bedakan pertanyaan tentang tujuan tugas dari permintaan bantuan mengerjakannya.'
  },
  {
    slug: 'menulis-keterangan-bahasa-kerja-di-iklan',
    category: 'employer-branding',
    title: 'Menjelaskan Kapan Karyawan Perlu Memakai Bahasa Asing di Tempat Kerja',
    excerpt: 'Ganti syarat bahasa yang sulit dibayangkan dengan contoh percakapan, dokumen, dan frekuensi penggunaan pada satu posisi.'
  },
  {
    slug: 'menata-pengembalian-barang-saat-program-magang-selesai',
    category: 'operasional-hr',
    title: 'Mengatur Pengembalian Perlengkapan Saat Satu Angkatan Magang Selesai',
    excerpt: 'Buat jadwal penerimaan yang memisahkan barang pribadi peserta, pinjaman per orang, dan alat yang digunakan satu kelompok.'
  },
  {
    slug: 'mengukur-kualitas-jawaban-petugas-meja-informasi',
    category: 'kinerja-talent',
    title: 'Menilai Petunjuk Arah Petugas Informasi dengan Uji Jalan Singkat',
    excerpt: 'Coba ikuti penjelasan petugas dari tempat pengunjung berdiri untuk menemukan petunjuk yang hilang di persimpangan gedung.'
  },
  {
    slug: 'menangani-usulan-serupa-dari-dua-cabang',
    category: 'kepemimpinan-budaya',
    title: 'Ketika Dua Cabang Mengusulkan Perbaikan yang Hampir Sama',
    excerpt: 'Bandingkan masalah asal, pilih bagian yang bisa diuji bersama, dan beri tiap cabang ruang untuk mempertahankan kebutuhan setempat.'
  },
  {
    slug: 'menguji-tautan-lowongan-yang-dibagikan-setelah-posisi-ditutup',
    category: 'teknologi-hr',
    title: 'Menguji Tautan Lowongan Lama Setelah Posisi Terisi',
    excerpt: 'Periksa apa yang dilihat pelamar ketika membuka tautan tersimpan dan apakah mereka bisa menemukan posisi lain tanpa tertukar dengan iklan lama.'
  },
  {
    slug: 'membaca-lowongan-pemeriksa-hasil-transkripsi-otomatis',
    category: 'tren-dunia-kerja',
    title: 'Apa yang Dikerjakan Pemeriksa Hasil Transkripsi Otomatis?',
    excerpt: 'Bandingkan tugas memperbaiki kata, menandai pergantian pembicara, dan menyunting naskah akhir sebelum memilih lowongan transkripsi.'
  },
  {
    slug: 'membedakan-lowongan-kantor-pusat-dan-mitra-gerai',
    category: 'pencarian-kerja',
    title: 'Mengenali Pihak yang Merekrut Saat Beberapa Gerai Memakai Merek Sama',
    excerpt: 'Cocokkan nama perusahaan, cabang penempatan, dan kontak seleksi ketika satu merek muncul dalam beberapa iklan dari pengelola berbeda.'
  },
  {
    slug: 'menyajikan-portofolio-pengelola-podcast',
    category: 'cv-portofolio',
    title: 'Menyusun Portofolio Produser Podcast dari Satu Episode Percobaan',
    excerpt: 'Perlihatkan keputusan produksi lewat pertanyaan wawancara, pilihan potongan suara, dan catatan perubahan durasi.'
  },
  {
    slug: 'menjawab-wawancara-saat-hasil-kerja-tim-tidak-tercapai',
    category: 'wawancara-seleksi',
    title: 'Menceritakan Target Tim yang Meleset tanpa Menyalahkan Rekan',
    excerpt: 'Gunakan perbandingan target dan hasil untuk menjelaskan keputusan Anda, tanggung jawab bersama, serta pelajaran yang bisa dipakai pada proyek berikutnya.'
  },
  {
    slug: 'latihan-mengelompokkan-komentar-survei-terbuka',
    category: 'pengembangan-skill',
    title: 'Belajar Mengelompokkan Komentar Survei yang Memuat Lebih dari Satu Keluhan',
    excerpt: 'Gunakan empat jawaban rekaan untuk membedakan jumlah responden, jumlah komentar, dan jumlah topik yang muncul.'
  },
  {
    slug: 'mengubah-skripsi-menjadi-contoh-analisis-untuk-perekrut',
    category: 'cv-portofolio',
    title: 'Mengubah Skripsi Menjadi Contoh Analisis Satu Halaman untuk Perekrut',
    excerpt: 'Pilih satu temuan, tunjukkan cara Anda memeriksanya, dan terangkan batas kesimpulannya lewat contoh penelitian tentang antrean kantin.'
  },
  {
    slug: 'menanyakan-akses-ruang-wawancara-bagi-pengguna-kursi-roda',
    category: 'pencarian-kerja',
    title: 'Cara Memastikan Akses Ruang Wawancara bagi Pengguna Kursi Roda',
    excerpt: 'Gunakan contoh pesan untuk menanyakan rute dari titik turun kendaraan hingga ruang wawancara dan menyepakati pilihan lain jika ada hambatan.'
  },
  {
    slug: 'menjawab-pertanyaan-tentang-pekerjaan-yang-dihentikan',
    category: 'wawancara-seleksi',
    title: 'Menjawab Pertanyaan Wawancara tentang Kebiasaan Kerja yang Anda Tinggalkan',
    excerpt: 'Pakai satu contoh pekerjaan rutin yang Anda hentikan untuk menunjukkan cara memeriksa manfaatnya dan menjaga agar informasi penting tetap sampai.'
  },
  {
    slug: 'mencocokkan-buku-dengan-daftar-pesanan-sekolah',
    category: 'awal-karier',
    title: 'Memeriksa Edisi Buku Saat Menyiapkan Pesanan Sekolah',
    excerpt: 'Pelajari cara mengenali dua buku bersampul mirip dan mencatat kekurangan per edisi sebelum paket kelas ditutup.'
  },
  {
    slug: 'latihan-menghitung-rata-rata-waktu-layanan-dua-loket',
    category: 'pengembangan-skill',
    title: 'Mengapa Rata-Rata Waktu Layanan Dua Loket Bisa Menyesatkan?',
    excerpt: 'Coba hitung rata-rata gabungan dari dua loket dengan jumlah pelanggan berbeda dan lihat bagaimana hasilnya berubah ketika satu loket lebih ramai.'
  },
  {
    slug: 'menyambut-kembali-rekan-setelah-penugasan-panjang',
    category: 'kepemimpinan-budaya',
    title: 'Saat Rekan Kembali dari Penugasan Panjang dan Peran Tim Sudah Berubah',
    excerpt: 'Rancang percakapan pertama untuk menyepakati tugas yang kembali, tanggung jawab yang menetap, dan cara memberi kabar kepada pihak yang dilayani.'
  },
  {
    slug: 'menilai-tes-ketik-dengan-koreksi-nama-dan-angka',
    category: 'rekrutmen',
    title: 'Merancang Tes Ketik Saat Ketepatan Nama dan Nomor Lebih Penting dari Kecepatan',
    excerpt: 'Buat bahan uji yang membedakan kesalahan identitas, kekeliruan format, dan pekerjaan yang belum selesai agar hasil seleksi mudah dijelaskan.'
  },
  {
    slug: 'mengatur-jadwal-pendampingan-saat-pelatih-berbeda-giliran',
    category: 'operasional-hr',
    title: 'Menyambungkan Pelatihan Karyawan Baru di Antara Dua Giliran Kerja',
    excerpt: 'Buat catatan latihan yang membantu pendamping kedua menentukan kapan perlu memberi contoh dan kapan peserta sudah siap mencoba sendiri.'
  },
  {
    slug: 'menyusun-rutinitas-mingguan-di-dua-tempat-kerja',
    category: 'kehidupan-kerja',
    title: 'Menyusun Rutinitas Mingguan Saat Punya Dua Tempat Kerja Tetap',
    excerpt: 'Petakan barang yang perlu dibawa, pekerjaan yang hanya bisa dilakukan di satu lokasi, dan persiapan ketika hari kerja berpindah kantor.'
  },
  {
    slug: 'menjajaki-profesi-pengembang-koleksi-perpustakaan',
    category: 'perencanaan-karier',
    title: 'Dari Meja Sirkulasi ke Tim Pemilihan Koleksi Perpustakaan',
    excerpt: 'Coba susun usulan pembelian tiga buku dengan mempertimbangkan antrean peminjam, kondisi salinan, dan kebutuhan pembaca yang belum terlayani.'
  },
  {
    slug: 'memeriksa-penanda-tanaman-di-pembibitan',
    category: 'awal-karier',
    title: 'Memeriksa Penanda Tanaman Saat Mulai Bekerja di Pembibitan',
    excerpt: 'Pisahkan pot yang identitasnya sudah pasti dari label yang meragukan, lalu catat hasil pemeriksaan sebelum menata rak penjualan.'
  },
  {
    slug: 'alat-pinjaman-bagi-tim-yang-berangkat-dari-rumah',
    category: 'operasional-hr',
    title: 'Mencatat Alat Pinjaman untuk Tim yang Berangkat Langsung dari Rumah',
    excerpt: 'Gunakan status pemesanan, serah terima, dan pengembalian agar tim lapangan tiba dengan perlengkapan yang sesuai.'
  },
  {
    slug: 'tes-membaca-denah-gedung-saat-rute-berubah',
    category: 'rekrutmen',
    title: 'Menguji Cara Calon Petugas Membaca Denah Saat Rute Berubah',
    excerpt: 'Buat dua tahap uji dengan denah rekaan dan nilai cara peserta menyesuaikan arah setelah sebuah koridor ditutup.'
  },
  {
    slug: 'wawancara-keputusan-memperlambat-layanan',
    category: 'wawancara-seleksi',
    title: 'Menjawab Pertanyaan Wawancara tentang Keputusan Memperlambat Layanan',
    excerpt: 'Jelaskan satu kasus saat berhenti untuk memeriksa informasi membantu menghindari kesalahan sambil menjaga pelanggan mendapat kabar.'
  },
  {
    slug: 'portofolio-catatan-pertemuan-penyelesaian-masalah',
    category: 'cv-portofolio',
    title: 'Menampilkan Keterampilan Notulis melalui Catatan Penyelesaian Masalah',
    excerpt: 'Tunjukkan cara memisahkan usulan, keputusan, dan tindak lanjut dengan contoh pertemuan rekaan yang aman dibagikan.'
  },
  {
    slug: 'membandingkan-tawaran-dengan-hari-masuk-berbeda',
    category: 'kompensasi-benefit',
    title: 'Membandingkan Tawaran Kerja dengan Jumlah Hari Hadir yang Berbeda',
    excerpt: 'Gunakan pekan contoh untuk membandingkan waktu perjalanan, komponen tunjangan, dan perubahan jadwal yang mungkin terjadi.'
  },
  {
    slug: 'dari-loket-kolam-ke-pengelola-jadwal-kursus',
    category: 'perencanaan-karier',
    title: 'Dari Loket Kolam Renang ke Pengelola Jadwal Kursus',
    excerpt: 'Pakai pengalaman menjawab pertanyaan pengunjung untuk belajar menangani kapasitas kelas, benturan jadwal, dan konfirmasi peserta.'
  },
  {
    slug: 'latihan-mencocokkan-nomor-seri-yang-mirip',
    category: 'pengembangan-skill',
    title: 'Latihan Mencocokkan Nomor Seri Alat yang Hampir Sama',
    excerpt: 'Bedakan kesalahan membaca karakter dari kesalahan memilih baris lewat percobaan yang bisa diperiksa ulang.'
  },
  {
    slug: 'memberi-giliran-bicara-untuk-rekan-yang-menelepon',
    category: 'kepemimpinan-budaya',
    title: 'Memberi Giliran Bicara kepada Rekan Lapangan yang Bergabung lewat Telepon',
    excerpt: 'Atur bahan dan urutan pembicara agar informasi lapangan bisa dipakai sebelum keputusan rapat dibuat.'
  },
  {
    slug: 'membatasi-pesan-kerja-dari-grup-warga',
    category: 'kehidupan-kerja',
    title: 'Menangani Pesan Pekerjaan yang Masuk lewat Grup Warga',
    excerpt: 'Arahkan pertanyaan pelanggan ke saluran kerja dengan kalimat yang sopan dan jaga informasi pribadi tetap berada di jalur yang sesuai.'
  },
  {
    slug: 'menjelaskan-perbedaan-lokasi-seleksi-dan-lokasi-kerja',
    category: 'employer-branding',
    title: 'Menjelaskan Mengapa Tempat Wawancara Berbeda dari Lokasi Penempatan',
    excerpt: 'Tulis fungsi kedua alamat, siapkan petunjuk kedatangan, dan cegah kandidat keliru menghitung jarak perjalanan harian.'
  },
  {
    slug: 'menguji-undangan-untuk-nama-dengan-tanda-baca',
    category: 'teknologi-hr',
    title: 'Menguji Undangan Wawancara untuk Nama yang Memuat Tanda Baca',
    excerpt: 'Pakai nama rekaan untuk memeriksa isian, pratinjau, dan pesan akhir ketika undangan dibuat secara otomatis.'
  },
  {
    slug: 'pekerjaan-memantau-rak-dari-foto-toko',
    category: 'tren-dunia-kerja',
    title: 'Apa yang Dikerjakan Petugas Pemantau Rak dari Foto Toko?',
    excerpt: 'Bedakan pemeriksaan gambar, pencatatan temuan, dan tugas menghubungi gerai sebelum memilih lowongan pemantauan ritel.'
  },
  {
    slug: 'meninjau-kinerja-petugas-dengan-kasus-paling-sulit',
    category: 'kinerja-talent',
    title: 'Meninjau Kinerja Petugas yang Menangani Kasus Paling Sulit',
    excerpt: 'Lihat pembagian jenis kasus, waktu tunggu, dan kualitas serah terima sebelum membandingkan jumlah penyelesaian.'
  },
  {
    slug: 'menanyakan-kendaraan-untuk-pekerjaan-keliling',
    category: 'pencarian-kerja',
    title: 'Memastikan Kendaraan Tersedia untuk Pekerjaan yang Berpindah Lokasi',
    excerpt: 'Tanyakan siapa yang menyediakan kendaraan, kapan harus mengambilnya, dan apa yang dilakukan saat kendaraan utama tidak tersedia.'
  },
  {
    slug: 'mencatat-penukaran-giliran-dengan-tim-mitra',
    category: 'hubungan-kerja',
    title: 'Mencatat Persetujuan Tukar Giliran Saat Bekerja di Lokasi Mitra',
    excerpt: 'Selaraskan persetujuan tim, daftar akses, dan pemberitahuan ke lokasi sebelum petugas berganti jadwal.'
  },
  {
    slug: 'memeriksa-nama-pada-plakat-penghargaan',
    category: 'awal-karier',
    title: 'Memeriksa Ejaan Nama pada Plakat sebelum Pesanan Diproduksi',
    excerpt: 'Pilih daftar acuan, catat koreksi, dan periksa pratinjau bersama rekan sebelum menyetujui pesanan cetak.'
  },
  {
    slug: 'menangani-titipan-pribadi-di-meja-penerimaan',
    category: 'kehidupan-kerja',
    title: 'Menanggapi Permintaan Titipan Barang Pribadi di Meja Penerimaan',
    excerpt: 'Jawab permintaan dengan jelas, arahkan pengunjung ke layanan yang tersedia, dan catat titipan resmi yang perlu diteruskan antargiliran.'
  },
  {
    slug: 'menguji-arahan-telepon-satu-menit-untuk-layanan',
    category: 'rekrutmen',
    title: 'Menilai Arahan Telepon Satu Menit dalam Seleksi Petugas Layanan',
    excerpt: 'Coba skenario pelanggan yang harus berganti gerai dan nilai kejelasan arahan, ketepatan informasi, serta tindak lanjutnya.'
  },
  {
    slug: 'menjadwalkan-pengambilan-barang-temuan-saat-tutup',
    category: 'operasional-hr',
    title: 'Menjadwalkan Pengambilan Barang Temuan Saat Toko Tutup',
    excerpt: 'Sepakati waktu dan titik serah terima sambil memastikan pencatatan bisa dilanjutkan oleh petugas berikutnya.'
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
       SELECT COALESCE(code, slug), category FROM jsonb_to_recordset($1::jsonb) AS catalog(code text, slug text, category text)
       ON CONFLICT (code) DO NOTHING`,
      [catalog]
    );
    await client.query(
      `INSERT INTO article_translations (article_id, locale, slug, title, excerpt, body, published_at)
       SELECT articles.id, 'id', catalog.slug, catalog.title, catalog.excerpt, catalog.body, now()
       FROM jsonb_to_recordset($1::jsonb) AS catalog(code text, slug text, title text, excerpt text, body jsonb)
       JOIN articles ON articles.code = COALESCE(catalog.code, catalog.slug)
       ON CONFLICT (article_id, locale) DO NOTHING`,
      [catalog]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
