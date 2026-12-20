import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { Notice } from './ui';

export function RemotePanel({ path, token, revision, children }) {
  const [state, setState] = useState({});
  useEffect(() => {
    let active = true;
    setState({});
    api(path, { token }).then(data => {
      if (active) setState({ data });
    }).catch(error => {
      if (active) setState({ error: error.message });
    });
    return () => { active = false; };
  }, [path, token, revision]);

  if (state.error) return <Notice type="error">{state.error}</Notice>;
  if (!state.data) return <p role="status">Loading...</p>;
  return children(state.data);
}
