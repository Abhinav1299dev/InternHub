import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildIdf, scoreMatch, similarity } from '../src/services/matching.js';
import { findSkills } from '../src/services/skills.js';

const idf = buildIdf(['battery firmware bench', 'react screens for clinics', 'bus timetable forecast']);
const job = { title: 'Backend intern', description: 'Store battery readings in PostgreSQL', required: ['Node.js', 'PostgreSQL'], optional: ['Docker'], min_cgpa: 7, mode: 'hybrid', city: 'Pune' };
const person = { skills: ['Node.js', 'PostgreSQL', 'Docker'], text: 'Backend work: battery readings stored in PostgreSQL', cgpa: 8, preferred_mode: 'hybrid', preferred_city: 'pune' };

test('a full match scores 100 and an empty profile scores almost nothing', () => {
  assert.equal(scoreMatch(person, job, idf).score, 100);
  const blank = scoreMatch({ skills: [], text: '', cgpa: null, preferred_mode: null, preferred_city: null }, job, idf);
  assert.equal(blank.score, 5);
  assert.deepEqual(blank.missing, ['Node.js', 'PostgreSQL']);
});

test('the parts always add up to the score', () => {
  for (const skills of [[], ['Node.js'], ['Docker'], ['Node.js', 'Docker']]) {
    const m = scoreMatch({ ...person, skills }, job, idf);
    assert.equal(Object.values(m.parts).reduce((a, b) => a + b), m.score);
  }
});

test('gaining a required skill never lowers the score', () => {
  const before = scoreMatch({ ...person, skills: ['Node.js'] }, job, idf).score;
  assert.ok(scoreMatch({ ...person, skills: ['Node.js', 'PostgreSQL'] }, job, idf).score > before);
});

test('CGPA decides eligibility and never changes the score', () => {
  const [low, high] = [6.9, 9.9].map((cgpa) => scoreMatch({ ...person, cgpa }, job, idf));
  assert.equal(low.score, high.score);
  assert.deepEqual([low.eligible, high.eligible], [false, true]);
  assert.equal(scoreMatch({ ...person, cgpa: null }, job, idf).eligible, false);
});

test('remote work suits every preferred city', () => {
  const m = scoreMatch({ ...person, preferred_city: 'Delhi', preferred_mode: 'remote' }, { ...job, mode: 'remote' }, idf);
  assert.equal(m.parts.preference, 10);
});

test('similarity is symmetric and between 0 and 1', () => {
  const [a, b] = ['battery firmware on the bench', 'bench tests for battery packs'];
  assert.equal(similarity(a, b, idf).toFixed(9), similarity(b, a, idf).toFixed(9));
  assert.ok(similarity(a, b, idf) > 0 && similarity(a, b, idf) < 1);
  assert.equal(similarity(a, '', idf), 0);
});

test('skills are found as whole terms', () => {
  assert.deepEqual(findSkills('JavaScript only'), ['JavaScript']);
  assert.deepEqual(findSkills('Worked in HR on marketing'), ['Marketing']);
  assert.deepEqual(findSkills('Skills: C++, Node.js, SQL.').sort(), ['C++', 'Node.js', 'SQL']);
  assert.deepEqual(findSkills('scikit learn; Power   BI').sort(), ['Power BI', 'scikit-learn']);
  assert.deepEqual(findSkills('ExpressJS / ReactJS').sort(), ['Express', 'React']);
});
