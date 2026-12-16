import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BULK_DESCRIPTIONS,normalizeSeferNo,compactSeferNo,parseBulkTrips,parseBulkGroups,mergeBulkTripRows} from '../src/EvoraBulkTripsV128.mjs';
const [a,b]=BULK_DESCRIPTIONS;
test('formatted SF code is one trip and visible formatting is preserved',()=>{
 const p=parseBulkTrips('Sefer No\r\nSF26 560 970 82\r\nSF26 560 970 83',a);
 assert.deepEqual(p.entries.map(r=>r.seferno),['SF26 560 970 82','SF26 560 970 83']);
 assert.equal(p.invalid.length,0);
 assert.equal(compactSeferNo(p.entries[0].seferno),'SF2656097082');
});
test('ASCII spaces, NBSP, narrow NBSP, and lower case compare equally',()=>{
 assert.equal(normalizeSeferNo('sf26\u00a0560\u202f970 82'),'SF2656097082');
 assert.equal(compactSeferNo('SF26\u00a0560\u202f970 82'),'SF2656097082');
 assert.equal(parseBulkTrips('SF26\u00a0560\u202f970 82',a).entries.length,1);
});
test('duplicate inside pasted cell list is skipped',()=>{
 const p=parseBulkTrips('SF26 560 970 82\nSF2656097082',a);
 assert.equal(p.entries.length,1);
 assert.equal(p.repeated.length,1);
});
test('matches the existing form irrespective of formatting',()=>{
 const p=parseBulkTrips('SF26 560 970 82',a,[{seferno:'SF2656097082',aciklama:a}]);
 assert.equal(p.entries.length,0);
 assert.equal(p.same.length,1);
});
test('cross-column duplicates and description conflicts',()=>{
 const groups=[{id:1,raw:'SF26 560 970 82',description:a},{id:2,raw:'SF2656097082',description:a}];
 const p=parseBulkGroups(groups);
 assert.equal(p.entries.length,1);
 assert.equal(p.groups[1].crossDuplicates.length,1);
 assert.equal(p.blocked,false);
 groups[1].description=b;
 const q=parseBulkGroups(groups);
 assert.equal(q.blocked,true);
 assert.equal(q.entries.length,0);
});
test('same identifier cannot be merged twice',()=>{
 const rows=mergeBulkTripRows([{seferno:'SF2656097082',aciklama:a}],[{seferno:'SF26 560 970 82',aciklama:a}]);
 assert.equal(rows.length,1);
});
test('legacy numeric and delimiter behaviour preserved and unrelated text rejected',()=>{
 const p=parseBulkTrips('105284 105285;105298\tAB-12\nAB123 CD456\nnot a trip\nSF26 560 XX',a);
 assert.deepEqual(p.entries.map(r=>r.seferno),['105284','105285','105298','AB-12']);
 assert.equal(p.invalid.length,3);
});
