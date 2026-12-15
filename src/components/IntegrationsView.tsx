import React, { useState, useEffect, useRef } from 'react';
import {
  Calendar as CalendarIcon,
  CheckSquare,
  ExternalLink,
  Plus,
  Trash2,
  RefreshCw,
  LogOut,
  Check,
  BookOpen,
  Link2,
  AlertCircle,
  Layers,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  initGoogleAuth,
  googleSignIn,
  googleLogout,
  fetchGoogleCalendarEvents,
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  fetchGoogleTaskLists,
  fetchGoogleTasks,
  createGoogleTask,
  updateGoogleTaskStatus,
  deleteGoogleTask,
  GoogleCalendarEvent,
  GoogleTaskList,
  GoogleTaskItem,
} from '../lib/googleWorkspace';
import { isTrustedOAuthOrigin } from '../lib/oauthOrigin';
import { getLocalDateStr, isSafeHttpUrl } from '../lib/storage';
import type { StudyAppLink } from './HomescreenWidgets';

interface IntegrationsViewProps {
  studyApps: StudyAppLink[];
  setStudyApps: React.Dispatch<React.SetStateAction<StudyAppLink[]>>;
  onNotify: (title: string, body: string) => void;
}

interface PendingConfirmAction {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

export const IntegrationsView: React.FC<IntegrationsViewProps> = ({
  studyApps,
  setStudyApps,
  onNotify,
}) => {
  // Google Workspace Auth State
  const [isCheckingGoogle, setIsCheckingGoogle] = useState(true);
  const [needsGoogleAuth, setNeedsGoogleAuth] = useState(true);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isGoogleLoggingIn, setIsGoogleLoggingIn] = useState(false);
  const [googleNotice, setGoogleNotice] = useState<string | null>(null);

  // Google Calendar & Tasks Data State
  const [gEvents, setGEvents] = useState<GoogleCalendarEvent[]>([]);
  const [gTaskLists, setGTaskLists] = useState<GoogleTaskList[]>([]);
  const [selectedTaskListId, setSelectedTaskListId] = useState<string>('');
  const [gTasks, setGTasks] = useState<GoogleTaskItem[]>([]);
  const [loadingGoogleData, setLoadingGoogleData] = useState(false);

  // Google Create Forms
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState(() => getLocalDateStr());
  const [newGTaskTitle, setNewGTaskTitle] = useState('');

  // Notion 3P OAuth State
  const [notionConnected, setNotionConnected] = useState(false);
  const [notionWorkspace, setNotionWorkspace] = useState<string | null>(null);
  const [notionConnecting, setNotionConnecting] = useState(false);
  const [notionError, setNotionError] = useState<string | null>(null);
  const [notionPages, setNotionPages] = useState<any[]>([]);
  const [loadingNotion, setLoadingNotion] = useState(false);
  const [selectedNotionPageId, setSelectedNotionPageId] = useState('');
  const [notionNoteTitle, setNotionNoteTitle] = useState('');
  const [notionNoteBody, setNotionNoteBody] = useState('');
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  // Studying Apps & AnkiConnect State
  const [ankiUrl, setAnkiUrl] = useState('http://127.0.0.1:8765');
  const [ankiStatus, setAnkiStatus] = useState<string | null>(null);
  const [ankiDecks, setAnkiDecks] = useState<string[]>([]);
  const [customAppName, setCustomAppName] = useState('');
  const [customAppUrl, setCustomAppUrl] = useState('');
  const [customAppCat, setCustomAppCat] = useState('Flashcards');

  // Confirmation Dialog for Workspace Mutations
  const [confirmModal, setConfirmModal] = useState<PendingConfirmAction | null>(null);

  // ---------------------------------------------------------
  // Google Workspace Auth & Fetching
  // ---------------------------------------------------------
  const loadGoogleWorkspaceData = async (token: string) => {
    setLoadingGoogleData(true);
    setGoogleNotice(null);
    try {
      const [events, lists] = await Promise.all([
        fetchGoogleCalendarEvents(token),
        fetchGoogleTaskLists(token),
      ]);
      setGEvents(events);
      setGTaskLists(lists);
      if (lists.length > 0) {
        const firstId = lists[0].id;
        setSelectedTaskListId(firstId);
        const listTasks = await fetchGoogleTasks(token, firstId);
        setGTasks(listTasks);
      } else {
        setGTasks([]);
      }
    } catch (err: any) {
      if (err.message === '401') {
        setNeedsGoogleAuth(true);
        setGoogleToken(null);
        setGoogleNotice('Your Google session expired. Please sign in again.');
      } else {
        setGoogleNotice(err.message || 'Could not load Google Workspace items.');
      }
    } finally {
      setLoadingGoogleData(false);
    }
  };

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (signedInUser, accessToken) => {
        setGoogleUser(signedInUser);
        setGoogleToken(accessToken);
        setNeedsGoogleAuth(false);
        setIsCheckingGoogle(false);
        loadGoogleWorkspaceData(accessToken);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
        setNeedsGoogleAuth(true);
        setIsCheckingGoogle(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleGoogleLogin = async () => {
    setIsGoogleLoggingIn(true);
    setGoogleNotice(null);
    try {
      const res = await googleSignIn();
      setGoogleToken(res.accessToken);
      setGoogleUser(res.user);
      setNeedsGoogleAuth(false);
      await loadGoogleWorkspaceData(res.accessToken);
    } catch (err: any) {
      setGoogleNotice(
        err?.message || 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsGoogleLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await googleLogout();
    setGoogleUser(null);
    setGoogleToken(null);
    setNeedsGoogleAuth(true);
    setGEvents([]);
    setGTasks([]);
    setGTaskLists([]);
  };

  // ---------------------------------------------------------
  // Notion OAuth Popup & API
  // ---------------------------------------------------------
  const checkNotionStatus = async () => {
    try {
      const res = await fetch('/api/auth/status', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setNotionConnected(Boolean(data.connected));
        setNotionWorkspace(data.workspaceName || null);
        if (data.connected) {
          fetchNotionPages();
        }
      }
    } catch {
      // Ignore network hiccup
    }
  };

  const fetchNotionPages = async () => {
    setLoadingNotion(true);
    try {
      const res = await fetch('/api/notion/search', { credentials: 'include' });
      const data = await res.json();
      if (res.ok) {
        const results = data.results || [];
        setNotionPages(results);
        if (results.length > 0 && !selectedNotionPageId) {
          setSelectedNotionPageId(results[0].id);
        }
      } else {
        setNotionError(data.error || 'Could not load Notion pages.');
      }
    } catch {
      setNotionError('Failed to connect to Notion search endpoint.');
    } finally {
      setLoadingNotion(false);
    }
  };

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    checkNotionStatus();
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setNotionConnecting(false);
        setNotionError(null);
        checkNotionStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setNotionConnecting(false);
        setNotionError(event.data.error || 'Notion authentication failed');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, []);

  const handleNotionConnect = async () => {
    setNotionError(null);
    setNotionConnecting(true);
    try {
      const resp = await fetch('/api/auth/url', { credentials: 'include' });
      const data = await resp.json();
      if (!resp.ok || !data.url) {
        throw new Error(data.error || 'Notion OAuth is not configured yet.');
      }

      const popup = window.open(data.url, 'oauth_popup', 'width=600,height=700');
      if (!popup) {
        setNotionConnecting(false);
        setNotionError('Please allow popups for this site to connect Notion.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setNotionConnecting(false);
        await checkNotionStatus();
      }, 500);
    } catch (err: any) {
      setNotionConnecting(false);
      setNotionError(err?.message || 'Notion OAuth error');
    }
  };

  const handleNotionDisconnect = async () => {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setNotionError(data.error || 'Could not disconnect Notion.');
        return;
      }
      setNotionConnected(false);
      setNotionWorkspace(null);
      setNotionPages([]);
    } catch {
      setNotionError('Network error disconnecting Notion.');
    }
  };

  // ---------------------------------------------------------
  // AnkiConnect & Studying Apps
  // ---------------------------------------------------------
  const testAnkiConnect = async () => {
    setAnkiStatus('Connecting to local AnkiConnect...');
    try {
      const res = await fetch(ankiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'deckNames', version: 6 }),
      });
      const data = await res.json();
      if (Array.isArray(data.result)) {
        setAnkiDecks(data.result);
        setAnkiStatus(`Connected! Found ${data.result.length} Anki deck(s).`);
        onNotify('Anki Connected', `Synced ${data.result.length} decks from AnkiConnect.`);
      } else {
        setAnkiStatus(data.error || 'Unexpected AnkiConnect response.');
      }
    } catch {
      setAnkiStatus(
        'Could not reach AnkiConnect on your machine. Ensure Anki Desktop + AnkiConnect (add-on 2055492159) is open.'
      );
    }
  };

  const handleAddCustomStudyApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customAppName.trim() || !customAppUrl.trim()) return;
    let validUrl = customAppUrl.trim();
    if (!/^https?:\/\//i.test(validUrl)) validUrl = `https://${validUrl}`;
    if (!isSafeHttpUrl(validUrl)) {
      onNotify('Invalid URL', 'Please enter a valid http:// or https:// web address.');
      return;
    }
    const newApp: StudyAppLink = {
      id: Date.now().toString(),
      name: customAppName.trim(),
      url: validUrl,
      category: customAppCat,
      pinned: true,
    };
    setStudyApps([newApp, ...studyApps]);
    setCustomAppName('');
    setCustomAppUrl('');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm">
        <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
          Connected Ecosystem
        </span>
        <h2 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1">
          Integrations &amp; Studying Apps
        </h2>
        <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] mt-1">
          Link your Google Calendar, Google Tasks, Notion workspace, Anki decks, and favorite studying apps into one cohesive scholarly studio.
        </p>
      </div>

      {/* 1. Google Calendar & Google Tasks */}
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8DEC8] dark:border-[#3D352E] pb-4">
          <div>
            <span className="font-editorial text-[10px] tracking-widest text-[#C29577] uppercase">
              Google Workspace Sync
            </span>
            <h3 className="font-display text-lg font-bold text-[#4A0E12] dark:text-[#F4EFEA]">
              Google Calendar &amp; Google Tasks
            </h3>
          </div>

          {!needsGoogleAuth && googleUser && (
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#6B5B52] dark:text-[#B5A89E]">
                {googleUser.email}
              </span>
              <button
                onClick={() => googleToken && loadGoogleWorkspaceData(googleToken)}
                className="p-2 border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl hover:bg-black/5 cursor-pointer"
                title="Refresh Google Data"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingGoogleData ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={handleGoogleSignOut}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs hover:bg-black/5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            </div>
          )}
        </div>

        {googleNotice && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{googleNotice}</span>
          </div>
        )}

        {isCheckingGoogle ? (
          <div className="py-8 text-center text-xs text-[#6B5B52] animate-pulse">
            Checking Google Workspace connection...
          </div>
        ) : needsGoogleAuth ? (
          <div className="p-6 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] flex flex-col items-center text-center space-y-4">
            <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] max-w-md leading-relaxed">
              Connect your Google account to view, add, and manage your live <strong>Google Calendar</strong> events and <strong>Google Tasks</strong> directly inside Aethel Study.
            </p>
            <button
              onClick={handleGoogleLogin}
              disabled={isGoogleLoggingIn}
              className="inline-flex items-center gap-3 px-5 py-2.5 bg-white hover:bg-gray-50 text-[#1F1F1F] border border-[#747775] rounded-full shadow-xs text-sm font-medium transition cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4" viewBox="0 0 48 48">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>{isGoogleLoggingIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Live Google Calendar Column */}
            <div className="bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA] flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-[#E5B869]" />
                  <span>Upcoming Google Calendar Events</span>
                </h4>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="New study session title..."
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-xs"
                />
                <input
                  type="date"
                  value={newEventDate}
                  onChange={(e) => setNewEventDate(e.target.value)}
                  className="px-2 py-1.5 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-xs"
                />
                <button
                  onClick={() => {
                    if (!newEventTitle.trim() || !googleToken) return;
                    setConfirmModal({
                      title: 'Create Google Calendar Event?',
                      description: `Add "${newEventTitle.trim()}" on ${newEventDate} (09:00–10:00) to your primary Google Calendar?`,
                      confirmLabel: 'Create Event',
                      onConfirm: async () => {
                        await createGoogleCalendarEvent(googleToken, newEventTitle.trim(), newEventDate);
                        setNewEventTitle('');
                        await loadGoogleWorkspaceData(googleToken);
                      },
                    });
                  }}
                  className="px-3 py-1.5 bg-[#4A0E12] text-[#FAF5ED] text-xs rounded-lg cursor-pointer"
                >
                  Add
                </button>
              </div>

              {loadingGoogleData ? (
                <div className="space-y-2 py-4">
                  <div className="h-10 bg-black/5 rounded-lg animate-pulse" />
                  <div className="h-10 bg-black/5 rounded-lg animate-pulse" />
                </div>
              ) : gEvents.length === 0 ? (
                <p className="text-xs text-[#6B5B52] italic text-center py-6">
                  No upcoming events found on your primary calendar.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {gEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-2.5 bg-white dark:bg-[#201D1A] rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] flex justify-between items-center text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate">{ev.summary || '(Untitled Event)'}</div>
                        <div className="text-[10px] text-[#C29577]">
                          {ev.start?.dateTime
                            ? new Date(ev.start.dateTime).toLocaleString()
                            : ev.start?.date}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          if (!googleToken) return;
                          setConfirmModal({
                            title: 'Delete Google Calendar Event?',
                            description: `Permanently delete "${ev.summary || 'this event'}" from your Google Calendar?`,
                            confirmLabel: 'Delete Event',
                            onConfirm: async () => {
                              await deleteGoogleCalendarEvent(googleToken, ev.id);
                              await loadGoogleWorkspaceData(googleToken);
                            },
                          });
                        }}
                        className="text-[#6B5B52] hover:text-red-700 ml-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live Google Tasks Column */}
            <div className="bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA] flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-[#E5B869]" />
                  <span>Google Tasks</span>
                </h4>
                {gTaskLists.length > 0 && (
                  <select
                    value={selectedTaskListId}
                    onChange={async (e) => {
                      const nextId = e.target.value;
                      setSelectedTaskListId(nextId);
                      if (googleToken) {
                        try {
                          const items = await fetchGoogleTasks(googleToken, nextId);
                          setGTasks(items);
                        } catch (err: any) {
                          if (err?.message === '401') {
                            setNeedsGoogleAuth(true);
                            setGoogleToken(null);
                            setGoogleNotice('Your Google session expired. Please sign in again.');
                          } else {
                            setGoogleNotice(err?.message || 'Could not load tasks for selected list.');
                          }
                        }
                      }
                    }}
                    className="px-2 py-1 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-xs"
                  >
                    {gTaskLists.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add a Google Task..."
                  value={newGTaskTitle}
                  onChange={(e) => setNewGTaskTitle(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-xs"
                />
                <button
                  onClick={() => {
                    if (!newGTaskTitle.trim() || !googleToken || !selectedTaskListId) return;
                    setConfirmModal({
                      title: 'Create Google Task?',
                      description: `Add "${newGTaskTitle.trim()}" to your Google Tasks list?`,
                      confirmLabel: 'Create Task',
                      onConfirm: async () => {
                        await createGoogleTask(googleToken, selectedTaskListId, newGTaskTitle.trim());
                        setNewGTaskTitle('');
                        const items = await fetchGoogleTasks(googleToken, selectedTaskListId);
                        setGTasks(items);
                      },
                    });
                  }}
                  className="px-3 py-1.5 bg-[#4A0E12] text-[#FAF5ED] text-xs rounded-lg cursor-pointer"
                >
                  Add
                </button>
              </div>

              {loadingGoogleData ? (
                <div className="space-y-2 py-4">
                  <div className="h-10 bg-black/5 rounded-lg animate-pulse" />
                  <div className="h-10 bg-black/5 rounded-lg animate-pulse" />
                </div>
              ) : gTasks.length === 0 ? (
                <p className="text-xs text-[#6B5B52] italic text-center py-6">
                  No tasks found in this Google Tasks list.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {gTasks.map((t) => (
                    <div
                      key={t.id}
                      className="p-2.5 bg-white dark:bg-[#201D1A] rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] flex justify-between items-center text-xs"
                    >
                      <button
                        onClick={() => {
                          if (!googleToken || !selectedTaskListId) return;
                          const actionLabel = t.status === 'completed' ? 'reopen' : 'mark complete';
                          setConfirmModal({
                            title: 'Update Google Task?',
                            description: `Confirm you want to ${actionLabel} "${t.title}" in Google Tasks?`,
                            confirmLabel: 'Update Task',
                            onConfirm: async () => {
                              await updateGoogleTaskStatus(googleToken, selectedTaskListId, t);
                              const items = await fetchGoogleTasks(googleToken, selectedTaskListId);
                              setGTasks(items);
                            },
                          });
                        }}
                        className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            t.status === 'completed'
                              ? 'bg-[#4A0E12] border-[#4A0E12] text-[#E5B869]'
                              : 'border-[#C29577]'
                          }`}
                        >
                          {t.status === 'completed' && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span
                          className={`truncate ${
                            t.status === 'completed' ? 'line-through text-[#6B5B52]' : ''
                          }`}
                        >
                          {t.title}
                        </span>
                      </button>
                      <button
                        onClick={() => {
                          if (!googleToken || !selectedTaskListId) return;
                          setConfirmModal({
                            title: 'Delete Google Task?',
                            description: `Permanently delete "${t.title}" from Google Tasks?`,
                            confirmLabel: 'Delete Task',
                            onConfirm: async () => {
                              await deleteGoogleTask(googleToken, selectedTaskListId, t.id);
                              const items = await fetchGoogleTasks(googleToken, selectedTaskListId);
                              setGTasks(items);
                            },
                          });
                        }}
                        className="text-[#6B5B52] hover:text-red-700 ml-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2. Notion Integration */}
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8DEC8] dark:border-[#3D352E] pb-4">
          <div>
            <span className="font-editorial text-[10px] tracking-widest text-[#C29577] uppercase">
              Knowledge Base Sync
            </span>
            <h3 className="font-display text-lg font-bold text-[#4A0E12] dark:text-[#F4EFEA]">
              Notion Workspace
            </h3>
          </div>
          {notionConnected ? (
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 bg-green-100 dark:bg-green-950/40 text-green-800 dark:text-green-300 text-xs rounded-lg">
                Connected{notionWorkspace ? `: ${notionWorkspace}` : ''}
              </span>
              <button
                onClick={handleNotionDisconnect}
                className="px-3 py-1.5 border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs cursor-pointer"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              onClick={handleNotionConnect}
              disabled={notionConnecting}
              className="px-4 py-2 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow cursor-pointer disabled:opacity-60"
            >
              {notionConnecting ? 'Connecting Notion...' : 'Connect Notion Workspace'}
            </button>
          )}
        </div>

        {notionError && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-900 dark:text-amber-200">
            {notionError}
          </div>
        )}

        {!notionConnected ? (
          <div className="p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] text-xs text-[#6B5B52] dark:text-[#B5A89E] space-y-2">
            <p>
              Connect your Notion account to browse study pages and push notes directly from Aethel Study.
            </p>
            <p className="text-[11px]">
              Callback URI for Notion Developer Settings:{' '}
              <code className="px-1.5 py-0.5 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] rounded">
                {`${window.location.origin}/auth/callback`}
              </code>
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#FAF5ED] dark:bg-[#161412] p-4 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold">Accessible Notion Pages</span>
                <button
                  onClick={fetchNotionPages}
                  className="text-xs text-[#C29577] hover:text-[#4A0E12] cursor-pointer"
                >
                  {loadingNotion ? 'Loading...' : 'Refresh'}
                </button>
              </div>
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {notionPages.length === 0 ? (
                  <p className="text-xs italic text-[#6B5B52]">No shared Notion pages found.</p>
                ) : (
                  notionPages.map((p: any) => {
                    const pageTitle =
                      p.properties?.title?.title?.[0]?.plain_text ||
                      p.title?.[0]?.plain_text ||
                      'Untitled Notion Item';
                    return (
                      <div
                        key={p.id}
                        className="p-2 bg-white dark:bg-[#201D1A] rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] flex justify-between items-center text-xs"
                      >
                        <span className="truncate">{pageTitle}</span>
                        {p.url && (
                          <a
                            href={p.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#C29577] hover:text-[#4A0E12] ml-2"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="bg-[#FAF5ED] dark:bg-[#161412] p-4 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] space-y-2">
              <span className="font-display text-xs font-bold block">Send Note to Notion</span>
              <select
                value={selectedNotionPageId}
                onChange={(e) => setSelectedNotionPageId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-xs"
              >
                <option value="">Select parent Notion page...</option>
                {notionPages.map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.properties?.title?.title?.[0]?.plain_text || p.id}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="New page title..."
                value={notionNoteTitle}
                onChange={(e) => setNotionNoteTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-xs"
              />
              <textarea
                rows={2}
                placeholder="Study note content..."
                value={notionNoteBody}
                onChange={(e) => setNotionNoteBody(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-xs"
              />
              <button
                onClick={async () => {
                  if (!selectedNotionPageId || !notionNoteTitle.trim()) return;
                  try {
                    const res = await fetch('/api/notion/pages', {
                      method: 'POST',
                      credentials: 'include',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        parentPageId: selectedNotionPageId,
                        title: notionNoteTitle.trim(),
                        content: notionNoteBody.trim(),
                      }),
                    });
                    if (res.ok) {
                      setNotionNoteTitle('');
                      setNotionNoteBody('');
                      fetchNotionPages();
                      onNotify('Sent to Notion', 'Created a new study page in your Notion workspace.');
                    } else {
                      const err = await res.json().catch(() => ({}));
                      setNotionError(err.error || 'Could not create Notion page.');
                    }
                  } catch {
                    setNotionError('Network error while creating Notion page.');
                  }
                }}
                className="w-full py-2 bg-[#4A0E12] text-[#FAF5ED] text-xs rounded-xl cursor-pointer"
              >
                Create Notion Page
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. Studying Apps Hub & AnkiConnect */}
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-5">
        <div>
          <span className="font-editorial text-[10px] tracking-widest text-[#C29577] uppercase">
            Academic Toolkit
          </span>
          <h3 className="font-display text-lg font-bold text-[#4A0E12] dark:text-[#F4EFEA]">
            Studying Apps &amp; AnkiConnect Bridge
          </h3>
        </div>

        {/* AnkiConnect Bridge */}
        <div className="p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#4A0E12] dark:text-[#E5B869]" />
              <span className="font-display font-bold text-sm">Anki Desktop Bridge (AnkiConnect)</span>
            </div>
            <div className="flex gap-2">
              <input
                type="url"
                value={ankiUrl}
                onChange={(e) => setAnkiUrl(e.target.value)}
                className="px-2.5 py-1 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-xs"
              />
              <button
                onClick={testAnkiConnect}
                className="px-3 py-1.5 bg-[#4A0E12] text-[#FAF5ED] text-xs rounded-lg cursor-pointer"
              >
                Test Bridge
              </button>
            </div>
          </div>
          {ankiStatus && <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E]">{ankiStatus}</p>}
          {ankiDecks.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {ankiDecks.map((d) => (
                <span
                  key={d}
                  className="px-2 py-0.5 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] rounded text-[11px]"
                >
                  {d}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Add Custom Study App */}
        <form onSubmit={handleAddCustomStudyApp} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Studying App Name (e.g. Quizlet, Zotero)..."
            value={customAppName}
            onChange={(e) => setCustomAppName(e.target.value)}
            className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          />
          <input
            type="text"
            placeholder="App URL (e.g. https://quizlet.com)..."
            value={customAppUrl}
            onChange={(e) => setCustomAppUrl(e.target.value)}
            className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          />
          <select
            value={customAppCat}
            onChange={(e) => setCustomAppCat(e.target.value)}
            className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          >
            <option value="Flashcards">Flashcards</option>
            <option value="Research">Research &amp; Citations</option>
            <option value="Courses">Courses</option>
            <option value="Focus">Focus &amp; Reading</option>
          </select>
          <button
            type="submit"
            className="py-2 px-4 bg-[#4A0E12] text-[#FAF5ED] text-xs font-serif rounded-xl flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Study App</span>
          </button>
        </form>

        {/* Connected Studying Apps Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {studyApps.map((app) => (
            <div
              key={app.id}
              className="p-3.5 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl flex items-center justify-between"
            >
              <div className="min-w-0">
                <span className="text-[10px] font-editorial text-[#C29577] uppercase">
                  {app.category}
                </span>
                <div className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA] truncate">
                  {app.name}
                </div>
              </div>
              <div className="flex items-center gap-2 ml-2">
                <a
                  href={isSafeHttpUrl(app.url) ? app.url : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-[#4A0E12] dark:text-[#E5B869] hover:bg-[#E8DEC8]/30"
                  title={`Open ${app.name}`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  onClick={() => setStudyApps(studyApps.filter((a) => a.id !== app.id))}
                  className="p-2 text-[#6B5B52] hover:text-red-700 cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Explicit Confirmation Modal for Workspace Mutations */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="max-w-sm w-full bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-2xl space-y-4">
            <h4 className="font-display font-bold text-lg text-[#4A0E12] dark:text-[#F4EFEA]">
              {confirmModal.title}
            </h4>
            <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] leading-relaxed">
              {confirmModal.description}
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setConfirmModal(null)}
                className="flex-1 py-2 border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const action = confirmModal.onConfirm;
                  setConfirmModal(null);
                  try {
                    await action();
                  } catch (err: any) {
                    if (err?.message === '401') {
                      setNeedsGoogleAuth(true);
                      setGoogleToken(null);
                      setGoogleNotice('Your Google session expired. Please sign in again.');
                    } else {
                      setGoogleNotice(err?.message || 'Google Workspace action failed.');
                    }
                  }
                }}
                className="flex-1 py-2 bg-[#4A0E12] text-[#FAF5ED] rounded-xl text-xs cursor-pointer"
              >
                {confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
