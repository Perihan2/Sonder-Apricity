import React, { useState } from 'react';
import {
  Bell,
  Lock,
  Unlock,
  Check,
  Trash2,
  Plus,
  BookOpen,
  ShieldAlert,
  Clock,
} from 'lucide-react';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
}

export async function hashPin(pin: string): Promise<string> {
  const salted = `aethel_salt_${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(salted);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    hash ^= salted.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fallback_${(hash >>> 0).toString(16)}`;
}

// ---------------------------------------------------------
// Lock Screen Overlay
// ---------------------------------------------------------
interface LockScreenProps {
  pinHash: string;
  onUnlock: () => void;
  onEmergencyReset: () => void;
}

export const AppLockScreen: React.FC<LockScreenProps> = ({
  pinHash,
  onUnlock,
  onEmergencyReset,
}) => {
  const [enteredPin, setEnteredPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enteredPin.trim()) return;
    const hashed = await hashPin(enteredPin.trim());
    if (hashed === pinHash) {
      setError('');
      setEnteredPin('');
      onUnlock();
    } else {
      setError('Incorrect passcode. Please try again.');
      setEnteredPin('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAF5ED] dark:bg-[#161412] px-4">
      <div className="max-w-sm w-full bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-8 shadow-2xl text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-full border-2 border-[#E5B869] flex items-center justify-center bg-[#FAF5ED] dark:bg-[#161412]">
          <Lock className="w-7 h-7 text-[#4A0E12] dark:text-[#E5B869]" />
        </div>

        <div>
          <h1 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA]">
            Sanctuary Locked
          </h1>
          <p className="font-editorial text-[10px] tracking-widest text-[#C29577] uppercase mt-1">
            Aethel Study &bull; by Sonder Apricity Studio
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            inputMode="numeric"
            placeholder="Enter your PIN passcode..."
            value={enteredPin}
            onChange={(e) => setEnteredPin(e.target.value)}
            autoFocus
            className="w-full text-center tracking-[0.4em] px-4 py-3 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-base focus:outline-none focus:border-[#4A0E12]"
          />
          {error && <p className="text-xs text-red-700 dark:text-red-400">{error}</p>}
          <button
            type="submit"
            className="w-full py-3 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow flex items-center justify-center gap-2 cursor-pointer"
          >
            <Unlock className="w-4 h-4" />
            <span>Unlock Sanctuary</span>
          </button>
        </form>

        <button
          onClick={onEmergencyReset}
          className="text-[11px] text-[#6B5B52] hover:text-red-700 underline cursor-pointer flex items-center justify-center gap-1 mx-auto"
        >
          <ShieldAlert className="w-3 h-3" />
          <span>Forgot PIN? Reset Lock &amp; Clear Data</span>
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------------
// Notification Center Popover / Drawer
// ---------------------------------------------------------
interface NotificationCenterProps {
  notifications: AppNotification[];
  setNotifications: React.Dispatch<React.SetStateAction<AppNotification[]>>;
  browserPermission: NotificationPermission | 'unsupported';
  onRequestPermission: () => void;
  onScheduleReminder: (message: string, delayMinutes: number) => void;
  onClose: () => void;
}

export const NotificationCenterModal: React.FC<NotificationCenterProps> = ({
  notifications,
  setNotifications,
  browserPermission,
  onRequestPermission,
  onScheduleReminder,
  onClose,
}) => {
  const [reminderMsg, setReminderMsg] = useState('');
  const [delayMins, setDelayMins] = useState(15);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="max-w-md w-full bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-2xl flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between pb-3 border-b border-[#E8DEC8] dark:border-[#3D352E]">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#E5B869]" />
            <h3 className="font-display font-bold text-lg text-[#4A0E12] dark:text-[#F4EFEA]">
              Notifications &amp; Study Reminders
            </h3>
          </div>
          <button onClick={onClose} className="text-lg font-bold text-[#6B5B52] cursor-pointer">
            &times;
          </button>
        </div>

        <div className="py-4 space-y-4 overflow-y-auto flex-1">
          {/* Browser Notification Permission Bar */}
          <div className="p-3 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] flex items-center justify-between gap-2 text-xs">
            <div>
              <div className="font-bold text-[#4A0E12] dark:text-[#F4EFEA]">Desktop &amp; Mobile Alerts</div>
              <div className="text-[11px] text-[#6B5B52]">
                Status:{' '}
                <span className="capitalize font-medium">{browserPermission}</span>
              </div>
            </div>
            {browserPermission !== 'granted' && browserPermission !== 'unsupported' ? (
              <button
                onClick={onRequestPermission}
                className="px-3 py-1.5 bg-[#4A0E12] text-[#FAF5ED] rounded-lg text-xs cursor-pointer"
              >
                Enable Alerts
              </button>
            ) : (
              <span className="px-2.5 py-1 bg-green-100 dark:bg-green-950/40 text-green-800 dark:text-green-300 rounded-lg text-[10px]">
                {browserPermission === 'granted' ? 'Active' : 'In-App Only'}
              </span>
            )}
          </div>

          {/* Schedule Study Reminder */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!reminderMsg.trim()) return;
              onScheduleReminder(reminderMsg.trim(), delayMins);
              setReminderMsg('');
            }}
            className="p-3 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] space-y-2"
          >
            <span className="font-editorial text-[10px] text-[#C29577] uppercase flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>Schedule Study Nudge</span>
            </span>
            <input
              type="text"
              placeholder="Reminder text (e.g. Review flashcards)..."
              value={reminderMsg}
              onChange={(e) => setReminderMsg(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-xs"
            />
            <div className="flex gap-2">
              <select
                value={delayMins}
                onChange={(e) => setDelayMins(Number(e.target.value))}
                className="px-2.5 py-1.5 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-xs"
              >
                <option value={1}>In 1 minute</option>
                <option value={5}>In 5 minutes</option>
                <option value={15}>In 15 minutes</option>
                <option value={30}>In 30 minutes</option>
                <option value={60}>In 1 hour</option>
              </select>
              <button
                type="submit"
                className="flex-1 py-1.5 bg-[#4A0E12] text-[#FAF5ED] text-xs rounded-lg flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Set Reminder</span>
              </button>
            </div>
          </form>

          {/* Notification Feed */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="font-editorial text-[10px] text-[#C29577] uppercase">
                Recent Alerts ({notifications.length})
              </span>
              {notifications.length > 0 && (
                <button
                  onClick={() => setNotifications([])}
                  className="text-[11px] text-[#6B5B52] hover:text-[#4A0E12] cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="text-xs text-[#6B5B52] italic text-center py-6">
                No notifications yet.
              </p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-3 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] flex justify-between items-start gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#4A0E12] dark:text-[#E5B869]">{n.title}</div>
                    <p className="text-[#6B5B52] dark:text-[#B5A89E] mt-0.5">{n.body}</p>
                    <span className="text-[10px] text-[#C29577]">{n.time}</span>
                  </div>
                  <button
                    onClick={() => setNotifications(notifications.filter((item) => item.id !== n.id))}
                    className="text-[#6B5B52] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
