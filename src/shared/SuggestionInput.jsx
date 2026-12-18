import React, { useEffect, useId, useRef, useState } from 'react';

const searchable = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export default function SuggestionInput({ label, options, value, onChange, disabled = false, placeholder,
  minChars = 0, getMatches, onQueryChange, loading = false, required = false, name, showAllOnOpen = false }) {
  const id = useId();
  const input = useRef(null);
  const [draft, setDraft] = useState(null);
  const [active, setActive] = useState(-1);
  const selected = options.find(option => option.value === String(value ?? ''));
  const words = searchable(draft ?? '').trim().split(/\s+/);
  const searching = draft !== null && draft.trim().length >= minChars;
  const matches = showAllOnOpen && draft === '' ? options : !searching ? [] : getMatches ? getMatches(options) :
    options.filter(option => words.every(word => searchable(option.name).includes(word)));
  const expanded = matches.length > 0;

  useEffect(() => {
    input.current.setCustomValidity(required && !selected ? 'Pilih ' + label.toLowerCase() + ' dari saran.' : '');
  }, [label, required, selected]);

  useEffect(() => {
    if (expanded && active >= 0) {
      document.getElementById(id + '-' + active)?.scrollIntoView({ block: 'nearest' });
    }
  }, [active, expanded, id]);

  function close() {
    setDraft(null);
    setActive(-1);
    onQueryChange?.('');
  }

  function choose(option) {
    onChange(option.value);
    close();
  }

  function handleKey(event) {
    if (event.key === 'Escape' && draft !== null) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (expanded && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      setActive(index => index < 0 && direction < 0 ? matches.length - 1 :
        (index + direction + matches.length) % matches.length);
    } else if (event.key === 'Enter' && (expanded || Boolean(draft?.trim()))) {
      event.preventDefault();
      const option = matches[active < 0 ? 0 : active];
      if (option) choose(option);
    }
  }

  return <div className="suggestion-input">
    <label htmlFor={id}>{label}</label>
    <input ref={input} id={id} type="text" required={required} role="combobox" aria-autocomplete="list" aria-expanded={expanded}
      aria-controls={expanded ? id + '-options' : undefined} aria-activedescendant={expanded && active >= 0 && matches[active] ? id + '-' + active : undefined}
      autoComplete="off" disabled={disabled} maxLength={120}
      placeholder={placeholder ?? 'Ketik ' + label.toLowerCase()}
      value={draft ?? selected?.name ?? ''}
      onFocus={() => { if (showAllOnOpen || !selected) setDraft(''); }}
      onClick={showAllOnOpen ? () => { if (draft === null) setDraft(''); } : undefined}
      onBlur={close}
      onChange={event => {
        const text = event.target.value;
        setDraft(text);
        onQueryChange?.(text);
        setActive(-1);
        if (!text.trim() && selected) onChange('');
      }} onKeyDown={handleKey} />
    {name && <input type="hidden" name={name} value={selected?.value ?? ''} />}
    {expanded && <ul className="location-suggestions" role="listbox" id={id + '-options'} aria-label={'Saran ' + label.toLowerCase()}>
      {matches.map((option, index) => <li id={id + '-' + index} key={option.value} role="option" aria-selected={index === active}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}>
        <strong>{option.name}</strong>{option.detail && <span>{option.detail}</span>}
      </li>)}
    </ul>}
    {draft && searching && !expanded && <small role="status">{loading ? 'Mencari saran…' : 'Tidak ada saran yang cocok.'}</small>}
  </div>;
}
