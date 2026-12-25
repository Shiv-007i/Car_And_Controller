// Takes the finished trees, grass and buildings of the 3D Engine into the game: node 3d/nature.mjs
// Trunks with far more corners than anybody sees are made simpler on the way. Licences: docs/licences.md of the engine; all of these are own work, CC0 or MIT.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ENGINE = process.env.ENGINE3D ?? 'C:/CLaude_Project/3D_character_generator', out = path.join(HERE, '..', 'public', 'models', 'nature');
const from = createRequire(path.join(ENGINE, 'package.json')), load = (n) => import(pathToFileURL(from.resolve(n)));
const [{ NodeIO }, { ALL_EXTENSIONS }, { weld, simplifyPrimitive }, { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier }] = await Promise.all(['@gltf-transform/core', '@gltf-transform/extensions', '@gltf-transform/functions', 'meshoptimizer'].map(load));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), MOST = { trunk: 2600, trunk_simple: 700 };

fs.mkdirSync(out, { recursive: true });
for (const name of ['sakura_pink', 'sakura_white', 'maple_red', 'ginkgo_gold', 'pine_black', 'meadow', 'shrine_01', 'torii_01', 'lantern_01', 'house_01']) for (const file of [`${name}.glb`, `${name}.far.glb`]) {
  const source = path.join(ENGINE, '3d', 'out', name, file);
  if (!fs.existsSync(source)) { if (file.includes('.far') && name === 'meadow') continue; throw new Error(`${source} is missing. Build it with the engine first`); }
  const doc = await io.read(source), changed = [];
  await doc.transform(weld());
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    const now = p.getIndices().getCount() / 3, most = MOST[mesh.getName()] ?? Infinity;
    if (now > most * 1.2) { simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: most / now, error: 0.05 }); changed.push(`${mesh.getName()} ${now} -> ${p.getIndices().getCount() / 3}`); }
  }
  if (changed.length) await io.write(path.join(out, file), doc); else fs.copyFileSync(source, path.join(out, file));
  console.log(file.padEnd(22), `${(fs.statSync(path.join(out, file)).size / 1024) | 0} KB`, changed.join(', '));
}
