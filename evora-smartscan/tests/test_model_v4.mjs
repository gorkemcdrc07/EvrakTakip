import assert from 'node:assert/strict';
import fs from 'node:fs';
import {scanRows,draftProjects,matchProject} from '../../client/src/EvoraSmartScanModel.mjs';
const projects=[{id:1,proje:'REKA'},{id:2,proje:'KİPAŞ'},{id:3,proje:'DİLEXA'},{id:4,proje:'PEPSI'}];
for(const [name,expected] of [['REKA OIL','1'],['KİPAŞ KAĞIT','2'],['DİLEXA','3'],['PEPSICO','4'],['Pepsi Cola Servis Dağıtım Ltd. Şti.','4']])assert.equal(matchProject({name},projects).project,expected);
assert.equal(matchProject({name:'TANIMSIZ',vkn:'7280296953'},projects).project,'4');
assert.equal(matchProject({name:'TANIMSIZ',hint:'Pepsi Cola Servis Dağıtım Ltd. Şti.'},projects).project,'4');
assert.equal(matchProject({name:'PEPSICO'},[{id:5,proje:'PEPSICO ÇORLU'},{id:6,proje:'PEPSICO ANKARA'}]).project,'');
assert.equal(matchProject({name:'TANIMSIZ',vkn:'9999999999'},projects,{'9999999999':2}).project,'2');
assert.equal(matchProject({name:'REKABET'},projects).project,'');
assert.equal(matchProject({name:'GOLD HARVEST GIDA SANAYI A.Ş.'},[{id:5,proje:'GOLD HARVEST'}]).project,'5');
assert.equal(matchProject({name:'TANIMSIZ'},projects).project,'');
assert.equal(matchProject({name:'KIPAS KAGIT'},[{id:5,proje:'KIPAS'},{id:6,proje:'KIPAS KARTON'}]).project,''); // ambiguous
if(process.argv[2]){
 const report=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
 const r=scanRows(report,projects);
 const draft=draftProjects(r,projects);
 assert.equal(draft.pending,0);assert.equal(draft.total,7);
 assert.deepEqual(Object.fromEntries(draft.rows.map(p=>[p.projeid,p.sefersayisi])),{'1':'1','2':'2','3':'1','4':'3'});
 console.log('Real 14-page report: 7 trips; 4 projects automatically selected.',draft.rows);
 r[0].count='';const partial=draftProjects(r,projects);assert.equal(partial.pending,1);assert.deepEqual(partial.rows.at(-1),{projeid:'',sefersayisi:''});
 r[0].count='0';assert.equal(draftProjects(r,projects).pending,0);
}
console.log('Project matching and draft tests passed.');
