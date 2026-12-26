// This phone's own storage: the look, saved copies for offline, the "signed in" marker.
// Never the login itself: that is an HttpOnly cookie Android keeps, out of reach of this code.
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'focusflow:';

export async function readJson(key) {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw == null ? null : JSON.parse(raw);
  } catch { return null; }
}

export async function writeJson(key, value) {
  try { await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage full: the app still works, it just forgets */ }
}

export async function remove(key) {
  try { await AsyncStorage.removeItem(PREFIX + key); } catch { /* nothing to clear */ }
}

// Everything saved for this account (the look stays: it belongs to the phone).
export async function removeWhere(prefix) {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX + prefix));
    if (keys.length) await AsyncStorage.multiRemove(keys);
  } catch { /* nothing to clear */ }
}
