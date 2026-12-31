import { createContext, useContext, useState, useEffect } from 'react';

export const COLOR_THEMES = [
  { id: 'ember', name: 'Terracotta', color:'#ce4821', primaryColor:'#ce4821', secondaryColor:'#252320', gradient:'linear-gradient(130deg,#ce4821,#f69161)', badge:'Default' },
  { id: 'green', name: 'Lime Green',  color: '#84cc16', primaryColor: '#84cc16', secondaryColor: '#1e293b', gradient: 'linear-gradient(135deg, #65a30d, #84cc16)' },
  { id: 'cyan',  name: 'Aqua Cyan',   color: '#06b6d4', primaryColor: '#06b6d4', secondaryColor: '#0f172a', gradient: 'linear-gradient(135deg, #0891b2, #06b6d4)', badge: 'Cool' },
  { id: 'red',   name: 'Crimson Red', color: '#ef4444', primaryColor: '#ef4444', secondaryColor: '#18181b', gradient: 'linear-gradient(135deg, #dc2626, #ef4444)', badge: 'Bold' },
];

const VALID_THEME_IDS = new Set(COLOR_THEMES.map((t) => t.id));
const normalizeColorTheme = (val) => (VALID_THEME_IDS.has(val) ? val : 'ember');

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'light';
  });

  const [colorTheme, setColorThemeState] = useState(() => {
    return normalizeColorTheme(localStorage.getItem('colorTheme'));
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', colorTheme);
    document.documentElement.dataset.accent = colorTheme;
    localStorage.setItem('colorTheme', colorTheme);
  }, [colorTheme]);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(() => {
        setTheme(nextTheme);
      });
    } else {
      setTheme(nextTheme);
    }
  };

  const setColorTheme = (newColor) => {
    const safeColor = normalizeColorTheme(newColor);
    if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(() => {
        setColorThemeState(safeColor);
      });
    } else {
      setColorThemeState(safeColor);
    }
  };

  return (
    <ThemeContext.Provider value={{
      theme,
      setTheme,
      toggleTheme,
      colorTheme,
      setColorTheme,
      colorThemes: COLOR_THEMES
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
