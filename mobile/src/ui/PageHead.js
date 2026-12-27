import React from 'react';
import { View } from 'react-native';
import { Flo, Row } from './bits';
import { RoundButton } from './Button';
import { goBack, useRaised } from './Screen';
import Txt from './Txt';

// The top of a page in the website's design: a big name with one word in coral, a line under it, the student's
// mascot beside them, and a row of buttons. back: shows a back button. aside: a last row, with the mascot at its end instead.
export default function PageHead({ title, accent, sub, pose = 'hello', back, aside, children }) {
  const raised = useRaised();
  return (
    <View style={{ gap: 12 }}>
      <Row style={{ gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Row style={{ gap: 10 }}>
            {back ? <RoundButton icon="chevron-left" label="Back" onPress={() => goBack()} /> : null}
            <Txt v="screen" style={[raised, { flex: 1 }]} accessibilityRole="header">{title}{accent ? <Txt v="screen" c="brand">{` ${accent}`}</Txt> : null}</Txt>
          </Row>
          {sub ? <Txt v="bodySm" c="muted" style={{ marginTop: 4 }}>{sub}</Txt> : null}
        </View>
        {aside ? null : <Flo pose={pose} size={72} />}
      </Row>
      {children ? <Row style={{ flexWrap: 'wrap', gap: 8 }}>{children}</Row> : null}
      {aside ? <Row style={{ justifyContent: 'space-between', gap: 10, marginTop: children ? -4 : 0 }}><View style={{ flex: 1 }}>{aside}</View><Flo pose={pose} size={76} /></Row> : null}
    </View>
  );
}
