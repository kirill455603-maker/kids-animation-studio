import test from 'node:test';
import assert from 'node:assert/strict';
import {validateMetadata} from '../../scripts/check-package-metadata.mjs';

const expected = {remotion:'4.0.549', '@remotion/cli':'4.0.549'};
const fixture = () => Object.fromEntries(Object.entries(expected).map(([name,version])=>[name,{name,version,license:'SEE LICENSE IN LICENSE.md',dist:{integrity:'sha512-'+Buffer.alloc(64).toString('base64')}}]));

test('accepts structurally valid exact metadata',()=>assert.deepEqual(validateMetadata(expected,fixture()),[]));
test('rejects missing metadata',()=>{const r=fixture();delete r.remotion;assert.ok(validateMetadata(expected,r).includes('remotion: missing metadata'));});
test('rejects a wrong version',()=>{const r=fixture();r.remotion.version='4.0.548';assert.ok(validateMetadata(expected,r).includes('remotion: name/version mismatch'));});
test('rejects missing license',()=>{const r=fixture();delete r.remotion.license;assert.ok(validateMetadata(expected,r).includes('remotion: missing license'));});
test('rejects invalid integrity',()=>{const r=fixture();r.remotion.dist.integrity='sha1-invalid';assert.ok(validateMetadata(expected,r).includes('remotion: missing SHA-512 integrity'));});
test('rejects deprecated releases',()=>{const r=fixture();r.remotion.deprecated='Do not use';assert.ok(validateMetadata(expected,r).includes('remotion: deprecated'));});
test('rejects mismatched Remotion package versions',()=>assert.ok(validateMetadata({...expected,'@remotion/cli':'4.0.548'},fixture()).includes('Remotion versions must match')));
