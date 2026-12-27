// The logo at the top left of the main screens. It opens the sidebar.
import React, { useState } from 'react';
import { Image } from 'react-native';
import LogOutSheet from '@/features/LogOutSheet';
import Workspaces from '@/features/Workspaces';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/ThemeProvider';
import Press from './Press';
import Sidebar from './Sidebar';

export default function LogoMenu() {
  const t = useTheme();
  const { user } = useSession();
  const { prefs } = usePrefs();
  const [show, setShow] = useState(null); // 'pages' | 'spaces' | 'out'
  const close = () => setShow(null);
  return (
    <>
      <Press onPress={() => setShow('pages')} label="Open menu" hitSlop={8} style={{ alignSelf: 'flex-start', width: 48, height: 40, marginBottom: -8, justifyContent: 'center' }}>
        <Image source={require('../../assets/mark.png')} style={{ width: 48, height: 48, tintColor: t.c.brand }} accessibilityLabel="FocusFlow" />
      </Press>
      <Sidebar open={show === 'pages'} onClose={close} onWorkspaces={() => setShow('spaces')} onLogOut={() => setShow('out')} name={prefs.profile.displayName || user?.fullName} email={user?.email} />
      <Workspaces open={show === 'spaces'} onClose={close} />
      <LogOutSheet open={show === 'out'} onClose={close} />
    </>
  );
}
