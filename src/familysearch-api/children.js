import { toPerson } from './ancestry.js';
import { HttpError, fetchJsonWithRetry } from './http.js';

const GEDCOMX_JSON = 'application/x-gedcomx-v1+json';

/**
 * @typedef {import('./ancestry.js').Person} Person
 *
 * @typedef {Object} ChildFamily
 * @property {string[]} parentIds one or two parents
 * @property {string[]} childIds
 *
 * @typedef {Object} ChildFamilies
 * @property {Person[]} people the parents and children named in the families
 * @property {ChildFamily[]} families every family in which the requested person is a parent
 */

/**
 * Fetches every family in which a person is a parent, with the details of its parents and children, in one request.
 * @param {{ personId: string, signal?: AbortSignal }} request
 * @returns {Promise<ChildFamilies>}
 */
export async function fetchChildFamilies({ personId, signal }) {
  const path = `/platform/tree/persons/${encodeURIComponent(personId)}/children`;
  try {
    const json = await fetchJsonWithRetry({ path, accept: GEDCOMX_JSON, signal });
    return parseChildFamilies({ json, personId });
  } catch (error) {
    if (isMissingPerson(error)) {
      return { people: [], families: [] };
    }
    throw error;
  }
}

/** A merged, deleted or private person has no children to list; the export carries on without them. */
function isMissingPerson(error) {
  return error instanceof HttpError && [403, 404, 410].includes(error.status);
}

/**
 * Reads child-and-parents relationships from a person children response, keeping one family per couple.
 * @param {{ json: any, personId: string }} response
 * @returns {ChildFamilies}
 */
export function parseChildFamilies({ json, personId }) {
  const childIdsByCoupleKey = new Map();
  const parentIdsByCoupleKey = new Map();
  for (const relationship of json.childAndParentsRelationships ?? []) {
    const parentIds = [(relationship.father ?? relationship.parent1)?.resourceId, (relationship.mother ?? relationship.parent2)?.resourceId].filter(isPresent);
    const childId = relationship.child?.resourceId;
    if (childId === undefined || !parentIds.includes(personId)) {
      continue;
    }
    const coupleKey = [...parentIds].sort().join('+');
    parentIdsByCoupleKey.set(coupleKey, parentIds);
    childIdsByCoupleKey.set(coupleKey, addUnique({ list: childIdsByCoupleKey.get(coupleKey) ?? [], value: childId }));
  }
  const families = [...parentIdsByCoupleKey].map(([coupleKey, parentIds]) => ({
    parentIds,
    childIds: childIdsByCoupleKey.get(coupleKey),
  }));
  const namedIds = new Set(families.flatMap((family) => [...family.parentIds, ...family.childIds]));
  const people = (json.persons ?? []).filter((raw) => namedIds.has(raw.id)).map(toPerson);
  return { people, families };
}

function isPresent(value) {
  return value !== undefined;
}

function addUnique({ list, value }) {
  return list.includes(value) ? list : [...list, value];
}
