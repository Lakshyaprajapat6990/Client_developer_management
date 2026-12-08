// Applies the saved light/dark theme before React renders, to avoid a flash.
try {
  const t = localStorage.getItem('wh-theme');
  if (t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.classList.add('dark');
} catch { /* storage unavailable */ }
