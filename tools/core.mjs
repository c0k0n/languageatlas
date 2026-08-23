export const COMPARE_MAX = 5;

export function normalizeHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

export function serializeState({selected = new Map(), excluded = new Map(), search = '', sort = 'az', comparedLanguages = new Set()}) {
  const params = [];
  for (const [group, values] of selected) if (values.size) params.push(`${encodeURIComponent(group)}=${[...values].map(encodeURIComponent).join(',')}`);
  for (const [group, values] of excluded) if (values.size) params.push(`exclude_${encodeURIComponent(group)}=${[...values].map(encodeURIComponent).join(',')}`);
  if (search) params.push(`search=${encodeURIComponent(search)}`);
  if (sort !== 'az') params.push(`sort=${encodeURIComponent(sort)}`);
  if (comparedLanguages.size) params.push(`compare=${[...comparedLanguages].slice(0, COMPARE_MAX).map(encodeURIComponent).join(',')}`);
  return params.length ? `#${params.join('&')}` : '#';
}

export function slugify(name) {
  return name.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\+\+/g, '-plus-plus').replace(/#/g, '-sharp').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function contrastRatio(foreground, background) {
  const toRgb = (hex) => [0, 2, 4].map((index) => parseInt(hex.slice(index + 1, index + 3), 16) / 255);
  const luminance = (hex) => toRgb(hex).map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const [first, second] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (first + 0.05) / (second + 0.05);
}
