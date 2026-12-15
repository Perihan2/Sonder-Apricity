import React, { useState, useRef, useEffect } from 'react';
import {
  Image as ImageIcon,
  Plus,
  Trash2,
  Pin,
  PinOff,
  Sparkles,
  Quote,
  Upload,
  Maximize2,
  X,
  Type,
  Shapes,
  LayoutTemplate,
  Palette,
  ZoomIn,
  ZoomOut,
  RotateCw,
  ArrowUp,
  ArrowDown,
  Copy,
  Lock,
  Unlock,
  Download,
  Grid,
  MousePointer2,
  Feather,
  Compass,
  BookOpen,
  Star,
  Award,
  Leaf,
} from 'lucide-react';
import { isSafeHttpUrl, safeLocalStorageGet, safeLocalStorageSet } from '../lib/storage';

export type VisionFrameStyle =
  | 'editorial'
  | 'polaroid'
  | 'washi'
  | 'gilded'
  | 'minimal'
  | 'circle';

export interface VisionCard {
  id: string;
  title: string;
  caption: string;
  category: 'Scholarship' | 'Sanctuary' | 'Mind' | 'Health' | 'Career' | 'Aesthetic';
  cardType: 'image' | 'affirmation' | 'sticker';
  imageUrl?: string;
  accent: 'burgundy' | 'gold' | 'blue' | 'terracotta';
  pinnedToWidget: boolean;
  createdAt: string;
  // Canva-style freeform geometry & styling
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
  zIndex?: number;
  frameStyle?: VisionFrameStyle;
  bgColor?: string;
  textColor?: string;
  fontStyle?: 'display' | 'serif' | 'editorial';
  stickerSymbol?: 'leaf' | 'feather' | 'star' | 'book' | 'compass' | 'award' | 'sparkles';
  locked?: boolean;
}

type StudioPanelTab = 'uploads' | 'text' | 'elements' | 'layouts' | 'background';
type CanvasBgId = 'parchment' | 'linen' | 'midnight' | 'sage' | 'rose' | 'cork';

interface VisionBoardViewProps {
  cards: VisionCard[];
  setCards: React.Dispatch<React.SetStateAction<VisionCard[]>>;
}

const CANVAS_BACKDROPS: {
  id: CanvasBgId;
  name: string;
  bg: string;
  pattern: string;
  textClass: string;
}[] = [
  {
    id: 'parchment',
    name: 'Warm Parchment',
    bg: '#F8F1E4',
    pattern: 'radial-gradient(rgba(74, 14, 18, 0.08) 1px, transparent 1px)',
    textClass: 'text-[#4A0E12]',
  },
  {
    id: 'linen',
    name: 'Soft Alabaster',
    bg: '#FDFBF7',
    pattern: 'radial-gradient(rgba(194, 149, 119, 0.16) 1px, transparent 1px)',
    textClass: 'text-[#2C241E]',
  },
  {
    id: 'midnight',
    name: 'Midnight Study',
    bg: '#1A1614',
    pattern: 'radial-gradient(rgba(229, 184, 105, 0.14) 1px, transparent 1px)',
    textClass: 'text-[#FAF5ED]',
  },
  {
    id: 'sage',
    name: 'Botanical Sage',
    bg: '#EBF0E8',
    pattern: 'radial-gradient(rgba(36, 66, 46, 0.12) 1px, transparent 1px)',
    textClass: 'text-[#24422E]',
  },
  {
    id: 'rose',
    name: 'Atelier Blush',
    bg: '#F6EBEB',
    pattern: 'radial-gradient(rgba(93, 27, 42, 0.1) 1px, transparent 1px)',
    textClass: 'text-[#5D1B2A]',
  },
  {
    id: 'cork',
    name: 'Vintage Cork',
    bg: '#E8D8C3',
    pattern: 'radial-gradient(rgba(107, 91, 82, 0.16) 1px, transparent 1px)',
    textClass: 'text-[#2C241E]',
  },
];

const CARD_PALETTES = [
  { name: 'Alabaster', bg: '#FFFFFF', text: '#2C241E' },
  { name: 'Cream', bg: '#FAF5ED', text: '#4A0E12' },
  { name: 'Oxblood', bg: '#4A0E12', text: '#FAF5ED' },
  { name: 'Butter Gold', bg: '#F4DFB6', text: '#4A0E12' },
  { name: 'Powder Blue', bg: '#DCE7EE', text: '#1E3250' },
  { name: 'Terracotta', bg: '#F0DED3', text: '#4A0E12' },
  { name: 'Obsidian', bg: '#201D1A', text: '#F4EFEA' },
  { name: 'Moss Sage', bg: '#E3ECE0', text: '#1E2B22' },
];

const STICKER_PRESETS: {
  id: VisionCard['stickerSymbol'];
  label: string;
  subtitle: string;
  bg: string;
  text: string;
  accent: VisionCard['accent'];
}[] = [
  {
    id: 'leaf',
    label: 'Botanical Flourish',
    subtitle: 'Quiet growth every season',
    bg: '#E3ECE0',
    text: '#24422E',
    accent: 'terracotta',
  },
  {
    id: 'award',
    label: 'Wax Seal of Mastery',
    subtitle: 'Honor the craft of study',
    bg: '#4A0E12',
    text: '#FAF5ED',
    accent: 'gold',
  },
  {
    id: 'feather',
    label: 'Scribe’s Quill',
    subtitle: 'Words shape reality',
    bg: '#FAF5ED',
    text: '#4A0E12',
    accent: 'burgundy',
  },
  {
    id: 'compass',
    label: 'North Star Compass',
    subtitle: 'Guided by clear purpose',
    bg: '#DCE7EE',
    text: '#1E3250',
    accent: 'blue',
  },
  {
    id: 'book',
    label: 'Folio & Wisdom',
    subtitle: 'Read deeply, think calmly',
    bg: '#F4DFB6',
    text: '#4A0E12',
    accent: 'gold',
  },
  {
    id: 'star',
    label: 'Lucid Starlight',
    subtitle: 'Per aspera ad astra',
    bg: '#201D1A',
    text: '#E5B869',
    accent: 'gold',
  },
];

function renderStickerIcon(symbol: VisionCard['stickerSymbol'], className = 'w-7 h-7') {
  switch (symbol) {
    case 'leaf':
      return <Leaf className={className} />;
    case 'feather':
      return <Feather className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'award':
      return <Award className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export const VisionBoardView: React.FC<VisionBoardViewProps> = ({ cards, setCards }) => {
  // Creation & Canva Studio Tool Rail
  const [studioTab, setStudioTab] = useState<StudioPanelTab>('uploads');
  const [viewMode, setViewMode] = useState<'canvas' | 'grid'>('canvas');
  const [filterCat, setFilterCat] = useState<string>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusCard, setFocusCard] = useState<VisionCard | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Canvas state
  const [canvasBg, setCanvasBg] = useState<CanvasBgId>(() =>
    safeLocalStorageGet<CanvasBgId>(
      'aethel_vision_bg',
      'parchment',
      (v): v is CanvasBgId => typeof v === 'string' && CANVAS_BACKDROPS.some((b) => b.id === v)
    )
  );
  const [zoom, setZoom] = useState<number>(1);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [showGridDots, setShowGridDots] = useState<boolean>(true);
  const [exportNote, setExportNote] = useState<string | null>(null);

  // New card form controls
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<VisionCard['category']>('Scholarship');
  const [imageUrl, setImageUrl] = useState('');
  const [frameStyle, setFrameStyle] = useState<VisionFrameStyle>('polaroid');
  const [accent, setAccent] = useState<VisionCard['accent']>('burgundy');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  useEffect(() => {
    safeLocalStorageSet('aethel_vision_bg', canvasBg);
  }, [canvasBg]);

  // Global pointer drag/resize tracking for smooth Canva interaction
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const dx = (e.clientX - drag.startClientX) / zoom;
      const dy = (e.clientY - drag.startClientY) / zoom;

      const snap = (val: number) => (snapToGrid ? Math.round(val / 12) * 12 : Math.round(val));

      setCards((prev) =>
        prev.map((c) => {
          if (c.id !== drag.id || c.locked) return c;
          if (drag.mode === 'move') {
            return {
              ...c,
              x: Math.max(8, Math.min(820, snap(drag.origX + dx))),
              y: Math.max(8, Math.min(540, snap(drag.origY + dy))),
            };
          } else {
            return {
              ...c,
              width: Math.max(130, Math.min(520, snap(drag.origW + dx))),
              height: Math.max(110, Math.min(460, snap(drag.origH + dy))),
            };
          }
        })
      );
    };

    const handlePointerUp = () => {
      dragStateRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [zoom, snapToGrid, setCards]);

  const getNextSlot = (indexHint: number) => {
    const col = indexHint % 3;
    const row = Math.floor(indexHint / 3) % 3;
    return {
      x: 36 + col * 268 + (indexHint % 2) * 12,
      y: 36 + row * 215 + (indexHint % 3) * 10,
      zIndex: cards.reduce((m, c) => Math.max(m, c.zIndex || 1), 1) + 1,
    };
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (file.size > 2 * 1024 * 1024) {
      setUploadError('Please select an image smaller than 2MB so it saves cleanly in browser storage.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddImageCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !imageUrl.trim()) return;
    setUploadError(null);
    const trimmedImg = imageUrl.trim();
    if (trimmedImg && !/^(https?:\/\/|data:image\/)/i.test(trimmedImg)) {
      setUploadError('Image URL must start with https://, http://, or be an uploaded image.');
      return;
    }

    const slot = getNextSlot(cards.length);
    const newCard: VisionCard = {
      id: Date.now().toString(),
      title: title.trim() || 'Visual Inspiration',
      caption: caption.trim(),
      category,
      cardType: 'image',
      imageUrl: trimmedImg || undefined,
      accent,
      pinnedToWidget: cards.length === 0,
      createdAt: new Date().toISOString().slice(0, 10),
      x: slot.x,
      y: slot.y,
      width: frameStyle === 'circle' ? 210 : 240,
      height: frameStyle === 'circle' ? 210 : 250,
      rotation: frameStyle === 'polaroid' ? ((cards.length % 2 === 0 ? -1 : 1) * 2) : 0,
      zIndex: slot.zIndex,
      frameStyle,
      bgColor: '#FFFFFF',
      textColor: '#2C241E',
      fontStyle: 'display',
    };

    setCards((prev) => [...prev, newCard]);
    setSelectedId(newCard.id);
    setTitle('');
    setCaption('');
    setImageUrl('');
  };

  const addQuickTextCard = (
    presetTitle: string,
    presetCaption: string,
    palette: { bg: string; text: string },
    fontStyle: VisionCard['fontStyle'] = 'display',
    frame: VisionFrameStyle = 'editorial'
  ) => {
    const slot = getNextSlot(cards.length);
    const newCard: VisionCard = {
      id: Date.now().toString(),
      title: presetTitle,
      caption: presetCaption,
      category,
      cardType: 'affirmation',
      accent: 'gold',
      pinnedToWidget: cards.length === 0,
      createdAt: new Date().toISOString().slice(0, 10),
      x: slot.x,
      y: slot.y,
      width: 245,
      height: 170,
      rotation: 0,
      zIndex: slot.zIndex,
      frameStyle: frame,
      bgColor: palette.bg,
      textColor: palette.text,
      fontStyle,
    };
    setCards((prev) => [...prev, newCard]);
    setSelectedId(newCard.id);
  };

  const handleAddCustomText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addQuickTextCard(
      title.trim(),
      caption.trim(),
      { bg: '#FAF5ED', text: '#4A0E12' },
      'display',
      frameStyle
    );
    setTitle('');
    setCaption('');
  };

  const addStickerCard = (preset: (typeof STICKER_PRESETS)[number]) => {
    const slot = getNextSlot(cards.length);
    const newCard: VisionCard = {
      id: Date.now().toString(),
      title: preset.label,
      caption: preset.subtitle,
      category: 'Aesthetic',
      cardType: 'sticker',
      accent: preset.accent,
      pinnedToWidget: false,
      createdAt: new Date().toISOString().slice(0, 10),
      x: slot.x,
      y: slot.y,
      width: 175,
      height: 175,
      rotation: cards.length % 2 === 0 ? -3 : 3,
      zIndex: slot.zIndex,
      frameStyle: 'circle',
      bgColor: preset.bg,
      textColor: preset.text,
      fontStyle: 'editorial',
      stickerSymbol: preset.id,
    };
    setCards((prev) => [...prev, newCard]);
    setSelectedId(newCard.id);
  };

  const updateSelectedCard = (patch: Partial<VisionCard>) => {
    if (!selectedId) return;
    setCards((prev) => prev.map((c) => (c.id === selectedId ? { ...c, ...patch } : c)));
  };

  const togglePin = (id: string) => {
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, pinnedToWidget: !c.pinnedToWidget } : c)));
  };

  const deleteCard = (id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const duplicateCard = (card: VisionCard) => {
    const copy: VisionCard = {
      ...card,
      id: Date.now().toString(),
      pinnedToWidget: false,
      x: Math.min(760, (card.x ?? 40) + 28),
      y: Math.min(480, (card.y ?? 40) + 28),
      zIndex: cards.reduce((m, c) => Math.max(m, c.zIndex || 1), 1) + 1,
      locked: false,
    };
    setCards((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  };

  const bringLayer = (id: string, dir: 'up' | 'down') => {
    const zValues = cards.map((c) => c.zIndex || 1);
    const maxZ = Math.max(1, ...zValues);
    const minZ = Math.min(1, ...zValues);
    setCards((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        return {
          ...c,
          zIndex: dir === 'up' ? maxZ + 1 : Math.max(1, minZ - 1),
        };
      })
    );
  };

  // Canva-style 1-click Auto-Layout Arrangement
  const applyAutoLayout = (preset: 'collage' | 'polaroid' | 'triptych' | 'editorial') => {
    if (cards.length === 0) return;
    setCards((prev) =>
      prev.map((card, i) => {
        if (card.locked) return card;
        if (preset === 'triptych') {
          const col = i % 3;
          const row = Math.floor(i / 3);
          return {
            ...card,
            x: 32 + col * 290,
            y: 36 + row * 280,
            width: 265,
            height: 250,
            rotation: 0,
            frameStyle: 'gilded',
          };
        }
        if (preset === 'polaroid') {
          const col = i % 3;
          const row = Math.floor(i / 3);
          const tilt = [-4, 2, -2, 4, -3, 1][i % 6];
          return {
            ...card,
            x: 42 + col * 275 + (row % 2 === 1 ? 24 : 0),
            y: 36 + row * 250,
            width: 235,
            height: 255,
            rotation: tilt,
            frameStyle: 'polaroid',
          };
        }
        if (preset === 'editorial') {
          const isHero = i === 0;
          if (isHero) {
            return {
              ...card,
              x: 36,
              y: 36,
              width: 340,
              height: 360,
              rotation: 0,
              frameStyle: 'editorial',
            };
          }
          const idx = i - 1;
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          return {
            ...card,
            x: 400 + col * 245,
            y: 36 + row * 185,
            width: 225,
            height: 168,
            rotation: 0,
            frameStyle: 'washi',
          };
        }
        // collage
        const col = i % 3;
        const row = Math.floor(i / 3);
        return {
          ...card,
          x: 28 + col * 282,
          y: 28 + row * 230,
          width: i % 4 === 0 ? 265 : 240,
          height: i % 4 === 0 ? 225 : 200,
          rotation: i % 3 === 1 ? 2 : i % 3 === 2 ? -2 : 0,
        };
      })
    );
    setViewMode('canvas');
  };

  // Export Board Snapshot to PNG
  const handleDownloadBoardPng = async () => {
    setExportNote(null);
    const width = 940;
    const height = 640;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const activeBackdrop = CANVAS_BACKDROPS.find((b) => b.id === canvasBg) || CANVAS_BACKDROPS[0];
    ctx.fillStyle = activeBackdrop.bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle border
    ctx.strokeStyle = '#C29577';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, width - 24, height - 24);

    // Header stamp
    ctx.fillStyle = canvasBg === 'midnight' ? '#E5B869' : '#4A0E12';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('Aethel Study • Vision Board by Sonder Apricity Studio', 28, 36);

    const sorted = [...filtered].sort((a, b) => (a.zIndex || 1) - (b.zIndex || 1));
    let skippedExternal = false;

    for (let idx = 0; idx < sorted.length; idx++) {
      const c = sorted[idx];
      const cx = c.x ?? 36 + (idx % 3) * 280;
      const cy = c.y ?? 54 + Math.floor(idx / 3) * 240;
      const cw = c.width ?? 240;
      const ch = c.height ?? 210;
      const rot = ((c.rotation ?? 0) * Math.PI) / 180;

      ctx.save();
      ctx.translate(cx + cw / 2, cy + ch / 2);
      ctx.rotate(rot);

      ctx.fillStyle = c.bgColor || '#FFFFFF';
      ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
      ctx.strokeStyle = c.accent === 'gold' ? '#E5B869' : '#C29577';
      ctx.lineWidth = 2;
      ctx.strokeRect(-cw / 2, -ch / 2, cw, ch);

      if (c.cardType === 'image' && c.imageUrl) {
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const i = new Image();
            if (!c.imageUrl?.startsWith('data:')) i.crossOrigin = 'anonymous';
            i.onload = () => resolve(i);
            i.onerror = reject;
            i.src = c.imageUrl!;
          });
          ctx.drawImage(img, -cw / 2 + 10, -ch / 2 + 10, cw - 20, Math.max(60, ch - 65));
        } catch {
          skippedExternal = true;
        }
      }

      ctx.fillStyle = c.textColor || '#4A0E12';
      ctx.font = 'bold 13px Georgia, serif';
      const titleY = c.cardType === 'image' ? ch / 2 - 34 : -8;
      ctx.fillText((c.title || '').slice(0, 28), -cw / 2 + 14, titleY);

      if (c.caption) {
        ctx.font = 'italic 11px Georgia, serif';
        ctx.fillText(c.caption.slice(0, 34), -cw / 2 + 14, titleY + 18);
      }

      ctx.restore();
    }

    const link = document.createElement('a');
    link.download = `Aethel_Vision_Board_${new Date().toISOString().slice(0, 10)}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();

    if (skippedExternal) {
      setExportNote(
        'Board PNG exported! Note: some remote image URLs block cross-origin canvas capture—upload local images to include them in PNG exports.'
      );
    }
  };

  const filtered = filterCat === 'All' ? cards : cards.filter((c) => c.category === filterCat);
  const selectedCard = cards.find((c) => c.id === selectedId) || null;
  const activeBackdrop = CANVAS_BACKDROPS.find((b) => b.id === canvasBg) || CANVAS_BACKDROPS[0];

  const getFontClass = (f?: VisionCard['fontStyle']) => {
    if (f === 'display') return 'font-display';
    if (f === 'editorial') return 'font-editorial';
    return 'font-serif';
  };

  return (
    <div className="space-y-4">
      {/* Canva-Style Top Studio Action Header */}
      <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <span className="font-editorial text-[10px] tracking-widest text-[#C29577] uppercase">
            Canva-Style Atelier Studio &bull; Sonder Apricity
          </span>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA]">
            Scholarly Vision Board
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Canvas vs Grid Toggle */}
          <div className="flex bg-[#FAF5ED] dark:bg-[#161412] p-1 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E]">
            <button
              onClick={() => setViewMode('canvas')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs transition cursor-pointer ${
                viewMode === 'canvas'
                  ? 'bg-[#4A0E12] text-[#FAF5ED]'
                  : 'text-[#6B5B52] dark:text-[#B5A89E]'
              }`}
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              <span>Freeform Canvas</span>
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs transition cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#4A0E12] text-[#FAF5ED]'
                  : 'text-[#6B5B52] dark:text-[#B5A89E]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>Grid Gallery</span>
            </button>
          </div>

          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="px-3 py-1.5 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
            title="Filter by category"
          >
            <option value="All">All Categories ({cards.length})</option>
            <option value="Scholarship">Scholarship</option>
            <option value="Sanctuary">Sanctuary</option>
            <option value="Mind">Mind</option>
            <option value="Health">Health</option>
            <option value="Career">Career</option>
            <option value="Aesthetic">Aesthetic</option>
          </select>

          {viewMode === 'canvas' && (
            <div className="flex items-center gap-1 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl px-2 py-1">
              <button
                onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(1)))}
                className="p-1 text-[#6B5B52] hover:text-[#4A0E12] cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setZoom(1)}
                className="text-[11px] font-medium px-1.5 text-[#4A0E12] dark:text-[#E5B869] cursor-pointer"
                title="Reset Zoom"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(1)))}
                className="p-1 text-[#6B5B52] hover:text-[#4A0E12] cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            onClick={handleDownloadBoardPng}
            disabled={cards.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] rounded-xl text-xs shadow transition cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PNG</span>
          </button>
        </div>
      </div>

      {exportNote && (
        <div className="p-3 bg-white dark:bg-[#201D1A] border border-[#E5B869] rounded-xl text-xs text-[#6B5B52] dark:text-[#B5A89E] flex items-center justify-between gap-2">
          <span>{exportNote}</span>
          <button onClick={() => setExportNote(null)} className="font-bold cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {/* Canva Workspace: Left Studio Sidebar + Interactive Canvas / Grid */}
      <div className="flex flex-col xl:flex-row gap-4 items-stretch">
        {/* Left Canva Tool Panel */}
        <div className="xl:w-80 shrink-0 bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl shadow-sm flex flex-col overflow-hidden">
          {/* Icon Tab Strip */}
          <div className="grid grid-cols-5 border-b border-[#E8DEC8] dark:border-[#3D352E] bg-[#FAF5ED] dark:bg-[#161412]">
            {[
              { id: 'uploads', label: 'Photos', icon: ImageIcon },
              { id: 'text', label: 'Text', icon: Type },
              { id: 'elements', label: 'Stickers', icon: Shapes },
              { id: 'layouts', label: 'Arrange', icon: LayoutTemplate },
              { id: 'background', label: 'Canvas', icon: Palette },
            ].map((t) => {
              const Icon = t.icon;
              const active = studioTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setStudioTab(t.id as StudioPanelTab)}
                  className={`py-2.5 px-1 flex flex-col items-center gap-1 text-[10px] transition cursor-pointer ${
                    active
                      ? 'bg-[#4A0E12] text-[#FAF5ED]'
                      : 'text-[#6B5B52] dark:text-[#B5A89E] hover:text-[#4A0E12]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 space-y-4 overflow-y-auto max-h-[620px]">
            {studioTab === 'uploads' && (
              <form onSubmit={handleAddImageCard} className="space-y-3">
                <span className="font-editorial text-[10px] text-[#C29577] uppercase block">
                  Add Photo or Artwork
                </span>
                {uploadError && (
                  <div className="p-2 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl text-[11px] text-red-700 dark:text-red-300">
                    {uploadError}
                  </div>
                )}

                <label className="w-full flex flex-col items-center justify-center gap-1.5 py-5 px-3 border-2 border-dashed border-[#C29577]/60 bg-[#FAF5ED] dark:bg-[#161412] rounded-xl text-xs cursor-pointer hover:border-[#4A0E12] transition text-center">
                  <Upload className="w-5 h-5 text-[#C29577]" />
                  <span className="font-medium text-[#4A0E12] dark:text-[#E5B869]">
                    Upload Image (up to 2MB)
                  </span>
                  <span className="text-[10px] text-[#6B5B52]">PNG, JPG, WebP</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>

                {imageUrl && (
                  <div className="relative rounded-xl overflow-hidden border border-[#E8DEC8] h-28">
                    <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="absolute top-1.5 right-1.5 p-1 bg-black/60 text-white rounded-full cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <input
                  type="url"
                  placeholder="Or paste image URL..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
                />

                <input
                  type="text"
                  placeholder="Card title (e.g. Oxford Library)..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
                />

                <input
                  type="text"
                  placeholder="Optional caption or intention..."
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
                />

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={frameStyle}
                    onChange={(e) => setFrameStyle(e.target.value as VisionFrameStyle)}
                    className="px-2.5 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
                  >
                    <option value="polaroid">Polaroid Frame</option>
                    <option value="gilded">Gold Gilt Frame</option>
                    <option value="washi">Washi Tape</option>
                    <option value="editorial">Editorial Card</option>
                    <option value="circle">Cameo Circle</option>
                    <option value="minimal">Borderless</option>
                  </select>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as VisionCard['category'])}
                    className="px-2.5 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
                  >
                    <option value="Scholarship">Scholarship</option>
                    <option value="Sanctuary">Sanctuary</option>
                    <option value="Mind">Mind</option>
                    <option value="Health">Health</option>
                    <option value="Career">Career</option>
                    <option value="Aesthetic">Aesthetic</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#4A0E12] hover:bg-[#370A0D] text-[#FAF5ED] text-xs font-serif rounded-xl shadow flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Photo to Board</span>
                </button>
              </form>
            )}

            {studioTab === 'text' && (
              <div className="space-y-4">
                <span className="font-editorial text-[10px] text-[#C29577] uppercase block">
                  One-Click Typography Presets
                </span>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() =>
                      addQuickTextCard(
                        'Scholarly Era 2026',
                        'Deep study, quiet discipline, luminous mind',
                        { bg: '#FAF5ED', text: '#4A0E12' },
                        'display',
                        'gilded'
                      )
                    }
                    className="w-full p-3 text-left rounded-xl bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#E5B869] cursor-pointer"
                  >
                    <div className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA]">
                      Add Gothic Heading
                    </div>
                    <p className="text-[11px] text-[#6B5B52]">Framed Cinzel Decorative focal title</p>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      addQuickTextCard(
                        '“I study not for applause, but for mastery.”',
                        'Daily Scholarly Mantra',
                        { bg: '#4A0E12', text: '#FAF5ED' },
                        'serif',
                        'editorial'
                      )
                    }
                    className="w-full p-3 text-left rounded-xl bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#E5B869] cursor-pointer"
                  >
                    <div className="font-serif italic font-bold text-sm text-[#4A0E12] dark:text-[#E5B869]">
                      Add Oxblood Affirmation
                    </div>
                    <p className="text-[11px] text-[#6B5B52]">Deep Burgundy card with cream serif quote</p>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      addQuickTextCard(
                        'Reading Sanctuary Note',
                        'Write key intentions, book lists, or milestones here.',
                        { bg: '#F4DFB6', text: '#4A0E12' },
                        'serif',
                        'washi'
                      )
                    }
                    className="w-full p-3 text-left rounded-xl bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#E5B869] cursor-pointer"
                  >
                    <div className="font-editorial text-xs font-bold text-[#4A0E12] dark:text-[#E5B869]">
                      Add Washi Sticky Note
                    </div>
                    <p className="text-[11px] text-[#6B5B52]">Warm butter-gold pinned slip</p>
                  </button>
                </div>

                <form
                  onSubmit={handleAddCustomText}
                  className="pt-3 border-t border-[#E8DEC8] dark:border-[#3D352E] space-y-2.5"
                >
                  <span className="font-editorial text-[10px] text-[#C29577] uppercase block">
                    Custom Quote Card
                  </span>
                  <input
                    type="text"
                    placeholder="Headline or mantra..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
                  />
                  <textarea
                    rows={2}
                    placeholder="Supporting quote or vision..."
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-xl text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full py-2 bg-[#4A0E12] text-[#FAF5ED] text-xs font-serif rounded-xl cursor-pointer"
                  >
                    Insert Custom Text Card
                  </button>
                </form>
              </div>
            )}

            {studioTab === 'elements' && (
              <div className="space-y-3">
                <span className="font-editorial text-[10px] text-[#C29577] uppercase block">
                  Botanical &amp; Dark Academia Seals
                </span>
                <p className="text-[11px] text-[#6B5B52] dark:text-[#B5A89E]">
                  Click any seal or botanical motif to stamp it onto your Vision Board canvas.
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {STICKER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => addStickerCard(preset)}
                      className="p-3 rounded-xl border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#E5B869] bg-[#FAF5ED] dark:bg-[#161412] flex flex-col items-center text-center gap-1.5 transition cursor-pointer"
                    >
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center border border-[#C29577]/50"
                        style={{ backgroundColor: preset.bg, color: preset.text }}
                      >
                        {renderStickerIcon(preset.id, 'w-5 h-5')}
                      </div>
                      <span className="text-[11px] font-bold text-[#4A0E12] dark:text-[#F4EFEA]">
                        {preset.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {studioTab === 'layouts' && (
              <div className="space-y-3">
                <span className="font-editorial text-[10px] text-[#C29577] uppercase block">
                  Auto-Arrange Collage Templates
                </span>
                <p className="text-[11px] text-[#6B5B52] dark:text-[#B5A89E]">
                  Instantly organize your placed cards into a balanced Canva collage layout.
                </p>
                <div className="space-y-2">
                  {[
                    {
                      id: 'collage' as const,
                      title: 'Moodboard Collage',
                      desc: 'Natural staggered spacing with gentle angles',
                    },
                    {
                      id: 'polaroid' as const,
                      title: 'Polaroid Scatter',
                      desc: 'Playful pinned snapshots with classic borders',
                    },
                    {
                      id: 'triptych' as const,
                      title: 'Gilded Gallery Grid',
                      desc: 'Clean aligned archival columns with gold borders',
                    },
                    {
                      id: 'editorial' as const,
                      title: 'Hero Editorial Spread',
                      desc: 'Spotlight main focal card on left with side notes',
                    },
                  ].map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      disabled={cards.length === 0}
                      onClick={() => applyAutoLayout(tpl.id)}
                      className="w-full p-3 text-left rounded-xl bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] hover:border-[#4A0E12] disabled:opacity-40 cursor-pointer"
                    >
                      <div className="font-display font-bold text-xs text-[#4A0E12] dark:text-[#E5B869]">
                        {tpl.title}
                      </div>
                      <p className="text-[11px] text-[#6B5B52] dark:text-[#B5A89E]">{tpl.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {studioTab === 'background' && (
              <div className="space-y-4">
                <span className="font-editorial text-[10px] text-[#C29577] uppercase block">
                  Canvas Surface Palette
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {CANVAS_BACKDROPS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setCanvasBg(b.id)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        canvasBg === b.id
                          ? 'border-[#E5B869] ring-2 ring-[#E5B869]/30'
                          : 'border-[#E8DEC8] dark:border-[#3D352E]'
                      }`}
                    >
                      <div
                        className="w-full h-10 rounded-lg border border-black/10 mb-1.5"
                        style={{ backgroundColor: b.bg }}
                      />
                      <span className="text-[11px] font-medium text-[#4A0E12] dark:text-[#F4EFEA]">
                        {b.name}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="space-y-2 pt-2 border-t border-[#E8DEC8] dark:border-[#3D352E]">
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Snap to 12px Alignment Grid</span>
                    <input
                      type="checkbox"
                      checked={snapToGrid}
                      onChange={(e) => setSnapToGrid(e.target.checked)}
                      className="accent-[#4A0E12]"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Show Subtle Canvas Dots</span>
                    <input
                      type="checkbox"
                      checked={showGridDots}
                      onChange={(e) => setShowGridDots(e.target.checked)}
                      className="accent-[#4A0E12]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Interactive Canvas / Grid Area */}
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          {/* Canva Contextual Element Toolbar when a card is selected */}
          {selectedCard && viewMode === 'canvas' && (
            <div className="bg-white dark:bg-[#201D1A] border border-[#E5B869] rounded-2xl p-3 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-editorial text-[10px] text-[#C29577] uppercase px-1">
                  Selected:
                </span>

                {/* Color Palette Swatches */}
                <div className="flex items-center gap-1 border-r border-[#E8DEC8] dark:border-[#3D352E] pr-2">
                  {CARD_PALETTES.map((pal) => (
                    <button
                      key={pal.name}
                      type="button"
                      onClick={() => updateSelectedCard({ bgColor: pal.bg, textColor: pal.text })}
                      title={pal.name}
                      className={`w-4 h-4 rounded-full border cursor-pointer ${
                        selectedCard.bgColor === pal.bg
                          ? 'ring-2 ring-[#E5B869] border-[#4A0E12]'
                          : 'border-black/20'
                      }`}
                      style={{ backgroundColor: pal.bg }}
                    />
                  ))}
                </div>

                {/* Frame Style Picker */}
                <select
                  value={selectedCard.frameStyle || 'editorial'}
                  onChange={(e) => updateSelectedCard({ frameStyle: e.target.value as VisionFrameStyle })}
                  className="px-2 py-1 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-[11px]"
                >
                  <option value="editorial">Editorial</option>
                  <option value="polaroid">Polaroid</option>
                  <option value="washi">Washi Tape</option>
                  <option value="gilded">Gold Gilt</option>
                  <option value="circle">Cameo Circle</option>
                  <option value="minimal">Borderless</option>
                </select>

                {/* Typography Picker */}
                <select
                  value={selectedCard.fontStyle || 'display'}
                  onChange={(e) =>
                    updateSelectedCard({ fontStyle: e.target.value as VisionCard['fontStyle'] })
                  }
                  className="px-2 py-1 bg-[#FAF5ED] dark:bg-[#161412] border border-[#E8DEC8] dark:border-[#3D352E] rounded-lg text-[11px]"
                >
                  <option value="display">Gothic Display</option>
                  <option value="serif">Scholarly Serif</option>
                  <option value="editorial">Editorial Caps</option>
                </select>

                {/* Tilt / Rotation */}
                <div className="flex items-center gap-1 bg-[#FAF5ED] dark:bg-[#161412] px-2 py-1 rounded-lg border border-[#E8DEC8] dark:border-[#3D352E]">
                  <RotateCw className="w-3 h-3 text-[#C29577]" />
                  <input
                    type="range"
                    min={-15}
                    max={15}
                    value={selectedCard.rotation ?? 0}
                    onChange={(e) => updateSelectedCard({ rotation: Number(e.target.value) })}
                    className="w-16 accent-[#4A0E12]"
                    title="Tilt angle"
                  />
                  <span className="text-[10px] w-6 text-right">{selectedCard.rotation ?? 0}°</span>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => togglePin(selectedCard.id)}
                  className={`px-2 py-1 rounded-lg border text-[11px] flex items-center gap-1 cursor-pointer ${
                    selectedCard.pinnedToWidget
                      ? 'bg-[#E5B869]/30 border-[#E5B869] text-[#4A0E12] dark:text-[#E5B869]'
                      : 'border-[#E8DEC8] dark:border-[#3D352E]'
                  }`}
                  title="Pin to Homescreen Quick View Widget"
                >
                  {selectedCard.pinnedToWidget ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                  <span>{selectedCard.pinnedToWidget ? 'Pinned' : 'Pin'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => bringLayer(selectedCard.id, 'up')}
                  className="p-1.5 rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] hover:bg-black/5 cursor-pointer"
                  title="Bring Forward"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => bringLayer(selectedCard.id, 'down')}
                  className="p-1.5 rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] hover:bg-black/5 cursor-pointer"
                  title="Send Backward"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => duplicateCard(selectedCard)}
                  className="p-1.5 rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] hover:bg-black/5 cursor-pointer"
                  title="Duplicate"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateSelectedCard({ locked: !selectedCard.locked })}
                  className={`p-1.5 rounded-lg border cursor-pointer ${
                    selectedCard.locked
                      ? 'bg-[#E5B869]/30 border-[#E5B869]'
                      : 'border-[#E8DEC8] dark:border-[#3D352E]'
                  }`}
                  title={selectedCard.locked ? 'Unlock position' : 'Lock position'}
                >
                  {selectedCard.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setFocusCard(selectedCard)}
                  className="p-1.5 rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] hover:bg-black/5 cursor-pointer"
                  title="Inspect Full Size"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteCard(selectedCard.id)}
                  className="p-1.5 rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] hover:text-red-700 cursor-pointer"
                  title="Delete Element"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Freeform Canva Studio Canvas */}
          {viewMode === 'canvas' ? (
            <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-3 shadow-sm overflow-auto">
              <div
                ref={canvasRef}
                onClick={() => {
                  setSelectedId(null);
                  setEditingId(null);
                }}
                className="relative rounded-xl border border-[#C29577]/40 shadow-inner overflow-hidden mx-auto transition-colors"
                style={{
                  width: 920,
                  height: 620,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                  backgroundColor: activeBackdrop.bg,
                  backgroundImage: showGridDots ? activeBackdrop.pattern : 'none',
                  backgroundSize: '20px 20px',
                }}
              >
                {/* Decorative corner botanical watermark */}
                <div className={`pointer-events-none absolute bottom-3 right-4 text-[10px] font-editorial opacity-55 ${activeBackdrop.textClass}`}>
                  Aethel Study &bull; by Sonder Apricity Studio
                </div>

                {filtered.length === 0 ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8">
                    <div className="w-20 h-20 rounded-full border-2 border-[#C29577] p-1 flex items-center justify-center mb-4 bg-white/60">
                      <div className="w-full h-full rounded-full border border-[#E5B869] flex items-center justify-center">
                        <Sparkles className="w-7 h-7 text-[#4A0E12]" />
                      </div>
                    </div>
                    <h3 className={`font-display text-xl font-bold ${activeBackdrop.textClass}`}>
                      Blank Scholarly Canvas
                    </h3>
                    <p className={`text-xs max-w-md mt-2 opacity-80 ${activeBackdrop.textClass}`}>
                      Drag photos, quotes, and botanical seals freely like Canva. Double-click any item to edit text, drag corners to resize, or pin your favorite to the Homescreen Spotlight.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2 mt-5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setStudioTab('uploads');
                        }}
                        className="px-4 py-2 bg-[#4A0E12] text-[#FAF5ED] text-xs rounded-xl shadow cursor-pointer"
                      >
                        + Add Photo
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setStudioTab('text');
                          addQuickTextCard(
                            'Autumn Library Sanctuary',
                            'Focus deeply, read widely, rest gently.',
                            { bg: '#FFFFFF', text: '#4A0E12' },
                            'display',
                            'polaroid'
                          );
                        }}
                        className="px-4 py-2 bg-white border border-[#C29577] text-[#4A0E12] text-xs rounded-xl cursor-pointer"
                      >
                        + Drop Sample Quote Card
                      </button>
                    </div>
                  </div>
                ) : (
                  filtered.map((card, idx) => {
                    const isSelected = selectedId === card.id;
                    const x = card.x ?? 36 + (idx % 3) * 268;
                    const y = card.y ?? 36 + Math.floor(idx / 3) * 225;
                    const width = card.width ?? 235;
                    const height = card.height ?? (card.cardType === 'sticker' ? 175 : 220);
                    const rotation = card.rotation ?? 0;
                    const frame = card.frameStyle || 'editorial';
                    const isEditing = editingId === card.id;

                    const frameBorderClass =
                      frame === 'gilded'
                        ? 'border-2 border-[#E5B869] ring-1 ring-[#C29577]/40 p-3'
                        : frame === 'polaroid'
                        ? 'border border-[#E8DEC8] p-3 pb-5 shadow-md'
                        : frame === 'circle'
                        ? 'rounded-full border-2 border-[#C29577] p-3 flex flex-col items-center justify-center text-center'
                        : frame === 'minimal'
                        ? 'border-0 p-1'
                        : 'border border-[#E8DEC8] p-3';

                    return (
                      <div
                        key={card.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(card.id);
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(card.id);
                          setEditingId(card.id);
                        }}
                        onPointerDown={(e) => {
                          if (isEditing) return;
                          e.stopPropagation();
                          setSelectedId(card.id);
                          if (card.locked) return;
                          dragStateRef.current = {
                            id: card.id,
                            mode: 'move',
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origX: x,
                            origY: y,
                            origW: width,
                            origH: height,
                          };
                        }}
                        style={{
                          position: 'absolute',
                          left: x,
                          top: y,
                          width,
                          height,
                          zIndex: isSelected ? 999 : card.zIndex || idx + 1,
                          transform: `rotate(${rotation}deg)`,
                          backgroundColor: card.bgColor || '#FFFFFF',
                          color: card.textColor || '#2C241E',
                          touchAction: 'none',
                        }}
                        className={`select-none transition-shadow ${
                          frame === 'circle' ? 'rounded-full' : 'rounded-2xl'
                        } ${frameBorderClass} ${
                          card.locked ? 'cursor-default' : 'cursor-move'
                        } ${
                          isSelected
                            ? 'ring-2 ring-[#E5B869] shadow-xl'
                            : 'shadow-sm hover:shadow-md'
                        }`}
                      >
                        {/* Washi Tape Accent */}
                        {frame === 'washi' && (
                          <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-4 bg-[#E5B869]/75 border border-[#C29577]/40 rotate-[-2deg] rounded-xs" />
                        )}

                        {/* Pin Badge */}
                        {card.pinnedToWidget && (
                          <div
                            className="absolute top-2 right-2 z-10 w-5 h-5 rounded-full bg-[#E5B869] text-[#4A0E12] flex items-center justify-center shadow"
                            title="Pinned to Homescreen Spotlight"
                          >
                            <Pin className="w-2.5 h-2.5" />
                          </div>
                        )}

                        <div className="w-full h-full flex flex-col justify-between overflow-hidden">
                          {card.cardType === 'image' && (
                            <div
                              className={`flex-1 min-h-0 overflow-hidden mb-2 bg-black/5 ${
                                frame === 'circle' ? 'rounded-full' : 'rounded-xl'
                              }`}
                            >
                              {card.imageUrl && (isSafeHttpUrl(card.imageUrl) || card.imageUrl.startsWith('data:image/')) ? (
                                <img
                                  src={card.imageUrl}
                                  alt={card.title}
                                  draggable={false}
                                  className="w-full h-full object-cover pointer-events-none"
                                />
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center opacity-50 gap-1">
                                  <ImageIcon className="w-6 h-6" />
                                  <span className="text-[10px]">Add Image URL</span>
                                </div>
                              )}
                            </div>
                          )}

                          {card.cardType === 'sticker' && (
                            <div className="flex-1 flex flex-col items-center justify-center gap-1.5">
                              {renderStickerIcon(card.stickerSymbol, 'w-9 h-9')}
                            </div>
                          )}

                          {isEditing ? (
                            <div
                              className="space-y-1 z-20"
                              onClick={(e) => e.stopPropagation()}
                              onPointerDown={(e) => e.stopPropagation()}
                            >
                              <input
                                type="text"
                                value={card.title}
                                autoFocus
                                onChange={(e) =>
                                  setCards((prev) =>
                                    prev.map((item) =>
                                      item.id === card.id ? { ...item, title: e.target.value } : item
                                    )
                                  )
                                }
                                className="w-full px-1.5 py-0.5 text-xs bg-white/90 text-[#2C241E] border border-[#E5B869] rounded"
                              />
                              <input
                                type="text"
                                value={card.caption}
                                placeholder="Caption..."
                                onChange={(e) =>
                                  setCards((prev) =>
                                    prev.map((item) =>
                                      item.id === card.id ? { ...item, caption: e.target.value } : item
                                    )
                                  )
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') setEditingId(null);
                                }}
                                className="w-full px-1.5 py-0.5 text-[10px] bg-white/90 text-[#2C241E] border border-[#E8DEC8] rounded"
                              />
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="px-2 py-0.5 bg-[#4A0E12] text-[#FAF5ED] text-[10px] rounded cursor-pointer"
                              >
                                Done
                              </button>
                            </div>
                          ) : (
                            <div
                              className={
                                card.cardType === 'affirmation'
                                  ? 'flex-1 flex flex-col items-center justify-center text-center px-1'
                                  : frame === 'circle'
                                  ? 'text-center'
                                  : ''
                              }
                            >
                              {card.cardType === 'affirmation' && (
                                <Quote className="w-4 h-4 opacity-60 mb-1 mx-auto" />
                              )}
                              <div
                                className={`font-bold leading-snug line-clamp-2 ${getFontClass(
                                  card.fontStyle
                                )} ${card.cardType === 'affirmation' ? 'text-sm' : 'text-xs'}`}
                              >
                                {card.title}
                              </div>
                              {card.caption && (
                                <div className="text-[10px] opacity-80 italic mt-0.5 line-clamp-2">
                                  {card.caption}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Canva Corner Resize Handle */}
                        {isSelected && !card.locked && (
                          <div
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              dragStateRef.current = {
                                id: card.id,
                                mode: 'resize',
                                startClientX: e.clientX,
                                startClientY: e.clientY,
                                origX: x,
                                origY: y,
                                origW: width,
                                origH: height,
                              };
                            }}
                            title="Drag to resize"
                            className="absolute -bottom-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#E5B869] border-2 border-[#4A0E12] cursor-nwse-resize shadow z-30"
                          />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            /* Editorial Grid View (Classic Masonry) */
            <div>
              {filtered.length === 0 ? (
                <div className="bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-12 text-center space-y-2">
                  <Sparkles className="w-8 h-8 text-[#C29577] mx-auto opacity-70" />
                  <p className="font-display text-base text-[#4A0E12] dark:text-[#F4EFEA]">
                    Your Vision Board Awaits
                  </p>
                  <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] italic">
                    Add inspiring imagery, affirmations, or seals using the studio panel on the left.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filtered.map((card) => (
                    <div
                      key={card.id}
                      className="rounded-2xl border border-[#E8DEC8] dark:border-[#3D352E] p-4 shadow-sm flex flex-col justify-between bg-white dark:bg-[#201D1A]"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-editorial text-[10px] tracking-widest text-[#C29577] uppercase">
                            {card.category}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => togglePin(card.id)}
                              className={`p-1.5 rounded-lg border text-xs transition cursor-pointer ${
                                card.pinnedToWidget
                                  ? 'bg-[#E5B869]/30 border-[#E5B869] text-[#4A0E12] dark:text-[#E5B869]'
                                  : 'border-[#E8DEC8] dark:border-[#3D352E] text-[#6B5B52]'
                              }`}
                              title={card.pinnedToWidget ? 'Pinned to Homescreen Widget' : 'Pin to Homescreen'}
                            >
                              {card.pinnedToWidget ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              onClick={() => setFocusCard(card)}
                              className="p-1.5 rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] text-[#6B5B52] cursor-pointer"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => deleteCard(card.id)}
                              className="p-1.5 rounded-lg border border-[#E8DEC8] dark:border-[#3D352E] text-[#6B5B52] hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {card.cardType === 'image' && card.imageUrl ? (
                          <div className="mb-3 rounded-xl overflow-hidden border border-[#E8DEC8] aspect-4/3">
                            <img src={card.imageUrl} alt={card.title} className="w-full h-full object-cover" />
                          </div>
                        ) : card.cardType === 'sticker' ? (
                          <div
                            className="mb-3 rounded-xl p-6 flex items-center justify-center"
                            style={{ backgroundColor: card.bgColor || '#FAF5ED', color: card.textColor || '#4A0E12' }}
                          >
                            {renderStickerIcon(card.stickerSymbol, 'w-10 h-10')}
                          </div>
                        ) : (
                          <div
                            className="mb-3 rounded-xl border border-double border-[#C29577] p-5 text-center"
                            style={{ backgroundColor: card.bgColor || '#FAF5ED', color: card.textColor || '#4A0E12' }}
                          >
                            <Quote className="w-4 h-4 mx-auto mb-1 opacity-70" />
                            <p className="font-display text-sm font-bold">{card.title}</p>
                          </div>
                        )}

                        <h3 className="font-display font-bold text-sm text-[#4A0E12] dark:text-[#F4EFEA]">
                          {card.title}
                        </h3>
                        {card.caption && (
                          <p className="text-xs text-[#6B5B52] dark:text-[#B5A89E] mt-1 italic">
                            {card.caption}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Expanded Vision Card Modal */}
      {focusCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="max-w-lg w-full bg-white dark:bg-[#201D1A] border border-[#E8DEC8] dark:border-[#3D352E] rounded-2xl p-6 shadow-2xl relative">
            <button
              onClick={() => setFocusCard(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-[#6B5B52] hover:text-[#4A0E12] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <span className="font-editorial text-xs tracking-widest text-[#C29577] uppercase">
              {focusCard.category}
            </span>
            <h3 className="font-display text-2xl font-bold text-[#4A0E12] dark:text-[#F4EFEA] mt-1 mb-4">
              {focusCard.title}
            </h3>
            {focusCard.imageUrl && (
              <img
                src={focusCard.imageUrl}
                alt={focusCard.title}
                className="w-full max-h-80 object-cover rounded-xl border border-[#E8DEC8] mb-4"
              />
            )}
            {focusCard.caption && (
              <p className="text-sm text-[#6B5B52] dark:text-[#B5A89E] italic leading-relaxed">
                &ldquo;{focusCard.caption}&rdquo;
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
