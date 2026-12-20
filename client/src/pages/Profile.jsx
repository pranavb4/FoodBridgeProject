import React, { useState } from 'react';
import { Notice, roles } from '../components/ui';

export function Profile({ user, call, save, onLogout }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [name, setName] = useState(user.name);
  const review = ['donor','ngo'].includes(user.role) && name.trim() !== user.name;

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const password = form.getAttribute('name') === 'password';
    const { confirm, ...body } = Object.fromEntries(new FormData(form));
    setBusy(true);
    setMessage(null);
    try {
      if (password && body.newPassword !== confirm) throw new Error('New passwords must match.');
      const result = await call('/auth/' + form.getAttribute('name'), { method: 'PATCH', body });
      if (password) form.reset();
      else setName(result.user.name);
      save(result);
      setMessage({ text: password ? 'Password changed. Other sessions have expired.' : 'Profile saved.' });
    } catch (error) {
      if (error.status === 401) onLogout();
      else setMessage({ type: 'error', text: error.message });
    } finally { setBusy(false); }
  }

  return <>
    <p>{user.email} &middot; {roles[user.role]} &middot; {user.verified ? 'Verified' : 'Pending review'}</p>
    {message && <div role="status"><Notice type={message.type}>{message.text}</Notice></div>}
    <form className="panel" name="me" onSubmit={submit}>
      <h2>Profile details</h2>
      <div className="form-grid">
        <label className="field">Name or organisation<input required name="name" maxLength={100}
          value={name} onChange={event => setName(event.target.value)}/></label>
        <label className="field">City<input required name="city" maxLength={80} defaultValue={user.city}/></label>
      </div>
      {review && <Notice>Changing your name requires a new admin review. Verified actions will pause.</Notice>}
      <div className="modal-actions"><button className="primary" disabled={busy}>Save profile</button></div>
    </form>
    <form className="panel" name="password" onSubmit={submit}>
      <h2>Change password</h2>
      <p>Use at least 8 characters. Other sessions will expire.</p>
      <label className="field">Current password<input required name="currentPassword" type="password" autoComplete="current-password"/></label>
      <div className="form-grid">
        <label className="field">New password<input required minLength={8} name="newPassword" type="password" autoComplete="new-password"/></label>
        <label className="field">Confirm password<input required name="confirm" type="password" autoComplete="new-password"/></label>
      </div>
      <div className="modal-actions"><button disabled={busy} className="primary">Change password</button></div>
    </form>
  </>;
}
