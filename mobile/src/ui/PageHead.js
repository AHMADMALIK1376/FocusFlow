import React from 'react';
import { View } from 'react-native';
import { Flo, Row } from './bits';
import { RoundButton } from './Button';
import HeadActions from './HeadActions';
import { goBack, useRaised } from './Screen';
import Txt from './Txt';

// The top of a page in the website's design: a big name with one word in coral, a line under it, the student's
// mascot beside them, and a row of buttons. back: shows a back button. aside: a last row, with the mascot at its end instead.
// action and more: a small link beside the name and three dots (HeadActions), or an element of its own, with the mascot moved down beside the line. small: for a long name.
export default function PageHead({ title, accent, sub, pose = 'hello', back, aside, small, action, more, children }) {
  const raised = useRaised();
  const name = (
    <Row style={{ gap: 10 }}>
      {back ? <RoundButton icon="chevron-left" label="Back" onPress={() => goBack()} /> : null}
      <Txt v="screen" style={[raised, { flex: 1 }, small && { fontSize: 24, lineHeight: 30 }]} accessibilityRole="header">{title}{accent ? <Txt v="screen" c="brand">{` ${accent}`}</Txt> : null}</Txt>
      {React.isValidElement(action) ? action : action ? <HeadActions main={action} more={more} /> : null}
    </Row>
  );
  return (
    <View style={{ gap: 12 }}>
      {action ? name : null}
      <Row style={{ gap: 8, marginTop: action ? -8 : 0 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {action ? null : name}
          {sub ? <Txt v="bodySm" c="muted" style={{ marginTop: action ? 0 : 4 }}>{sub}</Txt> : null}
        </View>
        {aside ? null : <Flo pose={pose} size={72} />}
      </Row>
      {children ? <Row style={{ flexWrap: 'wrap', gap: 8 }}>{children}</Row> : null}
      {aside ? <Row style={{ justifyContent: 'space-between', gap: 10, marginTop: children ? -4 : 0 }}><View style={{ flex: 1 }}>{aside}</View><Flo pose={pose} size={76} /></Row> : null}
    </View>
  );
}
