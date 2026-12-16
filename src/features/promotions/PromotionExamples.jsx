import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { promotionEditorPath } from './PromotionFields.jsx';

export const promotionExamplesPath = '/cari-kerja/contoh';

const examples = [
  ['Kasir minimarket berpengalaman dua tahun di Bekasi', 'Bekasi · Penuh waktu', 'Saya terbiasa melayani pembayaran tunai dan QRIS, menghitung kas saat pergantian giliran, dan membantu mengecek stok rak. Saya siap bekerja dengan jadwal bergilir di Bekasi.'],
  ['Sopir pribadi SIM A siap bekerja di Jakarta Selatan', 'Jakarta Selatan · Penuh waktu', 'Saya terbiasa mengemudikan mobil matic dan manual serta mengatur rute berdasarkan jadwal keluarga. Saya berdomisili di Jakarta Selatan dan bersedia bekerja di Jakarta serta Tangerang Selatan.'],
  ['Admin toko online yang terbiasa mengurus pesanan Shopee', 'Depok · Penuh waktu atau paruh waktu', 'Saya pernah membalas chat pelanggan, memperbarui stok, mencetak resi, dan mencatat retur. Saya terbiasa memakai spreadsheet untuk memeriksa pesanan yang belum dikirim.'],
  ['Pengasuh anak usia balita mencari kerja harian di Bandung', 'Bandung · Harian', 'Saya pernah membantu menjaga anak usia dua hingga lima tahun. Saya terbiasa mengikuti jadwal makan, bermain, dan istirahat yang disepakati keluarga. Saya tersedia pada hari kerja.'],
  ['Teknisi AC rumah tangga mencari pekerjaan di Surabaya', 'Surabaya · Penuh waktu atau freelance', 'Saya pernah mendampingi teknisi menangani perawatan AC rumah dan mencatat hasil kunjungan. Saya terbiasa menyiapkan perlengkapan kerja serta memberi pembaruan jadwal kepada pelanggan.'],
  ['Barista dengan pengalaman manual brew mencari kerja paruh waktu', 'Yogyakarta · Paruh waktu', 'Saya pernah menyiapkan minuman, menerima pesanan, dan menjaga kebersihan meja kerja. Saya tersedia pada sore hari dan akhir pekan di Kota Yogyakarta.'],
  ['Staf gudang berpengalaman mencatat barang masuk dan keluar', 'Tangerang · Penuh waktu', 'Saya terbiasa mencocokkan jumlah barang dengan surat jalan, membuat catatan selisih, dan membantu penghitungan stok. Saya bersedia ditempatkan di Tangerang atau Tangerang Selatan.'],
  ['Lulusan SMK Akuntansi mencari posisi admin pemula', 'Semarang · Penuh waktu atau magang', 'Saat praktik sekolah saya membantu memasukkan data transaksi dan mengarsipkan faktur. Saya dapat menggunakan spreadsheet dasar dan siap belajar prosedur administrasi kantor.'],
  ['Penjahit berpengalaman permak pakaian siap menerima kerja lepas', 'Bogor · Freelance', 'Saya terbiasa mengganti ritsleting, mengecilkan ukuran, dan merapikan kelim. Saya dapat menyepakati jadwal pengerjaan dan membantu mencatat ukuran serta permintaan pelanggan.'],
  ['Editor video pendek CapCut mencari proyek konten produk', 'Jakarta Barat · Freelance atau remote', 'Saya terbiasa merapikan rekaman produk, menambah teks, dan menyesuaikan durasi video untuk Reels dan TikTok. Saya dapat menyiapkan contoh dari materi yang boleh dibagikan.']
];

const extraTitles = [
  'Asisten rumah tangga harian dengan pengalaman memasak keluarga',
  'Kurir motor SIM C menguasai rute Depok dan sekitarnya',
  'Resepsionis berpengalaman menerima tamu dan mengatur jadwal',
  'Staf laundry kiloan terbiasa mencatat dan mengemas pesanan',
  'Pramuniaga mencari giliran akhir pekan di Tangerang Selatan',
  'Juru masak menu rumahan mencari kerja katering harian',
  'Lulusan SMK Multimedia mencari magang desain grafis',
  'Petugas kebersihan kantor siap bekerja pada giliran pagi',
  'Admin layanan pelanggan berpengalaman menangani chat dan retur',
  'Operator mesin fotokopi terbiasa melayani cetak dan jilid'
];
export const promotionExampleTitles = [...examples.map(([title]) => title), ...extraTitles];

function ExampleListings({ heading: Heading }) {
  return <>
    <p>Sesuaikan posisi, lokasi, keterampilan, dan pengalaman dengan data Anda sendiri.</p>
    <ol className="promotion-examples">
      {examples.map(([title, location, summary]) => <li className="dashboard-panel" key={title}>
        <Heading>{title}</Heading>
        <p>{location}</p>
        <p>{summary}</p>
      </li>)}
    </ol>
  </>;
}

export function PromotionExamplesDialog({ onClose }) {
  const dialog = useRef(null);
  const titleId = useId();
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);
  return <dialog ref={dialog} className="promotion-examples-dialog" aria-labelledby={titleId}
    onClose={event => { event.stopPropagation(); onClose(); }}>
    <div className="dialog-heading">
      <h2 id={titleId}>10 Contoh Iklan Cari Kerja</h2>
      <button className="save-icon" type="button" aria-label="Tutup contoh iklan"
        onClick={() => dialog.current.close()}><X size={20} /></button>
    </div>
    <ExampleListings heading="h3" />
    <button className="secondary" type="button" onClick={() => dialog.current.close()}>Kembali ke formulir</button>
  </dialog>;
}

export default function PromotionExamples() {
  useEffect(() => { document.title = 'Contoh Iklan Cari Kerja | Lowongan1'; }, []);
  return <main className="container promotion-page promotion-compose">
    <a className="dashboard-back" href={promotionEditorPath}>← Pasang Iklan Cari Kerja</a>
    <h1>10 Contoh Iklan Cari Kerja</h1>
    <ExampleListings heading="h2" />
  </main>;
}
