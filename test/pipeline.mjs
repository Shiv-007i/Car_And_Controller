// Tester and judge. The tester runs every test, tries to cheat on every map and lets computers race with all obstacles.
// The judge (Gemini, through the gemini-team skill) reads the code that changed, knowing what the tester saw. Both write into one report.
//   node test/pipeline.mjs [since] [--no-judge]     since: what to compare with, origin/main by default. The report: .gemini-team/report.md
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2), since = args.find((a) => !a.startsWith('-')) ?? 'origin/main', DIR = '.gemini-team', REPORT = path.join(DIR, 'report.md');
const run = (cmd, list) => new Promise((done) => { let out = ''; const p = spawn(cmd, list); p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => done({ code, out })); });
fs.mkdirSync(DIR, { recursive: true });

const tests = fs.readdirSync('test').filter((f) => f.endsWith('.test.mjs')).map((f) => `test/${f}`);
const [unit, cheat, race] = await Promise.all([run(process.execPath, ['--test', ...tests]), run(process.execPath, ['test/cheat.mjs']), run(process.execPath, ['test/full-race.mjs'])]);
const found = [
  ...unit.out.split('\n').filter((l) => /^✖ (?!failing)/.test(l)),
  ...cheat.out.split('\n').filter((l) => /honest.*(back \d|stuck \d)/.test(l) || Number(/(\d+)% as far/.exec(l)?.[1]) > 97), // leaving the road must never pay
  ...race.out.split('\n').filter((l) => { const m = /home (\d+)\/(\d+)/.exec(l); return m && (m[1] !== m[2] || /STUCK|: [5-9]\b|: \d\d/.test(l.split('|')[0])); }),
  ...[cheat, race].filter((r) => r.code).map((r) => `crashed: ${r.out.slice(-600)}`)];
const tester = [...new Set(found)].map((l) => `- ${l.trim()}`).join('\n') || 'Nothing found.';
console.log(`TESTER\n${tester}`);

let judge = 'Not asked.';
const changed = spawnSync('git', ['diff', '--name-only', since, '--', 'src', 'kit', 'net', 'server'], { encoding: 'utf8' }).stdout.split('\n').filter((f) => /\.m?js$/.test(f) && !/props\//.test(f) && fs.existsSync(f));
if (!args.includes('--no-judge') && changed.length) {
  fs.writeFileSync(path.join(DIR, 'judge-code.txt'), `WHAT THE TESTER SAW\n${tester}\n\nWHAT CHANGED\n${spawnSync('git', ['diff', since, '--', ...changed], { encoding: 'utf8', maxBuffer: 1e8 }).stdout}\n\n${changed.map((f) => `===== ${f}\n${fs.readFileSync(f, 'utf8')}`).join('\n\n')}`);
  const prompt = `You are the judge of a browser racing game (phone is the wheel; up to 8 laptops in a room; 120 steps a second). Read the file ${DIR}/judge-code.txt completely: what the tester saw, what changed, and the whole changed files. Open nothing else, run no commands, start no subagents. Explain the cause of everything the tester saw, then look for real bugs in what changed. At most 8 findings, most serious first, each with: file and function, the exact sequence of events, the wrong result, the line that causes it, and the smallest fix as code. No style remarks. Leave out what you are not sure about; "no bugs found" is a good answer.`;
  fs.writeFileSync(path.join(DIR, 'judge.json'), JSON.stringify({ tasks: [{ id: 'judge', mode: 'read', model: 'gemini-4-hydrogen-high', timeoutMinutes: 14, prompt }] }));
  const { out } = await run(process.execPath, [path.join(os.homedir(), '.claude/skills/gemini-team/gemini-team.mjs'), 'run', path.join(DIR, 'judge.json')]), file = /Full answer: (.*judge\.txt)/.exec(out)?.[1]; // the short answer is cut off, the file is not
  judge = file ? fs.readFileSync(file.trim(), 'utf8') : out;
}
fs.writeFileSync(REPORT, `# Tester\n${tester}\n\n# Judge (${changed.length} changed files since ${since})\n${judge.replace(/\]\(file:[^)]*\)/g, ']')}\n`);
console.log(`\nJUDGE\n${judge.slice(0, 700)}\n\n${REPORT}`);
process.exitCode = found.length ? 1 : 0;
