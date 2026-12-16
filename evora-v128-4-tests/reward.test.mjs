import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documentReward,documentRewardMetadata,documentXpAdjustments} from '../src/EvoraDocumentRewardV1284.mjs';
import {documentReceipt,cargoReceipt} from '../src/EvoraCoinEarnModel.mjs';
const doc=(id,entity_id,metadata)=>({id,entity_id,entity_type:'evraklar',action:'Evrak kaydı ekledi',metadata});
test('3 projects + 20 trips = 690 XP and 23 requested coins',()=>{
 assert.deepEqual(documentReward(3,20),{xp:690,coin:23});
});
test('invalid or unsafe counts rejected',()=>{
 for(const args of [[0,20],[1,-1],[1,2.5],[1,Number.MAX_SAFE_INTEGER],['3',20]])assert.equal(documentReward(...args),null);
});
test('zero trips still awards the successfully recorded project',()=>assert.deepEqual(documentReward(1,0),{xp:30,coin:1}));
test('legacy XP unaffected; new XP adjusts existing baseline',()=>{
 const r=doc(3,'c',documentRewardMetadata(3,20));
 const a=documentXpAdjustments([doc(1,'a',{}),doc(2,'b',{sefersayisi:20}),r]);
 assert.equal(a.extraXp,680);
 assert.equal(a.byLog.get('3'),690);
});
test('duplicated document audit does not grant XP twice',()=>{
 const a=documentXpAdjustments([doc(1,'a',documentRewardMetadata(3,20)),doc(2,'a',documentRewardMetadata(3,20))]);
 assert.equal(a.extraXp+20,690);
 assert.equal(a.byLog.get('2'),0);
});
test('cargo activity cannot use document reward metadata',()=>{
 const a=documentXpAdjustments([{...doc(1,'a',documentRewardMetadata(3,20)),entity_type:'kargo_bilgileri'}]);
 assert.equal(a.extraXp,0);
});
test('receipt accepts server-awarded document coins within cap, cargo rules unchanged',()=>{
 for(const coin of [0,1,23,500])assert.equal(documentReceipt({document_id:'1',coin,replayed:false}).coin,coin);
 for(const coin of [-1,501,1.5,'23'])assert.throws(()=>documentReceipt({document_id:'1',coin,replayed:false}));
 assert.equal(cargoReceipt({cargo_id:'1',coin:5,replayed:false}).coin,5);
 assert.throws(()=>cargoReceipt({cargo_id:'1',coin:23,replayed:false}));
});
