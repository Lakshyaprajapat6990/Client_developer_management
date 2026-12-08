import { createContext, useContext, useState } from 'react';
const Ctx = createContext(null);
export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const toggle = () => {
    const next = !dark; setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('wh-theme', next ? 'dark' : 'light'); } catch { /* ignore */ }
  };
  return <Ctx.Provider value={{ dark, toggle }}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);
