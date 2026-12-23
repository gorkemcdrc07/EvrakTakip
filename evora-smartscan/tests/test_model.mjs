import assert from 'node:assert/strict';
import {scanRows,scanProjects} from '../../client/src/EvoraSmartScanModel.mjs';
const projects=[{id:10,proje:'Test A'},{id:20,proje:'Test B'}];
const sample={
 pages:4,
 documents:[{page:1,vkn:'1234567890',customer:'Test A',status:'confirmed'},{page:2,vkn:'1234567890',customer:'Test A',status:'duplicate'},{page:3,vkn:'9876543210',customer:'TANIMSIZ',status:'review'},{page:4,vkn:'1234567890',customer:'Test A',status:'confirmed'}],
 groups:[{vkn:'1234567890',status:'confirmed',pages:[1,4],key:'transport / 123'}]
};
const rows=scanRows(sample,projects,{'9876543210':20});
assert.equal(rows[0].count,'1');
assert.equal(rows[1].count,'');
assert.equal(rows[1].project,'20');
assert.throws(()=>scanProjects(rows,projects));
rows[0].approved=true;rows[1].approved=true;rows[1].count='1';
assert.deepEqual(scanProjects(rows,projects),[{projeid:'10',sefersayisi:'1'},{projeid:'20',sefersayisi:'1'}]);
rows[1].count='2';assert.throws(()=>scanProjects(rows,projects));
console.log('Model tests passed.');
