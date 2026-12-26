// Looks for new work on the LMS while the app is closed, so its alarm can ring. Android runs this about every
// 15 minutes, less often when it saves battery, and only with internet. Imported by index.js: Android may start only this.
import { Platform } from 'react-native';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { newsOn, ringNews } from './alarms';
import { api, post } from './api';

const TASK = 'new-lms-work';
const ON = Platform.OS === 'android';

export async function lookForNews() {
  if (!(await newsOn())) return;
  await post('/lms/sync').catch(() => {}); // the server asks the LMS when it has not lately
  await ringNews(await api('/lms/new'));
}

if (ON) {
  TaskManager.defineTask(TASK, async () => {
    try { await lookForNews(); return BackgroundTask.BackgroundTaskResult.Success; } catch { return BackgroundTask.BackgroundTaskResult.Failed; }
  });
}

// Follows the switch: call it after a change and when the app opens. `on` false stops it, also with the switch on.
export async function watchLms(on = true) {
  if (!ON) return;
  try {
    const want = on && await newsOn();
    if (want === await TaskManager.isTaskRegisteredAsync(TASK)) return;
    await (want ? BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 }) : BackgroundTask.unregisterTaskAsync(TASK));
  } catch { /* the phone does not allow it: new work rings when the app is opened */ }
}
