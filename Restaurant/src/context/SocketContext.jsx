import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useUser } from '../context/UserContext';

const SocketContext = createContext();

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }) => {
  const { currentUser } = useUser();
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const hostname = window.location.hostname;
    const protocol = window.location.protocol;
    const socketUrl = `${protocol}//${hostname}:5000`;

    const newSocket = io(socketUrl, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity, // Try forever
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      randomizationFactor: 0.5,
      transports: ['websocket', 'polling'],
      forceNew: true,
    });

    newSocket.on('connect', () => {
      console.log('Socket.io connected:', newSocket.id);
      // Join room if user is logged in
      if (currentUser?.id) {
        newSocket.emit('join-user-room', currentUser.id);
        console.log(`Joined user room: user-${currentUser.id}`);
      }
    });

    newSocket.on('disconnect', (reason) => {
      console.log('Socket.io disconnected:', reason);
    });

    newSocket.on('connect_error', (err) => {
      console.error('Socket connection error:', err.message);
    });

    newSocket.on('pong', () => {
      console.log('Pong received from server');
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []); // Remove currentUser from deps to avoid re-creating socket

  // Re-join room when currentUser changes (e.g. login)
  useEffect(() => {
    if (socket && currentUser?.id) {
      socket.emit('join-user-room', currentUser.id);
      console.log(`Re-joined user room on user change: user-${currentUser.id}`);
    }
  }, [socket, currentUser?.id]);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
};