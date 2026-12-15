import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/tasks',
];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}

let isSigningIn = false;
// In-memory only per workspace-integration security rules (never localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user && cachedAccessToken) {
      if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google Workspace access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getGoogleAccessToken = (): string | null => cachedAccessToken;

export const googleLogout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};

// ---------------------------------------------------------
// Google Calendar API Helpers
// ---------------------------------------------------------
export interface GoogleCalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  htmlLink?: string;
}

export async function fetchGoogleCalendarEvents(token: string): Promise<GoogleCalendarEvent[]> {
  const timeMin = new Date().toISOString();
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(timeMin)}&singleEvents=true&orderBy=startTime&maxResults=25`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (res.status === 401) throw new Error('401');
  if (!res.ok) throw new Error('Failed to load Google Calendar events.');
  const data = await res.json();
  return data.items || [];
}

export async function createGoogleCalendarEvent(
  token: string,
  summary: string,
  dateStr: string,
  startTime = '09:00',
  endTime = '10:00'
): Promise<GoogleCalendarEvent> {
  const start = new Date(`${dateStr}T${startTime}:00`);
  const end = new Date(`${dateStr}T${endTime}:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error('Please choose a valid event date.');
  }
  const startDateTime = start.toISOString();
  const endDateTime = end.toISOString();
  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary,
      start: { dateTime: startDateTime },
      end: { dateTime: endDateTime },
    }),
  });
  if (res.status === 401) throw new Error('401');
  if (!res.ok) throw new Error('Failed to create Google Calendar event.');
  return res.json();
}

export async function deleteGoogleCalendarEvent(token: string, eventId: string): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (res.status === 401) throw new Error('401');
  if (!res.ok) throw new Error('Failed to delete Google Calendar event.');
}

// ---------------------------------------------------------
// Google Tasks API Helpers
// ---------------------------------------------------------
export interface GoogleTaskList {
  id: string;
  title: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  status: 'needsAction' | 'completed';
  due?: string;
  notes?: string;
}

export async function fetchGoogleTaskLists(token: string): Promise<GoogleTaskList[]> {
  const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('401');
  if (!res.ok) throw new Error('Failed to load Google Task lists.');
  const data = await res.json();
  return data.items || [];
}

export async function fetchGoogleTasks(token: string, listId: string): Promise<GoogleTaskItem[]> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks?showCompleted=true&maxResults=50`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (res.status === 401) throw new Error('401');
  if (!res.ok) throw new Error('Failed to load Google Tasks.');
  const data = await res.json();
  return data.items || [];
}

export async function createGoogleTask(
  token: string,
  listId: string,
  title: string,
  dueDate?: string
): Promise<GoogleTaskItem> {
  const body: Record<string, string> = { title };
  if (dueDate) body.due = new Date(`${dueDate}T12:00:00Z`).toISOString();
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );
  if (res.status === 401) throw new Error('401');
  if (!res.ok) throw new Error('Failed to create Google Task.');
  return res.json();
}

export async function updateGoogleTaskStatus(
  token: string,
  listId: string,
  task: GoogleTaskItem
): Promise<GoogleTaskItem> {
  const nextStatus = task.status === 'completed' ? 'needsAction' : 'completed';
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(task.id)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: nextStatus }),
    }
  );
  if (res.status === 401) throw new Error('401');
  if (!res.ok) throw new Error('Failed to update Google Task.');
  return res.json();
}

export async function deleteGoogleTask(token: string, listId: string, taskId: string): Promise<void> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (res.status === 401) throw new Error('401');
  if (!res.ok) throw new Error('Failed to delete Google Task.');
}
