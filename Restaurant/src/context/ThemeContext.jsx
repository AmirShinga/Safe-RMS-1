import { createContext, useContext, useState, useEffect } from 'react';

const ACCENTS = {
  orange: { name: 'Orange', primary: '#f97316', hover: '#ea580c', light: 'rgba(249,115,22,0.2)', shadow: 'rgba(249,115,22,0.3)' },
  teal: { name: 'Teal', primary: '#06b6d4', hover: '#0891b2', light: 'rgba(6,182,212,0.2)', shadow: 'rgba(6,182,212,0.3)' },
  violet: { name: 'Violet', primary: '#8b5cf6', hover: '#7c3aed', light: 'rgba(139,92,246,0.2)', shadow: 'rgba(139,92,246,0.3)' },
};

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'light';
  });

  const [accent, setAccent] = useState(() => {
    return localStorage.getItem('accent') || 'orange';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    const a = ACCENTS[accent];
    if (a) {
      const root = document.documentElement;
      root.style.setProperty('--accent-primary', a.primary);
      root.style.setProperty('--accent-hover', a.hover);
      root.style.setProperty('--accent-light', a.light);
      root.style.setProperty('--accent-shadow', a.shadow);
      localStorage.setItem('accent', accent);
    }
  }, [accent]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  const setAccentColor = (color) => {
    setAccent(color);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, accent, setAccentColor, ACCENTS }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
