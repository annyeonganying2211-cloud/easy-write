import { useEffect, useRef, useState, useCallback } from 'react';
import { CollaboratorPresence } from '../types';

export function useRealtime(
  onProjectUpdated?: (project: any) => void,
  onActivityNew?: (activity: any) => void
) {
  const [collaborators, setCollaborators] = useState<CollaboratorPresence[]>([]);
  const [currentUser, setCurrentUser] = useState<CollaboratorPresence | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/ws`;

    let socket: WebSocket;
    let reconnectTimeout: any;

    function connect() {
      try {
        socket = new WebSocket(wsUrl);
        wsRef.current = socket;

        socket.onopen = () => {
          setIsConnected(true);
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            const { event: evType, payload } = data;

            switch (evType) {
              case 'init':
                setCurrentUser(payload.currentUser);
                setCollaborators(payload.collaborators || []);
                break;
              case 'presence:sync':
                setCollaborators(payload);
                break;
              case 'presence:joined':
                setCollaborators(prev => {
                  const filtered = prev.filter(c => c.id !== payload.id);
                  return [...filtered, payload];
                });
                break;
              case 'presence:left':
                setCollaborators(prev => prev.filter(c => c.id !== payload.id));
                break;
              case 'project:updated':
              case 'project:created':
                if (onProjectUpdated) onProjectUpdated(payload);
                break;
              case 'activity:new':
                if (onActivityNew) onActivityNew(payload);
                break;
              default:
                break;
            }
          } catch (e) {
            console.error('WS parse error:', e);
          }
        };

        socket.onclose = () => {
          setIsConnected(false);
          // Auto reconnect after 3 seconds
          reconnectTimeout = setTimeout(connect, 3000);
        };

        socket.onerror = (err) => {
          console.warn('WS error:', err);
          socket.close();
        };
      } catch (e) {
        console.warn('WS connection failed, retry scheduled:', e);
        reconnectTimeout = setTimeout(connect, 3000);
      }
    }

    connect();

    return () => {
      clearTimeout(reconnectTimeout);
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  const updatePresence = useCallback((activeProjectId?: string, activeSection?: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        event: 'presence:update',
        payload: { activeProjectId, activeSection },
      }));
    }
  }, []);

  const broadcastProjectChange = useCallback((project: any) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        event: 'project:mutate',
        payload: project,
      }));
    }
  }, []);

  return {
    collaborators,
    currentUser,
    isConnected,
    updatePresence,
    broadcastProjectChange,
  };
}
