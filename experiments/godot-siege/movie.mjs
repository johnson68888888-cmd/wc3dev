// Assemble the side-by-side movie using only separately captured, step-synchronised GPU frames.
import { execFileSync } from 'node:child_process';
import { copyFileSync, writeFileSync } from 'node:fs';

const root = 'shots/duel/';
const opts = { cwd: root, windowsHide: true };
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], opts);
copyFileSync('C:/Windows/Fonts/msyhbd.ttc', `${root}title.ttc`);
const views = [
  '全景    ·    10,000 僵尸    /    4,000 士兵    /    五大灾厄',
  '战线    ·    五大灾厄同步起手',
  '垂骨帝君    ·    十指拔城',
  '裂冕渊母    ·    五瓣葬狱',
  '白夜遗后    ·    白夜终宴',
  '堕落神皇    ·    天穹断层',
  '失控神躯    ·    三声心跳',
];
const title = (s, x, y, n, c = 'eeeeec') =>
  `drawtext=fontfile=title.ttc:text='${s}':x=${x}:y=${y}:fontsize=${n}:fontcolor=0x${c}`;
const list = [];
for (const [view, name] of views.entries()) {
  const start = view < 2 ? 0 : 16;
  const count = view < 2 ? 120 : 64;
  const speed = view ? 10 : 20;
  const input = (prefix) => [
    '-framerate',
    String(speed),
    '-start_number',
    String(start),
    '-i',
    `${prefix + view}/%03d.jpg`,
  ];
  const label = view === 0 ? '1 ×   常速' : '0.5 ×   慢放';
  const filter = [
    '[0:v]scale=1278:720:flags=lanczos,setsar=1[l];' +
      '[1:v]scale=1278:720:flags=lanczos,setsar=1[r];[l]pad=1282:720:0:0:0x101516[b];[b][r]hstack',
    'pad=2560:880:0:80:0x101516',
    'drawbox=x=36:y=25:w=6:h=31:color=0xf2c085:t=fill',
    'drawbox=x=1316:y=25:w=6:h=31:color=0x74dac6:t=fill',
    title('现版    /    WebGPU', 62, 23, 34, 'ffdaab'),
    title('Godot    /    Vulkan Forward+    /    增强特效', 1342, 23, 34, '9ce3d5'),
    title(name, 36, 823, 32),
    title(`尸潮孤城     /     五灾同击     ·     ${label}`, 'w-text_w-40', 825, 28, 'b3bdbb'),
    'format=yuv420p',
    'fps=20',
  ].join(',');
  const file = `part-${view}.mp4`;
  console.log(name);
  ff([
    ...input('web'),
    ...input('godot'),
    '-filter_complex',
    filter,
    '-frames:v',
    String((count * 20) / speed),
    '-c:v',
    'libx264',
    '-crf',
    '15',
    '-threads',
    '6',
    '-preset',
    'fast',
    '-an',
    file,
  ]);
  list.push(`file '${file}'`);
}
writeFileSync(`${root}list.txt`, list.join('\n'));
ff(['-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', '-movflags', '+faststart', '五灾同击.mp4']);
