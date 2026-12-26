// The bottom bar and the sidebar really move between pages, inside the real router.
import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import TabsLayout from '@/app/(tabs)/_layout';
import Sidebar from '@/ui/Sidebar';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: async () => null, setItem: async () => {}, removeItem: async () => {} }));

jest.mock('@/ui/Icon', () => () => null);

const page = (name) => function Page() { return <Text>{name}</Text>; };
const { ThemeProvider } = jest.requireActual('@/theme/ThemeProvider');
const { Stack } = jest.requireActual('expo-router');

const open = async (sidebar) => {
  const profile = { displayName: 'Sara', program: '', semester: '' };
  await renderRouter({
    _layout: () => <ThemeProvider><Stack />{sidebar ? <Sidebar open onClose={() => {}} name="Sara" profile={profile} /> : null}</ThemeProvider>,
    '(tabs)/_layout': TabsLayout,
    '(tabs)/index': page('today'),
    '(tabs)/subjects': page('subjects'),
    '(tabs)/plan': page('plan'),
    '(tabs)/progress': page('progress'),
    grades: page('grades'),
  }, { initialUrl: '/' });
  await act(async () => {});
};

test('each button of the bottom bar opens its page', async () => {
  await open(false);
  for (const [label, path] of [['Subjects', '/subjects'], ['Plan', '/plan'], ['Progress', '/progress'], ['Today', '/']]) {
    await act(async () => { fireEvent.press(screen.getByLabelText(label)); });
    expect(screen.getPathname()).toBe(path);
  }
});

test('a page picked in the sidebar opens', async () => {
  await open(true);
  await act(async () => { fireEvent.press(screen.getByLabelText('Grades and CGPA')); });
  expect(screen.getPathname()).toBe('/grades');
});
