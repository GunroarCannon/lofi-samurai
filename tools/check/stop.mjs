// Stops every process of the browser with this profile. Chrome may hand itself over to a new process at the start, so the number of the one we started is no use.
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { basename } from 'node:path';

export function stop(profile) {
  const name = basename(profile); if (!/^lofi-shot-\w+$/.test(name)) throw new Error(`not one of our profiles: ${name}`);
  // the process that draws can take a moment longer than the rest to go: ask again
  for (let i = 0; i < 4; i++) {
    if (process.platform === 'win32') spawnSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='chrome.exe' or Name='msedge.exe'" | Where-Object { $_.CommandLine -match '${name}' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: 'ignore' });
    else spawnSync('pkill', ['-9', '-f', name], { stdio: 'ignore' });
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }); return; } catch { /* still held */ }
  }
  console.log('profile left at', profile);
}
