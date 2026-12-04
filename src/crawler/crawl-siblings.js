import { fetchChildFamilies } from '../familysearch-api/children.js';

const CONCURRENT_REQUESTS = 3;

/**
 * @typedef {import('../familysearch-api/ancestry.js').Person} Person
 * @typedef {import('../familysearch-api/children.js').ChildFamily} ChildFamily
 * @typedef {import('./crawl-ancestry.js').AncestryTree} AncestryTree
 */

/**
 * Adds the siblings and half-siblings of every ancestor, by fetching the children of each ancestor once.
 * The result keeps the ancestors in people and puts everyone else in relatives, with all their families in childFamilies.
 * Siblings of the oldest generation are only found when FamilySearch lists their parents among the ancestors.
 * @param {{
 *   tree: AncestryTree,
 *   onProgress?: (progress: { requestCount: number, requestTotal: number, peopleFound: number }) => void,
 *   signal?: AbortSignal
 * }} options
 * @returns {Promise<AncestryTree>}
 */
export async function addSiblings({ tree, onProgress = ignoreProgress, signal }) {
  const ancestorIds = new Set(tree.people.map((person) => person.id));
  const parentIds = tree.people.map((person) => person.id).filter((id) => id !== tree.rootId);
  const relativesById = new Map();
  const familiesByCoupleKey = new Map();
  let requestCount = 0;

  await runConcurrently({
    items: parentIds,
    worker: async function collectChildren(personId) {
      signal?.throwIfAborted();
      const { people, families } = await fetchChildFamilies({ personId, signal });
      for (const person of people) {
        if (!ancestorIds.has(person.id) && !relativesById.has(person.id)) {
          relativesById.set(person.id, { ...person, ascendancyNumber: 0 });
        }
      }
      mergeFamilies({ familiesByCoupleKey, families });
      requestCount++;
      onProgress({ requestCount, requestTotal: parentIds.length, peopleFound: ancestorIds.size + relativesById.size });
    },
  });

  return {
    ...tree,
    relatives: [...relativesById.values()],
    childFamilies: [...familiesByCoupleKey.values()].map((family) => ({
      ...family,
      parentIds: family.parentIds.filter((id) => ancestorIds.has(id) || relativesById.has(id)),
    })),
  };
}

function ignoreProgress() {}

/**
 * Merges families that share the same couple, uniting their children.
 * @param {{ familiesByCoupleKey: Map<string, ChildFamily>, families: ChildFamily[] }} request
 */
function mergeFamilies({ familiesByCoupleKey, families }) {
  for (const family of families) {
    const coupleKey = [...family.parentIds].sort().join('+');
    const existing = familiesByCoupleKey.get(coupleKey);
    const childIds = [...new Set([...(existing?.childIds ?? []), ...family.childIds])];
    familiesByCoupleKey.set(coupleKey, { parentIds: family.parentIds, childIds });
  }
}

async function runConcurrently({ items, worker }) {
  const queue = [...items];
  async function drain() {
    while (queue.length > 0) {
      try {
        await worker(queue.shift());
      } catch (error) {
        queue.length = 0;
        throw error;
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENT_REQUESTS }, drain));
}
