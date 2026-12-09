import fs from 'fs';
import path from 'path';

// A colour written as rgb(var(--name)) in a class or style only shows if --name is a real token:
// an unknown variable makes the whole value invalid and nothing is drawn (the Deep Flow play button's
// keyboard ring once used --focus-ring, which does not exist; the token is --ring).
const SRC = path.join(__dirname, '..');
const tokens = fs.readFileSync(path.join(SRC, 'design/tokens.css'), 'utf8');
const defined = new Set([...tokens.matchAll(/--([a-z0-9-]+)\s*:/g)].map((m) => m[1]));

const FILES = [
  'components/dashboard/DialTimer.js',
  'Pages/FocusModePage.js',
  'components/dashboard/folder/Folder.js',
  'components/dashboard/folder/MascotFolder.js',
  'components/subjects/AttendancePanel.js',
];

it.each(FILES)('%s only uses colour variables that are defined tokens', (file) => {
  const src = fs.readFileSync(path.join(SRC, file), 'utf8');
  const used = [...src.matchAll(/rgb\(var\(--([a-z0-9-]+)\)/g)].map((m) => m[1]);
  expect(used.length).toBeGreaterThan(0);
  expect(used.filter((v) => !defined.has(v))).toEqual([]);
});

it('the play button keeps a visible keyboard ring in the ring token', () => {
  const src = fs.readFileSync(path.join(SRC, 'components/dashboard/DialTimer.js'), 'utf8');
  expect(src).toContain('[&:focus-visible>circle:first-child]:stroke-[rgb(var(--ring))]');
});
