import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, BellRing, Clock, X } from 'lucide-react';
import { api, dateTime } from '../api';
import './notifications.css';

export function NotificationBell({ token, onVisit, onLogout, refreshKey }) {
  const dialog = useRef(null);
  const sequence = useRef(0);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const unread = (items ?? []).filter(item => !item.readAt);

  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const result = await api('/notifications', { token });
      if (request !== sequence.current) return;
      setItems(result.items);
      setError('');
    } catch (err) {
      if (request !== sequence.current) return;
      if (err.status === 401) return onLogout();
      setError(err.message);
    }
  }, [token, onLogout]);

  useEffect(() => {
    refresh();
    const update = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(update, 30000);
    document.addEventListener('visibilitychange', update);
    return () => {
      sequence.current++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [refresh, refreshKey]);

  async function acknowledge(batch, visit) {
    const ids = batch.filter(item => !item.readAt).map(item => item._id);
    setSaving(true);
    try {
      if (ids.length) {
        await api('/notifications/read', { token, method: 'PATCH', body: { ids } });
        sequence.current++;
        setItems(list => list.map(item => ids.includes(item._id)
          ? { ...item, readAt: new Date().toISOString() } : item));
      }
      setError('');
      if (visit) {
        dialog.current.close();
        onVisit(visit.donationId);
      }
    } catch (err) {
      if (err.status === 401) return onLogout();
      setError(err.message);
    } finally { setSaving(false); }
  }

  return <>
    <button className="icon-button inbox-bell" aria-label={'Notifications, ' + unread.length + ' unread'}
      aria-haspopup="dialog" onClick={() => { dialog.current.showModal(); refresh(); }}>
      <Bell size={20}/>
      {!!unread.length && <span>{unread.length}</span>}
    </button>
    <dialog ref={dialog} className="inbox" aria-labelledby="inbox-title">
      <div className="inbox-head">
        <h2 id="inbox-title">Notifications</h2>
        <button className="icon-button" aria-label="Close notifications" onClick={() => dialog.current.close()}><X size={21}/></button>
      </div>
      <div className="inbox-head">
        <span aria-live="polite">{unread.length} unread · Latest 50</span>
        {!!unread.length && <button className="link" disabled={saving} onClick={() => acknowledge(unread)}>Mark all shown as read</button>}
      </div>
      {error && <p role="alert" className="notice error">{error} <button className="link" onClick={refresh}>Retry</button></p>}
      {!error && !items && <p className="empty">Loading notifications…</p>}
      {!error && items?.length === 0 && <p className="empty">No notifications yet.</p>}
      {items?.map(item => <button key={item._id} disabled={saving}
        className={'inbox-row' + (item.readAt ? '' : ' unread')} onClick={() => acknowledge([item], item)}>
        {item.pickupBy ? <Clock size={19}/> : <BellRing size={18}/>}
        <span>
          <strong>{item.title}</strong>
          <span>{item.name}</span>
          <small>{item.pickupBy ? 'Pickup before ' + dateTime(item.pickupBy) : dateTime(item.at)}</small>
        </span>
        {!item.readAt && <i aria-label="Unread"/>}
      </button>)}
    </dialog>
  </>;
}
