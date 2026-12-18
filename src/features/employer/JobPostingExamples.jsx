import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

const examples = [
  {
    title: 'Kasir Minimarket',
    company: 'Toko Harian Melati', city: 'Jakarta Selatan', type: 'Penuh waktu · Di kantor', salary: 'Rp5,5–6 juta per bulan',
    intro: 'Kami mencari kasir untuk melayani pelanggan di gerai dan mencatat transaksi dengan teliti.',
    duties: ['Layani pembayaran tunai dan QRIS.', 'Cocokkan saldo kas dengan laporan di akhir shift.'],
    requirements: ['Minimal SMA/SMK.', 'Bersedia bekerja dalam jadwal bergilir dan akhir pekan.']
  },
  {
    title: 'Admin Gudang',
    company: 'Lintas Paket Nusantara', city: 'Tangerang', type: 'Kontrak · Di kantor', salary: 'Rp5,5–6,5 juta per bulan',
    intro: 'Anda akan membantu tim gudang menjaga catatan barang masuk dan keluar tetap akurat.',
    duties: ['Masukkan data penerimaan dan pengiriman.', 'Bantu pencocokan stok dan laporkan selisih.'],
    requirements: ['Bisa memakai Microsoft Excel.', 'Pengalaman administrasi gudang menjadi nilai tambah.']
  },
  {
    title: 'Barista Paruh Waktu',
    company: 'Kedai Pagi Cerah', city: 'Bandung', type: 'Paruh waktu · Di kantor', salary: 'Rp30.000–38.000 per jam',
    intro: 'Kami mencari rekan untuk melayani pelanggan pada shift sore dan akhir pekan.',
    duties: ['Siapkan kopi dan minuman sesuai resep.', 'Bersihkan alat dan periksa stok saat tutup.'],
    requirements: ['Bersedia bekerja 20 jam per minggu.', 'Pengalaman dasar membuat espresso menjadi nilai tambah.']
  },
  {
    title: 'Desainer Grafis Freelance',
    company: 'Studio Reka Visual', city: 'Surabaya', type: 'Freelance · Remote', salary: 'Rp3–5 juta per proyek',
    intro: 'Kami membutuhkan desainer untuk membuat materi kampanye digital selama empat minggu.',
    duties: ['Buat enam desain media sosial dan variasi ukurannya.', 'Serahkan file sumber setelah dua putaran revisi.'],
    requirements: ['Sertakan portofolio desain kampanye.', 'Terbiasa bekerja dengan Figma atau Adobe Illustrator.']
  },
  {
    title: 'Staf Akuntansi',
    company: 'Cahaya Buku Konsultan', city: 'Semarang', type: 'Penuh waktu · Hybrid', salary: 'Rp5–7 juta per bulan',
    intro: 'Bergabunglah dengan tim yang menyiapkan pencatatan transaksi dan pelaporan bulanan untuk usaha kecil.',
    duties: ['Rekonsiliasi mutasi bank dan bukti transaksi.', 'Siapkan rekap awal untuk ditinjau supervisor.'],
    requirements: ['Minimal D3 Akuntansi atau bidang terkait.', 'Memahami jurnal dasar dan rekonsiliasi bank.']
  }
];

export const samplePositionNames = examples.slice(0, 3).map(example => example.title);

export function JobPostingExamplesButton() {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="secondary job-posting-example-trigger" onClick={() => setOpen(true)}>
      Lihat 5 contoh iklan lowongan
    </button>
    {open && <JobPostingExamples onClose={() => setOpen(false)} />}
  </>;
}

function JobPostingExamples({ onClose }) {
  const dialog = useRef(null);
  const [selected, setSelected] = useState(0);
  const example = examples[selected];
  useEffect(() => { dialog.current.showModal(); }, []);

  return <dialog ref={dialog} className="promotion-examples-dialog" onClose={onClose} aria-labelledby="job-example-title">
    <div className="dialog-heading">
      <h2 id="job-example-title">5 Contoh Iklan Lowongan Kerja</h2>
      <button className="save-icon" type="button" onClick={() => dialog.current.close()} aria-label="Tutup contoh lowongan"><X size={20} /></button>
    </div>
    <nav className="account-actions job-example-nav" aria-label="Pilih contoh posisi">
      {examples.map((item, index) => <button className="secondary" type="button" key={item.title}
        aria-pressed={index === selected} onClick={() => setSelected(index)}>{item.title}</button>)}
    </nav>
    <section className="application" aria-label={'Contoh ' + example.title}>
      <label>Nama posisi<input value={example.title} readOnly /></label>
      <div className="form-columns">
        <label>Perusahaan<input value={example.company} readOnly /></label>
        <label>Lokasi kerja<input value={example.city} readOnly /></label>
        <label>Tipe dan cara kerja<input value={example.type} readOnly /></label>
        <label>Kisaran gaji<input value={example.salary} readOnly /></label>
      </div>
      <label>Paragraf pembuka<textarea value={example.intro} readOnly rows={2} /></label>
      <h3>Persyaratan</h3>
      <ul>{example.requirements.map(line => <li key={line}>{line}</li>)}</ul>
      <h3>Deskripsi Pekerjaan</h3>
      <ul>{example.duties.map(line => <li key={line}>{line}</li>)}</ul>
      <p>Cara melamar melalui Lowongan1.</p>
    </section>
  </dialog>;
}
