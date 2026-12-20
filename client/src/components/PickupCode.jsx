import React, { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api, dateTime } from '../api';
import './pickup.css';

export function PickupCode({ donationId, token }) {
  const [ticket, setTicket] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ticket?.expires) return;
    const remaining = new Date(ticket.expires).getTime() - Date.now();
    const timer = setTimeout(() => setTicket({ needsRenewal: true }), Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [ticket]);

  async function reveal(renew = false) {
    setBusy(true);
    setError('');
    setTicket(null);
    try {
      const result = await api('/donations/' + donationId + '/pickup-code', {
        token, method: 'POST', body: { renew }
      });
      setTicket(result);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <section className="pickup-code" aria-label="Handover verification">
    {!ticket && <button type="button" className="link" disabled={busy} onClick={() => reveal()}>
      <KeyRound size={17}/>{busy ? 'Loading…' : 'Show pickup code'}
    </button>}
    {error && <p role="alert">{error}</p>}
    {ticket?.code && <>
      <p>Share with the assigned NGO only when handing over the food.</p>
      <strong aria-live="polite">{ticket.code}</strong>
      <p>Expires {dateTime(ticket.expires)}</p>
      <button type="button" className="link" onClick={() => setTicket(null)}>Hide code</button>
    </>}
    {ticket?.needsRenewal && <p>The code is unavailable, locked or expired.</p>}
    {ticket && <button type="button" className="link" disabled={busy} onClick={() => reveal(true)}>
      {ticket.code ? 'Replace code' : 'Generate new code'}
    </button>}
  </section>;
}
