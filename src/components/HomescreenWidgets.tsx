import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  RotateCcw,
  Check,
  Sparkles,
  BookOpen,
  ExternalLink,
  LayoutGrid,
  Quote,
} from 'lucide-react';
import { getLocalDateStr, isSafeHttpUrl } from '../lib/storage';
import type { VisionCard } from './VisionBoardView';

export type WidgetKind =
  | 'pomodoro'
  | 'vision_spotlight'
  | 'tasks_snapshot'
  | 'habits_today'
  | 'study_apps'
  | 'quote'
  | 'quick_note';

export interface HomescreenWidgetConfig {
  id: string;
  kind: WidgetKind;
  title: string;
  size: 'compact' | 'wide';
  customQuote?: string;
}

export interface StudyAppLink {
  id: string;
  name: string;
  url: string;
  category: string;
  pinned?: boolean;
}

interface HomescreenWidgetsProps {
  widgets: HomescreenWidgetConfig[];
  setWidgets: React.Dispatch<React.SetStateAction<HomescreenWidgetConfig[]>>;
  tasks: { id: string; title: string; status: string; priority: string }[];
  habits: { id: string; name: string; records: Record<string, boolean> }[];
  onToggleHabitToday: (habitId: string) => void;
  visionCards: VisionCard[];
  studyApps: StudyAppLink[];
  onNotify: (title: string, body: string) => void;
  onQuickSaveNote: (text: string) => void;
  onNavigateTab: (tab: any) => void;
}

const WIDGET_CATALOG: { kind: WidgetKind; title: string; description: string }[] = [
  { kind: 'pomodoro', title: 'Concentric Pomodoro Timer', description: '25m focus / 5m break ring timer with completion alert' },
  { kind: 'vision_spotlight', title: 'Vision Board Spotlight', description: 'Showcase pinned Vision Board imagery & affirmations' },
  { kind: 'tasks_snapshot', title: 'Priority Tasks Widget', description: 'Live preview of your pending scholarly tasks' },
  { kind: 'habits_today', title: 'Today’s Habits Widget', description: 'One-tap check-in for daily disciplines' },
  { kind: 'study_apps', title: 'Studying Apps Dock', description: 'Quick-launch shortcuts to Anki, Notion & study tools' },
  { kind: 'quote', title: 'Scholarly Mantra Card', description: 'Editable dark academia quote or focus intention' },
  { kind: 'quick_note', title: 'Quick Capture Pad', description: 'Save fleeting study notes directly from homescreen' },
];

export const HomescreenWidgets: React.FC<HomescreenWidgetsProps> = ({
  widgets,
  setWidgets,
  tasks,
  habits,
  onToggleHabitToday,
  visionCards,
  studyApps,
  onNotify,
  onQuickSaveNote,
  onNavigateTab,
}) => {
  const [showPicker, setShowPicker] = useState(false);

  // Pomodoro state inside widget
  const [pomoMode, setPomoMode] = useState<'focus' | 'break'>('focus');
  const [pomoSeconds, setPomoSeconds] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  // Quick note & quote states
  const [noteInput, setNoteInput] = useState('');
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [quoteDraft, setQuoteDraft] = useState('');

  useEffect(() => {
    if (!pomoRunning || pomoSeconds <= 0) return;
    const timer = setInterval(() => {
      setPomoSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [pomoRunning, pomoSeconds]);

  useEffect(() => {
    if (pomoRunning && pomoSeconds === 0) {
      setPomoRunning(false);
      const nextMode = pomoMode === 'focus' ? 'break' : 'focus';
      onNotify(
        pomoMode === 'focus' ? 'Focus Session Complete' : 'Break Complete',
        pomoMode === 'focus'
          ? 'Well done, Scholar. Enjoy a gentle 5-minute rest.'
          : 'Your sanctuary awaits—ready for another study block.'
      );
      setPomoMode(nextMode);
      setPomoSeconds(nextMode === 'focus' ? 25 * 60 : 5 * 60);
    }
  }, [pomoRunning, pomoSeconds, pomoMode, onNotify]);

  const addWidget = (kind: WidgetKind, title: string) => {
    const newWidget: HomescreenWidgetConfig = {
      id: `${kind}-${Date.now()}`,
      kind,
      title,
      size: kind === 'study_apps' || kind === 'vision_spotlight' ? 'wide' : 'compact',
      customQuote:
        kind === 'quote'
          ? 'Per aspera ad astra — Discipline in quiet hours yields lasting wisdom.'
          : undefined,
    };
    setWidgets([...widgets, newWidget]);
    setShowPicker(false);
  };

  const addStarterPack = () => {
    setWidgets([
      { id: `pomodoro-${Date.now()}`, kind: 'pomodoro', title: 'Concentric Pomodoro Timer', size: 'compact' },
      { id: `vision-${Date.now() + 1}`, kind: 'vision_spotlight', title: 'Vision Board Spotlight', size: 'wide' },
      { id: `study_apps-${Date.now() + 2}`, kind: 'study_apps', title: 'Studying Apps Dock', size: 'compact' },
    ]);
  };

  const moveWidget = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= widgets.length) return;
    const copy = [...widgets];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setWidgets(copy);
  };

  const toggleSize = (id: string) => {
    setWidgets(
      widgets.map((w) =>
        w.id === id ? { ...w, size: w.size === 'compact' ? 'wide' : 'compact' } : w
      )
    );
  };

  const removeWidget = (id: string) => {
    setWidgets(widgets.filter((w) => w.id !== id));
  };

  const todayStr = getLocalDateStr();
  const pinnedVision = visionCards.find((v) => v.pinnedToWidget) || visionCards[0];

  const totalDuration = pomoMode === 'focus' ? 25 * 60 : 5 * 60;
  const pct = Math.round(((totalDuration - pomoSeconds) / totalDuration) * 100);
  const mins = Math.floor(pomoSeconds / 60);
  const secs = pomoSeconds % 60;

  return (
    <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
            Customizable Homescreen Canvas
          </span>
          <h3 className="font-display text-xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-0.5 flex items-center gap-2">
            <LayoutGrid className="w-5 h-5 text-[#E5B869]" />
            <span>Homescreen Widgets</span>
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {widgets.length === 0 && (
            <button
              onClick={addStarterPack}
              className="px-3.5 py-2 border border-[#E5B869] bg-[#E5B869]/15 hover:bg-[#E5B869]/25 text-[#4A0E12] dark:text-[#E5B869] text-xs font-serif rounded-xl transition cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Add Starter Pack</span>
            </button>
          )}
          <button
            onClick={() => setShowPicker(!showPicker)}
            className="px-4 py-2 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow transition cursor-pointer flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showPicker ? 'Close Gallery' : 'Add Widget'}</span>
          </button>
        </div>
      </div>

      {/* Widget Gallery Picker */}
      {showPicker && (
        <div className="p-4 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {WIDGET_CATALOG.map((item) => (
            <button
              key={item.kind}
              onClick={() => addWidget(item.kind, item.title)}
              className="text-left p-3 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#4A0E12] dark:hover:border-[#E5B869] rounded-xl transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-xs text-[#4A0E12] dark:text-[#F4EFEA]">
                  {item.title}
                </span>
                <Plus className="w-3.5 h-3.5 text-[#C29577]" />
              </div>
              <p className="text-[11px] text-[#6B5B52] dark:text-[#B5A89E] mt-1">
                {item.description}
              </p>
            </button>
          ))}
        </div>
      )}

      {/* Active Widgets Grid */}
      {widgets.length === 0 ? (
        <div className="p-8 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl border border-dashed border-[#C29577]/50 text-center space-y-2">
          <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] italic">
            No homescreen widgets pinned yet. Click &ldquo;Add Widget&rdquo; or &ldquo;Add Starter Pack&rdquo; to craft your personal scholarly homescreen.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {widgets.map((w, idx) => (
            <div
              key={w.id}
              className={`bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-4 flex flex-col justify-between shadow-xs ${
                w.size === 'wide' ? 'md:col-span-2' : ''
              }`}
            >
              {/* Widget Controls Header */}
              <div className="flex items-center justify-between pb-2 mb-3 border-b border-[#E8DEC8] dark:border-[#3D352E]">
                <span className="font-editorial text-[10px] tracking-widest text-[#C29577] uppercase truncate">
                  {w.title}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => moveWidget(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 text-[#6B5B52] hover:text-[#4A0E12] disabled:opacity-30 cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => moveWidget(idx, 1)}
                    disabled={idx === widgets.length - 1}
                    className="p-1 text-[#6B5B52] hover:text-[#4A0E12] disabled:opacity-30 cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => toggleSize(w.id)}
                    className="p-1 text-[#6B5B52] hover:text-[#4A0E12] cursor-pointer"
                    title={w.size === 'wide' ? 'Shrink Widget' : 'Expand Widget'}
                  >
                    {w.size === 'wide' ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                  </button>
                  <button
                    onClick={() => removeWidget(w.id)}
                    className="p-1 text-[#6B5B52] hover:text-red-700 cursor-pointer"
                    title="Remove Widget"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Widget Body */}
              {w.kind === 'pomodoro' && (
                <div className="flex flex-col items-center space-y-3">
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setPomoRunning(false);
                        setPomoMode('focus');
                        setPomoSeconds(25 * 60);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-editorial cursor-pointer ${
                        pomoMode === 'focus'
                          ? 'bg-[#4A0E12] text-[#FAF5ED]'
                          : 'bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E]'
                      }`}
                    >
                      Focus 25m
                    </button>
                    <button
                      onClick={() => {
                        setPomoRunning(false);
                        setPomoMode('break');
                        setPomoSeconds(5 * 60);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-editorial cursor-pointer ${
                        pomoMode === 'break'
                          ? 'bg-[#9BB5C4] text-[#4A0E12]'
                          : 'bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E]'
                      }`}
                    >
                      Rest 5m
                    </button>
                  </div>

                  {/* Concentric Ring Timer */}
                  <div className="relative w-28 h-28 rounded-full border-2 border-[#C29577] p-1.5 flex items-center justify-center bg-white dark:bg-[#201D1A]">
                    <div
                      className="w-full h-full rounded-full border-4 flex flex-col items-center justify-center transition-all"
                      style={{
                        borderColor: pomoMode === 'focus' ? 'var(--burgundy)' : 'var(--powder-blue)',
                      }}
                    >
                      <span className="font-display text-xl font-bold text-[#4A0E12] dark:text-[#E5B869]">
                        {mins}:{secs < 10 ? '0' : ''}
                        {secs}
                      </span>
                      <span className="text-[9px] font-editorial text-[#C29577]">{pct}%</span>
                    </div>
                  </div>

                  <div className="flex gap-2 w-full">
                    <button
                      onClick={() => setPomoRunning(!pomoRunning)}
                      className="flex-1 py-1.5 bg-[#4A0E12] text-[#FAF5ED] text-xs font-serif rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {pomoRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{pomoRunning ? 'Pause' : 'Start'}</span>
                    </button>
                    <button
                      onClick={() => {
                        setPomoRunning(false);
                        setPomoSeconds(pomoMode === 'focus' ? 25 * 60 : 5 * 60);
                      }}
                      className="px-3 py-1.5 border border-[#E8DEC8] dark:border-[#3D352E] bg-white dark:bg-[#201D1A] rounded-xl cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {w.kind === 'vision_spotlight' && (
                <div className="flex-1 flex flex-col justify-between">
                  {pinnedVision ? (
                    <div className="flex flex-col sm:flex-row gap-3 items-center">
                      {pinnedVision.imageUrl &&
                      (isSafeHttpUrl(pinnedVision.imageUrl) ||
                        pinnedVision.imageUrl.startsWith('data:image/')) ? (
                        <img
                          src={pinnedVision.imageUrl}
                          alt={pinnedVision.title}
                          className="w-full sm:w-32 h-24 object-cover rounded-xl border border-[#E8DEC8]"
                        />
                      ) : (
                        <div className="w-full sm:w-28 h-24 rounded-xl border border-[#E5B869] bg-white dark:bg-[#201D1A] flex items-center justify-center">
                          <Sparkles className="w-6 h-6 text-[#E5B869]" />
                        </div>
                      )}
                      <div className="flex-1">
                        <span className="text-[10px] font-editorial text-[#C29577] uppercase">
                          {pinnedVision.category}
                        </span>
                        <h4 className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA]">
                          {pinnedVision.title}
                        </h4>
                        {pinnedVision.caption && (
                          <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] italic mt-1 line-clamp-2">
                            {pinnedVision.caption}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-4 space-y-2">
                      <p className="text-xs text-[#6B5B52] italic">No vision cards pinned yet.</p>
                      <button
                        onClick={() => onNavigateTab('vision')}
                        className="px-3 py-1.5 bg-[#4A0E12] text-[#FAF5ED] text-xs rounded-xl cursor-pointer"
                      >
                        Open Vision Board
                      </button>
                    </div>
                  )}
                </div>
              )}

              {w.kind === 'tasks_snapshot' && (
                <div className="space-y-2 flex-1">
                  {tasks.filter((t) => t.status !== 'done').slice(0, 4).length === 0 ? (
                    <p className="text-xs text-[#6B5B52] italic text-center py-4">
                      All clear—no tasks pending.
                    </p>
                  ) : (
                    tasks
                      .filter((t) => t.status !== 'done')
                      .slice(0, 4)
                      .map((t) => (
                        <div
                          key={t.id}
                          className="p-2 bg-white dark:bg-[#201D1A] rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] flex justify-between items-center text-xs"
                        >
                          <span className="truncate">{t.title}</span>
                          <span className="text-[10px] text-[#C29577] ml-2">{t.priority}</span>
                        </div>
                      ))
                  )}
                </div>
              )}

              {w.kind === 'habits_today' && (
                <div className="space-y-2 flex-1">
                  {habits.length === 0 ? (
                    <p className="text-xs text-[#6B5B52] italic text-center py-4">
                      No habits configured yet.
                    </p>
                  ) : (
                    habits.slice(0, 4).map((h) => {
                      const done = Boolean(h.records[todayStr]);
                      return (
                        <button
                          key={h.id}
                          onClick={() => onToggleHabitToday(h.id)}
                          className="w-full p-2 bg-white dark:bg-[#201D1A] rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] flex items-center justify-between text-xs cursor-pointer"
                        >
                          <span className={done ? 'line-through text-[#6B5B52]' : ''}>{h.name}</span>
                          <span
                            className={`w-4 h-4 rounded border flex items-center justify-center ${
                              done ? 'bg-[#4A0E12] border-[#4A0E12] text-[#E5B869]' : 'border-[#C29577]'
                            }`}
                          >
                            {done && <Check className="w-2.5 h-2.5" />}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {w.kind === 'study_apps' && (
                <div className="space-y-2 flex-1">
                  <div className="grid grid-cols-2 gap-2">
                    {studyApps.slice(0, 6).map((app) => {
                      const safeHref = isSafeHttpUrl(app.url) ? app.url : '#';
                      return (
                        <a
                          key={app.id}
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#4A0E12] rounded-xl flex items-center justify-between text-xs transition"
                        >
                          <span className="truncate font-medium">{app.name}</span>
                          <ExternalLink className="w-3 h-3 text-[#C29577] shrink-0 ml-1" />
                        </a>
                      );
                    })}
                  </div>
                  <button
                    onClick={() => onNavigateTab('integrations')}
                    className="w-full py-1.5 text-[11px] text-[#C29577] hover:text-[#4A0E12] underline cursor-pointer"
                  >
                    Manage Connected Studying Apps &rarr;
                  </button>
                </div>
              )}

              {w.kind === 'quote' && (
                <div className="flex-1 flex flex-col justify-center text-center py-2">
                  <Quote className="w-4 h-4 text-[#E5B869] mx-auto mb-2" />
                  {editingQuoteId === w.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        value={quoteDraft}
                        onChange={(e) => setQuoteDraft(e.target.value)}
                        className="w-full p-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] rounded-xl text-xs"
                      />
                      <button
                        onClick={() => {
                          setWidgets(
                            widgets.map((item) =>
                              item.id === w.id ? { ...item, customQuote: quoteDraft } : item
                            )
                          );
                          setEditingQuoteId(null);
                        }}
                        className="px-3 py-1 bg-[#4A0E12] text-[#FAF5ED] text-[11px] rounded-lg cursor-pointer"
                      >
                        Save Mantra
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs italic text-[#4A0E12] dark:text-[#F4EFEA] leading-relaxed">
                        &ldquo;{w.customQuote}&rdquo;
                      </p>
                      <button
                        onClick={() => {
                          setEditingQuoteId(w.id);
                          setQuoteDraft(w.customQuote || '');
                        }}
                        className="mt-2 text-[10px] text-[#C29577] underline cursor-pointer"
                      >
                        Edit Quote
                      </button>
                    </>
                  )}
                </div>
              )}

              {w.kind === 'quick_note' && (
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Capture a scholarly spark..."
                    className="w-full p-2 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
                  />
                  <button
                    onClick={() => {
                      if (!noteInput.trim()) return;
                      onQuickSaveNote(noteInput.trim());
                      setNoteInput('');
                    }}
                    className="w-full py-1.5 bg-[#4A0E12] text-[#FAF5ED] text-xs rounded-xl cursor-pointer"
                  >
                    Save to Journal
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
