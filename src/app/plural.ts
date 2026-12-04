/** English plural of a measure's name: glass to glasses, slice to slices. Only the last word changes when no brackets follow. */
export function pluralOf(name: string): string {
  const m = name.match(/^(.*?)(\s*\(.*\))$/);
  if (m) return `${pluralOf(m[1])}${m[2]}`;
  return /(s|x|z|ch|sh)$/.test(name) ? `${name}es` : `${name}s`;
}
