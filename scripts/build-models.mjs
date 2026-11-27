import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SCRIPTS_DIR = path.join(ROOT, 'blender_scripts');
const OUT_DIR = path.join(ROOT, 'public', 'models');

function findBlenderExecutable() {
  if (process.env.BLENDER_PATH && fs.existsSync(process.env.BLENDER_PATH)) {
    return process.env.BLENDER_PATH;
  }

  // 1. Check PATH
  const whichCmd = process.platform === 'win32' ? 'where.exe' : 'which';
  const whichRes = spawnSync(whichCmd, ['blender'], { encoding: 'utf8' });
  if (whichRes.status === 0 && whichRes.stdout.trim()) {
    const first = whichRes.stdout.trim().split(/\r?\n/)[0];
    if (fs.existsSync(first)) return first;
  }

  // 2. Check common Windows installation locations
  if (process.platform === 'win32') {
    const roots = [
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Blender Foundation'),
      path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Steam', 'steamapps', 'common', 'Blender'),
      'D:\\SteamLibrary\\steamapps\\common\\Blender',
      path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Blender Foundation'),
      path.join(process.env.USERPROFILE || '', 'scoop', 'apps', 'blender', 'current'),
      'D:\\Felipe',
      'D:\\Felipe\\Blender',
      'C:\\Blender',
      'D:\\Blender',
    ];

    const found = [];
    for (const dir of roots) {
      if (!dir || !fs.existsSync(dir)) continue;
      const direct = path.join(dir, 'blender.exe');
      if (fs.existsSync(direct)) {
        found.push(direct);
        continue;
      }
      // Search one level deep (e.g. Blender Foundation\Blender 4.3\blender.exe)
      try {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          const candidate = path.join(dir, entry.name, 'blender.exe');
          if (fs.existsSync(candidate)) found.push(candidate);
        }
      } catch {
        // Ignore unreadable directories
      }
    }

    if (found.length > 0) {
      // Pick latest version folder alphabetically descending
      found.sort().reverse();
      return found[0];
    }
  }

  return null;
}

function collectScripts(dir, base = dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__pycache__') continue;
      results.push(...collectScripts(full, base));
    } else if (entry.isFile() && entry.name.endsWith('.py')) {
      const rel = path.relative(base, full);
      if (rel === 'utils.py' || entry.name.startsWith('_')) continue;
      results.push({ full, rel });
    }
  }
  return results;
}

const blenderBin = findBlenderExecutable();
if (!blenderBin) {
  console.error(
    '[build:models] Blender não encontrado.\n' +
      'Instale o Blender (ex.: `winget install BlenderFoundation.Blender`) ou defina BLENDER_PATH com o caminho do blender.exe.'
  );
  process.exit(1);
}

const filterArgs = process.argv.slice(2);
let scripts = collectScripts(SCRIPTS_DIR);

if (filterArgs.length > 0) {
  const normalized = filterArgs.map((a) => a.replace(/\\/g, '/').replace(/^blender_scripts\//, ''));
  scripts = scripts.filter(({ rel }) => {
    const relUnix = rel.replace(/\\/g, '/');
    return normalized.some((f) => relUnix === f || relUnix.includes(f));
  });
}

if (scripts.length === 0) {
  console.log('[build:models] Nenhum script Blender encontrado para executar.');
  process.exit(0);
}

console.log(`[build:models] Usando Blender: ${blenderBin}`);

for (const { full, rel } of scripts) {
  const outRel = rel.replace(/\.py$/i, '.glb');
  const outPath = path.join(OUT_DIR, outRel);
  console.log(`[build:models] Gerando ${outRel} a partir de blender_scripts/${rel}...`);
  execFileSync(
    blenderBin,
    ['--background', '--factory-startup', '--python-exit-code', '1', '--python', full, '--', '--out', outPath],
    { stdio: 'inherit' }
  );
}

console.log(`[build:models] Concluído (${scripts.length} modelo(s)).`);

