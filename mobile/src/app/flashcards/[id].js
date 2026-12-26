import React, { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Study from '@/features/Study';
import { cardCount, dueCards, isDue, whenDue } from '@/lib/cards';
import { del, post, put } from '@/lib/api';
import { refresh, useAction, useData, useNow } from '@/lib/data';
import { Badge, Card, EmptyState, Lines, ListRow } from '@/ui/bits';
import Button, { IconButton } from '@/ui/Button';
import { Field } from '@/ui/Field';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import { ConfirmDelete, Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';

function CardSheet({ deckId, card, onClose }) {
  const toast = useToast();
  const old = card !== 'new' ? card : null;
  const [front, setFront] = useState(old?.front || '');
  const [back, setBack] = useState(old?.back || '');
  const [added, setAdded] = useState(0);
  const save = useAction(async () => {
    if (!front.trim() || !back.trim()) throw new Error('Fill in both sides of the card');
    const body = { front: front.trim(), back: back.trim() };
    if (old) await put(`/flashcards/cards/${old.id}`, body); else await post(`/flashcards/decks/${deckId}/cards`, body);
    refresh();
    if (old) { onClose(); toast('Card saved'); return; }
    // A deck is made card after card, so the sheet stays open, empty, for the next one.
    setFront(''); setBack(''); setAdded((n) => n + 1);
  });
  const remove = useAction(async () => { await del(`/flashcards/cards/${old.id}`); onClose(); refresh(); toast('Card deleted'); });
  return (
    <Sheet open onClose={onClose} title={old ? 'Edit card' : 'New card'}>
      <View style={{ gap: 16 }}>
        <Field label="Front" placeholder="The question" value={front} onChangeText={setFront} multiline maxLength={2000} />
        <Field label="Back" placeholder="The answer" value={back} onChangeText={setBack} multiline maxLength={2000} error={save.error || remove.error}
          hint={added ? `${cardCount(added)} added. Type the next one, or close this` : ''} />
        <Button icon={old ? undefined : 'plus'} onPress={() => save.run()} busy={save.busy}>{old ? 'Save' : 'Add card'}</Button>
        {old ? <Button kind="ghost" size="md" icon="trash-2" ink="danger" onPress={() => remove.run()} busy={remove.busy}>Delete card</Button> : null}
      </View>
    </Sheet>
  );
}

export default function Deck() {
  const { id, study } = useLocalSearchParams();
  const now = useNow();
  const toast = useToast();
  const d = useData(`/flashcards/decks/${id}`);
  const deck = d.data;
  const cards = deck?.cards || [];
  const due = dueCards(deck, now);
  const [round, setRound] = useState(null); // the cards being studied now
  const [sheet, setSheet] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const remove = useAction(async () => { await del(`/flashcards/decks/${id}`); refresh(); toast('Deck deleted'); router.dismissTo('/flashcards'); });

  // Opened with "study": starts as soon as the deck is here.
  const start = study && !d.loading && due.length > 0;
  useEffect(() => { if (start) { router.setParams({ study: undefined }); setRound(due); } }, [start]); // eslint-disable-line react-hooks/exhaustive-deps -- once
  useEffect(() => {
    if (!round) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setRound(null); return true; });
    return () => sub.remove();
  }, [round]);

  if (round) return <Study title={deck.name} cards={round} onClose={() => { setRound(null); refresh(); }} />;
  return (
    <>
      <Screen data={d} head={<BackHeader title={deck?.name || 'Deck'} right={<IconButton icon="plus" label="Add a card" onPress={() => setSheet('new')} />} />}
        dock={cards.length ? <Button icon="play" onPress={() => setRound(due.length ? due : cards)}>{due.length ? `Study ${cardCount(due.length)}` : 'Practise all cards'}</Button> : null}>
        {!cards.length ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: 4 }}>
            <EmptyState pose="book" title="No cards yet" text="A question on the front, the answer on the back" />
            <Button icon="plus" onPress={() => setSheet('new')}>Add a card</Button>
          </View>
        ) : (
          <Section title={cardCount(cards.length)} small>
            <Card pad={4}>
              <Lines>
                {cards.map((c) => <ListRow key={c.id} title={c.front} sub={c.back} onPress={() => setSheet(c)} right={<Badge tone={isDue(c, now) ? 'brand' : 'muted'}>{whenDue(c, now)}</Badge>} />)}
              </Lines>
            </Card>
          </Section>
        )}
        <Button kind="ghost" size="md" icon="trash-2" ink="danger" onPress={() => setDeleting(true)}>Delete deck</Button>
      </Screen>
      {sheet ? <CardSheet deckId={id} card={sheet} onClose={() => setSheet(null)} /> : null}
      <ConfirmDelete open={deleting} onClose={() => setDeleting(false)} title={`Delete ${deck?.name}?`} text="Its cards go with it. This cannot be undone." onConfirm={() => remove.run()} busy={remove.busy} error={remove.error} />
    </>
  );
}
