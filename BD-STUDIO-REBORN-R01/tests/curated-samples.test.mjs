import {readFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {test} from 'node:test'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../public/sound-library/octalmusic-house-core/',import.meta.url));
const manifest=JSON.parse(await readFile(join(root,'manifest.json'),'utf8'));
const loader=await readFile(new URL('../src/audio/CuratedSamples.ts',import.meta.url),'utf8');

test('Octal assets match pinned CC0 source manifest, playable WAV shape and loader',async()=>{
 assert.equal(manifest.license,'CC0-1.0');
 assert.match(await readFile(join(root,'LICENSE-CC0-1.0.txt'),'utf8'),/CC0 1.0 Universal/);
 assert.equal(manifest.samples.length,9);
 assert.equal(new Set(manifest.samples.map(sample=>sample.id)).size,9);
 assert.deepEqual((await readdir(root)).filter(file=>file.endsWith('.wav')).sort(),manifest.samples.map(sample=>sample.file).sort());
 for(const sample of manifest.samples){
   assert.ok(sample.source.includes(manifest.revision));
   const bytes=await readFile(join(root,sample.file));
   assert.equal(bytes.length,sample.bytes);
   assert.equal(createHash('sha256').update(bytes).digest('hex'),sample.sha256);
   assert.equal(bytes.toString('ascii',0,4),'RIFF');
   assert.equal(bytes.toString('ascii',8,12),'WAVE');
   assert.equal(bytes.readUInt16LE(20),1);
   assert.equal(bytes.readUInt16LE(22),1);
   assert.equal(bytes.readUInt32LE(24),44100);
   assert.equal(bytes.readUInt16LE(34),16);
   assert.ok(bytes.subarray(44).some(byte=>byte!==0));
   assert.ok(loader.includes(sample.id)&&loader.includes(sample.file)&&loader.includes(sample.sha256));
 }
});
