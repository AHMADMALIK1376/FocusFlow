import React, { useRef } from 'react';
import { WebView } from 'react-native-webview';
import { heard } from '@/lib/lmsAttendance';
import { readerScript } from '@/lib/lmsReader';

// The university's LMS, opened inside the app. `ask` is what whatToRead() returned; onSay gets what the reader found.
export default function LmsPage({ ask, onSay, style }) {
  const over = useRef(false); // one answer per opening
  return (
    <WebView
      source={{ uri: `${ask.site}/my/` }}
      originWhitelist={['https://*']}
      setSupportMultipleWindows={false}
      injectedJavaScript={readerScript({ site: ask.site, lmsUserId: ask.lmsUserId, courseIds: ask.courseIds })}
      onMessage={(e) => {
        const said = heard(e.nativeEvent, ask.site);
        if (!said || over.current) return;
        if (said.type === 'done') over.current = true;
        onSay(said);
      }}
      onError={() => onSay({ type: 'failed', why: 'offline' })}
      style={style}
    />
  );
}
