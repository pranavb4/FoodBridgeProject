import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Brand } from './components/ui';
import { Auth } from './pages/Auth';
import { Dashboard } from './pages/Dashboard';
import { api } from './api';
import './styles.css';
import './theme.css';
function App(){
  const [session,setSession]=useState(null),[checking,setChecking]=useState(true);
  const [error, setError] = useState('');
  async function restore() {
    const token = sessionStorage.getItem('foodbridge-token');
    setChecking(true);
    setError('');
    try {
      if (token) {
        const { user } = await api('/auth/me', { token });
        setSession({ token, user });
      }
    } catch (err) {
      if (err.status === 401) logout();
      else setError(err.message);
    } finally { setChecking(false); }
  }
  useEffect(() => { restore(); }, []);
  if (error) return <main className="startup"><Brand/><p role="alert">{error}</p>
    <button className="primary" onClick={restore}>Retry connection</button>
    <button className="link" onClick={() => { logout(); setError(''); }}>Sign out</button>
  </main>;
  function onAuth(s){sessionStorage.setItem('foodbridge-token',s.token);setSession(s)}
  function logout(){sessionStorage.removeItem('foodbridge-token');setSession(null)}
  return checking?<div className="startup"><Brand/><p>Loading FoodBridge…</p></div>:session?<Dashboard key={session.user.id} session={session} onSession={onAuth} onLogout={logout}/>:<Auth onAuth={onAuth}/>;
}
createRoot(document.getElementById('root')).render(<App/>);
