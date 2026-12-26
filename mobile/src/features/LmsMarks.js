import React from 'react';
import { View } from 'react-native';
import { markText } from '@/lib/lms';
import { Card, Dot, Row } from '@/ui/bits';
import { Section } from '@/ui/Screen';
import Txt from '@/ui/Txt';

// Marks the LMS sent, to read only: they are never part of the CGPA. Nothing shows when there are none.
export default function LmsMarks({ groups }) {
  if (!groups?.length) return null;
  return (
    <Section title="From your LMS">
      <Txt v="bodySm" style={{ marginTop: -6, paddingHorizontal: 4 }}>To read only. Not part of your CGPA</Txt>
      <Card>
        <View style={{ gap: 18 }}>
          {groups.map((g) => (
            <View key={g.subjectId} style={{ gap: 6 }}>
              <Row style={{ gap: 8 }}><Dot color={g.color} /><Txt v="label" style={{ fontSize: 15, flex: 1 }}>{g.subjectName}</Txt></Row>
              {g.items.map((x) => (
                <Row key={`${x.name}${x.isTotal}`} style={{ gap: 12, justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Txt v={x.isTotal ? 'label' : 'bodySm'} style={{ flex: 1 }}>{x.name}</Txt><Txt v={x.isTotal ? 'label' : 'bodySm'}>{markText(x)}</Txt>
                </Row>
              ))}
            </View>
          ))}
        </View>
      </Card>
    </Section>
  );
}
