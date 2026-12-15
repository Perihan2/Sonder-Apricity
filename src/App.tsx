import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  BookOpen,
  CheckSquare,
  Calendar as CalendarIcon,
  Target,
  Repeat,
  DollarSign,
  Dumbbell,
  Sparkles,
  Settings as SettingsIcon,
  Plus,
  Trash2,
  Check,
  RotateCcw,
  Moon,
  Sun,
  ChevronRight,
  ChevronLeft,
  FileText,
  Shield,
  Coffee,
  Bell,
  Lock,
  Image as ImageIcon,
  Link2,
  Menu,
  X,
  Download,
  Upload,
  Pin,
  MessageCircle,
  BookMarked,
  Clock,
  Home,
} from "lucide-react";
import { APP_THEMES, applyThemeToDocument } from "./lib/themes";
import { getLocalDateStr, safeLocalStorageGet, safeLocalStorageSet } from "./lib/storage";
import { PWAInstallButton, OfflineIndicator } from "./components/PWAInstall";
import { VisionBoardView, VisionCard } from "./components/VisionBoardView";
import {
  HomescreenWidgets,
  HomescreenWidgetConfig,
  StudyAppLink,
} from "./components/HomescreenWidgets";
import { IntegrationsView } from "./components/IntegrationsView";
import {
  AppLockScreen,
  NotificationCenterModal,
  AppNotification,
} from "./components/NotificationsAndLock";
import { SettingsPanel } from "./components/SettingsPanel";

// Types
type TabType =
  | "dashboard"
  | "tasks"
  | "calendar"
  | "goals"
  | "habits"
  | "money"
  | "lifestyle"
  | "journal"
  | "vision"
  | "reminders"
  | "quickview"
  | "integrations"
  | "checkin"
  | "settings";

interface Task {
  id: string;
  title: string;
  project: "Home" | "Personal" | "Work" | "Side Project";
  priority: "High" | "Medium" | "Low";
  status: "todo" | "in_progress" | "done";
  dueDate: string;
}

interface Goal {
  id: string;
  title: string;
  targetDate: string;
  whyItMatters: string;
  progress: number;
  nextSteps: { id: string; text: string; done: boolean }[];
  achieved: boolean;
}

interface FinanceItem {
  id: string;
  title: string;
  amount: number;
  type: "income" | "expense" | "fixed" | "debt" | "asset";
  category: string;
  date: string;
}

interface Habit {
  id: string;
  name: string;
  category: string;
  records: { [dateStr: string]: boolean };
}

interface WorkoutLog {
  id: string;
  exercise: string;
  durationMinutes: number;
  date: string;
  completed: boolean;
}

interface ChoreItem {
  id: string;
  room: string;
  chore: string;
  frequency: "Daily" | "Weekly" | "Bi-Weekly" | "Monthly";
  lastDone: string;
  dueStatus: "Due Today" | "Upcoming" | "Overdue";
}

interface JournalNote {
  id: string;
  date: string;
  prompt: string;
  content: string;
  type: "reflection" | "scratchpad";
}

interface WheelOfLifeScores {
  Personal: number;
  Business: number;
  Family: number;
  Money: number;
  Health: number;
  Mind: number;
  Fun: number;
  Home: number;
}

const DEFAULT_STUDY_APPS: StudyAppLink[] = [
  { id: "ankiweb", name: "AnkiWeb", url: "https://ankiweb.net", category: "Flashcards" },
  { id: "quizlet", name: "Quizlet", url: "https://quizlet.com", category: "Flashcards" },
  { id: "forest", name: "Forest Focus", url: "https://www.forestapp.cc", category: "Focus" },
  { id: "khan", name: "Khan Academy", url: "https://www.khanacademy.org", category: "Courses" },
  { id: "zotero", name: "Zotero", url: "https://www.zotero.org", category: "Research" },
  { id: "obsidian", name: "Obsidian", url: "https://obsidian.md", category: "Notes" },
];

export default function App() {
  // Theme & Navigation
  const [themeId, setThemeId] = useState<string>(() => {
    const savedTheme = localStorage.getItem("aethel_theme_id");
    if (savedTheme && APP_THEMES.some((t) => t.id === savedTheme)) return savedTheme;
    return localStorage.getItem("aethel_dark_mode") === "true"
      ? "midnight-library"
      : "sonder-ivory";
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const currentTheme = APP_THEMES.find((t) => t.id === themeId) || APP_THEMES[0];
  const darkMode = currentTheme.isDark;
  const setDarkMode = (nextDark: React.SetStateAction<boolean>) => {
    const resolved = typeof nextDark === "function" ? nextDark(darkMode) : nextDark;
    setThemeId(resolved ? "midnight-library" : "sonder-ivory");
  };
  const [activeTab, setActiveTab] = useState<TabType>("dashboard");
  const [showSplash, setShowSplash] = useState<boolean>(true);

  // App Lock State
  const [pinHash, setPinHash] = useState<string | null>(
    () => localStorage.getItem("aethel_pin_hash") || null
  );
  const [autoLockOnLoad, setAutoLockOnLoad] = useState<boolean>(
    () => localStorage.getItem("aethel_auto_lock") === "true"
  );
  const [isLocked, setIsLocked] = useState<boolean>(
    () => Boolean(localStorage.getItem("aethel_pin_hash")) && localStorage.getItem("aethel_auto_lock") === "true"
  );

  // Email Backup State
  const [backupEmail, setBackupEmail] = useState<string>(
    () => localStorage.getItem("aethel_backup_email") || ""
  );
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(
    () => localStorage.getItem("aethel_last_backup_at") || null
  );

  // Zero-State Core Data (Safe localStorage parsing)
  const [tasks, setTasks] = useState<Task[]>(() =>
    safeLocalStorageGet<Task[]>("aethel_tasks", [], Array.isArray)
  );
  const [goals, setGoals] = useState<Goal[]>(() =>
    safeLocalStorageGet<Goal[]>("aethel_goals", [], Array.isArray)
  );
  const [habits, setHabits] = useState<Habit[]>(() =>
    safeLocalStorageGet<Habit[]>("aethel_habits", [], Array.isArray)
  );
  const [finances, setFinances] = useState<FinanceItem[]>(() =>
    safeLocalStorageGet<FinanceItem[]>("aethel_finances", [], Array.isArray)
  );
  const [workouts, setWorkouts] = useState<WorkoutLog[]>(() =>
    safeLocalStorageGet<WorkoutLog[]>("aethel_workouts", [], Array.isArray)
  );
  const [chores, setChores] = useState<ChoreItem[]>(() =>
    safeLocalStorageGet<ChoreItem[]>("aethel_chores", [], Array.isArray)
  );
  const [journals, setJournals] = useState<JournalNote[]>(() =>
    safeLocalStorageGet<JournalNote[]>("aethel_journals", [], Array.isArray)
  );
  const [wheelScores, setWheelScores] = useState<WheelOfLifeScores>(() =>
    safeLocalStorageGet<WheelOfLifeScores>(
      "aethel_wheel",
      {
        Personal: 0,
        Business: 0,
        Family: 0,
        Money: 0,
        Health: 0,
        Mind: 0,
        Fun: 0,
        Home: 0,
      },
      (v): v is WheelOfLifeScores => Boolean(v && typeof v === "object" && !Array.isArray(v))
    )
  );

  // New Feature States: Vision Board, Homescreen Widgets, Study Apps, Notifications
  const [visionCards, setVisionCards] = useState<VisionCard[]>(() =>
    safeLocalStorageGet<VisionCard[]>("aethel_vision_board", [], Array.isArray)
  );
  const [widgets, setWidgets] = useState<HomescreenWidgetConfig[]>(() =>
    safeLocalStorageGet<HomescreenWidgetConfig[]>("aethel_widgets", [], Array.isArray)
  );
  const [studyApps, setStudyApps] = useState<StudyAppLink[]>(() =>
    safeLocalStorageGet<StudyAppLink[]>("aethel_study_apps", DEFAULT_STUDY_APPS, Array.isArray)
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    safeLocalStorageGet<AppNotification[]>("aethel_notifications", [], Array.isArray)
  );
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [toastAlert, setToastAlert] = useState<{ title: string; body: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const reminderTimersRef = useRef<number[]>([]);
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return Notification.permission;
  });

  // 5-Minute Challenge State
  const [challengeText, setChallengeText] = useState<string>(
    "Read a scholarly chapter on philosophical ethics"
  );
  const [challengeActive, setChallengeActive] = useState<boolean>(false);
  const [challengeSeconds, setChallengeSeconds] = useState<number>(300);
  const [challengeDone, setChallengeDone] = useState<boolean>(false);

  // AI Assistant State
  const [aiAssistantOpen, setAiAssistantOpen] = useState<boolean>(false);
  const [aiPrompt, setAiPrompt] = useState<string>("");
  const [aiResponse, setAiResponse] = useState<string>("");
  const [aiLoading, setAiLoading] = useState<boolean>(false);

  // Persistence Sync
  useEffect(() => {
    safeLocalStorageSet("aethel_tasks", JSON.stringify(tasks));
    safeLocalStorageSet("aethel_goals", JSON.stringify(goals));
    safeLocalStorageSet("aethel_habits", JSON.stringify(habits));
    safeLocalStorageSet("aethel_finances", JSON.stringify(finances));
    safeLocalStorageSet("aethel_workouts", JSON.stringify(workouts));
    safeLocalStorageSet("aethel_chores", JSON.stringify(chores));
    safeLocalStorageSet("aethel_journals", JSON.stringify(journals));
    safeLocalStorageSet("aethel_wheel", JSON.stringify(wheelScores));
    safeLocalStorageSet("aethel_vision_board", JSON.stringify(visionCards));
    safeLocalStorageSet("aethel_widgets", JSON.stringify(widgets));
    safeLocalStorageSet("aethel_study_apps", JSON.stringify(studyApps));
    safeLocalStorageSet("aethel_notifications", JSON.stringify(notifications));
    safeLocalStorageSet("aethel_theme_id", themeId);
    safeLocalStorageSet("aethel_dark_mode", String(darkMode));
    safeLocalStorageSet("aethel_backup_email", backupEmail);
    safeLocalStorageSet("aethel_auto_lock", String(autoLockOnLoad));
    try {
      if (pinHash) localStorage.setItem("aethel_pin_hash", pinHash);
      else localStorage.removeItem("aethel_pin_hash");
      if (lastBackupAt) localStorage.setItem("aethel_last_backup_at", lastBackupAt);
    } catch {
      // ignore storage write failures
    }

    applyThemeToDocument(currentTheme);
  }, [
    tasks,
    goals,
    habits,
    finances,
    workouts,
    chores,
    journals,
    wheelScores,
    visionCards,
    widgets,
    studyApps,
    notifications,
    themeId,
    currentTheme,
    darkMode,
    backupEmail,
    pinHash,
    autoLockOnLoad,
    lastBackupAt,
  ]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      for (const t of reminderTimersRef.current) window.clearTimeout(t);
    };
  }, []);

  // Notification Dispatch Helper
  const triggerNotification = useCallback((title: string, body: string) => {
    const newNotif: AppNotification = {
      id: Date.now().toString(),
      title,
      body,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      read: false,
    };
    setNotifications((prev) => [newNotif, ...prev].slice(0, 30));
    setToastAlert({ title, body });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastAlert(null), 4500);

    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(`Aethel Study — ${title}`, {
          body,
          icon: "/pwa-192x192.png",
        });
      } catch {
        // Fallback silently if browser blocks Notification constructor inside iframe
      }
    }
  }, []);

  const requestBrowserNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setBrowserPerm("unsupported");
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setBrowserPerm(perm);
      if (perm === "granted") {
        triggerNotification("Alerts Enabled", "You will receive gentle study reminders from Aethel Study.");
      }
    } catch {
      setBrowserPerm("unsupported");
    }
  };

  const scheduleStudyReminder = (message: string, delayMinutes: number) => {
    triggerNotification("Reminder Scheduled", `We will nudge you in ${delayMinutes} min: "${message}"`);
    const timerId = window.setTimeout(() => {
      triggerNotification("Study Reminder", message);
    }, delayMinutes * 60 * 1000);
    reminderTimersRef.current.push(timerId);
  };

  // 5-Minute Challenge Timer Effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (challengeActive && challengeSeconds > 0) {
      interval = setInterval(() => {
        setChallengeSeconds((s) => s - 1);
      }, 1000);
    } else if (challengeSeconds === 0 && challengeActive) {
      setChallengeActive(false);
      setChallengeDone(true);
      triggerNotification("5-Minute Challenge Complete", `Bravo! Finished: ${challengeText}`);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [challengeActive, challengeSeconds, challengeText, triggerNotification]);

  // AI Assistant Query
  const fetchAiCheckIn = async (customPrompt?: string) => {
    setAiLoading(true);
    setAiResponse("");
    try {
      const context = {
        totalTasks: tasks.length,
        completedTasks: tasks.filter((t) => t.status === "done").length,
        activeGoals: goals.filter((g) => !g.achieved).length,
        totalHabits: habits.length,
        visionBoardCount: visionCards.length,
        widgetsCount: widgets.length,
        wheelScores,
        financesTotal: finances.reduce(
          (acc, f) => acc + (f.type === "income" ? f.amount : -f.amount),
          0
        ),
      };

      const res = await fetch("/api/ai-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt:
            customPrompt ||
            "Analyze my current zero-state or study progress and give me a warm scholarly check-in and daily focus guidance.",
          context,
        }),
      });
      const data = await res.json();
      if (data.error) {
        setAiResponse("Aethel Companion Note: " + data.error);
      } else {
        setAiResponse(data.reply);
      }
    } catch {
      setAiResponse("Could not reach AI Assistant server. Please verify your connection.");
    } finally {
      setAiLoading(false);
    }
  };

  const buildBackupPayload = () => ({
    app: "Aethel Study by Sonder Apricity Studio",
    tasks,
    goals,
    habits,
    finances,
    workouts,
    chores,
    journals,
    wheelScores,
    visionCards,
    widgets,
    studyApps,
    backupEmail,
    exportDate: new Date().toISOString(),
  });

  // Export JSON Backup
  const handleExportBackup = () => {
    const backupData = buildBackupPayload();
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Aethel_Study_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setLastBackupAt(new Date().toISOString());
    triggerNotification("Backup Exported", "Downloaded your JSON sanctuary archive.");
  };

  // Send Backup to Configured Email
  const handleEmailBackup = () => {
    if (!backupEmail) return;
    handleExportBackup();
    const subject = encodeURIComponent(
      `Aethel Study Backup (${getLocalDateStr()})`
    );
    const summary = `Aethel Study Backup Digest — by Sonder Apricity Studio\n\nSummary:\n- Tasks: ${tasks.length}\n- Goals: ${goals.length}\n- Habits: ${habits.length}\n- Vision Cards: ${visionCards.length}\n- Journal Entries: ${journals.length}\n- Financial Items: ${finances.length}\n\nNote: Attach the JSON backup file that just downloaded to keep a full archive in your inbox.`;
    const mailtoLink = `mailto:${encodeURIComponent(backupEmail)}?subject=${subject}&body=${encodeURIComponent(summary)}`;
    const link = document.createElement("a");
    link.href = mailtoLink;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Restore JSON Backup
  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (Array.isArray(parsed.tasks)) setTasks(parsed.tasks);
        if (Array.isArray(parsed.goals)) setGoals(parsed.goals);
        if (Array.isArray(parsed.habits)) setHabits(parsed.habits);
        if (Array.isArray(parsed.finances)) setFinances(parsed.finances);
        if (Array.isArray(parsed.workouts)) setWorkouts(parsed.workouts);
        if (Array.isArray(parsed.chores)) setChores(parsed.chores);
        if (Array.isArray(parsed.journals)) setJournals(parsed.journals);
        if (parsed.wheelScores && typeof parsed.wheelScores === "object" && !Array.isArray(parsed.wheelScores)) {
          setWheelScores(parsed.wheelScores);
        }
        if (Array.isArray(parsed.visionCards)) setVisionCards(parsed.visionCards);
        if (Array.isArray(parsed.widgets)) setWidgets(parsed.widgets);
        if (Array.isArray(parsed.studyApps)) setStudyApps(parsed.studyApps);
        if (typeof parsed.backupEmail === "string") setBackupEmail(parsed.backupEmail);
        triggerNotification("Backup Restored", "Your scholarly archive has been restored.");
      } catch {
        triggerNotification("Restore Error", "Invalid backup JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // Reset All Data to Zero (in-app confirmation modal)
  const executeResetToZero = () => {
    setTasks([]);
    setGoals([]);
    setHabits([]);
    setFinances([]);
    setWorkouts([]);
    setChores([]);
    setJournals([]);
    setVisionCards([]);
    setWidgets([]);
    setStudyApps(DEFAULT_STUDY_APPS);
    setWheelScores({
      Personal: 0,
      Business: 0,
      Family: 0,
      Money: 0,
      Health: 0,
      Mind: 0,
      Fun: 0,
      Home: 0,
    });
    setPinHash(null);
    setAutoLockOnLoad(false);
    setIsLocked(false);
    setShowResetConfirm(false);
    try {
      localStorage.clear();
    } catch {
      // ignore storage errors
    }
    triggerNotification("Reset Complete", "All data returned to clean zero-state.");
  };

  const handleResetToZero = () => {
    setShowResetConfirm(true);
  };

  const toggleHabitToday = (habitId: string) => {
    const todayStr = getLocalDateStr();
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id === habitId) {
          const updated = { ...h.records };
          if (updated[todayStr]) delete updated[todayStr];
          else updated[todayStr] = true;
          return { ...h, records: updated };
        }
        return h;
      })
    );
  };

  const resetConfirmModal = showResetConfirm ? (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="max-w-sm w-full bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-2xl space-y-4">
        <h3 className="font-display font-bold text-lg text-[#4A0E12] dark:text-[#F4EFEA]">
          Reset Sanctuary to Zero?
        </h3>
        <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] leading-relaxed">
          Are you certain you wish to reset all study logs, habits, vision board, widgets, passcode lock, and figures back to zero? This cannot be undone.
        </p>
        <div className="flex gap-2 pt-2">
          <button
            onClick={() => setShowResetConfirm(false)}
            className="flex-1 py-2 border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={executeResetToZero}
            className="flex-1 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs cursor-pointer"
          >
            Reset to Zero
          </button>
        </div>
      </div>
    </div>
  ) : null;

  // Render Lock Screen if locked
  if (isLocked && pinHash) {
    return (
      <>
        <AppLockScreen
          pinHash={pinHash}
          onUnlock={() => {
            setIsLocked(false);
            setShowSplash(false);
          }}
          onEmergencyReset={handleResetToZero}
        />
        {resetConfirmModal}
      </>
    );
  }

  // Render Splash Screen
  if (showSplash) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAF5ED] dark:bg-[#161412] px-4">
        <div className="max-w-md w-full bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-8 shadow-2xl text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-2 bg-[#4A0E12] dark:bg-[#E5B869]" />
          <div className="w-20 h-20 mx-auto mb-6 rounded-full border-2 border-[#C29577] p-1 flex items-center justify-center bg-[#FAF5ED] dark:bg-[#161412] shadow-inner">
            <div className="w-full h-full rounded-full border border-[#E5B869] flex items-center justify-center">
              <BookOpen className="w-9 h-9 text-[#4A0E12] dark:text-[#E5B869]" />
            </div>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-[#4A0E12] dark:text-[#F4EFEA] mb-2">
            Aethel Study
          </h1>
          <p className="font-editorial text-sm tracking-widest text-[#C29577] uppercase mb-6">
            by Sonder Apricity Studio
          </p>
          <p className="text-sm text-[#6B5B52] dark:text-[#B5A89E] mb-8 leading-relaxed font-serif">
            Welcome to your scholarly sanctuary. Cultivate wisdom, craft your vision board, pin custom homescreen widgets, and connect your study ecosystem.
          </p>
          <button
            onClick={() => setShowSplash(false)}
            className="w-full py-3 px-6 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] font-serif rounded-xl shadow-md transition transform active:scale-[0.98] cursor-pointer"
          >
            Enter Sanctuary
          </button>
          <div className="mt-6 text-xs text-[#C29577]">
            Dark Academia &bull; Scholarly Botanicals &bull; Zero-State
          </div>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navTabs: { id: TabType; label: string; icon: any; badge?: number }[] = [
    { id: "dashboard", label: "Today", icon: Sun },
    { id: "tasks", label: "Tasks & Calendar", icon: CheckSquare },
    { id: "goals", label: "Goals", icon: Target },
    { id: "habits", label: "Habits", icon: Repeat },
    { id: "money", label: "Money", icon: DollarSign },
    { id: "lifestyle", label: "Lifestyle", icon: Dumbbell },
    { id: "journal", label: "Journal & Diary", icon: BookMarked },
    { id: "vision", label: "Vision board", icon: ImageIcon },
    {
      id: "reminders",
      label: "Reminders",
      icon: Bell,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { id: "quickview", label: "Quick view", icon: Pin },
    { id: "checkin", label: "Check-in", icon: MessageCircle },
    { id: "integrations", label: "Connect apps", icon: Link2 },
    { id: "settings", label: "Settings", icon: SettingsIcon },
  ];

  const activeNavLabel = navTabs.find((t) => t.id === activeTab)?.label || "Today";

  const handleSelectNav = (tab: TabType) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    if (tab === "reminders") {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  };

  const renderSidebarContent = (isMobileDrawer = false) => (
    <div className="flex flex-col h-full justify-between bg-white dark:bg-[#201D1A] border-r border-[#E8DEC8] dark:border-[#3D352E]">
      {/* Brand Header matching screenshot sideline */}
      <div className="p-4 border-b border-[#E8DEC8] dark:border-[#3D352E]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() =>
                isMobileDrawer ? setMobileNavOpen(false) : setSidebarCollapsed((c) => !c)
              }
              className="p-2 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] bg-[#FAF5ED] dark:bg-[#161412] text-[#4A0E12] dark:text-[#E5B869] hover:border-[#C29577] transition cursor-pointer shrink-0"
              title={isMobileDrawer ? "Close sidebar" : "Collapse sidebar"}
            >
              {isMobileDrawer ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-[#4A0E12] dark:text-[#F4EFEA] leading-tight truncate">
                Aethel Study
              </h2>
            </div>
          </div>
        </div>
        <p className="mt-1.5 text-xs italic text-[#C29577] font-serif pl-0.5 truncate">
          by Sonder Apricity Studio
        </p>
      </div>

      {/* Scrollable Vertical Pill Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1.5">
        {navTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            activeTab === tab.id || (tab.id === "tasks" && activeTab === "calendar");
          return (
            <button
              key={tab.id}
              onClick={() => handleSelectNav(tab.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-serif transition cursor-pointer border ${
                isActive
                  ? "bg-[#4A0E12] text-[#FAF5ED] border-[#4A0E12] shadow-sm font-semibold"
                  : "bg-[#FAF5ED]/60 dark:bg-[#161412]/70 text-[#2C241E] dark:text-[#F4EFEA] border-[#E8DEC8]/70 dark:border-[#3D352E]/70 hover:border-[#C29577]"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "" : "text-[#C29577]"
                  }`}
                />
                <span className="truncate">{tab.label}</span>
              </span>
              {tab.badge && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isActive
                      ? "bg-[#E5B869] text-[#4A0E12]"
                      : "bg-[#4A0E12] text-[#FAF5ED]"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}

        {/* Sidebar Bottom Utility Controls matching Screenshot 2 */}
        <div className="pt-4 mt-3 border-t border-[#E8DEC8] dark:border-[#3D352E] space-y-2 pb-2">
          <div className="space-y-1">
            <select
              value={themeId}
              onChange={(e) => setThemeId(e.target.value)}
              aria-label="Color Theme Preset"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] text-xs font-serif text-[#2C241E] dark:text-[#F4EFEA] cursor-pointer"
            >
              {APP_THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.isDark ? "Dark" : "Light"})
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setDarkMode(!darkMode)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#C29577] text-xs font-serif text-[#2C241E] dark:text-[#F4EFEA] transition cursor-pointer"
          >
            {darkMode ? (
              <Sun className="w-3.5 h-3.5 text-[#E5B869]" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#4A0E12]" />
            )}
            <span>Light/Dark</span>
          </button>

          <button
            onClick={handleExportBackup}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#C29577] text-xs font-serif text-[#2C241E] dark:text-[#F4EFEA] transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#C29577]" />
            <span>Export JSON</span>
          </button>

          <label className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#C29577] text-xs font-serif text-[#2C241E] dark:text-[#F4EFEA] transition cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-[#C29577]" />
            <span>Restore file</span>
            <input type="file" accept=".json" onChange={handleRestoreBackup} className="hidden" />
          </label>

          <button
            onClick={handleResetToZero}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] hover:border-red-700/60 hover:text-red-700 text-xs font-serif text-[#6B5B52] dark:text-[#B5A89E] transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset all</span>
          </button>
        </div>
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF5ED] dark:bg-[#161412] text-[#2C241E] dark:text-[#F4EFEA] flex font-serif selection:bg-[#E5B869]/30">
      {/* Persistent Desktop Left Sidebar ("Sideline") */}
      {!sidebarCollapsed && (
        <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen z-30">
          {renderSidebarContent(false)}
        </aside>
      )}

      {/* Mobile Slide-Over Left Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Minimal Editorial Top Header Strip */}
        <header className="h-14 border-b border-[#E8DEC8] dark:border-[#3D352E] bg-white/85 dark:bg-[#201D1A]/85 backdrop-blur sticky top-0 z-20 px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] text-[#4A0E12] dark:text-[#E5B869] cursor-pointer"
              title="Open Menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            {sidebarCollapsed && (
              <button
                onClick={() => setSidebarCollapsed(false)}
                className="hidden lg:flex p-1.5 rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] text-[#4A0E12] dark:text-[#E5B869] cursor-pointer"
                title="Expand Sidebar"
              >
                <Menu className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={() => setActiveTab("dashboard")}
              className="flex items-center gap-2 text-xs text-[#6B5B52] dark:text-[#B5A89E] hover:text-[#4A0E12] cursor-pointer truncate"
            >
              <Home className="w-4 h-4 text-[#C29577] shrink-0" />
              <span className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA]">
                Aethel Study
              </span>
              <span className="hidden sm:inline text-[#C29577]">/</span>
              <span className="hidden sm:inline truncate">{activeNavLabel}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="compact" />

            <button
              onClick={() => {
                setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                setNotifModalOpen(true);
              }}
              className="relative p-2 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] hover:bg-black/5 dark:hover:bg-white/5 text-[#4A0E12] dark:text-[#E5B869] transition cursor-pointer"
              title="Notifications & Reminders"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#4A0E12] text-[#FAF5ED] text-[9px] flex items-center justify-center font-bold">
                  {unreadCount}
                </span>
              )}
            </button>

            {pinHash && (
              <button
                onClick={() => setIsLocked(true)}
                className="p-2 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] hover:bg-black/5 dark:hover:bg-white/5 text-[#4A0E12] dark:text-[#E5B869] transition cursor-pointer"
                title="Lock Sanctuary"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={() => setAiAssistantOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#E5B869]/20 hover:bg-[#E5B869]/30 border border-[#E5B869] text-[#4A0E12] dark:text-[#E5B869] rounded-xl text-xs font-medium transition cursor-pointer"
              title="Scholarly AI Check-In"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Chat</span>
            </button>

            <button
              onClick={handleExportBackup}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#C29577] text-xs font-serif text-[#4A0E12] dark:text-[#F4EFEA] transition cursor-pointer"
              title="Export JSON Archive"
            >
              <Download className="w-3.5 h-3.5 text-[#C29577]" />
              <span>Export</span>
            </button>
          </div>
        </header>

        {/* Toast Notification Banner */}
        {toastAlert && (
          <div className="fixed top-16 right-4 z-50 max-w-xs bg-white dark:bg-[#201D1A] border border-[#E5B869] rounded-2xl p-4 shadow-xl">
            <div className="flex items-start gap-2">
              <Bell className="w-4 h-4 text-[#E5B869] shrink-0 mt-0.5" />
              <div>
                <div className="font-display font-bold text-xs text-[#4A0E12] dark:text-[#E5B869]">
                  {toastAlert.title}
                </div>
                <p className="text-[11px] text-[#6B5B52] dark:text-[#B5A89E] mt-0.5">
                  {toastAlert.body}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 lg:px-8 py-6">
          {activeTab === "dashboard" && (
            <DashboardView
              tasks={tasks}
              habits={habits}
              journals={journals}
              setJournals={setJournals}
              chores={chores}
              wheelScores={wheelScores}
              setWheelScores={setWheelScores}
              challengeText={challengeText}
              setChallengeText={setChallengeText}
              challengeActive={challengeActive}
              setChallengeActive={setChallengeActive}
              challengeSeconds={challengeSeconds}
              setChallengeSeconds={setChallengeSeconds}
              challengeDone={challengeDone}
              setChallengeDone={setChallengeDone}
              setActiveTab={setActiveTab}
              widgets={widgets}
              setWidgets={setWidgets}
              visionCards={visionCards}
              studyApps={studyApps}
              onToggleHabitToday={toggleHabitToday}
              onNotify={triggerNotification}
            />
          )}

          {(activeTab === "tasks" || activeTab === "calendar") && (
            <TasksCalendarWorkspace
              tasks={tasks}
              setTasks={setTasks}
              initialSubView={activeTab === "calendar" ? "calendar" : "tasks"}
            />
          )}

          {activeTab === "goals" && <GoalsView goals={goals} setGoals={setGoals} />}

          {activeTab === "habits" && <HabitsView habits={habits} setHabits={setHabits} />}

          {activeTab === "vision" && (
            <VisionBoardView cards={visionCards} setCards={setVisionCards} />
          )}

          {activeTab === "money" && <MoneyView finances={finances} setFinances={setFinances} />}

          {activeTab === "lifestyle" && (
            <LifestyleView
              workouts={workouts}
              setWorkouts={setWorkouts}
              chores={chores}
              setChores={setChores}
              journals={journals}
              setJournals={setJournals}
            />
          )}

          {activeTab === "journal" && (
            <JournalDiaryView journals={journals} setJournals={setJournals} onNotify={triggerNotification} />
          )}

          {activeTab === "reminders" && (
            <RemindersInlineView
              notifications={notifications}
              setNotifications={setNotifications}
              browserPermission={browserPerm}
              onRequestPermission={requestBrowserNotifications}
              onScheduleReminder={scheduleStudyReminder}
            />
          )}

          {activeTab === "quickview" && (
            <HomescreenWidgets
              widgets={widgets}
              setWidgets={setWidgets}
              tasks={tasks}
              habits={habits}
              onToggleHabitToday={toggleHabitToday}
              visionCards={visionCards}
              studyApps={studyApps}
              onNotify={triggerNotification}
              onQuickSaveNote={(text: string) => {
                setJournals((prev) => [
                  {
                    id: Date.now().toString(),
                    date: getLocalDateStr(),
                    prompt: "Quick Capture",
                    content: text,
                    type: "scratchpad",
                  },
                  ...prev,
                ]);
                triggerNotification("Note Captured", "Saved cleanly to Journal & Diary.");
              }}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === "checkin" && (
            <CheckInInlineView
              aiPrompt={aiPrompt}
              setAiPrompt={setAiPrompt}
              aiResponse={aiResponse}
              aiLoading={aiLoading}
              onAskAi={fetchAiCheckIn}
              stats={{
                tasksCount: tasks.length,
                completedCount: tasks.filter((t) => t.status === "done").length,
                habitsCount: habits.length,
                visionCount: visionCards.length,
              }}
            />
          )}

          {activeTab === "integrations" && (
            <IntegrationsView
              studyApps={studyApps}
              setStudyApps={setStudyApps}
              onNotify={triggerNotification}
            />
          )}

          {activeTab === "settings" && (
            <SettingsPanel
              darkMode={darkMode}
              setDarkMode={setDarkMode}
              themeId={themeId}
              onSelectTheme={setThemeId}
              backupEmail={backupEmail}
              setBackupEmail={setBackupEmail}
              lastBackupAt={lastBackupAt}
              onEmailBackup={handleEmailBackup}
              handleExportBackup={handleExportBackup}
              handleRestoreBackup={handleRestoreBackup}
              handleResetToZero={handleResetToZero}
              pinHash={pinHash}
              setPinHash={setPinHash}
              autoLockOnLoad={autoLockOnLoad}
              setAutoLockOnLoad={setAutoLockOnLoad}
              onLockNow={() => setIsLocked(true)}
              onNotify={triggerNotification}
            />
          )}
        </main>
        {resetConfirmModal}

        {/* Notification Center Modal */}
        {notifModalOpen && (
          <NotificationCenterModal
            notifications={notifications}
            setNotifications={setNotifications}
            browserPermission={browserPerm}
            onRequestPermission={requestBrowserNotifications}
            onScheduleReminder={scheduleStudyReminder}
            onClose={() => setNotifModalOpen(false)}
          />
        )}

        {/* AI Assistant Drawer / Modal */}
        {aiAssistantOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <div className="max-w-lg w-full bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-2xl flex flex-col max-h-[85vh]">
              <div className="flex items-center justify-between pb-4 border-b border-[#E8DEC8] dark:border-[#3D352E]">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-5 h-5 text-[#E5B869]" />
                  <h3 className="font-display text-lg font-bold text-[#4A0E12] dark:text-[#F4EFEA]">
                    Scholarly AI Companion
                  </h3>
                </div>
                <button
                  onClick={() => setAiAssistantOpen(false)}
                  className="text-[#6B5B52] hover:text-[#4A0E12] dark:hover:text-[#FAF5ED] text-lg font-bold cursor-pointer"
                >
                  &times;
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-4 space-y-4 font-serif text-sm">
                <div className="p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
                  <p className="font-editorial text-xs text-[#C29577] mb-1 uppercase tracking-wider">
                    Sonder Apricity Studio Guidance
                  </p>
                  <p className="text-[#6B5B52] dark:text-[#B5A89E]">
                    I am here to review your active metrics, tasks, habits, and vision board, offering gentle reflections and scholarly inspiration.
                  </p>
                </div>

                {aiResponse ? (
                  <div className="p-4 bg-white dark:bg-[#201D1A] border border-[#E5B869]/40 rounded-xl whitespace-pre-wrap leading-relaxed text-[#2C241E] dark:text-[#F4EFEA]">
                    {aiResponse}
                  </div>
                ) : (
                  <div className="text-center py-6 text-xs text-[#6B5B52]">
                    Click below to generate your daily check-in analysis.
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#E8DEC8] dark:border-[#3D352E] space-y-3">
                <input
                  type="text"
                  placeholder="Ask for study advice or a progress reflection..."
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && fetchAiCheckIn(aiPrompt)}
                  className="w-full px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-sm focus:outline-none focus:border-[#4A0E12]"
                />
                <div className="flex space-x-2">
                  <button
                    onClick={() => fetchAiCheckIn(aiPrompt)}
                    disabled={aiLoading}
                    className="flex-1 py-2.5 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow transition cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-1"
                  >
                    {aiLoading ? (
                      <span className="animate-pulse">Contemplating...</span>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Generate Check-In Nudge</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setAiAssistantOpen(false)}
                    className="px-4 py-2.5 border border-[#E8DEC8] dark:border-[#3D352E] text-xs font-serif rounded-xl hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <OfflineIndicator />

        {/* Footer */}
        <footer className="border-t border-[#E8DEC8] dark:border-[#3D352E] py-4 px-6 text-center text-xs text-[#6B5B52] dark:text-[#B5A89E] font-serif bg-white/40 dark:bg-[#201D1A]/40">
          <p className="font-editorial uppercase tracking-widest text-[#C29577] mb-1">
            Aethel Study &bull; by Sonder Apricity Studio
          </p>
          <div className="flex justify-center items-center gap-3">
            <span>&copy; 2026 Sonder Apricity Studio. All scholarly rights reserved.</span>
            <button
              onClick={() => setActiveTab("settings")}
              className="text-[#4A0E12] dark:text-[#E5B869] underline cursor-pointer"
            >
              Send Feedback
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// WHEEL OF LIFE SVG RADAR CHART
// ---------------------------------------------------------
function WheelRadarSVG({ scores }: { scores: WheelOfLifeScores }) {
  const keys = Object.keys(scores) as (keyof WheelOfLifeScores)[];
  const size = 240;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 82;

  const angleFor = (idx: number) => (Math.PI * 2 * idx) / keys.length - Math.PI / 2;

  const polygonPoints = keys
    .map((key, idx) => {
      const val = scores[key] / 10;
      const r = val * maxR;
      const x = cx + r * Math.cos(angleFor(idx));
      const y = cy + r * Math.sin(angleFor(idx));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-56 h-56 mx-auto shrink-0">
      {/* Concentric rings */}
      {[0.25, 0.5, 0.75, 1].map((scale) => (
        <circle
          key={scale}
          cx={cx}
          cy={cy}
          r={maxR * scale}
          fill="none"
          stroke="var(--border-warm)"
          strokeWidth="1"
          strokeDasharray={scale < 1 ? "3 3" : undefined}
        />
      ))}

      {/* Spokes & Labels */}
      {keys.map((key, idx) => {
        const ang = angleFor(idx);
        const x2 = cx + maxR * Math.cos(ang);
        const y2 = cy + maxR * Math.sin(ang);
        const lx = cx + (maxR + 18) * Math.cos(ang);
        const ly = cy + (maxR + 18) * Math.sin(ang);
        return (
          <g key={key}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--border-warm)" strokeWidth="1" />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              style={{ fill: "var(--terracotta)" }}
              className="text-[8px] font-editorial uppercase"
            >
              {key}
            </text>
          </g>
        );
      })}

      {/* Data Polygon */}
      <polygon
        points={polygonPoints}
        style={{
          fill: "color-mix(in srgb, var(--burgundy) 22%, transparent)",
          stroke: "var(--burgundy)",
        }}
        strokeWidth="2"
      />
      {keys.map((key, idx) => {
        const val = scores[key] / 10;
        const r = val * maxR;
        const x = cx + r * Math.cos(angleFor(idx));
        const y = cy + r * Math.sin(angleFor(idx));
        return (
          <circle
            key={key}
            cx={x}
            cy={y}
            r="3"
            style={{ fill: "var(--butter-gold)", stroke: "var(--burgundy)" }}
            strokeWidth="1"
          />
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------
// DASHBOARD VIEW
// ---------------------------------------------------------
function DashboardView({
  tasks,
  habits,
  journals,
  setJournals,
  chores,
  wheelScores,
  setWheelScores,
  challengeText,
  setChallengeText,
  challengeActive,
  setChallengeActive,
  challengeSeconds,
  setChallengeSeconds,
  challengeDone,
  setChallengeDone,
  setActiveTab,
  widgets,
  setWidgets,
  visionCards,
  studyApps,
  onToggleHabitToday,
  onNotify,
}: any) {
  const [quickNote, setQuickNote] = useState("");

  const tasksDueCount = tasks.filter((t: Task) => t.status !== "done").length;
  const inProgressCount = tasks.filter((t: Task) => t.status === "in_progress").length;

  const todayStr = getLocalDateStr();
  const habitsDoneCount = habits.filter((h: Habit) => h.records[todayStr]).length;
  const totalHabitsCount = habits.length;
  const notesCount = journals.length;

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s < 10 ? "0" : ""}${s}`;
  };

  const handleSliderChange = (area: keyof WheelOfLifeScores, val: number) => {
    setWheelScores({ ...wheelScores, [area]: val });
  };

  const saveQuickNote = (text: string) => {
    setJournals((prev: JournalNote[]) => [
      {
        id: Date.now().toString(),
        date: getLocalDateStr(),
        prompt: "Quick Capture",
        content: text,
        type: "scratchpad",
      },
      ...prev,
    ]);
    onNotify("Note Captured", "Saved cleanly to your Journal & Notes.");
  };

  return (
    <div className="space-y-6">
      {/* Today Header & Date matching calm screenshot aesthetic */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#4A0E12] dark:text-[#F4EFEA]">
            Today
          </h1>
          <p className="text-xs text-[#C29577] font-editorial mt-0.5">
            {new Date().toDateString()}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab("vision")}
            className="px-3.5 py-2 bg-[#4A0E12] text-[#FAF5ED] text-xs font-serif rounded-xl shadow hover:bg-[#370A0D] transition cursor-pointer"
          >
            Open Vision Board
          </button>
          <button
            onClick={() => setActiveTab("integrations")}
            className="px-3.5 py-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] text-xs font-serif rounded-xl hover:border-[#C29577] transition cursor-pointer"
          >
            Connect Apps
          </button>
        </div>
      </div>

      {/* 4 Live Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#201D1A] p-4 rounded-2xl border border-[#E8DEC8] dark:border-[#3D352E] shadow-xs">
          <span className="text-xs text-[#6B5B52] dark:text-[#B5A89E]">Tasks due</span>
          <div className="text-2xl font-bold font-display text-[#4A0E12] dark:text-[#E5B869] mt-1">
            {tasksDueCount}
          </div>
        </div>
        <div className="bg-white dark:bg-[#201D1A] p-4 rounded-2xl border border-[#E8DEC8] dark:border-[#3D352E] shadow-xs">
          <span className="text-xs text-[#6B5B52] dark:text-[#B5A89E]">In progress</span>
          <div className="text-2xl font-bold font-display text-[#4A0E12] dark:text-[#E5B869] mt-1">
            {inProgressCount}
          </div>
        </div>
        <div className="bg-white dark:bg-[#201D1A] p-4 rounded-2xl border border-[#E8DEC8] dark:border-[#3D352E] shadow-xs">
          <span className="text-xs text-[#6B5B52] dark:text-[#B5A89E]">Habits done</span>
          <div className="text-2xl font-bold font-display text-[#4A0E12] dark:text-[#E5B869] mt-1">
            {habitsDoneCount}/{totalHabitsCount}
          </div>
        </div>
        <div className="bg-white dark:bg-[#201D1A] p-4 rounded-2xl border border-[#E8DEC8] dark:border-[#3D352E] shadow-xs">
          <span className="text-xs text-[#6B5B52] dark:text-[#B5A89E]">Notes captured</span>
          <div className="text-2xl font-bold font-display text-[#4A0E12] dark:text-[#E5B869] mt-1">
            {notesCount}
          </div>
        </div>
      </div>

      {/* Customizable Homescreen Widgets Canvas */}
      <HomescreenWidgets
        widgets={widgets}
        setWidgets={setWidgets}
        tasks={tasks}
        habits={habits}
        onToggleHabitToday={onToggleHabitToday}
        visionCards={visionCards}
        studyApps={studyApps}
        onNotify={onNotify}
        onQuickSaveNote={saveQuickNote}
        onNavigateTab={setActiveTab}
      />

      {/* Grid: 5-Minute Challenge & Wheel of Life */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's 5-Minute Challenge Card */}
        <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
                Focus Catalyst
              </span>
              <Coffee className="w-4 h-4 text-[#E5B869]" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#4A0E12] dark:text-[#F4EFEA] mb-2">
              Today&apos;s 5-Minute Challenge
            </h3>
            <input
              type="text"
              value={challengeText}
              onChange={(e) => setChallengeText(e.target.value)}
              placeholder="e.g. Read a whole chapter tonight..."
              className="w-full px-3 py-2 mb-4 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />

            {/* Concentric Circular Timer Display */}
            <div className="w-36 h-36 mx-auto my-4 rounded-full border-2 border-[#C29577] p-1.5 flex items-center justify-center bg-[#FAF5ED] dark:bg-[#161412]">
              <div className="w-full h-full rounded-full border-4 border-[#E5B869] flex flex-col items-center justify-center shadow-inner">
                <span className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#E5B869]">
                  {formatTimer(challengeSeconds)}
                </span>
                <span className="text-[10px] text-[#6B5B52] dark:text-[#B5A89E] font-editorial uppercase">
                  {challengeDone ? "Completed" : challengeActive ? "Active" : "Ready"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex space-x-2 mt-4">
            {!challengeActive ? (
              <button
                onClick={() => setChallengeActive(true)}
                className="flex-1 py-2 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow transition cursor-pointer"
              >
                Start Timer
              </button>
            ) : (
              <button
                onClick={() => setChallengeActive(false)}
                className="flex-1 py-2 bg-[#C29577] hover:bg-[#B08265] text-white text-xs font-serif rounded-xl shadow transition cursor-pointer"
              >
                Pause
              </button>
            )}
            <button
              onClick={() => {
                setChallengeActive(false);
                setChallengeSeconds(300);
                setChallengeDone(false);
              }}
              className="px-3 py-2 border border-[#E8DEC8] dark:border-[#3D352E] text-xs font-serif rounded-xl hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              title="Reset"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setChallengeActive(false);
                setChallengeSeconds(0);
                setChallengeDone(true);
                onNotify("Challenge Marked Done", challengeText);
              }}
              className="px-3 py-2 bg-[#9BB5C4]/20 border border-[#9BB5C4] text-[#4A0E12] dark:text-[#89A4B2] text-xs font-serif rounded-xl hover:bg-[#9BB5C4]/30 cursor-pointer"
              title="Mark Done"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Wheel of Life Balance Radar & Sliders */}
        <div className="lg:col-span-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
                Holistic Equilibrium
              </span>
              <Target className="w-4 h-4 text-[#4A0E12] dark:text-[#E5B869]" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#4A0E12] dark:text-[#F4EFEA] mb-3">
              Wheel of Life Balance Radar
            </h3>

            <div className="flex flex-col md:flex-row items-center gap-6">
              <WheelRadarSVG scores={wheelScores} />
              <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Object.entries(wheelScores).map(([area, val]) => (
                  <div
                    key={area}
                    className="bg-[#FAF5ED] dark:bg-[#161412] p-2 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]"
                  >
                    <div className="flex justify-between items-center text-xs mb-1 font-serif">
                      <span className="font-medium text-[#4A0E12] dark:text-[#F4EFEA]">{area}</span>
                      <span className="text-[#C29577] font-bold">{val as number}/10</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      value={val as number}
                      onChange={(e) =>
                        handleSliderChange(area as keyof WheelOfLifeScores, Number(e.target.value))
                      }
                      className="w-full accent-[#4A0E12] dark:accent-[#E5B869] cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Priority Tasks Card */}
        <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
                Priority
              </span>
              <CheckSquare className="w-4 h-4 text-[#4A0E12] dark:text-[#E5B869]" />
            </div>
            <h4 className="font-display font-bold text-base text-[#4A0E12] dark:text-[#F4EFEA] mb-2">
              Today&apos;s Priority Tasks
            </h4>
            {tasks.filter((t: Task) => t.status !== "done").slice(0, 3).length === 0 ? (
              <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] italic py-4 text-center">
                No active tasks. Zero-state initialized.
              </p>
            ) : (
              <div className="space-y-2">
                {tasks
                  .filter((t: Task) => t.status !== "done")
                  .slice(0, 3)
                  .map((t: Task) => (
                    <div
                      key={t.id}
                      className="p-2.5 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] flex items-center justify-between text-xs"
                    >
                      <span className="font-medium text-[#2C241E] dark:text-[#F4EFEA] truncate">
                        {t.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] uppercase font-editorial ${
                          t.priority === "High"
                            ? "bg-[#4A0E12] text-[#FAF5ED]"
                            : "bg-[#9BB5C4]/30 text-[#4A0E12]"
                        }`}
                      >
                        {t.priority}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
          <button
            onClick={() => setActiveTab("tasks")}
            className="mt-4 w-full py-2 bg-[#FAF5ED] dark:bg-[#161412] hover:bg-[#E8DEC8]/50 border border-[#E8DEC8] dark:border-[#3D352E] text-xs font-serif rounded-xl transition text-center cursor-pointer"
          >
            Manage All Tasks &rarr;
          </button>
        </div>

        {/* Quick Capture Scratchpad */}
        <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
                Scratchpad
              </span>
              <FileText className="w-4 h-4 text-[#4A0E12] dark:text-[#E5B869]" />
            </div>
            <h4 className="font-display font-bold text-base text-[#4A0E12] dark:text-[#F4EFEA] mb-2">
              Quick Capture
            </h4>
            <textarea
              rows={4}
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              placeholder="Jot down quick intellectual sparks or fleeting thoughts..."
              className="w-full p-2.5 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs focus:outline-none focus:border-[#4A0E12]"
            />
          </div>
          <button
            onClick={() => {
              if (!quickNote.trim()) return;
              saveQuickNote(quickNote.trim());
              setQuickNote("");
            }}
            className="mt-2 w-full py-2 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl transition cursor-pointer"
          >
            Save Note
          </button>
        </div>

        {/* Cleaning & Chores Due */}
        <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
                Sanctuary Care
              </span>
              <Shield className="w-4 h-4 text-[#4A0E12] dark:text-[#E5B869]" />
            </div>
            <h4 className="font-display font-bold text-base text-[#4A0E12] dark:text-[#F4EFEA] mb-2">
              Cleaning Due
            </h4>
            {chores.length === 0 ? (
              <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] italic py-4 text-center">
                No chores scheduled. Zero-state initialized.
              </p>
            ) : (
              <div className="space-y-2">
                {chores.slice(0, 3).map((c: ChoreItem) => (
                  <div
                    key={c.id}
                    className="p-2.5 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#4A0E12] dark:text-[#E5B869]">{c.room}</span>:{" "}
                      {c.chore}
                    </div>
                    <span className="text-[10px] text-[#C29577]">{c.frequency}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={() => setActiveTab("lifestyle")}
            className="mt-4 w-full py-2 bg-[#FAF5ED] dark:bg-[#161412] hover:bg-[#E8DEC8]/50 border border-[#E8DEC8] dark:border-[#3D352E] text-xs font-serif rounded-xl transition text-center cursor-pointer"
          >
            Manage Chores &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// TASKS VIEW
// ---------------------------------------------------------
function TasksView({
  tasks,
  setTasks,
}: {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
}) {
  const [title, setTitle] = useState("");
  const [project, setProject] = useState<Task["project"]>("Personal");
  const [priority, setPriority] = useState<Task["priority"]>("Medium");
  const [dueDate, setDueDate] = useState(() => getLocalDateStr());
  const [filterProject, setFilterProject] = useState<string>("All");

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const newTask: Task = {
      id: Date.now().toString(),
      title,
      project,
      priority,
      status: "todo",
      dueDate,
    };
    setTasks([newTask, ...tasks]);
    setTitle("");
  };

  const toggleStatus = (id: string) => {
    setTasks(
      tasks.map((t) => {
        if (t.id === id) {
          const nextStatus =
            t.status === "todo" ? "in_progress" : t.status === "in_progress" ? "done" : "todo";
          return { ...t, status: nextStatus };
        }
        return t;
      })
    );
  };

  const deleteTask = (id: string) => {
    setTasks(tasks.filter((t) => t.id !== id));
  };

  const filteredTasks =
    filterProject === "All" ? tasks : tasks.filter((t) => t.project === filterProject);

  const todayISO = getLocalDateStr();
  const overdueTasks = filteredTasks.filter((t) => t.dueDate < todayISO && t.status !== "done");
  const todayTasks = filteredTasks.filter((t) => t.dueDate === todayISO && t.status !== "done");
  const upcomingTasks = filteredTasks.filter((t) => t.dueDate > todayISO && t.status !== "done");
  const completedTasks = filteredTasks.filter((t) => t.status === "done");

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm">
        <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
          Task Manager
        </span>
        <h2 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1 mb-4">
          Scholarly Action Agenda
        </h2>

        <form onSubmit={addTask} className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <input
            type="text"
            placeholder="Task title or research milestone..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="md:col-span-2 px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          />
          <select
            value={project}
            onChange={(e) => setProject(e.target.value as Task["project"])}
            className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          >
            <option value="Home">Home</option>
            <option value="Personal">Personal</option>
            <option value="Work">Work</option>
            <option value="Side Project">Side Project</option>
          </select>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as Task["priority"])}
            className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          >
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          />
          <button
            type="submit"
            className="py-2 px-4 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow transition cursor-pointer flex items-center justify-center space-x-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-[#E8DEC8] dark:border-[#3D352E]">
          <span className="text-xs text-[#C29577] font-editorial">Filter Project:</span>
          {["All", "Home", "Personal", "Work", "Side Project"].map((p) => (
            <button
              key={p}
              onClick={() => setFilterProject(p)}
              className={`px-3 py-1 rounded-lg text-xs transition cursor-pointer ${
                filterProject === p
                  ? "bg-[#4A0E12] text-[#FAF5ED]"
                  : "bg-[#FAF5ED] dark:bg-[#161412] text-[#6B5B52] dark:text-[#B5A89E] border border-[#E8DEC8] dark:border-[#3D352E]"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <TaskColumn title="Overdue" tasks={overdueTasks} onToggle={toggleStatus} onDelete={deleteTask} />
        <TaskColumn title="Due Today" tasks={todayTasks} onToggle={toggleStatus} onDelete={deleteTask} />
        <TaskColumn title="Upcoming" tasks={upcomingTasks} onToggle={toggleStatus} onDelete={deleteTask} />
        <TaskColumn title="Completed" tasks={completedTasks} onToggle={toggleStatus} onDelete={deleteTask} />
      </div>
    </div>
  );
}

function TaskColumn({
  title,
  tasks,
  onToggle,
  onDelete,
}: {
  title: string;
  tasks: Task[];
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-4 shadow-sm flex flex-col h-[460px]">
      <div className="flex items-center justify-between pb-3 border-b border-[#E8DEC8] dark:border-[#3D352E] mb-3">
        <h4 className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA]">
          {title}
        </h4>
        <span className="px-2 py-0.5 bg-[#FAF5ED] dark:bg-[#161412] text-[#C29577] text-xs font-bold rounded-full border border-[#E8DEC8] dark:border-[#3D352E]">
          {tasks.length}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
        {tasks.length === 0 ? (
          <div className="text-center py-10 text-xs text-[#6B5B52] dark:text-[#B5A89E] italic">
            No tasks in this category.
          </div>
        ) : (
          tasks.map((t) => (
            <div
              key={t.id}
              className="p-3 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] flex flex-col space-y-2"
            >
              <div className="flex items-start justify-between">
                <span
                  className={`text-xs font-medium ${
                    t.status === "done"
                      ? "line-through text-[#6B5B52]"
                      : "text-[#2C241E] dark:text-[#F4EFEA]"
                  }`}
                >
                  {t.title}
                </span>
                <button
                  onClick={() => onDelete(t.id)}
                  className="text-[#6B5B52] hover:text-[#4A0E12] dark:hover:text-[#FAF5ED] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between text-[10px] text-[#C29577]">
                <span className="bg-white dark:bg-[#201D1A] px-2 py-0.5 rounded border border-[#E8DEC8] dark:border-[#3D352E]">
                  {t.project}
                </span>
                <button
                  onClick={() => onToggle(t.id)}
                  className={`px-2 py-0.5 rounded font-medium transition cursor-pointer ${
                    t.status === "done"
                      ? "bg-green-700 text-white"
                      : t.status === "in_progress"
                      ? "bg-[#E5B869] text-[#4A0E12]"
                      : "bg-black/5 dark:bg-white/5"
                  }`}
                >
                  {t.status === "todo" ? "To Do" : t.status === "in_progress" ? "In Progress" : "Done"}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// CALENDAR VIEW
// ---------------------------------------------------------
function CalendarView({ tasks }: { tasks: Task[] }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  return (
    <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
            Chronicle Schedule
          </span>
          <h2 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1">
            {monthNames[month]} {year}
          </h2>
        </div>
        <div className="flex space-x-2">
          <button
            onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
            className="p-2 border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
            className="p-2 border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 text-center">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="font-editorial text-xs text-[#C29577] uppercase py-2">
            {d}
          </div>
        ))}

        {Array.from({ length: firstDayOfMonth }).map((_, i) => (
          <div
            key={`empty-${i}`}
            className="h-28 bg-[#FAF5ED]/30 dark:bg-[#161412]/30 rounded-xl border border-transparent"
          />
        ))}

        {Array.from({ length: daysInMonth }).map((_, i) => {
          const dayNum = i + 1;
          const dayStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayNum).padStart(
            2,
            "0"
          )}`;
          const dayTasks = tasks.filter((t: Task) => t.dueDate === dayStr);

          return (
            <div
              key={dayNum}
              className="h-28 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl p-2 flex flex-col justify-between overflow-hidden"
            >
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-[#4A0E12] dark:text-[#E5B869]">{dayNum}</span>
                {dayTasks.length > 0 && (
                  <span className="px-1.5 bg-[#4A0E12] text-[#FAF5ED] text-[9px] rounded-full">
                    {dayTasks.length}
                  </span>
                )}
              </div>
              <div className="flex-1 overflow-y-auto space-y-1 mt-1">
                {dayTasks.map((t) => (
                  <div
                    key={t.id}
                    className="text-[10px] bg-white dark:bg-[#201D1A] px-1.5 py-0.5 rounded border border-[#E8DEC8] dark:border-[#3D352E] truncate text-[#2C241E] dark:text-[#F4EFEA]"
                  >
                    {t.title}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// GOALS VIEW
// ---------------------------------------------------------
function GoalsView({
  goals,
  setGoals,
}: {
  goals: Goal[];
  setGoals: React.Dispatch<React.SetStateAction<Goal[]>>;
}) {
  const [title, setTitle] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [whyItMatters, setWhyItMatters] = useState("");
  const [nextStepText, setNextStepText] = useState("");
  const [newGoalSteps, setNewGoalSteps] = useState<string[]>([]);

  const addGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const newGoal: Goal = {
      id: Date.now().toString(),
      title,
      targetDate: targetDate || getLocalDateStr(),
      whyItMatters,
      progress: 0,
      nextSteps: newGoalSteps.map((s, idx) => ({
        id: `${Date.now()}-${idx}`,
        text: s,
        done: false,
      })),
      achieved: false,
    };
    setGoals([newGoal, ...goals]);
    setTitle("");
    setWhyItMatters("");
    setNewGoalSteps([]);
  };

  const toggleGoalAchieved = (id: string) => {
    setGoals(
      goals.map((g) =>
        g.id === id ? { ...g, achieved: !g.achieved, progress: !g.achieved ? 100 : g.progress } : g
      )
    );
  };

  const toggleSubStep = (goalId: string, stepId: string) => {
    setGoals(
      goals.map((g) => {
        if (g.id === goalId) {
          const updatedSteps = g.nextSteps.map((s) =>
            s.id === stepId ? { ...s, done: !s.done } : s
          );
          const doneCount = updatedSteps.filter((s) => s.done).length;
          const progress =
            updatedSteps.length > 0 ? Math.round((doneCount / updatedSteps.length) * 100) : g.progress;
          return { ...g, nextSteps: updatedSteps, progress };
        }
        return g;
      })
    );
  };

  const deleteGoal = (id: string) => {
    setGoals(goals.filter((g) => g.id !== id));
  };

  const activeGoals = goals.filter((g) => !g.achieved);
  const achievedGoals = goals.filter((g) => g.achieved);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm">
        <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
          Strategic Vision
        </span>
        <h2 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1 mb-4">
          Scholarly Goals &amp; Milestones
        </h2>

        <form onSubmit={addGoal} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Goal Title (e.g. Master Classical Philosophy)..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />
            <button
              type="submit"
              className="py-2 px-4 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow transition cursor-pointer flex items-center justify-center space-x-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Establish Goal</span>
            </button>
          </div>

          <textarea
            rows={2}
            placeholder="Why it matters to your intellectual and personal evolution..."
            value={whyItMatters}
            onChange={(e) => setWhyItMatters(e.target.value)}
            className="w-full px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          />

          <div className="flex space-x-2">
            <input
              type="text"
              placeholder="Add next step sub-task..."
              value={nextStepText}
              onChange={(e) => setNextStepText(e.target.value)}
              className="flex-1 px-3 py-1.5 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!nextStepText.trim()) return;
                setNewGoalSteps([...newGoalSteps, nextStepText]);
                setNextStepText("");
              }}
              className="px-3 py-1.5 border border-[#E8DEC8] dark:border-[#3D352E] text-xs rounded-xl hover:bg-black/5 cursor-pointer"
            >
              Add Step ({newGoalSteps.length})
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {goals.length === 0 ? (
          <div className="col-span-2 text-center py-12 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl text-[#6B5B52] dark:text-[#B5A89E] italic text-xs">
            No goals established yet. Zero-state initialized.
          </div>
        ) : (
          [...activeGoals, ...achievedGoals].map((g) => (
            <div
              key={g.id}
              className={`bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-5 shadow-sm flex flex-col justify-between ${
                g.achieved ? "opacity-75" : ""
              }`}
            >
              <div>
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <span className="text-[10px] text-[#C29577] font-editorial uppercase">
                      Target: {g.targetDate}
                    </span>
                    <h3
                      className={`font-display font-bold text-lg text-[#4A0E12] dark:text-[#F4EFEA] ${
                        g.achieved ? "line-through" : ""
                      }`}
                    >
                      {g.title}
                    </h3>
                  </div>
                  <button
                    onClick={() => deleteGoal(g.id)}
                    className="text-[#6B5B52] hover:text-[#4A0E12] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {g.whyItMatters && (
                  <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] italic mb-3 bg-[#FAF5ED] dark:bg-[#161412] p-2.5 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
                    &ldquo;{g.whyItMatters}&rdquo;
                  </p>
                )}

                <div className="mb-4">
                  <div className="flex justify-between text-xs mb-1 font-serif">
                    <span className="text-[#C29577]">Progress</span>
                    <span className="font-bold text-[#4A0E12] dark:text-[#E5B869]">
                      {g.progress}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#FAF5ED] dark:bg-[#161412] rounded-full overflow-hidden border border-[#E8DEC8] dark:border-[#3D352E]">
                    <div
                      className="h-full bg-[#4A0E12] dark:bg-[#E5B869] transition-all duration-300"
                      style={{ width: `${g.progress}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5 mb-4">
                  <span className="text-[10px] font-editorial uppercase text-[#C29577]">
                    Next Steps
                  </span>
                  {g.nextSteps.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => toggleSubStep(g.id, s.id)}
                      className="w-full text-left flex items-center space-x-2 text-xs cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 p-1 rounded"
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                          s.done
                            ? "bg-[#4A0E12] border-[#4A0E12] text-white"
                            : "border-[#E8DEC8]"
                        }`}
                      >
                        {s.done && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <span className={s.done ? "line-through text-[#6B5B52]" : ""}>{s.text}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E8DEC8] dark:border-[#3D352E] flex items-center justify-between">
                <button
                  onClick={() => toggleGoalAchieved(g.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-serif transition cursor-pointer ${
                    g.achieved
                      ? "bg-green-700 text-white"
                      : "bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] text-[#4A0E12] dark:text-[#E5B869]"
                  }`}
                >
                  {g.achieved ? "Archived as Achieved" : "Mark as Achieved"}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// HABITS VIEW (No-Streak Monthly Matrix)
// ---------------------------------------------------------
function HabitsView({
  habits,
  setHabits,
}: {
  habits: Habit[];
  setHabits: React.Dispatch<React.SetStateAction<Habit[]>>;
}) {
  const [habitName, setHabitName] = useState("");
  const [category, setCategory] = useState("Study");

  const addHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitName.trim()) return;
    const newH: Habit = {
      id: Date.now().toString(),
      name: habitName,
      category,
      records: {},
    };
    setHabits([...habits, newH]);
    setHabitName("");
  };

  const toggleDayRecord = (habitId: string, dateStr: string) => {
    setHabits(
      habits.map((h) => {
        if (h.id === habitId) {
          const updated = { ...h.records };
          if (updated[dateStr]) delete updated[dateStr];
          else updated[dateStr] = true;
          return { ...h, records: updated };
        }
        return h;
      })
    );
  };

  const deleteHabit = (id: string) => {
    setHabits(habits.filter((h) => h.id !== id));
  };

  const currentDate = new Date();
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm">
        <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
          Disciplines &amp; Habits
        </span>
        <h2 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1 mb-4">
          No-Streak Monthly Matrix
        </h2>
        <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] mb-4">
          Missed days remain blank gaps without resetting a punishing streak counter. Cultivate gentle, lifelong scholarly consistency.
        </p>

        <form onSubmit={addHabit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="Habit Name (e.g. 45 min deep focus reading)..."
            value={habitName}
            onChange={(e) => setHabitName(e.target.value)}
            className="flex-1 px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          >
            <option value="Study">Study</option>
            <option value="Health">Health</option>
            <option value="Mind">Mind</option>
            <option value="Writing">Writing</option>
          </select>
          <button
            type="submit"
            className="py-2 px-4 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow transition cursor-pointer"
          >
            Add Habit
          </button>
        </form>
      </div>

      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm overflow-x-auto">
        {habits.length === 0 ? (
          <div className="text-center py-12 text-xs text-[#6B5B52] dark:text-[#B5A89E] italic">
            No habits tracked. Zero-state initialized.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-[#E8DEC8] dark:border-[#3D352E]">
                <th className="py-2 px-3 font-display text-xs text-[#4A0E12] dark:text-[#E5B869] w-48">
                  Habit
                </th>
                {Array.from({ length: daysInMonth }).map((_, i) => (
                  <th
                    key={i + 1}
                    className="py-2 px-1 text-center text-[10px] font-editorial text-[#C29577]"
                  >
                    {i + 1}
                  </th>
                ))}
                <th className="py-2 px-2 text-center text-[10px] font-editorial text-[#C29577]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {habits.map((h) => (
                <tr
                  key={h.id}
                  className="border-b border-[#E8DEC8]/50 dark:border-[#3D352E]/50"
                >
                  <td className="py-3 px-3">
                    <div className="font-medium text-xs text-[#2C241E] dark:text-[#F4EFEA]">
                      {h.name}
                    </div>
                    <span className="text-[10px] text-[#C29577]">{h.category}</span>
                  </td>
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const dayNum = i + 1;
                    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(
                      dayNum
                    ).padStart(2, "0")}`;
                    const isChecked = h.records[dateStr];
                    return (
                      <td key={dateStr} className="py-3 px-1 text-center">
                        <button
                          onClick={() => toggleDayRecord(h.id, dateStr)}
                          className={`w-5 h-5 mx-auto rounded border transition cursor-pointer ${
                            isChecked
                              ? "bg-[#4A0E12] border-[#4A0E12] text-[#E5B869]"
                              : "bg-[#FAF5ED] dark:bg-[#161412] border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#4A0E12]"
                          }`}
                        />
                      </td>
                    );
                  })}
                  <td className="py-3 px-2 text-center">
                    <button
                      onClick={() => deleteHabit(h.id)}
                      className="text-[#6B5B52] hover:text-[#4A0E12] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// MONEY & NET WORTH VIEW
// ---------------------------------------------------------
function MoneyView({
  finances,
  setFinances,
}: {
  finances: FinanceItem[];
  setFinances: React.Dispatch<React.SetStateAction<FinanceItem[]>>;
}) {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<FinanceItem["type"]>("expense");
  const [subTab, setSubTab] = useState<
    "overview" | "budget" | "inout" | "fixed" | "debts" | "networth"
  >("overview");

  const addFinanceItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amount) return;
    const newItem: FinanceItem = {
      id: Date.now().toString(),
      title,
      amount: parseFloat(amount) || 0,
      type,
      category: "General",
      date: getLocalDateStr(),
    };
    setFinances([newItem, ...finances]);
    setTitle("");
    setAmount("");
  };

  const deleteFinance = (id: string) => {
    setFinances(finances.filter((f) => f.id !== id));
  };

  const filteredFinances = finances.filter((f) => {
    if (subTab === "overview" || subTab === "budget") return true;
    if (subTab === "inout") return f.type === "income" || f.type === "expense";
    if (subTab === "fixed") return f.type === "fixed";
    if (subTab === "debts") return f.type === "debt";
    if (subTab === "networth") return f.type === "asset" || f.type === "debt";
    return true;
  });

  const totalIn = finances
    .filter((f) => f.type === "income")
    .reduce((acc, f) => acc + f.amount, 0);
  const totalOut = finances
    .filter((f) => f.type === "expense")
    .reduce((acc, f) => acc + f.amount, 0);
  const totalFixed = finances
    .filter((f) => f.type === "fixed")
    .reduce((acc, f) => acc + f.amount, 0);
  const leftThisMonth = totalIn - totalOut - totalFixed;

  const totalAssets = finances
    .filter((f) => f.type === "asset")
    .reduce((acc, f) => acc + f.amount, 0);
  const totalDebts = finances
    .filter((f) => f.type === "debt")
    .reduce((acc, f) => acc + f.amount, 0);
  const netWorth = totalAssets - totalDebts;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm">
        <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
          Scholarly Treasury
        </span>
        <h2 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1 mb-4">
          Money &amp; Net Worth Area
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-[#FAF5ED] dark:bg-[#161412] p-4 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
            <span className="font-editorial text-[10px] text-[#C29577] uppercase">In (Income)</span>
            <div className="text-xl font-bold font-display text-[#4A0E12] dark:text-[#E5B869] mt-1">
              ${totalIn.toFixed(2)}
            </div>
          </div>
          <div className="bg-[#FAF5ED] dark:bg-[#161412] p-4 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
            <span className="font-editorial text-[10px] text-[#C29577] uppercase">
              Out (Expenses)
            </span>
            <div className="text-xl font-bold font-display text-[#4A0E12] dark:text-[#E5B869] mt-1">
              ${totalOut.toFixed(2)}
            </div>
          </div>
          <div className="bg-[#FAF5ED] dark:bg-[#161412] p-4 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
            <span className="font-editorial text-[10px] text-[#C29577] uppercase">
              Fixed Costs / Mo
            </span>
            <div className="text-xl font-bold font-display text-[#4A0E12] dark:text-[#E5B869] mt-1">
              ${totalFixed.toFixed(2)}
            </div>
          </div>
          <div className="bg-[#FAF5ED] dark:bg-[#161412] p-4 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
            <span className="font-editorial text-[10px] text-[#C29577] uppercase">
              Left This Month
            </span>
            <div className="text-xl font-bold font-display text-[#4A0E12] dark:text-[#E5B869] mt-1">
              ${leftThisMonth.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="flex space-x-2 border-b border-[#E8DEC8] dark:border-[#3D352E] pb-3 mb-4 overflow-x-auto">
          {[
            { id: "overview", label: "Overview" },
            { id: "budget", label: "Budget" },
            { id: "inout", label: "In & Out" },
            { id: "fixed", label: "Fixed Costs" },
            { id: "debts", label: "Debts" },
            { id: "networth", label: "Net Worth" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-serif transition cursor-pointer ${
                subTab === tab.id
                  ? "bg-[#4A0E12] text-[#FAF5ED]"
                  : "bg-[#FAF5ED] dark:bg-[#161412] text-[#6B5B52] border border-[#E8DEC8] dark:border-[#3D352E]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={addFinanceItem}
          className="grid grid-cols-1 md:grid-cols-5 gap-3 bg-[#FAF5ED] dark:bg-[#161412] p-4 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]"
        >
          <input
            type="text"
            placeholder="Title (e.g. Scholarly Grant, Books)..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="md:col-span-2 px-3 py-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          />
          <input
            type="number"
            step="0.01"
            placeholder="Amount ($)..."
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="px-3 py-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as FinanceItem["type"])}
            className="px-3 py-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          >
            <option value="income">Income</option>
            <option value="expense">Expense</option>
            <option value="fixed">Fixed Cost</option>
            <option value="debt">Debt</option>
            <option value="asset">Asset</option>
          </select>
          <button
            type="submit"
            className="py-2 px-4 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow transition cursor-pointer"
          >
            Add Entry
          </button>
        </form>
      </div>

      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm">
        <h3 className="font-display font-bold text-base text-[#4A0E12] dark:text-[#F4EFEA] mb-4">
          Treasury Records ({subTab.toUpperCase()})
        </h3>
        {filteredFinances.length === 0 ? (
          <div className="text-center py-10 text-xs text-[#6B5B52] dark:text-[#B5A89E] italic">
            Zero financial records in this view. All balances at 0.00.
          </div>
        ) : (
          <div className="space-y-2">
            {filteredFinances.map((f) => (
              <div
                key={f.id}
                className="p-3 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-bold text-[#2C241E] dark:text-[#F4EFEA]">{f.title}</span>
                  <span className="ml-2 px-2 py-0.5 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded text-[10px] text-[#C29577] uppercase">
                    {f.type}
                  </span>
                </div>
                <div className="flex items-center space-x-4">
                  <span
                    className={`font-bold ${
                      f.type === "income" || f.type === "asset"
                        ? "text-green-700"
                        : "text-[#4A0E12] dark:text-[#E5B869]"
                    }`}
                  >
                    ${f.amount.toFixed(2)}
                  </span>
                  <button
                    onClick={() => deleteFinance(f.id)}
                    className="text-[#6B5B52] hover:text-[#4A0E12] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {subTab === "networth" && (
          <div className="mt-6 p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] flex justify-between items-center">
            <div>
              <span className="font-editorial text-xs text-[#C29577]">Calculated Net Worth</span>
              <div className="text-2xl font-bold font-display text-[#4A0E12] dark:text-[#E5B869]">
                ${netWorth.toFixed(2)}
              </div>
            </div>
            <div className="text-right text-xs text-[#6B5B52]">
              Assets: ${totalAssets.toFixed(2)} | Debts: ${totalDebts.toFixed(2)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// LIFESTYLE VIEW (Training, Chores, Meals, Journal)
// ---------------------------------------------------------
function LifestyleView({
  workouts,
  setWorkouts,
  chores,
  setChores,
  journals,
  setJournals,
}: any) {
  const [subSection, setSubSection] = useState<"training" | "cleaning" | "meals" | "journal">(
    "training"
  );

  const [exercise, setExercise] = useState("");
  const [duration, setDuration] = useState("");

  const [room, setRoom] = useState("");
  const [choreTitle, setChoreTitle] = useState("");
  const [frequency, setFrequency] = useState<ChoreItem["frequency"]>("Weekly");

  const [promptQ] = useState("What intellectual insight did you uncover today?");
  const [journalContent, setJournalContent] = useState("");

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm">
        <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
          Sanctuary &amp; Routine
        </span>
        <h2 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1 mb-4">
          Lifestyle Trackers
        </h2>

        <div className="flex space-x-2 border-b border-[#E8DEC8] dark:border-[#3D352E] pb-3">
          {[
            { id: "training", label: "Training" },
            { id: "cleaning", label: "Cleaning" },
            { id: "meals", label: "Meals" },
            { id: "journal", label: "Journal & Notes" },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setSubSection(s.id as typeof subSection)}
              className={`px-3 py-1.5 rounded-lg text-xs font-serif transition cursor-pointer ${
                subSection === s.id
                  ? "bg-[#4A0E12] text-[#FAF5ED]"
                  : "bg-[#FAF5ED] dark:bg-[#161412] text-[#6B5B52] border border-[#E8DEC8] dark:border-[#3D352E]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {subSection === "training" && (
        <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="font-display font-bold text-lg text-[#4A0E12] dark:text-[#F4EFEA]">
            Training &amp; Physical Well-Being
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!exercise.trim()) return;
              setWorkouts([
                {
                  id: Date.now().toString(),
                  exercise,
                  durationMinutes: Number(duration) || 30,
                  date: getLocalDateStr(),
                  completed: false,
                },
                ...workouts,
              ]);
              setExercise("");
              setDuration("");
            }}
            className="grid grid-cols-1 md:grid-cols-3 gap-3"
          >
            <input
              type="text"
              placeholder="Exercise / Yoga / Walk..."
              value={exercise}
              onChange={(e) => setExercise(e.target.value)}
              className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />
            <input
              type="number"
              placeholder="Duration (minutes)..."
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />
            <button
              type="submit"
              className="py-2 px-4 bg-[#4A0E12] text-[#FAF5ED] text-xs font-serif rounded-xl cursor-pointer"
            >
              Log Workout
            </button>
          </form>

          <div className="space-y-2 mt-4">
            {workouts.length === 0 ? (
              <p className="text-xs text-[#6B5B52] italic text-center py-6">
                No workouts recorded. Zero-state initialized.
              </p>
            ) : (
              workouts.map((w: WorkoutLog) => (
                <div
                  key={w.id}
                  className="p-3 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] flex justify-between items-center text-xs"
                >
                  <div>
                    <span className="font-bold text-[#4A0E12] dark:text-[#E5B869]">
                      {w.exercise}
                    </span>{" "}
                    ({w.durationMinutes} mins)
                  </div>
                  <button
                    onClick={() =>
                      setWorkouts(workouts.filter((item: WorkoutLog) => item.id !== w.id))
                    }
                    className="text-[#6B5B52] hover:text-[#4A0E12] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subSection === "cleaning" && (
        <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="font-display font-bold text-lg text-[#4A0E12] dark:text-[#F4EFEA]">
            Sanctuary Chore Schedule
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!room.trim() || !choreTitle.trim()) return;
              setChores([
                {
                  id: Date.now().toString(),
                  room,
                  chore: choreTitle,
                  frequency,
                  lastDone: getLocalDateStr(),
                  dueStatus: "Due Today",
                },
                ...chores,
              ]);
              setRoom("");
              setChoreTitle("");
            }}
            className="grid grid-cols-1 md:grid-cols-4 gap-3"
          >
            <input
              type="text"
              placeholder="Room (e.g. Library, Study)..."
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />
            <input
              type="text"
              placeholder="Chore (e.g. Dust bookshelves)..."
              value={choreTitle}
              onChange={(e) => setChoreTitle(e.target.value)}
              className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            />
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as ChoreItem["frequency"])}
              className="px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            >
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
              <option value="Bi-Weekly">Bi-Weekly</option>
              <option value="Monthly">Monthly</option>
            </select>
            <button
              type="submit"
              className="py-2 px-4 bg-[#4A0E12] text-[#FAF5ED] text-xs font-serif rounded-xl cursor-pointer"
            >
              Add Chore
            </button>
          </form>

          <div className="space-y-2 mt-4">
            {chores.length === 0 ? (
              <p className="text-xs text-[#6B5B52] italic text-center py-6">
                No chores scheduled. Zero-state initialized.
              </p>
            ) : (
              chores.map((c: ChoreItem) => (
                <div
                  key={c.id}
                  className="p-3 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] flex justify-between items-center text-xs"
                >
                  <div>
                    <span className="font-bold text-[#4A0E12] dark:text-[#E5B869]">{c.room}</span>:{" "}
                    {c.chore} <span className="text-[10px] text-[#C29577] ml-2">({c.frequency})</span>
                  </div>
                  <button
                    onClick={() =>
                      setChores(chores.filter((item: ChoreItem) => item.id !== c.id))
                    }
                    className="text-[#6B5B52] hover:text-[#4A0E12] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subSection === "meals" && (
        <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="font-display font-bold text-lg text-[#4A0E12] dark:text-[#F4EFEA]">
            Weekly Meal &amp; Nourishment Planner
          </h3>
          <p className="text-xs text-[#6B5B52]">
            Plan wholesome meals to sustain your long study sessions.
          </p>
          <div className="p-6 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] text-center text-xs text-[#6B5B52]">
            Meal Planner zero-state initialized. Use Journal &amp; Notes or custom logs to plan weekly menus.
          </div>
        </div>
      )}

      {subSection === "journal" && (
        <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="font-display font-bold text-lg text-[#4A0E12] dark:text-[#F4EFEA]">
            Journal &amp; Scholarly Notes
          </h3>
          <div className="p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
            <span className="text-xs font-editorial text-[#C29577] uppercase">
              Daily Reflection Prompt
            </span>
            <p className="text-sm font-serif text-[#4A0E12] dark:text-[#E5B869] mt-1 italic">
              &ldquo;{promptQ}&rdquo;
            </p>
          </div>
          <textarea
            rows={5}
            value={journalContent}
            onChange={(e) => setJournalContent(e.target.value)}
            placeholder="Write your reflection in markdown or freeform text..."
            className="w-full p-3 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          />
          <button
            onClick={() => {
              if (!journalContent.trim()) return;
              setJournals([
                {
                  id: Date.now().toString(),
                  date: getLocalDateStr(),
                  prompt: promptQ,
                  content: journalContent,
                  type: "reflection",
                },
                ...journals,
              ]);
              setJournalContent("");
            }}
            className="py-2 px-6 bg-[#4A0E12] text-[#FAF5ED] text-xs font-serif rounded-xl cursor-pointer"
          >
            Save Reflection
          </button>

          <div className="space-y-3 mt-6">
            <h4 className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA]">
              Saved Entries ({journals.length})
            </h4>
            {journals.map((j: JournalNote) => (
              <div
                key={j.id}
                className="p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] space-y-1"
              >
                <div className="flex justify-between items-center text-[10px] text-[#C29577]">
                  <span>
                    {j.date} | {j.prompt}
                  </span>
                  <button
                    onClick={() =>
                      setJournals(journals.filter((item: JournalNote) => item.id !== j.id))
                    }
                    className="text-[#6B5B52] hover:text-[#4A0E12] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-[#2C241E] dark:text-[#F4EFEA] whitespace-pre-wrap">
                  {j.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------
// TASKS & CALENDAR COMBINED WORKSPACE
// ---------------------------------------------------------
function TasksCalendarWorkspace({
  tasks,
  setTasks,
  initialSubView,
}: {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  initialSubView: "tasks" | "calendar";
}) {
  const [subView, setSubView] = useState<"tasks" | "calendar" | "split">(initialSubView);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-4 shadow-sm">
        <div>
          <span className="font-editorial text-[10px] tracking-widest text-[#C29577] uppercase">
            Schedule &amp; Agenda
          </span>
          <h2 className="font-display text-xl font-bold text-[#4A0E12] dark:text-[#F4EFEA]">
            Tasks &amp; Calendar
          </h2>
        </div>

        <div className="flex items-center gap-1 bg-[#FAF5ED] dark:bg-[#161412] p-1 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
          {[
            { id: "tasks" as const, label: "Tasks Agenda", icon: CheckSquare },
            { id: "calendar" as const, label: "Monthly Calendar", icon: CalendarIcon },
            { id: "split" as const, label: "Both Together", icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setSubView(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                  subView === item.id
                    ? "bg-[#4A0E12] text-[#FAF5ED]"
                    : "text-[#6B5B52] dark:text-[#B5A89E]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {(subView === "tasks" || subView === "split") && (
        <TasksView tasks={tasks} setTasks={setTasks} />
      )}
      {(subView === "calendar" || subView === "split") && <CalendarView tasks={tasks} />}
    </div>
  );
}

// ---------------------------------------------------------
// JOURNAL & DIARY INLINE VIEW
// ---------------------------------------------------------
function JournalDiaryView({
  journals,
  setJournals,
  onNotify,
}: {
  journals: JournalNote[];
  setJournals: React.Dispatch<React.SetStateAction<JournalNote[]>>;
  onNotify: (title: string, body: string) => void;
}) {
  const prompts = [
    "What intellectual insight or quiet joy did you uncover today?",
    "Which study habit served your peace of mind most this week?",
    "What would make tomorrow feel calm, intentional, and accomplished?",
  ];
  const [promptIdx, setPromptIdx] = useState(0);
  const [entryType, setEntryType] = useState<"reflection" | "scratchpad">("reflection");
  const [content, setContent] = useState("");

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setJournals((prev) => [
      {
        id: Date.now().toString(),
        date: getLocalDateStr(),
        prompt: entryType === "reflection" ? prompts[promptIdx] : "Diary Entry",
        content: content.trim(),
        type: entryType,
      },
      ...prev,
    ]);
    setContent("");
    onNotify("Entry Archived", "Your reflection has been added to Journal & Diary.");
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
              Commonplace Book &amp; Pages
            </span>
            <h2 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1">
              Journal &amp; Diary
            </h2>
          </div>
          <div className="flex gap-1.5">
            {(["reflection", "scratchpad"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setEntryType(t)}
                className={`px-3 py-1.5 rounded-xl text-xs transition cursor-pointer ${
                  entryType === t
                    ? "bg-[#4A0E12] text-[#FAF5ED]"
                    : "bg-[#FAF5ED] dark:bg-[#161412] text-[#6B5B52] border border-[#E8DEC8] dark:border-[#3D352E]"
                }`}
              >
                {t === "reflection" ? "Guided Journal" : "Freeform Diary"}
              </button>
            ))}
          </div>
        </div>

        {entryType === "reflection" && (
          <div className="p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-editorial text-[#C29577] uppercase">
                Reflection Prompt
              </span>
              <p className="text-sm font-serif text-[#4A0E12] dark:text-[#E5B869] mt-0.5 italic">
                &ldquo;{prompts[promptIdx]}&rdquo;
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPromptIdx((i) => (i + 1) % prompts.length)}
              className="px-3 py-1.5 rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] bg-white dark:bg-[#201D1A] text-xs cursor-pointer shrink-0"
            >
              Next Prompt
            </button>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-3">
          <textarea
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write freely in your scholarly diary..."
            className="w-full p-3.5 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-sm focus:outline-none focus:border-[#4A0E12]"
          />
          <button
            type="submit"
            className="py-2.5 px-6 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow cursor-pointer"
          >
            Save to Journal
          </button>
        </form>
      </div>

      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-3">
        <h3 className="font-display font-bold text-base text-[#4A0E12] dark:text-[#F4EFEA]">
          Archived Pages ({journals.length})
        </h3>
        {journals.length === 0 ? (
          <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] italic py-8 text-center">
            No diary pages recorded yet. Zero-state initialized.
          </p>
        ) : (
          <div className="space-y-3">
            {journals.map((j) => (
              <div
                key={j.id}
                className="p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] space-y-1.5"
              >
                <div className="flex justify-between items-center text-[10px] text-[#C29577]">
                  <span>
                    {j.date} &bull; {j.prompt}
                  </span>
                  <button
                    onClick={() => setJournals((prev) => prev.filter((item) => item.id !== j.id))}
                    className="text-[#6B5B52] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-[#2C241E] dark:text-[#F4EFEA] whitespace-pre-wrap leading-relaxed">
                  {j.content}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// REMINDERS & NOTIFICATIONS INLINE VIEW
// ---------------------------------------------------------
function RemindersInlineView({
  notifications,
  setNotifications,
  browserPermission,
  onRequestPermission,
  onScheduleReminder,
}: {
  notifications: AppNotification[];
  setNotifications: React.Dispatch<React.SetStateAction<AppNotification[]>>;
  browserPermission: NotificationPermission | "unsupported";
  onRequestPermission: () => void;
  onScheduleReminder: (message: string, delayMinutes: number) => void;
}) {
  const [reminderMsg, setReminderMsg] = useState("");
  const [delayMins, setDelayMins] = useState(15);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
              Gentle Alerts &amp; Nudges
            </span>
            <h2 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1">
              Study Reminders &amp; Notifications
            </h2>
          </div>

          {browserPermission !== "granted" && browserPermission !== "unsupported" ? (
            <button
              onClick={onRequestPermission}
              className="px-4 py-2 bg-[#4A0E12] text-[#FAF5ED] rounded-xl text-xs cursor-pointer"
            >
              Enable Browser Alerts
            </button>
          ) : (
            <span className="px-3 py-1.5 rounded-xl bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] text-xs text-[#C29577]">
              Status: {browserPermission === "granted" ? "Browser Alerts Active" : "In-App Alerts Only"}
            </span>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reminderMsg.trim()) return;
            onScheduleReminder(reminderMsg.trim(), delayMins);
            setReminderMsg("");
          }}
          className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-[#FAF5ED] dark:bg-[#161412] p-4 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]"
        >
          <input
            type="text"
            placeholder="Reminder message (e.g. Review flashcards or stretch)..."
            value={reminderMsg}
            onChange={(e) => setReminderMsg(e.target.value)}
            className="md:col-span-2 px-3 py-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          />
          <select
            value={delayMins}
            onChange={(e) => setDelayMins(Number(e.target.value))}
            className="px-3 py-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
          >
            <option value={1}>In 1 minute</option>
            <option value={5}>In 5 minutes</option>
            <option value={15}>In 15 minutes</option>
            <option value={30}>In 30 minutes</option>
            <option value={60}>In 1 hour</option>
          </select>
          <button
            type="submit"
            className="py-2 px-4 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Schedule Reminder</span>
          </button>
        </form>
      </div>

      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-3">
        <div className="flex justify-between items-center">
          <h3 className="font-display font-bold text-base text-[#4A0E12] dark:text-[#F4EFEA]">
            Notification History ({notifications.length})
          </h3>
          {notifications.length > 0 && (
            <button
              onClick={() => setNotifications([])}
              className="text-xs text-[#6B5B52] hover:text-red-700 underline cursor-pointer"
            >
              Clear All
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="text-xs text-[#6B5B52] italic text-center py-8">
            All quiet in the sanctuary. Schedule a gentle reminder above.
          </p>
        ) : (
          <div className="space-y-2">
            {notifications.map((n) => (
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
                  onClick={() => setNotifications((prev) => prev.filter((item) => item.id !== n.id))}
                  className="text-[#6B5B52] hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// CHECK-IN INLINE AI COMPANION VIEW
// ---------------------------------------------------------
function CheckInInlineView({
  aiPrompt,
  setAiPrompt,
  aiResponse,
  aiLoading,
  onAskAi,
  stats,
}: {
  aiPrompt: string;
  setAiPrompt: React.Dispatch<React.SetStateAction<string>>;
  aiResponse: string;
  aiLoading: boolean;
  onAskAi: (prompt?: string) => void;
  stats: {
    tasksCount: number;
    completedCount: number;
    habitsCount: number;
    visionCount: number;
  };
}) {
  return (
    <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-5">
      <div>
        <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
          Sonder Apricity Companion
        </span>
        <h2 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1">
          Daily Scholarly Check-In
        </h2>
        <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] mt-1">
          Currently tracking {stats.tasksCount} tasks ({stats.completedCount} done), {stats.habitsCount} habits, and {stats.visionCount} vision cards.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          "Help me plan a calm 2-hour study block today.",
          "Suggest a gentle scholarly reflection for my evening.",
          "Review my current zero-state or workload kindly.",
        ].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              setAiPrompt(preset);
              onAskAi(preset);
            }}
            className="px-3 py-1.5 rounded-xl bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#E5B869] text-xs cursor-pointer"
          >
            {preset}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={aiPrompt}
          onChange={(e) => setAiPrompt(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onAskAi(aiPrompt)}
          placeholder="Ask for calm study planning, prioritization, or reflection..."
          className="flex-1 px-3.5 py-2.5 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
        />
        <button
          onClick={() => onAskAi(aiPrompt)}
          disabled={aiLoading}
          className="px-5 py-2.5 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs rounded-xl shadow cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{aiLoading ? "Contemplating..." : "Check In"}</span>
        </button>
      </div>

      {aiResponse ? (
        <div className="p-5 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E5B869]/50 rounded-2xl whitespace-pre-wrap text-sm leading-relaxed text-[#2C241E] dark:text-[#F4EFEA]">
          {aiResponse}
        </div>
      ) : (
        <div className="p-8 bg-[#FAF5ED] dark:bg-[#161412] border border-dashed border-[#C29577]/50 rounded-2xl text-center text-xs text-[#6B5B52] italic">
          Choose a prompt above or enter your own question to begin your check-in.
        </div>
      )}
    </div>
  );
}

