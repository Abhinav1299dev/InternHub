import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api.js';

const Session = createContext(null);
export const useSession = () => useContext(Session);

/** The server may be restarting or waking up, so a failed start is retried before giving up on it. */
async function patiently(path) {
  for (const wait of [500, 1500, 4000, 8000]) {
    try {
      return await api.get(path);
    } catch (e) {
      if (e.status && e.status < 500) throw e;
      await new Promise((done) => { setTimeout(done, wait); });
    }
  }
  return api.get(path);
}

export function SessionProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [meta, setMeta] = useState({ departments: [], skills: [], demo: false });

  useEffect(() => {
    patiently('/auth/me').then((d) => setUser(d.user), () => setUser(null));
    patiently('/meta').then(setMeta, () => {});
    const ended = () => setUser(null);
    window.addEventListener('session-ended', ended);
    return () => window.removeEventListener('session-ended', ended);
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout');
    setUser(null);
  }, []);
  const value = useMemo(() => ({ user, setUser, logout, meta }), [user, logout, meta]);
  return <Session.Provider value={value}>{children}</Session.Provider>;
}
