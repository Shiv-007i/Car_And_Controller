// Makes our models: node 3d/make.mjs cars [name, name...] [--look]
// Blender builds and shades them, glTF-Transform packs them into public/models. --look is a quick try: a picture and a
// roughly shaded model in 3d/.work, nothing for the game. Ends with an error when any model failed.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ENGINE = process.env.ENGINE3D ?? 'C:/CLaude_Project/3D_character_generator';
const BLENDER = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.1/blender.exe';
const [set, ...rest] = process.argv.slice(2), look = rest.includes('--icon') ? 'icon' : rest.includes('--look') && 'look', script = path.join(HERE, 'models', `${set}.py`), work = path.join(HERE, '.work', set), out = look ? work : path.join(HERE, '..', 'public', 'models', set);
const all = [...fs.readFileSync(script, 'utf8').matchAll(/^def (\w+)\(\):/gm)].map((m) => m[1]).filter((n) => !n.startsWith('_')), names = rest.filter((n) => !n.startsWith('--')), unknown = names.filter((n) => !all.includes(n));
if (unknown.length) { console.error(`${set} has no ${unknown.join(', ')}. There are: ${all.join(', ')}`); process.exit(1); }
const from = createRequire(path.join(ENGINE, 'package.json')), load = (n) => import(pathToFileURL(from.resolve(n)));
const [{ NodeIO }, { EXTMeshoptCompression, KHRMeshQuantization }, { weld, quantize, reorder, simplify, prune, dedup }, { MeshoptEncoder, MeshoptSimplifier }] = await Promise.all(['@gltf-transform/core', '@gltf-transform/extensions', '@gltf-transform/functions', 'meshoptimizer'].map(load));
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
fs.mkdirSync(out, { recursive: true });

async function make(name) {
  for (const f of [`${name}.glb`, `${name}.far.glb`, `${name}.facts.json`]) fs.rmSync(path.join(work, f), { force: true }); // yesterday's model must not pass for today's
  const log = await new Promise((ok) => execFile(BLENDER, ['-b', '--factory-startup', '-P', path.join(HERE, 'kit.py'), '--', script, name, work, ...(look ? [look] : [])], { maxBuffer: 1e8 }, (e, a, b) => ok(a + b)));
  const bad = log.match(/Traceback[\s\S]{0,1200}/);
  if (bad) throw new Error(bad[0]);
  if (!['.glb', '.facts.json'].every((e) => fs.statSync(path.join(work, name + e), { throwIfNoEntry: false })?.size)) throw new Error(`Blender made nothing. Its last words:\n${log.slice(-600)}`);
  const doc = await io.read(path.join(work, `${name}.glb`)), facts = JSON.parse(fs.readFileSync(path.join(work, `${name}.facts.json`)));
  const pack = async (doc, file, ratio, error) => {
    doc.getRoot().getAsset().extras = facts;
    await doc.transform(dedup(), prune(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8 }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
    if (look) file = file.replace('.glb', '.packed.glb'); // Blender's own file lies in the same folder
    await io.write(path.join(out, file), doc);
    return `${doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0)} triangles ${(fs.statSync(path.join(out, file)).size / 1024) | 0} KB`;
  };
  const far = fs.existsSync(path.join(work, `${name}.far.glb`)) && await io.read(path.join(work, `${name}.far.glb`));
  return `${name}: ${/TRIANGLES \S+ (\d+)/.exec(log)?.[1]} -> ${await pack(doc, `${name}.glb`, 0.5, 0.0009)}${far ? `, far ${await pack(far, `${name}.far.glb`, 0.9, 0.002)}` : ''}`;
}
const queue = names.length ? names : all, crew = Math.max(1, Math.min(4, os.cpus().length >> 2));
await Promise.all(Array.from({ length: crew }, async () => { while (queue.length) { const name = queue.shift(); try { console.log(await make(name)); } catch (e) { process.exitCode = 1; console.error(`${name} FAILED\n${e.message}`); } } }));
