import React, { useId, useRef, useState } from 'react';
import { Maximize2, X } from 'lucide-react';

const standardPortrait = '/candidate-default.webp';

export default function CandidatePortrait({ photoUrl, zoomable = false }) {
  const [unavailable, setUnavailable] = useState(null);
  const dialog = useRef(null);
  const titleId = useId();
  const source = photoUrl && photoUrl !== unavailable ? photoUrl : standardPortrait;
  const image = <img src={source} alt="" loading="lazy"
    onError={source === standardPortrait ? undefined : () => setUnavailable(source)} />;

  if (!zoomable || source === standardPortrait) return <span className="promotion-portrait">{image}</span>;

  return <>
    <button className="promotion-portrait promotion-portrait-zoom" type="button" aria-label="Perbesar foto kandidat"
      aria-haspopup="dialog" onClick={() => dialog.current.showModal()}>
      {image}
      <Maximize2 size={18} aria-hidden="true" />
    </button>
    <dialog ref={dialog} className="promotion-photo-dialog" aria-labelledby={titleId}>
      <div className="dialog-heading">
        <h2 id={titleId}>Foto kandidat</h2>
        <form method="dialog">
          <button type="submit" className="save-icon" aria-label="Tutup foto"><X size={20} /></button>
        </form>
      </div>
      <img src={source} alt="Foto kandidat" loading="lazy"
        onError={() => { dialog.current.close(); setUnavailable(source); }} />
    </dialog>
  </>;
}
