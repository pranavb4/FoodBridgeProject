import React, { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon } from 'lucide-react';
import { fetchPhoto } from '../api';
import './photos.css';

async function preparePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPEG, PNG or WebP image.');
  }
  if (file.size > 8 * 1024 * 1024) throw new Error('Choose a file under 8 MB.');
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This image could not be opened. Choose a different photo.');
  });
  try {
    const ratio = Math.min(1, 850 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally { bitmap.close(); }
}

export function PhotoPicker({ label, value, onChange, onBusy }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  async function choose(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    onBusy(true);
    setError('');
    onChange(null);
    try { onChange(await preparePhoto(file)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); onBusy(false); }
  }
  function clear() {
    input.current.value = '';
    setError('');
    onChange(null);
  }
  return <div className="photo-picker">
    <label>
      <strong><Camera size={17}/> {label} (optional)</strong>
      <small>JPEG, PNG or WebP up to 8 MB. Keep faces and personal details out of the frame.</small>
      <input type="file" ref={input} accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={choose}/>
    </label>
    {busy && <span role="status">Preparing photo…</span>}
    {error && <span role="alert">{error}</span>}
    {value && <img src={value} alt={label + ' preview'}/>}
    {(value || error) && <button type="button" className="link" onClick={clear}>Remove photo</button>}
  </div>;
}

export function PhotoViewer({ id, kind, token, name }) {
  const label = kind === 'food' ? 'Food photo' : 'Inspection evidence';
  const dialog = useRef(null);
  const request = useRef(null);
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  useEffect(() => () => request.current?.abort(), []);
  async function show() {
    const controller = new AbortController();
    request.current = controller;
    setError('');
    dialog.current.showModal();
    try {
      const data = await fetchPhoto(id, kind, token, controller.signal);
      if (!controller.signal.aborted) setSrc(data);
    } catch {
      if (!controller.signal.aborted) setError('Cannot load this photo. Refresh the listing and try again.');
    }
  }
  return <>
    <button type="button" className="link photo-open" onClick={show}><ImageIcon size={16}/>{label}</button>
    <dialog ref={dialog} className="photo-view" aria-label={label} onClose={() => {
      request.current?.abort();
      setSrc('');
    }}>
      <div><strong>{name} · {label}</strong><button type="button" className="secondary" onClick={() => dialog.current.close()}>Close</button></div>
      {src ? <img src={src} alt={label + ' for ' + name}/> : <p role="status">{error || 'Loading photo…'}</p>}
    </dialog>
  </>;
}
