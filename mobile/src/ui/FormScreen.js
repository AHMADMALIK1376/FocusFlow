import React from 'react';
import { View } from 'react-native';
import Button from './Button';
import Screen, { BackHeader } from './Screen';
import { AskSheet, ConfirmDelete } from './Sheet';
import Txt from './Txt';

// A form: one column, Save above the keyboard, Delete at the end, and the "leave without saving?" question.
// save, remove: what useAction returned. ask: { title, text } for the delete question.
export default function FormScreen({ title, form, save, saveLabel = 'Save', data, children, end, remove, ask }) {
  const [deleting, setDeleting] = React.useState(false);
  return (
    <>
      <Screen data={data} onRefresh={null} gap={24} head={<BackHeader title={title} onBack={form.back} />}
        dock={<>{save.error ? <Txt v="label" c="focusInk" accessibilityLiveRegion="polite">{save.error}</Txt> : null}<Button onPress={() => save.run()} busy={save.busy}>{saveLabel}</Button></>}>
        <View style={{ gap: 16 }}>{children}</View>
        {end}
        {remove ? <Button kind="ghost" size="md" icon="trash-2" ink="danger" onPress={() => setDeleting(true)}>{ask.button || 'Delete'}</Button> : null}
      </Screen>
      {remove ? <ConfirmDelete open={deleting} onClose={() => setDeleting(false)} title={ask.title} text={ask.text} onConfirm={() => remove.run()} busy={remove.busy} error={remove.error} /> : null}
      <AskSheet {...form.leaveProps} title="Leave without saving?" text="Your changes will not be saved. Your other data stays safe in your account." stay="Keep editing" leave="Leave" />
    </>
  );
}
