import assert from 'node:assert/strict';import {registrationSelection} from '../lib/catalog.ts';
const catalog={batches:[{id:'a'},{id:'b'}],plans:[{id:'monthly',prices:{a:{},b:{}}},{id:'quarterly',prices:{b:{}}}]};
assert.deepEqual(registrationSelection(catalog,'b','quarterly'),{batch:'b',plan:'quarterly'});
assert.deepEqual(registrationSelection(catalog,'b','removed-plan'),{batch:'b',plan:'monthly'});
assert.deepEqual(registrationSelection(catalog,'removed-batch','quarterly'),{batch:'a',plan:'monthly'});
assert.deepEqual(registrationSelection({batches:[],plans:[]},'a','monthly'),{batch:'',plan:''});
console.log('Catalog refresh selection passed: valid batch/plan retained, removed choices fall back safely and closed registration handled.');
