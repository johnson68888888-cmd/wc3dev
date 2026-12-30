// Fetch the release build of the installed Godot into its template folder and print its path. The archive holds every
// platform, so only the one entry is read: node native/bastion/tools/template.mjs [godot_console.exe]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ENTRY = 'templates/windows_release_x86_64.exe';

async function part(url, from, to) {
  const answer = await fetch(url, { headers: { Range: `bytes=${from}-${to}` } });
  if (answer.status !== 206) throw Error('No partial download of ' + url + ': ' + answer.status);
  const size = Number(answer.headers.get('content-range').split('/')[1]);
  return { bytes: Buffer.from(await answer.arrayBuffer()), size };
}

async function entry(url, name) {
  const { size } = await part(url, 0, 0);
  const tail = (await part(url, size - 70000, size - 1)).bytes;
  const end = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  const first = tail.readUInt32LE(end + 16);
  const list = (await part(url, first, first + tail.readUInt32LE(end + 12) - 1)).bytes;
  for (let p = 0; p < list.length; ) {
    const [long, extra, note] = [28, 30, 32].map((at) => list.readUInt16LE(p + at));
    if (list.toString('utf8', p + 46, p + 46 + long) === name) {
      const [crc, packed, whole, at] = [16, 20, 24, 42].map((k) => list.readUInt32LE(p + k));
      const local = (await part(url, at, at + 29)).bytes;
      const start = at + 30 + local.readUInt16LE(26) + local.readUInt16LE(28);
      const raw = (await part(url, start, start + packed - 1)).bytes;
      const data = list.readUInt16LE(p + 10) ? zlib.inflateRawSync(raw) : raw;
      if (data.length !== whole || zlib.crc32(data) !== crc) throw Error('Damaged download of ' + name);
      return data;
    }
    p += 46 + long + extra + note;
  }
  throw Error(name + ' is not in ' + url);
}

const engine = process.argv[2] ?? 'godot_console.exe';
// 4.7.2.stable.official.0123abc
const [, number, channel] = execFileSync(engine, ['--version'], { encoding: 'utf8' }).match(/^([\d.]+)\.([a-z]+\d*)\./);
const folder = path.join(process.env.APPDATA, 'Godot/export_templates', `${number}.${channel}`);
const file = path.join(folder, path.basename(ENTRY));
if (!fs.existsSync(file)) {
  const site = 'https://github.com/godotengine/godot-builds/releases/download';
  const data = await entry(`${site}/${number}-${channel}/Godot_v${number}-${channel}_export_templates.tpz`, ENTRY);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(file, data);
}
console.log(file);
