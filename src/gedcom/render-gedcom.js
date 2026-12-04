import { formatGedcomDate, toGedcomDate } from './gedcom-date.js';

const GEDCOM_VERSION = '5.5.1';

/**
 * @typedef {import('../crawler/crawl-ancestry.js').AncestryTree} AncestryTree
 * @typedef {import('../familysearch-api/ancestry.js').Person} Person
 *
 * @typedef {Object} Family
 * @property {string} xref
 * @property {string} husbandId
 * @property {string} wifeId
 * @property {string[]} childIds
 */

/**
 * Renders a crawled tree as a GEDCOM 5.5.1 file, one record per person and one per parent couple.
 * @param {{ tree: AncestryTree, exportedAt: Date }} request
 * @returns {string}
 */
export function renderGedcom({ tree, exportedAt }) {
  const people = [...tree.people, ...(tree.relatives ?? [])];
  const xrefByPersonId = new Map(people.map((person, index) => [person.id, `@I${index + 1}@`]));
  const families = buildFamilies({ tree, people });
  const familiesAsChild = groupFamilyXrefsBy({ families, role: 'child' });
  const familiesAsSpouse = groupFamilyXrefsBy({ families, role: 'spouse' });

  const lines = [
    ...renderHeader(exportedAt),
    ...people.flatMap((person) =>
      renderPerson({
        person,
        xref: xrefByPersonId.get(person.id),
        childOf: familiesAsChild.get(person.id) ?? [],
        spouseIn: familiesAsSpouse.get(person.id) ?? [],
      }),
    ),
    ...families.flatMap((family) => renderFamily({ family, xrefByPersonId })),
    '0 TRLR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}

function renderHeader(exportedAt) {
  return [
    '0 HEAD',
    '1 SOUR FamilyTreeExporter',
    '2 NAME Family Tree Exporter',
    `1 DATE ${formatGedcomDate(exportedAt)}`,
    '1 GEDC',
    `2 VERS ${GEDCOM_VERSION}`,
    '2 FORM LINEAGE-LINKED',
    '1 CHAR UTF-8',
  ];
}

function renderPerson({ person, xref, childOf, spouseIn }) {
  return [
    `0 ${xref} INDI`,
    ...renderName(person),
    `1 SEX ${toGedcomSex(person.gender)}`,
    ...renderEvent({ tag: 'BIRT', date: person.birthDate, place: person.birthPlace }),
    ...renderEvent({ tag: 'DEAT', date: person.deathDate, place: person.deathPlace }),
    ...childOf.map((familyXref) => `1 FAMC ${familyXref}`),
    ...spouseIn.map((familyXref) => `1 FAMS ${familyXref}`),
    `1 _FSFTID ${escapeValue(person.id)}`,
  ];
}

function renderName(person) {
  if (person.givenName === '' && person.surname === '') {
    return person.name === '' ? [] : [`1 NAME ${escapeValue(person.name)}`];
  }
  const given = escapeValue(person.givenName);
  const surname = escapeValue(person.surname);
  return [
    `1 NAME ${given} /${surname}/`,
    ...(given === '' ? [] : [`2 GIVN ${given}`]),
    ...(surname === '' ? [] : [`2 SURN ${surname}`]),
  ];
}

function renderEvent({ tag, date, place }) {
  if (date === '' && place === '') {
    return [];
  }
  return [
    `1 ${tag}`,
    ...(date === '' ? [] : [`2 DATE ${escapeValue(toGedcomDate(date))}`]),
    ...(place === '' ? [] : [`2 PLAC ${escapeValue(place)}`]),
  ];
}

function renderFamily({ family, xrefByPersonId }) {
  return [
    `0 ${family.xref} FAM`,
    ...(family.husbandId === '' ? [] : [`1 HUSB ${xrefByPersonId.get(family.husbandId)}`]),
    ...(family.wifeId === '' ? [] : [`1 WIFE ${xrefByPersonId.get(family.wifeId)}`]),
    ...family.childIds.map((childId) => `1 CHIL ${xrefByPersonId.get(childId)}`),
  ];
}

function toGedcomSex(gender) {
  if (gender === 'Male') {
    return 'M';
  }
  if (gender === 'Female') {
    return 'F';
  }
  return 'U';
}

function escapeValue(value) {
  return value.replace(/@/g, '@@').replace(/\s+/g, ' ').trim();
}

/**
 * Groups children under the couple of their parents, so siblings share one family record.
 * Families from the ancestry and from the sibling crawl merge by couple, and ids of unknown people are dropped.
 * @param {{ tree: AncestryTree, people: Person[] }} request
 * @returns {Family[]}
 */
function buildFamilies({ tree, people }) {
  const peopleById = new Map(people.map((person) => [person.id, person]));
  const familiesByCoupleKey = new Map();
  for (const { parentIds, childId } of listAncestryLinks(tree)) {
    addChildToFamily({ familiesByCoupleKey, peopleById, parentIds, childIds: [childId] });
  }
  for (const { parentIds, childIds } of tree.childFamilies ?? []) {
    addChildToFamily({ familiesByCoupleKey, peopleById, parentIds, childIds });
  }
  return [...familiesByCoupleKey.values()].filter((family) => family.childIds.length > 0);
}

function listAncestryLinks(tree) {
  return Object.entries(tree.parentIdsByPersonId).map(([childId, parentIds]) => ({ childId, parentIds }));
}

function addChildToFamily({ familiesByCoupleKey, peopleById, parentIds, childIds }) {
  const knownParentIds = parentIds.filter((id) => peopleById.has(id));
  if (knownParentIds.length === 0) {
    return;
  }
  const coupleKey = [...knownParentIds].sort().join('+');
  if (!familiesByCoupleKey.has(coupleKey)) {
    familiesByCoupleKey.set(coupleKey, {
      xref: `@F${familiesByCoupleKey.size + 1}@`,
      ...assignSpouseRoles({ parentIds: knownParentIds, peopleById }),
      childIds: [],
    });
  }
  const family = familiesByCoupleKey.get(coupleKey);
  for (const childId of childIds.filter((id) => peopleById.has(id) && !family.childIds.includes(id))) {
    family.childIds.push(childId);
  }
}

function assignSpouseRoles({ parentIds, peopleById }) {
  const [first, second = ''] = parentIds;
  const genders = parentIds.map((id) => peopleById.get(id)?.gender);
  if (genders[0] === 'Female' || genders[1] === 'Male') {
    return { husbandId: second, wifeId: first };
  }
  return { husbandId: first, wifeId: second };
}

function groupFamilyXrefsBy({ families, role }) {
  const xrefsByPersonId = new Map();
  for (const family of families) {
    const personIds = role === 'child' ? family.childIds : [family.husbandId, family.wifeId];
    for (const personId of personIds.filter((id) => id !== '')) {
      xrefsByPersonId.set(personId, [...(xrefsByPersonId.get(personId) ?? []), family.xref]);
    }
  }
  return xrefsByPersonId;
}
