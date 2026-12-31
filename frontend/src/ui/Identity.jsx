import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export function Identity() {
  return <span className="identity">
    <svg width="35" height="35" viewBox="0 0 40 40" aria-hidden="true" fill="currentColor">
      <path d="M2 10 20 1l18 9-18 9zM2 14l16 8v7L2 21zM38 14l-16 8v7l16-8zM2 25l16 8v6L2 31zM38 25l-16 8v6l16-8z"/>
    </svg>
    <span>Inceptron</span>
  </span>;
}

export function ThemeButton() {
  const {theme,toggleTheme}=useTheme();
  const dark=theme==='dark';
  const Icon=dark?Sun:Moon;
  const label='Switch to '+(dark?'light':'dark')+' mode';
  return <button type="button" className="i-icon mode" onClick={toggleTheme} title={label} aria-label={label}>
    <Icon key={theme} size={18}/>
  </button>;
}

export function CampusTime() {
  const [now,update]=useState(new Date());
  useEffect(()=>{
    const timer=setInterval(()=>update(new Date()),30000);
    return ()=>clearInterval(timer);
  },[]);
  return <time dateTime={now.toISOString()}>{now.toLocaleTimeString('en-US',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'})} IST</time>;
}
