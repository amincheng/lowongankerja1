import React from 'react';

export const membershipLabels = {
  pending: 'Menunggu aktivasi',
  active: 'Aktif',
  inactive: 'Nonaktif'
};

export const companyPermissions = [
  ['publish_jobs', 'Terbitkan lowongan'],
  ['view_applications', 'Lihat jumlah lamaran'],
  ['manage_recruitment', 'Lihat kandidat dan kelola chat rekrutmen'],
  ['edit_company', 'Edit profil perusahaan']
];

export const supportPermissions = [
  ['view_operations', 'Lihat operasi lowongan dan lamaran'],
  ['view_companies', 'Lihat ringkasan profil perusahaan'],
  ['view_memberships', 'Lihat ringkasan status keanggotaan'],
  ['manage_job_publication', 'Moderasi tayang lowongan'],
  ['edit_job_listings', 'Lihat dan edit isi serta jadwal lowongan'],
  ['delete_job_listings', 'Hapus lowongan dari situs'],
  ['manage_articles', 'Kelola artikel'],
  ['write_own_articles', 'Tambah dan Edit Artikel Sendiri'],
  ['manage_promotions', 'Moderasi dan konfirmasi pembayaran Cari Kerja'],
  ['activate_users', 'Aktifkan akun pendaftar'],
  ['post_employer_jobs', 'Posting lowongan dan kirim email atas nama perusahaan']
];

export function canUseCompany(company, permission) {
  return company.status === 'active' && (company.role === 'owner' || company.permissions.includes(permission));
}

export function PermissionOptions({ options, selected, onChange }) {
  return <fieldset className="permission-options">
    <legend>Izin Akses</legend>
    {options.map(([key, label]) => (
      <label key={key}><input type="checkbox" checked={selected.includes(key)}
        onChange={event => onChange(event.target.checked ? [...selected, key] : selected.filter(value => value !== key))} />{label}</label>
    ))}
  </fieldset>;
}
