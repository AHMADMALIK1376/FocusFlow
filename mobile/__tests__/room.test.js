import React from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { PermissionsAndroid } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import * as R from '@/lib/room';
import { useRoom } from '@/roomTest/useRoom';
import { addSignal, report } from '@/roomTest/log';
import RoomTestApp from '@/roomTest/App';

jest.mock('expo', () => {
  const names = ['addListener', 'status', 'heard', 'close', 'look', 'open', 'startSignal', 'receive', 'newRoomId', 'newCode', 'setPlace', 'want'];
  const room = Object.fromEntries(names.map((n) => [n, jest.fn()]));
  return { ...jest.requireActual('expo'), requireOptionalNativeModule: (name) => (name === 'Room' ? room : null) };
});
jest.mock('@/ui/Icon', () => () => null);
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: () => {} }));
jest.mock('expo-splash-screen', () => ({ hideAsync: async () => {} }));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const mockRoom = requireOptionalNativeModule('Room');
const counter = (n = 0) => () => String((n += 1)).padStart(6, '0');

test('the code on the screen and the one before it work, an older one does not', () => {
  const make = counter();
  let codes = R.firstCode(make);
  expect(R.knock(codes, 0, '000001')).toBe('in');
  expect(R.knock(codes, 0, null)).toBe('wrong'); // there is no code before the first one
  codes = R.nextCode(codes, make);
  expect(R.knock(codes, 0, '000001')).toBe('in');
  expect(R.knock(codes, 0, '000002')).toBe('in');
  codes = R.nextCode(codes, make);
  expect(R.knock(codes, 0, '000001')).toBe('wrong');
});

test('five wrong codes lock the door, also for the right code', () => {
  const codes = R.firstCode(counter());
  expect(R.knock(codes, 3, '999999')).toBe('wrong');
  expect(R.knock(codes, 4, '999999')).toBe('locked');
  expect(R.knock(codes, 5, '000001')).toBe('locked');
});

test('a typed code keeps only its six digits', () => {
  expect(R.cleanCode('123 456')).toBe('123456');
  expect(R.cleanCode('12a3-45678')).toBe('123456');
  expect(R.cleanCode(null)).toBe('');
});

test('a message that makes no sense is ignored', () => {
  expect(R.readMessage('{"t":"join"}')).toEqual({ t: 'join' });
  ['', 'hello', '5', 'null', '[]', '{"t":3}'].forEach((m) => expect(R.readMessage(m)).toBeNull());
});

test('each Android version is asked only for what it knows', () => {
  const short = (api) => R.permissionsFor(api).map((p) => p.replace('android.permission.', ''));
  expect(short(28)).toEqual(['ACCESS_COARSE_LOCATION']);
  expect(short(30)).toEqual(['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']);
  expect(short(31)).toEqual(['BLUETOOTH_SCAN', 'BLUETOOTH_ADVERTISE', 'BLUETOOTH_CONNECT', 'ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']);
  expect(short(36)).toEqual(['BLUETOOTH_SCAN', 'BLUETOOTH_ADVERTISE', 'BLUETOOTH_CONNECT', 'NEARBY_WIFI_DEVICES', 'POST_NOTIFICATIONS']);
  expect([30, 31].map(R.canReceiveClosed)).toEqual([false, true]);
});

test('the signal and the connection of one room become one line', () => {
  let rooms = R.mergeRoom([], { id: 'a', name: 'Muhamma', strength: -60 });
  rooms = R.mergeRoom(rooms, { id: 'a', name: 'Muhammad Ali', endpoint: 'E1' });
  rooms = R.mergeRoom(rooms, { id: 'a', name: 'Muhamma', strength: -70 });
  expect(rooms).toEqual([{ id: 'a', name: 'Muhammad Ali', strength: -70, endpoint: 'E1' }]);
  const two = R.mergeRoom(rooms, { id: 'a', name: 'Muhammad Ali', endpoint: 'FAKE' });
  expect(two.map((r) => r.endpoint)).toEqual(['E1', 'FAKE']);
  expect(R.mergeRoom(rooms, { lost: 'E1' })[0].endpoint).toBeNull();
});

test('speed is in MB a second', () => {
  expect(R.megabytesPerSecond(5 * 1048576, 2000)).toBe(2.5);
  expect(R.megabytesPerSecond(5, 0)).toBe(0);
});

test('the copied results say where and when', () => {
  const at = new Date(2026, 0, 1, 9, 5, 3).getTime();
  const text = report({ phone: 'Test, Android 14', status: { bluetooth: true, wifi: false, canSignal: true, google: true }, lines: [{ at, place: 'Corridor', text: 'Joined' }], heard: { a: { name: 'Omar', first: at, places: { Corridor: { first: at, last: at + 1000, times: 2, strongest: -61 } } } }, signals: addSignal(addSignal({}, 'Next room', 'Omar', -70), 'Next room', 'Omar', -80) });
  expect(text).toContain('Bluetooth on, Wi-Fi off');
  expect(text).toContain('09:05:03 [Corridor] Joined');
  expect(text).toContain('[Corridor] Omar: 09:05:03 to 09:05:04, heard 2 times, strongest -61 dBm');
  expect(text).toContain('[Next room, Omar] heard 2 times, average -75, strongest -70, weakest -80 dBm');
});

// Two phones with a pretend air between them: what one says, the other hears.
async function phone() {
  const on = {};
  const Room = {
    addListener: (name, f) => { on[name] = f; return { remove: () => {} }; },
    newRoomId: () => 'aabbccdd', newCode: counter(),
    open: jest.fn(async () => {}), startSignal: jest.fn(async () => 0), look: jest.fn(async () => {}), stopLooking: jest.fn(async () => {}),
    close: jest.fn(async () => {}), join: jest.fn(async () => {}), sendTestFile: jest.fn(async () => {}), want: jest.fn(async () => {}), say: jest.fn(async () => {}),
  };
  const p = { Room, on, log: [] };
  const log = (l) => p.log.push(l);
  const signal = () => {};
  const { result } = await renderHook(() => useRoom(Room, log, signal));
  Object.defineProperty(p, 'now', { get: () => result.current });
  return p;
}

async function connected() {
  const a = await phone(); const b = await phone();
  a.Room.say.mockImplementation(async (_, text) => b.on.onText({ endpoint: 'A', text }));
  b.Room.say.mockImplementation(async (_, text) => a.on.onText({ endpoint: 'B', text }));
  await act(async () => a.now.share('Omar', 'Quiz on Monday'));
  await act(async () => b.now.look());
  await act(async () => b.on.onRoom({ id: 'aabbccdd', name: 'Omar', endpoint: 'A' }));
  await act(async () => b.now.accept(b.now.rooms[0], 'Sara'));
  await act(async () => { a.on.onPeer({ endpoint: 'B', state: 'here' }); b.on.onPeer({ endpoint: 'A', state: 'here' }); });
  return { a, b };
}

describe('two phones', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('the right code brings the text, and only then a file', async () => {
    const { a, b } = await connected();
    await act(async () => b.now.get(5));
    expect(a.Room.sendTestFile).not.toHaveBeenCalled();
    await act(async () => b.now.enter('999999', 'Sara'));
    expect(b.now.link).toMatchObject({ state: 'wrong' });
    expect(b.now.link.text).toBeUndefined();
    await act(async () => b.now.enter(a.now.open.code, 'Sara'));
    expect(b.now.link).toMatchObject({ state: 'in', text: 'Quiz on Monday', files: [1, 5, 50] });
    expect(a.now.people).toEqual(['Sara']);
    await act(async () => b.now.get(5));
    expect(a.Room.sendTestFile).toHaveBeenCalledWith('B', 5);
    a.Room.sendTestFile.mockClear();
    await act(async () => b.now.get(4000)); // not one of the files on offer
    expect(a.Room.sendTestFile).not.toHaveBeenCalled();
  });

  test('a name that is not text does no harm', async () => {
    const { a } = await connected();
    await act(async () => a.on.onText({ endpoint: 'B', text: JSON.stringify({ t: 'join', code: a.now.open.code, name: { toString: 1 } }) }));
    expect(a.now.people).toEqual(['Someone']);
  });

  test('one file at a time, and a room closed while opening stays closed', async () => {
    const { a, b } = await connected();
    await act(async () => b.now.enter(a.now.open.code, 'Sara'));
    await act(async () => b.now.get(5));
    expect(b.Room.want).toHaveBeenCalledWith('A');
    expect(b.now.link.busy).toBe(true);
    await act(async () => b.on.onFile({ endpoint: 'A', id: '7', incoming: true, state: 'failed', bytes: 0, total: 5242880 }));
    expect(b.now.link.busy).toBe(false);
    a.Room.startSignal.mockClear();
    let opened;
    a.Room.open.mockImplementation(() => new Promise((ok) => { opened = ok; }));
    await act(async () => { a.now.share('Omar', 'x'); });
    await act(async () => a.now.stop());
    await act(async () => opened());
    expect(a.Room.startSignal).not.toHaveBeenCalled();
    expect(a.now.open).toBeNull();
  });

  test('the code on the screen changes every 15 seconds', async () => {
    const { a, b } = await connected();
    const old = a.now.open.code;
    await act(async () => jest.advanceTimersByTime(30000));
    expect(a.now.open.code).not.toBe(old);
    await act(async () => b.now.enter(old, 'Sara'));
    expect(b.now.link.state).toBe('wrong');
  });

  test('after five wrong codes even the right one is refused', async () => {
    const { a, b } = await connected();
    for (let i = 0; i < 5; i += 1) await act(async () => b.now.enter('999999', 'Sara'));
    await act(async () => b.now.enter(a.now.open.code, 'Sara'));
    expect(b.now.link.state).toBe('locked');
    expect(a.now.people).toEqual([]);
  });

  test('a file is timed from the tap, and someone who leaves is gone from the list', async () => {
    const { a, b } = await connected();
    await act(async () => b.now.enter(a.now.open.code, 'Sara'));
    await act(async () => b.now.get(5));
    await act(async () => jest.advanceTimersByTime(2000));
    await act(async () => b.on.onFile({ endpoint: 'A', id: '7', incoming: true, state: 'done', bytes: 5242880, total: 5242880 }));
    expect(b.log).toContain('Got 5 MB in 2.0 s, 2.5 MB a second');
    await act(async () => { a.on.onPeer({ endpoint: 'B', state: 'gone' }); b.on.onPeer({ endpoint: 'A', state: 'gone' }); });
    expect(a.now.people).toEqual([]);
    expect(b.now.link.state).toBe('gone');
  });
});

describe('the test screen', () => {
  beforeEach(() => {
    mockRoom.addListener.mockReturnValue({ remove: () => {} });
    mockRoom.status.mockResolvedValue({ bluetooth: false, wifi: true, canSignal: true, google: true, location: true });
    mockRoom.heard.mockResolvedValue('{}');
    ['close', 'look', 'open'].forEach((k) => mockRoom[k].mockResolvedValue(undefined));
    mockRoom.startSignal.mockResolvedValue(0);
    mockRoom.newRoomId.mockReturnValue('aabbccdd');
    mockRoom.newCode.mockReturnValue('482913');
    jest.spyOn(PermissionsAndroid, 'requestMultiple').mockResolvedValue({});
  });

  test('says what is off, and shows the code once the room is open', async () => {
    await render(<RoomTestApp />);
    expect(await screen.findByText('Bluetooth is off. Turn it on.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Share' }));
    await fireEvent.press(screen.getByText('Open the room'));
    expect(await screen.findByText('482 913')).toBeTruthy();
    expect(screen.getByText('Nobody has joined yet')).toBeTruthy();
    expect(mockRoom.startSignal).toHaveBeenCalledWith('aabbccdd', 'Someone');
  });
});
