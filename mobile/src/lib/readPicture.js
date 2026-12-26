// The words in a picture, read on the phone by modules/text-reader.
import { requireOptionalNativeModule } from 'expo';

const Reader = requireOptionalNativeModule('TextReader');

// [{ text, bbox: { x0, y0, x1, y1 } }], the shape the web's table reader expects.
export async function readPicture(uri) {
  if (!Reader) throw new Error('Reading pictures works in the installed app. You can paste the text instead.');
  const words = await Reader.read(uri);
  return words.map(({ text, ...bbox }) => ({ text, bbox }));
}
