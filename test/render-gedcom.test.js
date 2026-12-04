import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderGedcom } from '../src/gedcom/render-gedcom.js';

const EXPORTED_AT = new Date('2026-01-02T03:04:05Z');

function person({ id, gender, name = id, ascendancyNumber = 0 }) {
  return {
    id, ascendancyNumber, name, givenName: name, surname: 'Test', gender, lifespan: '',
    birthDate: '1900', birthPlace: '', deathDate: '', deathPlace: '',
  };
}

const father = person({ id: 'F', gender: 'Male', ascendancyNumber: 2 });
const mother = person({ id: 'M', gender: 'Female', ascendancyNumber: 3 });
const root = person({ id: 'R', gender: 'Male', ascendancyNumber: 1 });
const ancestry = {
  rootId: 'R',
  people: [root, father, mother],
  parentIdsByPersonId: { R: ['F', 'M'] },
  generationCount: 2,
};

function render(tree) {
  return renderGedcom({ tree, exportedAt: EXPORTED_AT }).split('\r\n');
}

function recordOf({ lines, header }) {
  const start = lines.indexOf(header);
  assert.notEqual(start, -1, `missing ${header}`);
  const end = lines.findIndex((line, index) => index > start && line.startsWith('0 '));
  return lines.slice(start, end);
}

test('without siblings the output has one family with the root as only child', () => {
  const lines = render(ancestry);
  assert.equal(lines.filter((line) => line.endsWith(' FAM')).length, 1);
  assert.deepEqual(recordOf({ lines, header: '0 @F1@ FAM' }), ['0 @F1@ FAM', '1 HUSB @I2@', '1 WIFE @I3@', '1 CHIL @I1@']);
});

test('full siblings join the ancestry family instead of creating a second one', () => {
  const sister = person({ id: 'S', gender: 'Female' });
  const lines = render({
    ...ancestry,
    relatives: [sister],
    childFamilies: [{ parentIds: ['F', 'M'], childIds: ['S', 'R'] }],
  });
  assert.equal(lines.filter((line) => line.endsWith(' FAM')).length, 1);
  assert.deepEqual(recordOf({ lines, header: '0 @F1@ FAM' }), ['0 @F1@ FAM', '1 HUSB @I2@', '1 WIFE @I3@', '1 CHIL @I1@', '1 CHIL @I4@']);
  const sisterRecord = recordOf({ lines, header: '0 @I4@ INDI' });
  assert.ok(sisterRecord.includes('1 FAMC @F1@'));
  assert.ok(sisterRecord.includes('1 _FSFTID S'));
  assert.ok(sisterRecord.includes('1 SEX F'));
});

test('half siblings from a second couple get their own family sharing the parent', () => {
  const stepMother = person({ id: 'X', gender: 'Female' });
  const halfBrother = person({ id: 'H', gender: 'Male' });
  const lines = render({
    ...ancestry,
    relatives: [stepMother, halfBrother],
    childFamilies: [
      { parentIds: ['F', 'M'], childIds: ['R'] },
      { parentIds: ['X', 'F'], childIds: ['H'] },
    ],
  });
  const families = lines.filter((line) => line.endsWith(' FAM'));
  assert.equal(families.length, 2);
  assert.deepEqual(recordOf({ lines, header: '0 @F2@ FAM' }), ['0 @F2@ FAM', '1 HUSB @I2@', '1 WIFE @I4@', '1 CHIL @I5@']);
  const fatherRecord = recordOf({ lines, header: '0 @I2@ INDI' });
  assert.deepEqual(fatherRecord.filter((line) => line.startsWith('1 FAMS')), ['1 FAMS @F1@', '1 FAMS @F2@']);
});

test('merges the same couple listed twice and a single-parent family', () => {
  const sibling = person({ id: 'S', gender: 'Male' });
  const lines = render({
    ...ancestry,
    relatives: [sibling],
    childFamilies: [
      { parentIds: ['F', 'M'], childIds: ['S'] },
      { parentIds: ['M', 'F'], childIds: ['S', 'R'] },
      { parentIds: ['M'], childIds: ['S'] },
    ],
  });
  const families = lines.filter((line) => line.endsWith(' FAM'));
  assert.equal(families.length, 2);
  assert.deepEqual(recordOf({ lines, header: '0 @F1@ FAM' }).filter((line) => line.startsWith('1 CHIL')), ['1 CHIL @I1@', '1 CHIL @I4@']);
  assert.deepEqual(recordOf({ lines, header: '0 @F2@ FAM' }), ['0 @F2@ FAM', '1 WIFE @I3@', '1 CHIL @I4@']);
  assert.equal(lines.filter((line) => line === '0 @I4@ INDI').length, 1);
});

test('drops references to people that are not in the file', () => {
  const lines = render({
    ...ancestry,
    relatives: [],
    childFamilies: [{ parentIds: ['F', 'GHOST'], childIds: ['NOBODY'] }, { parentIds: ['GHOST'], childIds: ['R'] }],
  });
  const text = lines.join('\n');
  assert.ok(!text.includes('undefined'));
  assert.equal(lines.filter((line) => line.endsWith(' FAM')).length, 1);
  const xrefs = new Set(lines.filter((line) => /^0 @\w+@ /.test(line)).map((line) => line.split(' ')[1]));
  for (const reference of lines.filter((line) => /^\d (HUSB|WIFE|CHIL|FAMC|FAMS) /.test(line))) {
    assert.ok(xrefs.has(reference.split(' ')[2]), `dangling ${reference}`);
  }
});
