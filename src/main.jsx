import React, { useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { ThemeProvider } from 'next-themes'
import { setupPWA } from '@/lib/pwaSetup'

// Register service worker + fix manifest/theme-color (platform overrides HTML head)
setupPWA();

function StartupSplash() {
  return (
    <div className="fixed inset-0 z-[9999] flex min-h-[100dvh] flex-col items-center justify-center bg-[#f7faff]">
      <div className="flex h-28 w-28 items-center justify-center rounded-[2rem] bg-[#0798d2] shadow-xl shadow-sky-900/10">
        <img src="/icons/auradental-icon-512.png" alt="AuraDental Cloud" className="h-20 w-20 object-contain" />
      </div>
      <img
        src="/assets/novex-studio-logo.svg"
        alt="NOVEX Studio"
        className="mt-7 h-auto w-[min(68vw,270px)] object-contain"
      />
    </div>
  );
}

function StartupGate() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => setReady(true), 3000);
    return () => window.clearTimeout(timeout);
  }, []);

  return ready ? <App /> : <StartupSplash />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
    <StartupGate />
  </ThemeProvider>
)