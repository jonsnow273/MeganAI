import { useState, useCallback, useEffect } from "react";

const API = "http://localhost:8000";

export interface SessionItem {
  session_id: string;
  created_at: string;
  updated_at?: string;
  message_count: number;
  preview: string;
}

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem("megan_token");
  if (token) {
    return { Authorization: `Bearer ${token}` };
  }
  return {};
}

export function useSessions(syncKeys: unknown[] = []) {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/chat/sessions`, {
        headers: getAuthHeader(),
      });
      if (res.ok) {
        const data = await res.json();
        setSessions(Array.isArray(data) ? data : []);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchSessions, ...syncKeys]);

  const deleteSession = useCallback(
    async (sessionId: string): Promise<boolean> => {
      try {
        const res = await fetch(`${API}/api/chat/history/${sessionId}`, {
          method: "DELETE",
          headers: getAuthHeader(),
        });
        if (res.ok) {
          setSessions((prev) => prev.filter((s) => s.session_id !== sessionId));
          return true;
        }
      } catch {
        // silent
      }
      return false;
    },
    []
  );

  return {
    sessions,
    loading,
    fetchSessions,
    deleteSession,
  };
}
