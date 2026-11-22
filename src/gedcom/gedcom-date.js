const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const QUALIFIERS = new Map([
  ['about', 'ABT'],
  ['circa', 'ABT'],
  ['before', 'BEF'],
  ['after', 'AFT'],
]);

const DATE_PATTERN = /^(?:(about|circa|before|after)\s+)?(?:(\d{1,2})\s+)?(?:([a-z]{3,})\s+)?(\d{3,4})$/i;

/**
 * @param {Date} date
 * @returns {string} for example "22 NOV 2026"
 */
export function formatGedcomDate(date) {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/**
 * Converts a FamilySearch display date such as "12 March 1850" or "about 1850" to GEDCOM syntax.
 * Dates it cannot read, such as ones in another language, become a GEDCOM date phrase so no text is lost.
 * @param {string} displayDate
 * @returns {string}
 */
export function toGedcomDate(displayDate) {
  const match = DATE_PATTERN.exec(displayDate.trim());
  const month = match?.[3] === undefined ? undefined : findMonth(match[3]);
  if (match === null || (match[3] !== undefined && month === undefined)) {
    return `(${displayDate.trim()})`;
  }
  const [, qualifier, day, , year] = match;
  return [QUALIFIERS.get(qualifier?.toLowerCase()), day, month, year].filter((part) => part !== undefined).join(' ');
}

function findMonth(name) {
  const prefix = name.slice(0, 3).toUpperCase();
  return MONTHS.find((month) => month === prefix);
}
