import React, { useState } from 'react';
import { requestJson } from '../../shared/http.js';

const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];

export function LogoFileField({ onChange, disabled }) {
  return <label>Logo profil (opsional, PNG, JPEG, atau WebP hingga 4 MB)
    <input type="file" accept={imageTypes.join(',')} disabled={disabled}
      onChange={event => onChange(event.target.files[0] ?? null)} />
  </label>;
}

export async function uploadLogo(endpoint, file) {
  if (!imageTypes.includes(file.type) || file.size > 4 * 1024 * 1024) {
    throw new Error('Pilih logo PNG, JPEG, atau WebP dengan ukuran maksimal 4 MB.');
  }
  return requestJson(endpoint, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
}

export default function CompanyLogoUpload({ endpoint, logoUrl, initialFile, initialError, onSaved, disabled, onPending }) {
  const [file, setFile] = useState(initialFile ?? null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(initialError ?? '');
  const [message, setMessage] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (!file) return;
    const form = event.currentTarget;
    setPending(true);
    onPending?.(true);
    setError('');
    setMessage('');
    try {
      const { logoUrl } = await uploadLogo(endpoint, file);
      setFile(null);
      form.reset();
      onSaved(logoUrl);
      setMessage('Logo sudah disimpan.');
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
      onPending?.(false);
    }
  }

  return <form className="application company-logo-upload" onSubmit={submit}>
    {logoUrl && <img src={logoUrl} alt="Logo pemberi kerja" className="company-logo-preview" />}
    <LogoFileField onChange={setFile} disabled={pending || disabled} />
    {initialFile && file === initialFile && <p>Berkas dipilih {file.name}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {message && <p className="success" role="status">{message}</p>}
    <button className="secondary" disabled={!file || pending || disabled}>
      {pending ? 'Mengunggah…' : 'Unggah logo'}
    </button>
  </form>;
}
