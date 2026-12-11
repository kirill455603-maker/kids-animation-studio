import test from 'node:test';
import assert from 'node:assert/strict';

const valid = () => ({
  schemaVersion: 1, id: 'scene_001', fps: 30, durationFrames: 360,
  locationId: 'city_street', characterIds: ['bear', 'rabbit', 'fox'],
});
async function validate(input) {
  const {validateScene} = await import('../../src/engine/scene.ts');
  return validateScene(input);
}
test('scene: accepts the versioned minimal scene', async () => {
  assert.deepEqual(await validate(valid()), []);
});
test('scene: accepts a background-only scene', async () => {
  assert.deepEqual(await validate({...valid(), characterIds: []}), []);
});
test('scene: rejects a non-object input', async () => {
  for (const value of [null, [], 42, 'scene']) assert.ok((await validate(value)).some(i=>i.path==='$'));
});
test('scene: rejects unsupported schema versions', async () => {
  assert.ok((await validate({...valid(),schemaVersion:2})).some(i=>i.path==='schemaVersion'));
});
test('scene: rejects invalid frame counts', async () => {
  for (const durationFrames of [0,-1,1.5,NaN,Infinity,'360',Number.MAX_SAFE_INTEGER+1])
    assert.ok((await validate({...valid(),durationFrames})).some(i=>i.path==='durationFrames'));
});
test('scene: rejects invalid frame rates', async () => {
  for (const fps of [0,-1,1.5,NaN,Infinity,'30'])
    assert.ok((await validate({...valid(),fps})).some(i=>i.path==='fps'));
});
test('scene: rejects invalid resource identifiers', async () => {
  for (const id of ['', ' ', '../scene', 'A B'])
    assert.ok((await validate({...valid(),id})).some(i=>i.path==='id'));
  assert.ok((await validate({...valid(),locationId:null})).some(i=>i.path==='locationId'));
});
test('scene: rejects duplicate or malformed characters', async () => {
  for (const characterIds of [['bear','bear'],['../fox'],[null],'bear',null])
    assert.ok((await validate({...valid(),characterIds})).some(i=>i.path.startsWith('characterIds')));
});
test('scene: reports missing required properties', async () => {
  const issues=await validate({});
  for(const path of ['schemaVersion','id','fps','durationFrames','locationId','characterIds'])
    assert.ok(issues.some(i=>i.path===path));
});
test('scene: rejects unrecognized keys in version 1', async () => {
  assert.ok((await validate({...valid(),duratonFrames:360})).some(i=>i.path==='duratonFrames'));
});
