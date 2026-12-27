import { Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { API_URL } from './api';

export const WEB_URL = API_URL.replace(/\/api$/, '');
export const FEEDBACK_URL = 'https://github.com/AHMADMALIK1376/FocusFlow/issues/new';

export const openWeb = (url = WEB_URL) => WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url)).catch(() => {});
export const sendFeedback = (title = '', body = '') => openWeb(`${FEEDBACK_URL}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`);
