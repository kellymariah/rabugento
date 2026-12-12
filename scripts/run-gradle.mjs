import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const isWindows = process.platform === 'win32';
const gradleCmd = isWindows ? 'gradlew.bat' : './gradlew';
const args = process.argv.slice(2);
const androidDir = resolve(process.cwd(), 'android');

const result = spawnSync(gradleCmd, args, {
  cwd: androidDir,
  stdio: 'inherit',
  shell: isWindows,
});

process.exit(result.status ?? 1);
