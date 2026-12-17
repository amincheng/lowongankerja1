import React, { useState } from 'react';

export default function StatusUpdate({ current, options, busy, onSave, item }) {
  const [choice, setChoice] = useState('');

  if (!options.length) return null;
  return <form className="application" onSubmit={event => {
    event.preventDefault();
    if (busy || !choice) return;
    setChoice('');
    onSave(choice);
  }}>
    <label>Status
      <select aria-label={'Status ' + item} value={choice} onChange={event => setChoice(event.target.value)} disabled={busy}>
        <option value="">{current}</option>
        {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    <button className="secondary" disabled={busy || !choice}>Simpan status</button>
  </form>;
}
