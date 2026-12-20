import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Brand } from './components/ui';
import { Auth } from './pages/Auth';
import { Dashboard } from './pages/Dashboard';
import { api } from './api';
import './styles.css';
function App(){
  const [session,setSession]=useState(null),[checking,setChecking]=useState(true);
  useEffect(()=>{const token=sessionStorage.getItem('foodbridge-token');if(!token){setChecking(false);return;}api('/auth/me',{token}).then(({user})=>setSession({token,user})).catch(()=>sessionStorage.removeItem('foodbridge-token')).finally(()=>setChecking(false));},[]);
  function onAuth(s){sessionStorage.setItem('foodbridge-token',s.token);setSession(s)}
  function logout(){sessionStorage.removeItem('foodbridge-token');setSession(null)}
  return checking?<div className="startup"><Brand/><p>Loading FoodBridge…</p></div>:session?<Dashboard key={session.user.id} session={session} onSession={onAuth} onLogout={logout}/>:<Auth onAuth={onAuth}/>;
}
createRoot(document.getElementById('root')).render(<App/>);
