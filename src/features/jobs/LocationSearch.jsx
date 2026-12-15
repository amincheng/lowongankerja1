import React, { useEffect, useId, useState } from 'react';
import { MapPin } from 'lucide-react';
import { requestJson } from '../../shared/http.js';

export default function LocationSearch({ value, selectedKey, onChange, onSelect, describedBy, scope = '', label = 'Lokasi atau remote' }) {
  const listId = useId();
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [dismissed, setDismissed] = useState(false);
  const [result, setResult] = useState(null);
  const term = value.trim();
  const searching = focused && !selectedKey && !dismissed && term.length >= 2;
  const suggestions = searching && result?.term === term ? result.locations : [];
  const expanded = suggestions.length > 0;

  useEffect(() => {
    if (!searching) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      requestJson('/api/locations/search?' + new URLSearchParams({ q: term, scope }), { signal: controller.signal })
        .then(({ locations }) => {
          if (!controller.signal.aborted) setResult({ term, locations });
        })
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searching, term, scope]);

  useEffect(() => {
    if (expanded && activeIndex >= 0) {
      document.getElementById(listId + '-' + activeIndex)?.scrollIntoView({ block: 'nearest' });
    }
  }, [expanded, activeIndex, listId]);

  function choose(option) {
    setActiveIndex(-1);
    onSelect(option.key, [option.name, option.context].filter(Boolean).join(', '));
  }

  function handleKey(event) {
    if (event.key === 'Escape' && expanded) {
      event.preventDefault();
      setDismissed(true);
      setActiveIndex(-1);
    }
    if (!expanded) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex(index => index < 0 && direction < 0 ? suggestions.length - 1 :
        (index + direction + suggestions.length) % suggestions.length);
    }
    if (event.key === 'Enter' && suggestions[activeIndex]) {
      event.preventDefault();
      choose(suggestions[activeIndex]);
    }
  }

  return (
    <div className="location-search">
      <label>
        <MapPin size={20} aria-hidden="true" />
        <input type="text" role="combobox" aria-label={label} aria-describedby={describedBy} aria-autocomplete="list"
          aria-expanded={expanded} aria-controls={expanded ? listId : undefined}
          aria-activedescendant={expanded && activeIndex >= 0 ? listId + '-' + activeIndex : undefined}
          autoComplete="off" placeholder={label} value={value} maxLength={120}
          onFocus={() => { setFocused(true); setDismissed(false); }}
          onBlur={() => { setFocused(false); setActiveIndex(-1); }}
          onChange={event => { setDismissed(false); setActiveIndex(-1); onChange(event.target.value); }}
          onKeyDown={handleKey} />
      </label>
      {expanded && <ul className="location-suggestions" id={listId} role="listbox" aria-label="Saran lokasi">
        {suggestions.map((option, index) => (
          <li key={option.key} id={listId + '-' + index} role="option" aria-selected={index === activeIndex}
            onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}>
            <strong>{option.name}</strong>
            <span>{[option.kind, option.context].filter(Boolean).join(' · ')}</span>
          </li>
        ))}
      </ul>}
    </div>
  );
}
