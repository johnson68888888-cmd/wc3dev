// Time a start of the packaged game from the double click, off the desktop. `--cold` empties the file cache first.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { quiet } from './gpu_session.mjs';

// Drops every cached page that no program is using, which is what a restart leaves behind. Needs an administrator.
const purge = `
Add-Type -TypeDefinition @'
using System;using System.Runtime.InteropServices;
public static class Cache{
[DllImport("ntdll.dll")]static extern int NtSetSystemInformation(int c,ref int v,int n);
[DllImport("advapi32.dll")]static extern bool OpenProcessToken(IntPtr p,int a,out IntPtr t);
[DllImport("advapi32.dll")]static extern bool LookupPrivilegeValue(string s,string n,out long l);
[StructLayout(LayoutKind.Sequential,Pack=1)]struct P{public int n;public long l;public int a;}
[DllImport("advapi32.dll")]static extern bool AdjustTokenPrivileges(IntPtr t,bool d,ref P p,int n,IntPtr o,IntPtr r);
public static int Empty(){IntPtr t;OpenProcessToken((IntPtr)(-1),0x28,out t);P p=new P{n=1,a=2};
LookupPrivilegeValue(null,"SeProfileSingleProcessPrivilege",out p.l);
AdjustTokenPrivileges(t,false,ref p,0,IntPtr.Zero,IntPtr.Zero);int v=4;return NtSetSystemInformation(80,ref v,4);}}
'@
exit [Math]::Abs([Cache]::Empty())`;

export function emptyCache() {
  execFileSync('powershell', ['-NoProfile', '-Command', purge], { windowsHide: true, stdio: 'inherit' });
}

// The share of all cores that other programs use over the next second.
async function load() {
  const read = () => os.cpus().map(({ times }) => [times.idle, Object.values(times).reduce((a, b) => a + b, 0)]);
  const before = read();
  await delay(1000);
  const cores = read().map(([idle, all], i) => 1 - (idle - before[i][0]) / Math.max(1, all - before[i][1]));
  return cores.reduce((a, b) => a + b, 0) / cores.length;
}

// Tests and builds of other sessions double these times. Wait for them to end.
const BUSY = 0.15;
export async function calm(minutes = 9) {
  const until = Date.now() + minutes * 60000;
  let told = false;
  while ((await load()) > BUSY) {
    if (Date.now() > until) throw Error('The computer stayed busy, no measurement');
    if (!told) console.log('Waiting for other programs to finish');
    told = true;
    await delay(2000);
  }
}

async function once(game, folder, steps, cold) {
  const log = path.join(folder, 'godot.log');
  await calm();
  if (cold) emptyCache();
  let started = 0;
  const args = ['--log-file', log, '--', 'qa', folder, 'boot', ...steps];
  const status = await quiet(game, args, {
    timeout: 180000,
    stdio: 'ignore',
    begin: () => {
      started = Date.now();
    },
  });
  const file = path.join(folder, 'boot.json');
  const text = fs.readFileSync(log, 'utf8');
  const problems = text.split(/\r?\n/).filter((l) => /^(SCRIPT ERROR|SHADER ERROR|FAIL |ERROR:)/.test(l));
  if (!fs.existsSync(file)) throw Error('Exit ' + status + ', see ' + log + '\n' + problems.slice(0, 5).join('\n'));
  const row = JSON.parse(fs.readFileSync(file, 'utf8'));
  row.menuMs = Math.round(row.menuUnix * 1000 - started);
  row.problems = problems;
  row.disturbed = (await load()) > BUSY;
  return row;
}

const median = (list) => list.toSorted((a, b) => a - b)[list.length >> 1];
const seconds = (ms) => (ms / 1000).toFixed(2);
const shown = (list) => list.map(seconds).join(' ') + '  median ' + seconds(median(list));

async function run() {
  const args = process.argv.slice(2);
  const cold = args.includes('--cold');
  const times = Number(args.find((a) => a.startsWith('--times='))?.slice(8) ?? 3);
  const [game, ...steps] = args.filter((a) => !a.startsWith('--'));
  if (!game) throw Error('Usage: boot.mjs <game.exe> [--cold] [--times=3] [idle=4 start back]');
  const root = path.resolve('shots/boot');
  fs.mkdirSync(root, { recursive: true });
  const rows = [];
  for (let i = 0; i < times; i++) {
    const folder = fs.mkdtempSync(path.join(root, 'run-'));
    const row = await once(path.resolve(game), folder, steps, cold);
    rows.push(row);
    const { idle, start, play } = row;
    console.log(folder, 'menu', row.menuMs, 'ms', row.disturbed ? 'DISTURBED' : '');
    console.log(JSON.stringify({ idle, start, play }));
    for (const line of row.problems) console.log('  ', line);
  }
  console.log(cold ? 'Emptied file cache' : 'Warm file cache');
  console.log('Click to menu, s   ', shown(rows.map((r) => r.menuMs)));
  for (const n of (rows[0].start ?? []).keys())
    console.log('Start ' + (n + 1) + ' to battle, s', shown(rows.map((r) => r.start[n].ms)));
  if (rows.some((r) => r.failures || r.problems.length)) process.exitCode = 1;
}

if (import.meta.main) await run();
