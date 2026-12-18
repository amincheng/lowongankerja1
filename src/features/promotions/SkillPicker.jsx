import React, { useState } from 'react';
import { normalizeSynonym } from '../../../server/search-synonyms.js';
import SuggestionInput from '../../shared/SuggestionInput.jsx';
import { useSkillSearch } from '../../shared/useSkillSearch.js';

export default function SkillPicker({ catalog, skillIds, onSkillsChange, label = 'Cari skill',
  placeholder = 'Contoh Excel, accounting, atau React', limit = 20, showAllOnOpen = false }) {
  const [query, setQuery] = useState('');
  const { matches, loading } = useSkillSearch(query);
  const term = normalizeSynonym(query);
  const names = new Map(catalog.map(skill => [skill.id, skill.name]));
  const options = catalog.filter(skill => !skillIds.includes(skill.id)).map(skill => ({
    ...skill, value: String(skill.id), detail: skill.group
  }));

  function relevance(name) {
    const normalized = normalizeSynonym(name);
    if (normalized === term) return 0;
    if (normalized.startsWith(term)) return 1;
    return normalized.includes(term) ? 2 : 3;
  }

  function matchingSkills(items) {
    const results = items.filter(matches).sort((a, b) => relevance(a.name) - relevance(b.name));
    return showAllOnOpen ? results : results.slice(0, 12);
  }

  return <>
    <SuggestionInput label={label} placeholder={placeholder}
      options={options} minChars={showAllOnOpen ? 1 : 2} showAllOnOpen={showAllOnOpen}
      onQueryChange={setQuery} loading={loading}
      disabled={skillIds.length >= limit} onChange={value => onSkillsChange([...skillIds, Number(value)])}
      getMatches={matchingSkills} />
    {skillIds.length >= limit && <small role="status">Maksimal {limit} skill.</small>}
    {skillIds.length > 0 && <ul className="promotion-chips" aria-label="Skill yang dipilih">
      {skillIds.map(id => {
        const name = names.get(id) ?? 'Keahlian tidak tersedia';
        return <li key={id}>
          <button type="button" aria-label={'Hapus ' + name}
            onClick={() => onSkillsChange(skillIds.filter(value => value !== id))}>{name} <span aria-hidden="true">×</span></button>
        </li>;
      })}
    </ul>}
  </>;
}
