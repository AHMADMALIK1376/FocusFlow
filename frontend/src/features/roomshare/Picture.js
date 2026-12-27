import React, { useEffect, useState } from 'react';
import { roomShareAPI } from '../../services/api';

// A photo on the sheet. Its address works for two minutes, so it is asked for once and the browser keeps the picture.
export default function Picture({ roomId, item }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let left = false;
    roomShareAPI.link(roomId, item.id, true).then((r) => { if (!left) setUrl(r.url); }).catch(() => {});
    return () => { left = true; };
  }, [roomId, item.id]);
  if (!url) return null;
  return <img src={url} alt={item.name} onError={() => setUrl(null)} className="max-h-60 max-w-full rounded-2xl shadow-neu-sm bg-surface-2" />;
}
