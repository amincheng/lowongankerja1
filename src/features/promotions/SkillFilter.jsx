import React, { useState } from 'react';
import { normalizeSynonym } from '../../../server/search-synonyms.js';
import SuggestionInput from '../../shared/SuggestionInput.jsx';
import { useSkillSearch } from '../../shared/useSkillSearch.js';

const limit = 20;

export default function SkillFilter({ catalog, skillIds, onSkillsChange }) {
  const [query, setQuery] = useState('');
  const { matches, loading } = useSkillSearch(query);
  const term = normalizeSynonym(query);
  const options = catalog.filter(skill => !skillIds.includes(skill.id)).map(skill => ({
    ...skill, value: String(skill.id), detail: skill.group
  }));

  function relevance(name) {
    const normalized = normalizeSynonym(name);
    if (normalized === term) return 0;
    if (normalized.startsWith(term)) return 1;
    return normalized.includes(term) ? 2 : 3;
  }

  return <>
    <SuggestionInput label="Cari skill" placeholder="Contoh Excel, accounting, atau React"
      options={options} minChars={2} onQueryChange={setQuery} loading={loading}
      disabled={skillIds.length >= limit} onChange={value => onSkillsChange([...skillIds, Number(value)])}
      getMatches={items => items.filter(matches).sort((a, b) => relevance(a.name) - relevance(b.name)).slice(0, 12)} />
    {skillIds.length >= limit && <small role="status">Maksimal {limit} skill.</small>}
    {skillIds.length > 0 && <ul className="promotion-chips" aria-label="Skill yang dipilih">
      {catalog.filter(skill => skillIds.includes(skill.id)).map(skill => <li key={skill.id}>
        <button type="button" aria-label={'Hapus skill ' + skill.name}
          onClick={() => onSkillsChange(skillIds.filter(id => id !== skill.id))}>{skill.name} <span aria-hidden="true">×</span></button>
      </li>)}
    </ul>}
  </>;
}
