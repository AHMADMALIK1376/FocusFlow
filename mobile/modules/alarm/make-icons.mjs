// Turns the lucide icons on the alarm screen into Android drawables. Run it in this folder after adding a name: node make-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const NAMES = ['bell', 'clock', 'school', 'book-open', 'award', 'repeat', 'graduation-cap', 'square-kanban', 'calendar-days'];
const round = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const path = ([tag, a]) => {
  if (tag === 'path') return a.d;
  if (tag === 'circle') return `M${a.cx - a.r} ${a.cy}a${a.r} ${a.r} 0 1 0 ${2 * a.r} 0a${a.r} ${a.r} 0 1 0 ${-2 * a.r} 0z`;
  if (tag === 'rect') return round(+a.x, +a.y, +a.width, +a.height, +(a.rx || 0));
  throw new Error(`No rule for <${tag}>`);
};
for (const name of NAMES) {
  // Only the shapes: the rest of the file needs React Native.
  const file = readFileSync(new URL(`../../node_modules/lucide-react-native/dist/esm/icons/${name}.mjs`, import.meta.url), 'utf8');
  const nodes = Function(`return ${file.match(/node: (\[[\s\S]*?\n {2}\])/)[1]}`)();
  const paths = nodes.map((n) => `  <path android:pathData="${path(n)}" android:strokeColor="#000" android:strokeWidth="2" android:strokeLineCap="round" android:strokeLineJoin="round" />`);
  writeFileSync(new URL(`android/src/main/res/drawable/alarm_${name.replaceAll('-', '_')}.xml`, import.meta.url),
    `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">\n${paths.join('\n')}\n</vector>\n`);
}
