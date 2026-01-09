import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { toast } from 'sonner';

const WebSocketContext = createContext(null);

const WS_URL = process.env.REACT_APP_BACKEND_URL?.replace('https://', 'wss://').replace('http://', 'ws://');

export function WebSocketProvider({ children }) {
  const { user } = useAuth();
  const [connected, setConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState(null);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const pingIntervalRef = useRef(null);
  const userIdRef = useRef(null);

  useEffect(() => {
    userIdRef.current = user?.user_id;
  }, [user?.user_id]);

  useEffect(() => {
    const connectWs = () => {
      if (!userIdRef.current || wsRef.current?.readyState === WebSocket.OPEN) return;

      try {
        wsRef.current = new WebSocket(`${WS_URL}/ws/${userIdRef.current}`);

        wsRef.current.onopen = () => {
          setConnected(true);
          console.log('WebSocket connected');

          // Start ping interval
          pingIntervalRef.current = setInterval(() => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send('ping');
            }
          }, 30000);
        };

        wsRef.current.onmessage = (event) => {
          if (event.data === 'pong') return;

          try {
            const data = JSON.parse(event.data);
            setLastMessage(data);

            // Handle notifications
            if (data.type === 'notification') {
              toast(data.notification.title, {
                description: data.notification.message,
              });
            }
          } catch (e) {
            console.error('Failed to parse WebSocket message:', e);
          }
        };

        wsRef.current.onclose = () => {
          setConnected(false);
          console.log('WebSocket disconnected');

          // Clear ping interval
          if (pingIntervalRef.current) {
            clearInterval(pingIntervalRef.current);
          }

          // Attempt reconnect after 5 seconds
          reconnectTimeoutRef.current = setTimeout(() => {
            connectWs();
          }, 5000);
        };

        wsRef.current.onerror = (error) => {
          console.error('WebSocket error:', error);
        };
      } catch (error) {
        console.error('Failed to connect WebSocket:', error);
      }
    };

    const disconnectWs = () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setConnected(false);
    };

    if (user?.user_id) {
      connectWs();
    } else {
      disconnectWs();
    }

    return () => {
      disconnectWs();
    };
  }, [user?.user_id]);

  return (
    <WebSocketContext.Provider value={{ connected, lastMessage }}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
}
