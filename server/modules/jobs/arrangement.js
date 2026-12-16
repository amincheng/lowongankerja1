export function normalizeArrangement(value) {
  return typeof value === 'string' && value.toLowerCase() === 'hibrida' ? 'Hybrid' : value;
}
