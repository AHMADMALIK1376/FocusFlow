import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { cardCount } from '@/lib/cards';
import { post } from '@/lib/api';
import { refresh, useAction, useAll } from '@/lib/data';
import { subjectOptions } from '@/lib/forms';
import { Badge, Card, Dot, EmptyState, Lines, ListRow, Row } from '@/ui/bits';
import Button, { IconButton } from '@/ui/Button';
import { Field, Select } from '@/ui/Field';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

function NewDeck({ subjects, onClose }) {
  const [name, setName] = useState('');
  const [subjectId, setSubjectId] = useState(null);
  const save = useAction(async () => {
    if (!name.trim()) throw new Error('Type a name for the deck');
    const { id } = await post('/flashcards/decks', { name: name.trim(), subjectId });
    onClose();
    refresh();
    router.push(`/flashcards/${id}`);
  });
  return (
    <Sheet open onClose={onClose} title="New deck">
      <View style={{ gap: 16 }}>
        <Field grow label="Deck name" placeholder="e.g. Chapter 3 definitions" value={name} onChangeText={setName} maxLength={120} error={save.error} autoFocus />
        <Select label="Subject" value={subjectId} options={subjectOptions(subjects)} onChange={setSubjectId} />
        <Button icon="plus" onPress={() => save.run()} busy={save.busy}>Create deck</Button>
      </View>
    </Sheet>
  );
}

export default function Flashcards() {
  const d = useAll({ decks: '/flashcards/decks', subjects: '/subjects' });
  const [adding, setAdding] = useState(false);
  const decks = d.decks || [];
  const due = decks.reduce((n, x) => n + x.dueCount, 0);
  const first = decks.find((x) => x.dueCount);
  return (
    <>
      <Screen tab="progress" data={d} head={<View style={{ gap: 20 }}><TopBar /><BackHeader title="Flashcards" right={<IconButton icon="plus" label="Add a deck" onPress={() => setAdding(true)} />} /></View>}>
        {!decks.length ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: 4 }}>
            <EmptyState pose="book" title="No decks yet" text="Make a deck of questions and answers, then test yourself a little every day" />
            <Button icon="plus" onPress={() => setAdding(true)}>Create a deck</Button>
          </View>
        ) : (
          <>
            <Card tone={due ? 'coral' : 'sage'} pad={20} onPress={first ? () => router.push(`/flashcards/${first.id}?study=1`) : undefined} label={due ? `Study ${cardCount(due)} now` : undefined}>
              <Txt v="stat" c={due ? 'onBrand' : 'ink'} style={{ fontSize: 30, lineHeight: 38 }}>{due ? `${cardCount(due)} to review` : 'All caught up'}</Txt>
              <Txt v="bodySm" c={due ? 'onBrand' : 'ink'}>{due ? `Tap to start with ${first.name}` : 'Cards come back here when it is time to see them again'}</Txt>
            </Card>
            <Section title="Your decks">
              <Card pad={4}>
                <Lines>
                  {decks.map((x) => (
                    <ListRow key={x.id} title={x.name} onPress={() => router.push(`/flashcards/${x.id}`)} label={`${x.name}, ${cardCount(x.cardCount)}, ${x.dueCount} due`}
                      subNode={(
                        <Row style={{ gap: 6 }}>
                          {x.subjectName ? <Dot color={x.subjectColor} size={8} /> : null}
                          <Txt v="caption" c="muted" style={{ flex: 1 }}>{[x.subjectName, cardCount(x.cardCount)].filter(Boolean).join(' · ')}</Txt>
                        </Row>
                      )}
                      right={x.dueCount ? <Badge tone="brand">{`${x.dueCount} due`}</Badge> : null} chevron />
                  ))}
                </Lines>
              </Card>
            </Section>
          </>
        )}
      </Screen>
      {adding ? <NewDeck subjects={d.subjects} onClose={() => setAdding(false)} /> : null}
    </>
  );
}
