import React, { useState } from 'react';
import { Smile } from 'lucide-react';
import { usePreferences } from '../../../preferences/usePreferences';
import { MascotPicker, mascotSrc, mascotName } from '../../ui';
import { cx } from '../../ui/cx';

// The student's mascot peeking out of a small folder (sidebar, under the search bar; beside the
// greeting on screens without the sidebar). The pocket covers its lower half; on hover it pops up.
// Clicking opens the mascot picker (the dashboard's profile card used to hold it).
export default function MascotFolder({ className }) {
  const { profile, updateProfile } = usePreferences();
  const [open, setOpen] = useState(false);
  const photo = profile?.avatarUrl || null;
  const src = photo || mascotSrc(profile?.mascot);
  const name = photo ? 'Your photo' : mascotName(profile?.mascot) || 'Pick a mascot';
  const badge = profile?.segment && profile.segment !== 'Unknown' ? profile.segment : 'Student';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="mascot-folder"
        title={`${name} · change mascot`}
        aria-label="Change mascot"
        className={cx('group relative block w-[128px] h-[142px] shrink-0 rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring', className)}
      >
        <svg aria-hidden="true" width="72" height="11" viewBox="0 0 112 16" preserveAspectRatio="none" className="absolute top-0 left-0 block">
          <path d="M0 16V12Q0 0 12 0H84Q90 0 93.5 4.5L99 12Q102 16 108 16Z" style={{ fill: 'rgb(var(--logo))' }} />
        </svg>
        <span aria-hidden="true" className="absolute top-[10px] inset-x-0 bottom-0 rounded-[0_15px_15px_15px] bg-[rgb(var(--logo))]" />
        <span aria-hidden="true" className="absolute top-[18px] left-[9px] right-[9px] h-16 rounded-lg bg-highlight transition-transform duration-300 ease-spring group-hover:-translate-y-1.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0" />
        {src ? (
          <img src={src} alt="" className={cx(
            'absolute z-[2] transition-transform duration-300 ease-spring group-hover:-translate-y-2 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0',
            photo ? 'top-[22px] left-[22px] w-[84px] h-[84px] rounded-full object-cover' : 'top-3 left-[14px] w-[100px] h-[100px] object-contain'
          )} />
        ) : (
          <span className="absolute z-[2] top-[26px] left-1/2 -translate-x-1/2 w-14 h-14 rounded-2xl bg-[rgb(var(--brand)/0.18)] text-brand-ink flex items-center justify-center">
            <Smile size={26} />
          </span>
        )}
        <span
          className="absolute z-[3] top-[86px] inset-x-0 bottom-0 rounded-[13px] flex flex-col items-center justify-center gap-0.5"
          style={{
            background: 'color-mix(in srgb, rgb(var(--sage)) 45%, rgb(var(--surface)))',
            boxShadow: '0 -3px 6px -4px rgb(var(--ink) / 0.18), 0 10px 16px -8px rgb(var(--shadow-color) / 0.55)',
          }}
        >
          <span className="max-w-[110px] truncate rounded-full bg-surface px-2.5 py-0.5 text-[10px] font-black text-brand-ink">{badge}</span>
          <span className="max-w-[110px] truncate text-[10px] font-bold text-ink">{name}</span>
        </span>
      </button>
      <MascotPicker open={open} onClose={() => setOpen(false)} value={profile?.mascot}
        onPick={(id) => updateProfile({ mascot: id, avatarUrl: null })}
        onPhoto={(url) => updateProfile({ avatarUrl: url, mascot: null })} />
    </>
  );
}
