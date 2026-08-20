import { io } from 'socket.io-client';

let socket = null;

/**
 * Initialize authenticated socket.io-client connection
 */
export const connectSocket = (token) => {
  if (socket) {
    socket.disconnect();
  }

  // Connect directly to backend port 5000 (bypass proxy for clean WS handshakes)
  const backendUrl = 'http://127.0.0.1:5000';

  socket = io(backendUrl, {
    auth: { token },
    transports: ['websocket'],
    autoConnect: true,
  });

  return socket;
};

/**
 * Retrieve active socket connection instance
 */
export const getSocket = () => socket;

/**
 * Disconnect socket session
 */
export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
