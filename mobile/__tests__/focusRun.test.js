import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, post } from '@/lib/api';
import * as F from '@/lib/focusRun';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/lib/api', () => ({ api: jest.fn(async () => []), post: jest.fn(async () => ({})) }));
jest.mock('@/lib/data', () => ({ refresh: jest.fn() }));
jest.mock('@/lib/notifications', () => ({ setFocusEnd: jest.fn(), clearFocusEnd: jest.fn() }));

const T = 1_800_000_000_000;

test('the clock follows real time, and a pause stops it', () => {
  const run = F.newRun('Maths', 25, T);
  expect(F.leftOf(run, T + 60000)).toBe(24 * 60);
  const p = F.paused(run, T + 60000);
  expect(F.leftOf(p, T + 9e6)).toBe(24 * 60);
  expect(F.isOver(p, T + 9e9)).toBe(false);
  const r = F.resumed(p, T + 9e6);
  expect(F.leftOf(r, T + 9e6 + 60000)).toBe(23 * 60);
  expect(F.isOver(r, T + 9e6 + 24 * 60000)).toBe(true);
});

test('a run that ended while the app was closed is saved whole, with the time it really ended', () => {
  const s = F.toSession(F.newRun('Maths', 25, T), T + 8 * 3600000);
  expect(s).toMatchObject({ activityName: 'Maths', durationSetSeconds: 1500, actualDoneSeconds: 1500, status: 'Completed', remainingSeconds: 0 });
  expect(new Date(s.endTime).getTime()).toBe(T + 1500000);
});

test('stopping early saves only the time done', () => {
  expect(F.toSession(F.newRun('Maths', 25, T), T + 300000)).toMatchObject({ actualDoneSeconds: 300, status: 'Stopped Early' });
});

test('clock text', () => {
  expect([F.clockText(1500), F.clockText(5), F.clockText(3661), F.clockText(-3)]).toEqual(['25:00', '00:05', '1:01:01', '00:00']);
});

test('a session that could not be sent is kept, sent later, and never saved twice', async () => {
  const at = jest.spyOn(Date, 'now');
  at.mockReturnValue(T);
  F.startFocus('Maths', 25);
  at.mockReturnValue(T + 600000);
  const session = F.finishFocus();
  expect(session.actualDoneSeconds).toBe(600);
  post.mockRejectedValueOnce(new Error('offline'));
  await expect(F.sendFocus()).rejects.toThrow('offline');
  expect(await AsyncStorage.getItem('focusflow:focusRun')).toContain('Maths');
  // The first try did reach the server, only its answer was lost.
  api.mockResolvedValueOnce([{ startTime: session.startTime }]);
  await F.sendFocus();
  expect(post).toHaveBeenCalledTimes(1);
  expect(await AsyncStorage.getItem('focusflow:focusRun')).toBeNull();
  at.mockRestore();
});

test('a session held after the sign-in ended comes back only to the same person', async () => {
  const at = jest.spyOn(Date, 'now');
  const hold = async () => { at.mockReturnValue(T); F.startFocus('Maths', 25); at.mockReturnValue(T + 600000); await F.holdFocus('sara@uni.edu'); };
  post.mockClear();
  await hold();
  await F.claimFocus('someone@uni.edu');
  await F.sendFocus();
  expect(post).not.toHaveBeenCalled();
  await hold();
  await F.claimFocus('sara@uni.edu');
  await F.sendFocus();
  expect(post).toHaveBeenCalledTimes(1);
  at.mockRestore();
});

test('signing out sends what is left, and stays when the server cannot be reached', async () => {
  const at = jest.spyOn(Date, 'now');
  at.mockReturnValue(T);
  F.startFocus('Maths', 25);
  at.mockReturnValue(T + 600000);
  post.mockRejectedValueOnce(Object.assign(new Error('No internet'), { kind: 'offline' }));
  await expect(F.sendAllFocus()).rejects.toThrow('No internet');
  await F.sendAllFocus();
  expect(await AsyncStorage.getItem('focusflow:focusRun')).toBeNull();
  at.mockRestore();
});
