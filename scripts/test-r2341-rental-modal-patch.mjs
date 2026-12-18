import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {patchBook} from './enable-r2341-rental-modal-viewport.mjs';
test('patch preserves all previous booking markup and scripts, and is idempotent',()=>{
 const original=fs.readFileSync('dist/api/equipment-rental-book.html','utf8');
 const source=fs.readFileSync('scripts/r2341-rental-modal-viewport.js','utf8');
 const tag='<script id="pb2341RentalViewportScript">'+source+'</script>';
 const base=original.replace(tag,'');
 const patched=patchBook(base,source);
 assert.equal(patched.replace(tag,''),base);
 assert.equal(patchBook(patched,source),patched);
 for(const id of ['rentalRequestConsentV809','rentalRequestSubmitV809','rentalRequestLinesV809','rentalDateConfirmAcceptV811'])assert.ok(patched.includes('id="'+id+'"'));
});
