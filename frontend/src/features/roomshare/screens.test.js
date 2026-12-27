import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '../../components/ui';
import { flashcardAPI, roomShareAPI, subjectAPI } from '../../services/api';
import SheetScreen from './SheetScreen';
import OpenScreen from './OpenScreen';
import JoinScreen from './JoinScreen';
import RoomScreen from './RoomScreen';

const mockGo = jest.fn();
let mockSearch = '';
jest.mock('react-router-dom', () => ({
  useNavigate: () => mockGo,
  useParams: () => ({ roomId: 'r1' }),
  useSearchParams: () => [new URLSearchParams(mockSearch)],
}), { virtual: true });
jest.mock('../../components/auth/UserContext', () => ({ useUser: () => ({ userName: 'Sara Khan', userEmail: 'sara@x.test' }) }));
jest.mock('../../services/api', () => {
  const fns = (...names) => Object.fromEntries(names.map((n) => [n, jest.fn()]));
  return {
    roomShareAPI: fns('mine', 'save', 'open', 'close', 'answer', 'join', 'room', 'leave', 'link', 'addCards', 'report', 'sendFile'),
    flashcardAPI: fns('getDecks'),
    subjectAPI: fns('getAll', 'create', 'update'),
  };
});

const show = (page) => render(<ToastProvider>{page}</ToastProvider>);
const press = (name) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const fail = (message, code) => Object.assign(new Error(message), { code });
const openRoom = (more) => ({ open: true, note: '', minutes: 10, items: [], waiting: [], joined: [], code: '420271', changesInMs: 9000, endsInMs: 590000, ...more });

beforeEach(() => { mockSearch = ''; localStorage.clear(); subjectAPI.getAll.mockResolvedValue([]); flashcardAPI.getDecks.mockResolvedValue([]); });
afterEach(() => jest.useRealTimers());

describe('the sheet', () => {
  const file = (name, size) => { const f = new File(['x'], name, { type: 'application/pdf' }); Object.defineProperty(f, 'size', { value: size }); return f; };
  const choose = (...files) => act(async () => { fireEvent.change(screen.getByTestId('files'), { target: { files } }); });

  test('an empty sheet cannot be opened; the rules are shown once; the file is sent before the room opens', async () => {
    roomShareAPI.mine.mockResolvedValue({ room: null, files: true });
    roomShareAPI.save.mockResolvedValue({ room: { open: false, items: [{ id: 'i1', kind: 'file', name: 'a.pdf', size: 9 }] }, uploads: ['https://store/up'] });
    roomShareAPI.sendFile.mockResolvedValue();
    roomShareAPI.open.mockResolvedValue({});
    show(<SheetScreen />);
    expect(await screen.findByRole('button', { name: 'Open the room' })).toBeDisabled();
    await choose(file('a.pdf', 9));
    await press('Open the room');
    expect(roomShareAPI.save).not.toHaveBeenCalled();
    await press('I agree');
    expect(roomShareAPI.sendFile.mock.calls[0][0]).toBe('https://store/up');
    expect(roomShareAPI.sendFile.mock.invocationCallOrder[0]).toBeLessThan(roomShareAPI.open.mock.invocationCallOrder[0]);
    expect(mockGo).toHaveBeenCalledWith('/room-share/open', { replace: true });
    expect(localStorage.getItem('focusflow:room-share-rules')).toBe('1');
  });

  test('a file over 5 MB is named and left out, the others stay', async () => {
    roomShareAPI.mine.mockResolvedValue({ room: null, files: true });
    show(<SheetScreen />);
    await screen.findByLabelText('Your text');
    await choose(file('small.pdf', 9), file('film.mp4', 18 * 1024 * 1024));
    expect(screen.getByRole('alert')).toHaveTextContent('film.mp4 is 18 MB');
    expect(screen.getByText('small.pdf')).toBeInTheDocument();
  });

  test('a file that did not get through can be tried again without being added twice', async () => {
    localStorage.setItem('focusflow:room-share-rules', '1');
    roomShareAPI.mine.mockResolvedValue({ room: null, files: true });
    roomShareAPI.save.mockResolvedValue({ room: { open: false, items: [{ id: 'i1', kind: 'file', name: 'a.pdf', size: 9 }] }, uploads: ['https://store/up'] });
    roomShareAPI.sendFile.mockRejectedValueOnce(new Error('a.pdf could not be sent. Try again.'));
    show(<SheetScreen />);
    await screen.findByLabelText('Your text');
    await choose(file('a.pdf', 9));
    await press('Open the room');
    expect(screen.getByRole('alert')).toHaveTextContent('could not be sent');
    expect(roomShareAPI.open).not.toHaveBeenCalled();
    await press('Open the room');
    expect(roomShareAPI.save.mock.calls[1][0].items).toEqual([{ id: 'i1' }]);
    expect(roomShareAPI.open).toHaveBeenCalled();
  });

  test('files that are not switched on are explained, not attempted', async () => {
    roomShareAPI.mine.mockResolvedValue({ room: null, files: false });
    show(<SheetScreen />);
    await screen.findByLabelText('Your text');
    await choose(file('a.pdf', 9));
    expect(screen.getByRole('alert')).toHaveTextContent('Files are not switched on yet');
    expect(screen.queryByText('a.pdf')).toBeNull();
  });
});

describe('the sheet is not lost', () => {
  const again = async () => { const page = show(<SheetScreen />); await screen.findByLabelText('Your text'); return page; };
  const write = (value) => fireEvent.change(screen.getByLabelText('Your text'), { target: { value } });

  test('typed text is still there after a look at another page, and gone once it was shared', async () => {
    localStorage.setItem('focusflow:room-share-rules', '1');
    roomShareAPI.mine.mockResolvedValue({ room: null, files: true });
    roomShareAPI.save.mockResolvedValue({ room: { open: false, items: [] }, uploads: [] });
    roomShareAPI.open.mockResolvedValue({});
    const first = await again();
    write('a long note');
    first.unmount();
    const second = await again();
    expect(screen.getByLabelText('Your text')).toHaveValue('a long note');
    await press('Open the room');
    second.unmount();
    await again();
    expect(screen.getByLabelText('Your text')).toHaveValue('');
  });

  test('when the room ended during an edit, the text stays and it says what to add again', async () => {
    localStorage.setItem('focusflow:room-share-rules', '1');
    roomShareAPI.mine.mockResolvedValue({ room: openRoom({ note: 'old', items: [{ id: 'i1', kind: 'file', name: 'a.pdf', size: 9 }, { id: 'i2', kind: 'timetable', name: 'My timetable', count: 1 }] }), files: true });
    roomShareAPI.save.mockRejectedValueOnce(fail('closed', 'ROOM_CLOSED')).mockResolvedValue({ room: { open: false, items: [{ id: 'n', kind: 'timetable', name: 'My timetable', count: 1 }] }, uploads: [null] });
    roomShareAPI.open.mockResolvedValue({});
    await again();
    write('new words');
    await press('Update the room');
    expect(screen.getByRole('alert')).toHaveTextContent('Add again first: a.pdf.');
    await press('Open the room');
    expect(roomShareAPI.save.mock.calls[1][0]).toMatchObject({ note: 'new words', items: [{ kind: 'timetable' }] });
    expect(mockGo).toHaveBeenCalledWith('/room-share/open', { replace: true });
  });

  test('a sheet that did not load can be tried again', async () => {
    roomShareAPI.mine.mockRejectedValueOnce(fail('No connection')).mockResolvedValue({ room: null, files: true });
    show(<SheetScreen />);
    await screen.findByText('No connection');
    await press('Try again');
    expect(screen.getByLabelText('Your text')).toBeInTheDocument();
  });
});

describe('the open room', () => {
  test('shows the code, lets people in, and ends with how many had it', async () => {
    roomShareAPI.mine.mockResolvedValue({ room: openRoom({ waiting: [{ id: 'p1', name: 'Sara' }] }) });
    roomShareAPI.answer.mockResolvedValue({ room: openRoom({ joined: [{ id: 'p1', name: 'Sara' }] }) });
    roomShareAPI.close.mockResolvedValue({});
    show(<OpenScreen />);
    expect(await screen.findByTestId('code')).toHaveTextContent('420 271');
    await press('Let Sara in');
    expect(roomShareAPI.answer).toHaveBeenCalledWith(['p1'], true);
    expect(screen.getByText('1 person joined')).toBeInTheDocument();
    await press('Stop sharing');
    expect(screen.getByText('Shared with 1 person')).toBeInTheDocument();
  });

  test('the new code is fetched the moment the old one ends', async () => {
    jest.useFakeTimers();
    roomShareAPI.mine.mockResolvedValueOnce({ room: openRoom({ changesInMs: 400 }) }).mockResolvedValue({ room: openRoom({ code: '111222' }) });
    await act(async () => { show(<OpenScreen />); });
    await act(async () => { jest.advanceTimersByTime(500); });
    expect(screen.getByTestId('code')).toHaveTextContent('111 222');
  });

  test('with no room open it goes to the sheet', async () => {
    roomShareAPI.mine.mockResolvedValue({ room: null });
    show(<OpenScreen />);
    await waitFor(() => expect(mockGo).toHaveBeenCalledWith('/room-share/sheet', { replace: true }));
  });
});

describe('joining', () => {
  test('a scanned code is filled in but only asks when pressed', async () => {
    mockSearch = 'code=420271';
    roomShareAPI.join.mockResolvedValue({ roomId: 'r1' });
    show(<JoinScreen />);
    expect(screen.getByText('The code is filled in')).toBeInTheDocument();
    expect(roomShareAPI.join).not.toHaveBeenCalled();
    await press('Ask to join');
    expect(roomShareAPI.join).toHaveBeenCalledWith('420271');
    expect(mockGo).toHaveBeenCalledWith('/room-share/room/r1', { replace: true });
  });

  test('a wrong code is explained and cleared; other refusals say their own reason', async () => {
    roomShareAPI.join.mockRejectedValueOnce(fail('x', 'WRONG_CODE')).mockRejectedValueOnce(fail('This room is full.', 'FULL'));
    show(<JoinScreen />);
    const box = screen.getByLabelText('Room code');
    fireEvent.change(box, { target: { value: '12 34 56' } });
    await press('Ask to join');
    expect(screen.getByRole('alert')).toHaveTextContent('That code did not work');
    expect(box).toHaveValue('');
    fireEvent.change(box, { target: { value: '123456' } });
    await press('Ask to join');
    expect(screen.getByRole('alert')).toHaveTextContent('This room is full.');
  });
});

describe('inside a room', () => {
  const week = { id: 't', kind: 'timetable', name: 'My timetable', count: 2, classes: [
    { name: 'Networks', day: 'Tuesday', start: '11:00', end: '12:30' }, { name: 'Software Engineering', day: 'Monday', start: '16:00', end: '17:30' }] };
  const inside = (items = []) => ({ status: 'in', owner: 'Omar', note: 'Quiz 3', items });

  test('waits, then opens by itself; a short disconnection keeps the page', async () => {
    jest.useFakeTimers();
    roomShareAPI.room.mockResolvedValueOnce({ status: 'waiting', owner: 'Omar' }).mockResolvedValueOnce(inside()).mockRejectedValueOnce(fail('No connection')).mockResolvedValue(inside());
    await act(async () => { show(<RoomScreen />); });
    expect(screen.getByText('Waiting for Omar')).toBeInTheDocument();
    await act(async () => { jest.advanceTimersByTime(3000); });
    expect(screen.getByTestId('note')).toHaveTextContent('Quiz 3');
    await act(async () => { jest.advanceTimersByTime(8000); });
    expect(screen.getByTestId('note')).toBeInTheDocument();
  });

  test('a no and a closed room each say so and stop asking', async () => {
    jest.useFakeTimers();
    roomShareAPI.room.mockResolvedValueOnce({ status: 'no', owner: 'Omar' });
    const first = await act(async () => show(<RoomScreen />));
    expect(screen.getByText("You weren't let in")).toBeInTheDocument();
    await act(async () => { jest.advanceTimersByTime(20000); });
    expect(roomShareAPI.room).toHaveBeenCalledTimes(1);
    first?.unmount?.();
    roomShareAPI.room.mockRejectedValue(fail('closed', 'ROOM_CLOSED'));
    await act(async () => { show(<RoomScreen />); });
    expect(screen.getByText('This room has closed')).toBeInTheDocument();
    await act(async () => { jest.advanceTimersByTime(20000); });
    expect(roomShareAPI.room).toHaveBeenCalledTimes(2);
  });

  test('a class that clashes is left unticked, and only the ticked ones are added', async () => {
    roomShareAPI.room.mockResolvedValue(inside([week]));
    subjectAPI.getAll.mockResolvedValue([{ id: 'm1', name: 'Database Systems', schedule: [{ day: 'Tuesday', start: '11:00', end: '12:30' }] }]);
    subjectAPI.create.mockResolvedValue({ id: 'n' });
    show(<RoomScreen />);
    await screen.findByTestId('note');
    await press('Add My timetable to mine');
    expect(await screen.findByText('One class clashes with yours')).toBeInTheDocument();
    await press('Add to mine');
    expect(subjectAPI.create).toHaveBeenCalledTimes(1);
    expect(subjectAPI.create.mock.calls[0][0]).toMatchObject({ name: 'Software Engineering' });
    expect(subjectAPI.update).not.toHaveBeenCalled();
    expect(screen.getByText('Added')).toBeInTheDocument();
  });

  test('blocking sends the report and leaves the room', async () => {
    roomShareAPI.room.mockResolvedValue(inside());
    roomShareAPI.report.mockResolvedValue({});
    show(<RoomScreen />);
    await screen.findByTestId('note');
    await press('Report or block');
    fireEvent.click(screen.getByLabelText('Spam or a trick link'));
    fireEvent.click(screen.getByRole('switch', { name: 'Block Omar' }));
    await press('Send report');
    expect(roomShareAPI.report).toHaveBeenCalledWith('r1', { reason: 'spam', block: true });
    expect(mockGo).toHaveBeenCalledWith('/room-share');
  });
});
