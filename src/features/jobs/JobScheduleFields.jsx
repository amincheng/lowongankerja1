import React from 'react';

const dateFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export const wibInput = value => value ? dateFormat.format(new Date(value)).replace(' ', 'T') : '';
const displayFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
export const wibDisplay = value => displayFormat.format(new Date(value)) + ' WIB';

export default function JobScheduleFields({ startsAt, endsAt, listingDays }) {
  return <fieldset className="profile-fields">
    <legend>Jadwal Tayang</legend>
    <div className="form-columns">
      <label>Mulai tayang (WIB)<input type="datetime-local" name="startsAt" defaultValue={startsAt} /></label>
      <label>Akhir tayang (WIB)<input type="datetime-local" name="endsAt" defaultValue={endsAt} /></label>
    </div>
    <p>{startsAt ? '' : 'Kosongkan mulai tayang untuk menerbitkan segera. '}
      {listingDays ? 'Jika akhir tayang kosong, masa tayang mengikuti paket ' + listingDays + ' hari.' :
        'Akhir tayang boleh dikosongkan untuk menggunakan pengaturan bawaan.'}</p>
  </fieldset>;
}
