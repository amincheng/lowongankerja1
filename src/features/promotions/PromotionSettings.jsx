import React, { useState } from 'react';
import { displayWhatsApp } from '../../../server/indonesian-mobile.js';
import { requestJson } from '../../shared/http.js';
import { useLocationList } from '../../shared/LocationRegion.jsx';
import { jsonOptions } from './PromotionFields.jsx';

const endpoint = '/api/auth/admin/promotions/settings';

export default function PromotionSettings() {
  const initial = useLocationList(endpoint, 'settings');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function save(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setResult(null);
    try {
      await requestJson(endpoint, jsonOptions('PUT', { walletPhone: form.walletPhone.trim(),
        priceRupiah: Number(form.priceRupiah), freeLimit: Number(form.freeLimit), paidYears: Number(form.paidYears) }));
      setResult({ message: 'Pengaturan Cari Kerja disimpan.' });
    } catch (error) {
      setResult({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  const settings = initial?.items;
  return <section className="dashboard-panel">
    <h2>Pengaturan iklan Cari Kerja</h2>
    <p>Nomor yang sama dipakai untuk transfer ke GoPay, OVO, atau ShopeePay dan konfirmasi melalui WhatsApp.</p>
    {settings ? <form className="application" onSubmit={save}>
      <fieldset className="profile-fields" disabled={busy}>
        <label>Nomor HP e-wallet dan WhatsApp
          <input type="tel" name="walletPhone" maxLength={35} defaultValue={displayWhatsApp(settings.walletPhone ?? '')}
            placeholder="Contoh 081234567890" />
        </label>
        <label>Biaya iklan tambahan (rupiah)
          <input type="number" name="priceRupiah" min="0" max="1000000000" required defaultValue={settings.priceRupiah} />
        </label>
        <label>Jumlah iklan gratis aktif per akun
          <input type="number" name="freeLimit" min="0" max="100" required defaultValue={settings.freeLimit} />
        </label>
        <label>Masa aktif iklan berbayar (tahun)
          <input type="number" name="paidYears" min="1" max="100" required defaultValue={settings.paidYears} />
        </label>
        <small>Pembayaran tersedia setelah nomor dan biaya diisi. Masa tayang dihitung mulai konfirmasi admin.</small>
        <button className="primary" type="submit">Simpan pengaturan</button>
      </fieldset>
    </form> : <p role={initial?.error ? 'alert' : 'status'}>{initial?.error || 'Memuat pengaturan…'}</p>}
    {result && <p role={result.error ? 'alert' : 'status'}>{result.error || result.message}</p>}
  </section>;
}
