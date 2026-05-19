import { createContext, useContext, useState, useEffect } from 'react';

const UserContext = createContext();

export const UserProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = () => {
    try {
      const savedUser = localStorage.getItem('currentUser');
      if (savedUser) {
        setCurrentUser(JSON.parse(savedUser));
      } else {
        setCurrentUser(null);
      }
    } catch (err) {
      console.error('Failed to parse currentUser', err);
      setCurrentUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUser();

    // Listen for storage changes (when logging in/out in another tab or after login)
    window.addEventListener('storage', loadUser);
    // Custom event for same-tab login
    window.addEventListener('userChanged', loadUser);

    return () => {
      window.removeEventListener('storage', loadUser);
      window.removeEventListener('userChanged', loadUser);
    };
  }, []);

  const login = (userData) => {
    setCurrentUser(userData.user);
    localStorage.setItem('currentUser', JSON.stringify(userData.user));
    window.dispatchEvent(new Event('userChanged')); // Trigger update
  };

  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('currentUser');
    window.dispatchEvent(new Event('userChanged'));
  };

  return (
    <UserContext.Provider value={{ currentUser, loading, login, logout }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => useContext(UserContext);