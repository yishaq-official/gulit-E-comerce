const escapeRegex = (value, maxLength = 100) => {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().slice(0, maxLength);
  if (!trimmed) return '';
  return trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

const escapeCsv = (value, { neutralizeFormula = true } = {}) => {
  let text = String(value ?? '');
  if (neutralizeFormula && typeof value !== 'number' && FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }
  if (text.includes('"') || text.includes(',') || text.includes('\n') || text.includes('\r')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
};

module.exports = {
  escapeRegex,
  escapeCsv,
};
