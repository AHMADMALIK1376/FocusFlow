import React from 'react';
import { View } from 'react-native';
import { WindowBox } from './EditWindow';
import { AskSheet, ConfirmDelete } from './Sheet';

// A form that has its own address: the edit window over the page it was opened from (the layout makes these see-through).
// It asks before closing when something was changed.
// save, remove: what useAction returned. ask: { title, text } for the delete question. The rest goes to the window.
export default function FormScreen({ form, remove, ask, children, ...box }) {
  const [deleting, setDeleting] = React.useState(false);
  return (
    <View style={{ flex: 1 }}>
      <WindowBox {...box} onClose={form.back} onDelete={remove ? () => setDeleting(true) : null} deleteLabel={ask?.title}>{children}</WindowBox>
      {remove ? <ConfirmDelete open={deleting} onClose={() => setDeleting(false)} title={ask.title} text={ask.text} onConfirm={() => remove.run()} busy={remove.busy} error={remove.error} /> : null}
      <AskSheet {...form.leaveProps} title="Leave without saving?" text="Your changes will not be saved. Your other data stays safe in your account." stay="Keep editing" leave="Leave" />
    </View>
  );
}
