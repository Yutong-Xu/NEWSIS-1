import assert from 'node:assert/strict';
import {addCandidateVariant,removeCandidateVariant} from '../lib/candidate-variants.ts';

const first=addCandidateVariant({},'DDA2081','L01:T01');
const second=addCandidateVariant(first,'DDA2081','L01:T02');
assert.deepEqual(second.DDA2081,['L01:T01','L01:T02']);
assert.equal(addCandidateVariant(second,'DDA2081','L01:T01'),second);
assert.deepEqual(removeCandidateVariant(second,'DDA2081','L01:T01').DDA2081,['L01:T02']);
assert.deepEqual(removeCandidateVariant(second,'DDA2081','L01:T02'),first);
assert.deepEqual(first.DDA2081,['L01:T01']);
console.log('PASS: one lecture can keep multiple tutorial combinations independently');
