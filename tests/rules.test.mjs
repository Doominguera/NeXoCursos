import test from 'node:test';import assert from 'node:assert/strict';import {nextState,validRecovery,validHours} from '../services/education/rules.mjs';
test('três tentativas e duas recuperações',()=>{assert.equal(nextState(1,0,6),'review');assert.equal(nextState(3,0,6),'recovery');assert.equal(nextState(3,1,6),'recovery');assert.equal(nextState(3,2,6),'restart');assert.equal(nextState(3,2,7),'approved');assert.throws(()=>nextState(3,3,6));});
test('80 horas',()=>{assert.equal(validHours([{minutes:4799,justification:'teste'}]),false);assert.equal(validHours([{minutes:4800,justification:'teste'}]),true);});
test('distribuição 5/4/1',()=>{const q=[1,1,1,1,1,2,2,2,2,3].map((level,id)=>({level,id}));assert.equal(validRecovery(2,q),true);assert.equal(validRecovery(2,q.slice(1)),false);});
