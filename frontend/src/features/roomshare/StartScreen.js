import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Globe, Share2 } from 'lucide-react';
import Folder from '../../components/dashboard/folder/Folder';
import { PageHeader } from '../../components/dashboard/DashKit';

const STEPS = [
  ['One person opens a room', 'A code shows on their screen.', 'bg-brand'],
  ['The others type or scan the code', 'They ask to join.', 'bg-warn'],
  ['The person sharing lets them in', 'Then everyone can get the files.', 'bg-success'],
];

function Way({ icon: Icon, title, text, ...rest }) {
  return (
    <Folder {...rest} actionLabel={title}>
      <span className="grid place-items-center w-11 h-11 rounded-2xl bg-surface text-brand-ink shadow-neu-sm"><Icon size={20} aria-hidden="true" /></span>
      <h2 className="mt-3 text-lg sm:text-xl font-black">{title}</h2>
      <p className="mt-1 text-sm">{text}</p>
    </Folder>
  );
}

export default function StartScreen() {
  const navigate = useNavigate();
  return (
    <>
      <PageHeader title="Room share" subtitle="Share notes and files with the people in your room." />
      <div className="grid grid-cols-2 gap-3 sm:gap-6">
        <Way tone="coral" label="Share" icon={Share2} title="Share something" text="A note, photos, files, cards or your timetable" onClick={() => navigate('/room-share/open')} />
        <Way tone="sage" label="Get" icon={Download} title="Get from room" text="Type the code that is shown in your room" onClick={() => navigate('/room-share/join')} />
      </div>
      <div className="grid md:grid-cols-2 gap-4 sm:gap-6 mt-4 sm:mt-6">
        <section className="bg-surface rounded-token-lg shadow-neu p-5">
          <h2 className="text-lg font-black text-ink">How it works</h2>
          <ol className="mt-3 space-y-3">
            {STEPS.map(([title, text, dot]) => (
              <li key={title} className="flex gap-3">
                <span aria-hidden="true" className={`mt-1.5 w-2.5 h-2.5 shrink-0 rounded-full ${dot}`} />
                <div><p className="text-sm font-black text-ink">{title}</p><p className="text-xs text-muted">{text}</p></div>
              </li>
            ))}
          </ol>
        </section>
        <section className="bg-surface rounded-token-lg shadow-neu p-5 flex gap-4">
          <span className="w-10 h-10 shrink-0 rounded-2xl grid place-items-center bg-info/15 text-info-ink"><Globe size={18} aria-hidden="true" /></span>
          <div>
            <h2 className="text-lg font-black text-ink">The website needs internet</h2>
            <p className="mt-1 text-sm text-muted leading-relaxed">Everyone in the room needs a connection, Wi-Fi or mobile data. Sharing from phone to phone without internet is coming to the Android app.</p>
          </div>
        </section>
      </div>
    </>
  );
}
