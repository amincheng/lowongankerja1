import React, { useState } from 'react';

const standardPortrait = '/candidate-default.webp';

export default function CandidatePortrait({ photoUrl }) {
  const [unavailable, setUnavailable] = useState(null);
  const source = photoUrl && photoUrl !== unavailable ? photoUrl : standardPortrait;
  return <span className="promotion-portrait">
    <img src={source} alt="" loading="lazy" onError={source === standardPortrait ? undefined : () => setUnavailable(source)} />
  </span>;
}
