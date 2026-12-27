// Flashcards: which cards are due, and the wording around them. The server decides when a card comes back.
import { nearDay, ymd } from './dates';

const day = (card) => String(card.dueDate || '').slice(0, 10);
export const isDue = (card, now = new Date()) => !day(card) || day(card) <= ymd(now);
export const dueCards = (deck, now) => (deck?.cards || []).filter((c) => isDue(c, now));
export const cardCount = (n) => `${n} ${n === 1 ? 'card' : 'cards'}`;
export const whenDue = (card, now = new Date()) => (isDue(card, now) ? 'Due now' : `Back ${nearDay(day(card), now).replace(/^(Today|Tomorrow|Yesterday)/, (w) => w.toLowerCase())}`);
export const roundText = (right, total) => (right === total ? 'You knew every one' : `You knew ${right} of ${total}. The rest come back today`);
