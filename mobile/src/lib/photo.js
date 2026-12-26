// A photo for the profile picture, made small the same way the web app does it (a 256 px square).
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// 'data:image/jpeg;base64,...', or null when the person changed their mind.
export async function pickAvatar() {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  const uri = picked.canceled ? null : picked.assets?.[0]?.uri;
  if (!uri) return null;
  const image = await ImageManipulator.manipulate(uri).resize({ width: 256, height: 256 }).renderAsync();
  const { base64 } = await image.saveAsync({ base64: true, compress: 0.85, format: SaveFormat.JPEG });
  return `data:image/jpeg;base64,${base64}`;
}
