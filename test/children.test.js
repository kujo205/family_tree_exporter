import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseChildFamilies } from '../src/familysearch-api/children.js';

function rawPerson(id, gender) {
  return { id, display: { name: id, gender }, names: [{ nameForms: [{ parts: [{ type: 'http://gedcomx.org/Given', value: id }] }] }] };
}

function parentsOf(childId, { father, mother }) {
  return {
    child: { resourceId: childId },
    ...(father === undefined ? {} : { father: { resourceId: father } }),
    ...(mother === undefined ? {} : { mother: { resourceId: mother } }),
  };
}

test('groups children by couple and keeps half-sibling families apart', () => {
  const json = {
    persons: [rawPerson('F', 'Male'), rawPerson('M', 'Female'), rawPerson('X', 'Female'), rawPerson('A', 'Male'), rawPerson('B', 'Female'), rawPerson('C', 'Male'), rawPerson('Z', 'Male')],
    childAndParentsRelationships: [
      parentsOf('A', { father: 'F', mother: 'M' }),
      parentsOf('B', { father: 'F', mother: 'M' }),
      parentsOf('C', { father: 'F', mother: 'X' }),
      parentsOf('F', { father: 'Z' }),
    ],
  };
  const { people, families } = parseChildFamilies({ json, personId: 'F' });
  assert.deepEqual(families, [
    { parentIds: ['F', 'M'], childIds: ['A', 'B'] },
    { parentIds: ['F', 'X'], childIds: ['C'] },
  ]);
  assert.deepEqual(people.map((person) => person.id).sort(), ['A', 'B', 'C', 'F', 'M', 'X']);
  assert.equal(people[0].givenName, 'F');
});

test('handles a single known parent and an empty response', () => {
  const json = { persons: [rawPerson('M', 'Female'), rawPerson('A', 'Male')], childAndParentsRelationships: [parentsOf('A', { mother: 'M' })] };
  assert.deepEqual(parseChildFamilies({ json, personId: 'M' }).families, [{ parentIds: ['M'], childIds: ['A'] }]);
  assert.deepEqual(parseChildFamilies({ json: {}, personId: 'M' }), { people: [], families: [] });
});

test('reads parents named parent1 and parent2, as the platform API names them', () => {
  const json = {
    persons: [rawPerson('F', 'Male'), rawPerson('M', 'Female'), rawPerson('A', 'Male')],
    childAndParentsRelationships: [{ child: { resourceId: 'A' }, parent1: { resourceId: 'F' }, parent2: { resourceId: 'M' } }],
  };
  assert.deepEqual(parseChildFamilies({ json, personId: 'F' }).families, [{ parentIds: ['F', 'M'], childIds: ['A'] }]);
});
