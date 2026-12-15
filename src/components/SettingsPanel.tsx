import React, { useState } from 'react';
import {
  Download,
  Upload,
  Lock,
  Mail,
  MessageSquareHeart,
  Star,
  Send,
  CheckCircle2,
  Unlock,
} from 'lucide-react';
import { hashPin } from './NotificationsAndLock';
import { PWAInstallButton } from './PWAInstall';
import { APP_THEMES } from '../lib/themes';
import { safeLocalStorageGet, safeLocalStorageSet } from '../lib/storage';

interface FeedbackReceipt {
  id: string;
  category: string;
  rating: number;
  message: string;
  createdAt: string;
}

interface SettingsPanelProps {
  darkMode: boolean;
  setDarkMode: (val: boolean | ((prev: boolean) => boolean)) => void;
  themeId: string;
  onSelectTheme: (id: string) => void;
  backupEmail: string;
  setBackupEmail: React.Dispatch<React.SetStateAction<string>>;
  lastBackupAt: string | null;
  onEmailBackup: () => void;
  handleExportBackup: () => void;
  handleRestoreBackup: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleResetToZero: () => void;
  pinHash: string | null;
  setPinHash: React.Dispatch<React.SetStateAction<string | null>>;
  autoLockOnLoad: boolean;
  setAutoLockOnLoad: React.Dispatch<React.SetStateAction<boolean>>;
  onLockNow: () => void;
  onNotify: (title: string, body: string) => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  darkMode,
  setDarkMode,
  themeId,
  onSelectTheme,
  backupEmail,
  setBackupEmail,
  lastBackupAt,
  onEmailBackup,
  handleExportBackup,
  handleRestoreBackup,
  handleResetToZero,
  pinHash,
  setPinHash,
  autoLockOnLoad,
  setAutoLockOnLoad,
  onLockNow,
  onNotify,
}) => {
  // Email draft
  const [emailInput, setEmailInput] = useState(backupEmail);
  const [emailSavedNotice, setEmailSavedNotice] = useState('');

  // App Lock state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');

  // Feedback state
  const [fbCategory, setFbCategory] = useState('Feature Suggestion');
  const [fbRating, setFbRating] = useState(5);
  const [fbMessage, setFbMessage] = useState('');
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbHistory, setFbHistory] = useState<FeedbackReceipt[]>(() =>
    safeLocalStorageGet<FeedbackReceipt[]>('aethel_feedback_history', [], Array.isArray)
  );
  const [fbStatus, setFbStatus] = useState('');

  const handleSaveEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = emailInput.trim();
    if (trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailSavedNotice('Please enter a valid email address.');
      return;
    }
    setBackupEmail(trimmed);
    setEmailSavedNotice(trimmed ? `Backup email saved: ${trimmed}` : 'Backup email cleared.');
    setTimeout(() => setEmailSavedNotice(''), 3500);
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.length < 4) {
      setPinMsg('Passcode must be at least 4 characters.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinMsg('Passcodes do not match.');
      return;
    }
    const hashed = await hashPin(newPin);
    setPinHash(hashed);
    setNewPin('');
    setConfirmPin('');
    setPinMsg('Sanctuary lock passcode enabled.');
    onNotify('App Lock Enabled', 'Your scholarly sanctuary is now protected with a passcode.');
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbMessage.trim()) return;
    setFbSubmitting(true);
    setFbStatus('');
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: fbCategory,
          rating: fbRating,
          message: fbMessage.trim(),
          email: backupEmail || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFbStatus(data.error || 'Could not submit feedback.');
      } else {
        const updated = [data.receipt, ...fbHistory].slice(0, 10);
        setFbHistory(updated);
        safeLocalStorageSet('aethel_feedback_history', JSON.stringify(updated));
        setFbMessage('');
        setFbStatus(`Thank you! Feedback recorded (${data.receipt.id}).`);
        onNotify('Feedback Sent', `Recorded under ${data.receipt.id}.`);
      }
    } catch {
      setFbStatus('Unable to reach server right now. Please try again.');
    } finally {
      setFbSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Main Configuration Card */}
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
              Sanctuary Configuration
            </span>
            <h2 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1">
              Settings, Security &amp; Backups
            </h2>
          </div>
          <div className="sm:w-44">
            <PWAInstallButton variant="full" />
          </div>
        </div>

        {/* About Sonder Apricity Studio */}
        <div className="p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] space-y-1.5">
          <h3 className="font-display font-bold text-base text-[#4A0E12] dark:text-[#E5B869]">
            Aethel Study by Sonder Apricity Studio
          </h3>
          <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] leading-relaxed">
            Crafted with dark academia aesthetics and soft vintage botanicals by Sonder Apricity Studio. Designed for lifelong scholars, deep thinkers, and dedicated creators.
          </p>
        </div>

        {/* Theme Preference */}
        <div className="p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA]">
                Color Themes &amp; Mode
              </h4>
              <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E]">
                Choose a named calm palette or switch between light and dark mode.
              </p>
            </div>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="px-4 py-2 bg-[#4A0E12] text-[#FAF5ED] text-xs font-serif rounded-xl cursor-pointer"
            >
              {darkMode ? 'Dark Mode Active' : 'Light Mode Active'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {APP_THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => onSelectTheme(t.id)}
                className={`p-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer transition ${
                  themeId === t.id
                    ? 'border-[#E5B869] bg-[#E5B869]/15'
                    : 'border-[#E8DEC8] dark:border-[#3D352E] bg-white dark:bg-[#201D1A]'
                }`}
              >
                <div>
                  <div className="font-display font-bold text-xs text-[#4A0E12] dark:text-[#F4EFEA]">
                    {t.name} <span className="font-editorial text-[9px] text-[#C29577]">({t.isDark ? 'Dark' : 'Light'})</span>
                  </div>
                  <div className="text-[10px] text-[#6B5B52] dark:text-[#B5A89E]">{t.subtitle}</div>
                </div>
                <div className="flex gap-1 ml-2">
                  {t.swatches.map((hex, i) => (
                    <span key={i} className="w-3 h-3 rounded-full border border-black/15" style={{ backgroundColor: hex }} />
                  ))}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Email Backup & Data Persistence */}
        <div className="space-y-4 p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA] flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#E5B869]" />
              <span>Email Backup &amp; File Persistence</span>
            </h4>
            {lastBackupAt && (
              <span className="text-[10px] text-[#C29577]">
                Last backup: {new Date(lastBackupAt).toLocaleString()}
              </span>
            )}
          </div>
          <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E]">
            Configure an email address to receive your study data backup digest alongside downloadable JSON snapshots.
          </p>

          <form onSubmit={handleSaveEmail} className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              placeholder="Enter your backup email address..."
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="flex-1 px-3 py-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#4A0E12] text-[#FAF5ED] text-xs font-serif rounded-xl cursor-pointer"
            >
              Save Email
            </button>
          </form>
          {emailSavedNotice && (
            <p className="text-xs text-[#4A0E12] dark:text-[#E5B869]">{emailSavedNotice}</p>
          )}

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              onClick={onEmailBackup}
              disabled={!backupEmail}
              className="flex items-center space-x-1.5 px-4 py-2 bg-[#E5B869]/25 hover:bg-[#E5B869]/40 border border-[#E5B869] text-[#4A0E12] dark:text-[#E5B869] text-xs font-serif rounded-xl cursor-pointer disabled:opacity-40"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Backup to {backupEmail || 'Email'}</span>
            </button>
            <button
              onClick={handleExportBackup}
              className="flex items-center space-x-1.5 px-4 py-2 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON Backup</span>
            </button>
            <label className="flex items-center space-x-1.5 px-4 py-2 border border-[#E8DEC8] dark:border-[#3D352E] bg-white dark:bg-[#201D1A] text-xs font-serif rounded-xl hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Restore from File</span>
              <input type="file" accept=".json" onChange={handleRestoreBackup} className="hidden" />
            </label>
          </div>
        </div>

        {/* App Lock Section */}
        <div className="space-y-3 p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#E5B869]" />
              <span>Sanctuary App Lock</span>
            </h4>
            {pinHash && (
              <span className="px-2 py-0.5 bg-green-100 dark:bg-green-950/40 text-green-800 dark:text-green-300 text-[10px] rounded">
                Passcode Active
              </span>
            )}
          </div>
          <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E]">
            Protect your journals, finances, and study sanctuary with a private passcode.
          </p>

          <form onSubmit={handleSetPin} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="password"
              inputMode="numeric"
              placeholder={pinHash ? 'New passcode...' : 'Set passcode (4+ digits)...'}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              className="px-3 py-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />
            <input
              type="password"
              inputMode="numeric"
              placeholder="Confirm passcode..."
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              className="px-3 py-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />
            <button
              type="submit"
              className="py-2 px-4 bg-[#4A0E12] text-[#FAF5ED] text-xs font-serif rounded-xl cursor-pointer"
            >
              {pinHash ? 'Update Passcode' : 'Enable App Lock'}
            </button>
          </form>

          {pinMsg && <p className="text-xs text-[#4A0E12] dark:text-[#E5B869]">{pinMsg}</p>}

          {pinHash && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E8DEC8] dark:border-[#3D352E]">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoLockOnLoad}
                  onChange={(e) => setAutoLockOnLoad(e.target.checked)}
                  className="accent-[#4A0E12]"
                />
                <span>Require passcode when opening app</span>
              </label>

              <div className="flex gap-2">
                <button
                  onClick={onLockNow}
                  className="px-3 py-1.5 bg-[#4A0E12] text-[#FAF5ED] text-xs rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <Lock className="w-3 h-3" />
                  <span>Lock Now</span>
                </button>
                <button
                  onClick={() => {
                    setPinHash(null);
                    setAutoLockOnLoad(false);
                    setPinMsg('App lock removed.');
                  }}
                  className="px-3 py-1.5 border border-[#E8DEC8] dark:border-[#3D352E] text-xs rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <Unlock className="w-3 h-3" />
                  <span>Disable Lock</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Send Feedback */}
        <div className="space-y-3 p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
          <h4 className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA] flex items-center gap-2">
            <MessageSquareHeart className="w-4 h-4 text-[#E5B869]" />
            <span>Send Feedback to Sonder Apricity Studio</span>
          </h4>
          <form onSubmit={handleFeedbackSubmit} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
              <select
                value={fbCategory}
                onChange={(e) => setFbCategory(e.target.value)}
                className="px-3 py-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
              >
                <option value="Feature Suggestion">Feature Suggestion</option>
                <option value="Bug Report">Bug Report</option>
                <option value="Theme & Aesthetics">Theme &amp; Aesthetics</option>
                <option value="General Praise">General Praise</option>
              </select>

              <div className="flex items-center gap-1">
                <span className="text-xs text-[#6B5B52] mr-1">Experience:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFbRating(star)}
                    className="cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        star <= fbRating ? 'fill-[#E5B869] text-[#E5B869]' : 'text-[#C29577]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={3}
              placeholder="Share suggestions, study workflow ideas, or issues..."
              value={fbMessage}
              onChange={(e) => setFbMessage(e.target.value)}
              className="w-full p-3 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />

            <div className="flex items-center justify-between gap-3">
              <button
                type="submit"
                disabled={fbSubmitting || !fbMessage.trim()}
                className="px-4 py-2 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{fbSubmitting ? 'Sending...' : 'Submit Feedback'}</span>
              </button>
              {fbStatus && (
                <span className="text-xs text-green-800 dark:text-green-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{fbStatus}</span>
                </span>
              )}
            </div>
          </form>

          {fbHistory.length > 0 && (
            <div className="pt-3 border-t border-[#E8DEC8] dark:border-[#3D352E] space-y-1.5">
              <span className="font-editorial text-[10px] text-[#C29577] uppercase">
                Submitted Notes ({fbHistory.length})
              </span>
              {fbHistory.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="p-2 bg-white dark:bg-[#201D1A] rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] text-[11px] flex justify-between"
                >
                  <span className="truncate">
                    <strong>[{item.category}]</strong> {item.message}
                  </span>
                  <span className="text-[#C29577] ml-2 shrink-0">{item.id}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Danger Zone */}
        <div className="p-4 bg-red-50 dark:bg-red-950/20 rounded-xl border border-red-200 dark:border-red-900/50 space-y-2">
          <h4 className="font-display font-bold text-sm text-red-800 dark:text-red-400">
            Danger Zone
          </h4>
          <p className="text-xs text-red-600 dark:text-red-300">
            Reset all tasks, goals, habits, vision board, widgets, and financial records back to pristine zero.
          </p>
          <button
            onClick={handleResetToZero}
            className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-serif rounded-xl shadow cursor-pointer"
          >
            Reset All Data to Zero
          </button>
        </div>
      </div>
    </div>
  );
};
