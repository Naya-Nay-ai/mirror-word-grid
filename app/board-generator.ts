import { chooseRandomStart, type BoardSize, type Panel, type PresetReading } from "./game-rules";
import { PANELS } from "./panel-dictionary";

export type BoardMode = "normal" | "event";

export type EventTheme = {
  month: number;
  label: string;
  icon: string;
  panelIds: readonly string[];
  seasonalRatio: number;
  availableFrom: string;
  readingOverrides?: Readonly<Record<string, readonly PresetReading[]>>;
};

const NORMAL_SPINES = [
  ["umbrella", "flying-fish", "eggplant", "watermelon", "frog-prince", "ruby", "dog", "plush", "mirror", "storm"],
  ["box-cat", "moon-coffee", "cake", "mushroom", "top", "pillow", "radio", "crown", "mirror", "moon"],
  ["moon", "mushroom", "top", "pillow", "radio", "crown", "mirror", "frog-prince", "ruby", "dog"],
] as const;

const HALLOWEEN_PANEL_IDS = [
  "gift-ghost",
  "box-cat",
  "moon",
  "candle",
  "mushroom",
  "fire",
  "fox-mask",
  "hat",
  "star-bottle",
  "scream",
  "dragon",
  "plush",
  "pumpkin",
  "bat",
  "candy",
  "lollipop",
  "spider-web",
  "spider",
  "skull",
  "skull-crossbones",
  "coffin",
  "headstone",
  "crystal-ball",
  "broom",
  "magic-wand",
  "alembic",
  "owl",
  "wolf",
  "cookie",
  "pie",
  "cupcake",
  "corn",
  "fallen-leaf",
  "maple-leaf",
  "performing-arts",
  "full-moon",
  "new-moon",
  "chain",
  "hourglass",
  "old-key",
  "vampire",
  "zombie",
  "mage",
  "fairy",
] as const;

const NOVEMBER_PANEL_IDS = [
  "maple-leaf",
  "fallen-leaf",
  "mushroom",
  "deer",
  "camera",
  "apple",
  "pie",
  "moon-coffee",
  "fire",
  "dog",
  "ring",
  "bath",
  "chestnut",
  "sweet-potato",
  "grapes",
  "pear",
  "peanut",
  "rice-ear",
  "squirrel",
  "scarf",
  "boots",
  "gloves",
  "couple",
] as const;

const DECEMBER_PANEL_IDS = [
  "christmas-tree",
  "snowman",
  "snow",
  "deer",
  "bell",
  "candle",
  "star-bottle",
  "cake",
  "cookie",
  "cupcake",
  "moon-coffee",
  "fire",
  "scarf",
  "gloves",
  "boots",
  "candy",
  "lollipop",
  "pie",
  "couple",
  "ring",
  "present",
  "santa",
] as const;

const JANUARY_PANEL_IDS = [
  "kadomatsu",
  "first-sunrise",
  "shrine",
  "mount-fuji",
  "sake",
  "osechi",
  "ozoni",
  "shrimp-tempura",
  "sheep",
  "otoshidama",
  "turtle",
  "rice-ear",
  "bell",
  "fire",
  "snow",
  "snowman",
  "scarf",
  "gloves",
  "kimono",
  "eggplant",
  "pillow",
  "eagle",
] as const;

const FEBRUARY_PANEL_IDS = [
  "oni",
  "peanut",
  "chocolate",
  "heart-gift",
  "love-letter",
  "rose",
  "present",
  "couple",
  "ring",
  "strawberry",
  "cake",
  "cookie",
  "cupcake",
  "candy",
  "lollipop",
  "pie",
  "moon-coffee",
  "candle",
  "scarf",
  "gloves",
  "snow",
  "snowman",
] as const;

const MARCH_PANEL_IDS = [
  "hina-dolls",
  "peach",
  "dango",
  "cherry-blossom",
  "kimono",
  "osechi",
  "sake",
  "bouquet",
  "school",
  "book",
  "pencil",
  "camera",
  "bird",
  "rabbit",
  "butterfly",
  "bee",
  "strawberry",
  "teapot",
  "cake",
  "present",
  "umbrella",
  "rose",
] as const;

const APRIL_PANEL_IDS = [
  "cherry-blossom",
  "dango",
  "bouquet",
  "school",
  "backpack",
  "book",
  "pencil",
  "seedling",
  "tulip",
  "chick",
  "ladybug",
  "butterfly",
  "bee",
  "bird",
  "rabbit",
  "strawberry",
  "salad",
  "bread",
  "teapot",
  "camera",
  "umbrella",
  "rainbow",
] as const;

const MAY_PANEL_IDS = [
  "carp-streamer",
  "green-leaf",
  "clover",
  "bicycle",
  "tent",
  "bouquet",
  "rose",
  "present",
  "rabbit",
  "bird",
  "butterfly",
  "bee",
  "strawberry",
  "salad",
  "bread",
  "watermelon",
  "teapot",
  "camera",
  "compass",
  "shoe",
  "rainbow",
  "fire",
] as const;

const JUNE_PANEL_IDS = [
  "umbrella",
  "rain-cloud",
  "rainbow",
  "frog-prince",
  "snail",
  "bubble",
  "green-leaf",
  "teapot",
  "book",
  "wedding",
  "church",
  "bride",
  "groom",
  "ring",
  "couple",
  "bouquet",
  "birthday-cake",
  "present",
  "rose",
  "camera",
  "candle",
  "dove",
] as const;

const EVENT_THEMES: Partial<Record<number, EventTheme>> = {
  10: {
    month: 10,
    label: "ハロウィン盤",
    icon: "🎃",
    panelIds: HALLOWEEN_PANEL_IDS,
    seasonalRatio: 0.8,
    availableFrom: "2026-10-01",
  },
  11: {
    month: 11,
    label: "紅葉盤",
    icon: "🍁",
    panelIds: NOVEMBER_PANEL_IDS,
    seasonalRatio: 0.8,
    availableFrom: "2026-11-01",
  },
  12: {
    month: 12,
    label: "クリスマス盤",
    icon: "🎄",
    panelIds: DECEMBER_PANEL_IDS,
    seasonalRatio: 0.8,
    availableFrom: "2026-12-01",
    readingOverrides: {
      deer: ["トナカイ"],
      snow: ["ホワイトクリスマス"],
    },
  },
  1: {
    month: 1,
    label: "お正月盤",
    icon: "🎍",
    panelIds: JANUARY_PANEL_IDS,
    seasonalRatio: 0.8,
    availableFrom: "2027-01-01",
    readingOverrides: {
      sheep: [{ display: "未年", reading: "ひつじどし" }],
      pillow: [{ display: "初夢", reading: "はつゆめ" }],
      eagle: [{ display: "鷹", reading: "たか" }],
      bell: [{ display: "除夜の鐘", reading: "じょやのかね" }],
      fire: [{ display: "どんど焼き", reading: "どんどやき" }],
    },
  },
  2: {
    month: 2,
    label: "節分・バレンタイン盤",
    icon: "💝",
    panelIds: FEBRUARY_PANEL_IDS,
    seasonalRatio: 0.8,
    availableFrom: "2027-02-01",
    readingOverrides: {
      oni: [{ display: "鬼は外", reading: "おにはそと" }],
      peanut: [{ display: "豆まき", reading: "まめまき" }],
      chocolate: [
        { display: "本命チョコ", reading: "ほんめいチョコ" },
        { display: "友チョコ", reading: "ともちょこ" },
        { display: "義理チョコ", reading: "ぎりチョコ" },
      ],
      "heart-gift": ["バレンタインデー"],
    },
  },
  3: {
    month: 3,
    label: "ひな祭り・春待ち盤",
    icon: "🎎",
    panelIds: MARCH_PANEL_IDS,
    seasonalRatio: 0.8,
    availableFrom: "2027-03-01",
    readingOverrides: {
      school: [{ display: "卒業式", reading: "そつぎょうしき" }],
      osechi: [{ display: "ちらし寿司", reading: "ちらしずし" }],
      sake: [{ display: "白酒", reading: "しろざけ" }],
    },
  },
  4: {
    month: 4,
    label: "桜・新生活盤",
    icon: "🌸",
    panelIds: APRIL_PANEL_IDS,
    seasonalRatio: 0.8,
    availableFrom: "2027-04-01",
    readingOverrides: {
      school: [{ display: "入学式", reading: "にゅうがくしき" }],
      backpack: [{ display: "新学期", reading: "しんがっき" }],
      book: [{ display: "教科書", reading: "きょうかしょ" }],
    },
  },
  5: {
    month: 5,
    label: "こどもの日・新緑盤",
    icon: "🎏",
    panelIds: MAY_PANEL_IDS,
    seasonalRatio: 0.8,
    availableFrom: "2027-05-01",
    readingOverrides: {
      bouquet: [{ display: "母の日", reading: "ははのひ" }],
      tent: ["ゴールデンウィーク"],
      bicycle: [{ display: "サイクリング", reading: "サイクリング" }],
    },
  },
  6: {
    month: 6,
    label: "梅雨・ジューンブライド盤",
    icon: "☔",
    panelIds: JUNE_PANEL_IDS,
    seasonalRatio: 0.8,
    availableFrom: "2027-06-01",
    readingOverrides: {
      rainbow: [{ display: "雨上がり", reading: "あめあがり" }],
      wedding: ["ジューンブライド"],
      ring: [{ display: "結婚指輪", reading: "けっこんゆびわ" }],
      bouquet: ["ブーケトス"],
      "birthday-cake": ["ウェディングケーキ"],
      camera: [{ display: "記念撮影", reading: "きねんさつえい" }],
      dove: [{ display: "祝福", reading: "しゅくふく" }],
    },
  },

};

function seededRandom(seed: number) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => ((value = (value * 16807) % 2147483647) - 1) / 2147483646;
}

function shuffled<T>(items: T[], random: () => number) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const nextIndex = Math.floor(random() * (index + 1));
    [result[index], result[nextIndex]] = [result[nextIndex], result[index]];
  }
  return result;
}

function panelById(id: string) {
  return PANELS.find((panel) => panel.id === id);
}

function normalBoard(random: () => number, boardSize: BoardSize) {
  const spine = NORMAL_SPINES[Math.floor(random() * NORMAL_SPINES.length)];
  const core = spine.map(panelById).filter((panel): panel is Panel => Boolean(panel));
  const rest = shuffled(PANELS.filter((panel) => !spine.includes(panel.id as never)), random)
    .slice(0, boardSize * boardSize - core.length);
  return shuffled([...core, ...rest], random);
}

function eventBoard(random: () => number, boardSize: BoardSize, theme: EventTheme) {
  const total = boardSize * boardSize;
  const eventIds = new Set(theme.panelIds);
  const eventPool = theme.panelIds.map(panelById).filter((panel): panel is Panel => Boolean(panel));
  const generalPool = PANELS.filter((panel) => !eventIds.has(panel.id));
  const eventCount = Math.min(eventPool.length, Math.ceil(total * theme.seasonalRatio));
  const generalCount = total - eventCount;
  const seasonal = shuffled(eventPool, random).slice(0, eventCount);
  const general = shuffled(generalPool, random).slice(0, generalCount);
  return shuffled([...seasonal, ...general], random).map((panel) => {
    const additions = theme.readingOverrides?.[panel.id];
    if (!additions?.length) return panel;
    return { ...panel, readings: [...panel.readings, ...additions] };
  });
}

export function currentTokyoMonth(date = new Date()) {
  return Number(new Intl.DateTimeFormat("en-US", {
    month: "numeric",
    timeZone: "Asia/Tokyo",
  }).format(date));
}

function tokyoDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Tokyo",
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

export function isEventThemeAvailable(themeOrMonth: EventTheme | number, date = new Date()) {
  const theme = typeof themeOrMonth === "number" ? eventThemeForMonth(themeOrMonth) : themeOrMonth;
  return Boolean(theme && theme.availableFrom <= tokyoDateKey(date));
}

export function availableEventThemes(date = new Date()) {
  return Object.values(EVENT_THEMES)
    .filter((theme): theme is EventTheme => theme !== undefined)
    .filter((theme) => isEventThemeAvailable(theme, date))
    .sort((a, b) => a.availableFrom.localeCompare(b.availableFrom));
}

export function currentEventTheme(date = new Date()) {
  const theme = eventThemeForMonth(currentTokyoMonth(date));
  return theme && isEventThemeAvailable(theme, date) ? theme : null;
}

export function archivedEventThemes(date = new Date()) {
  const current = currentEventTheme(date);
  return availableEventThemes(date).filter((theme) => theme.month !== current?.month);
}

export function upcomingEventThemes(date = new Date()) {
  return Object.values(EVENT_THEMES)
    .filter((theme): theme is EventTheme => theme !== undefined)
    .filter((theme) => !isEventThemeAvailable(theme, date))
    .sort((a, b) => a.availableFrom.localeCompare(b.availableFrom));
}

export function eventThemeForMonth(month: number) {
  return EVENT_THEMES[month] ?? null;
}

export function isEventPanel(panel: Panel, month: number) {
  const theme = eventThemeForMonth(month);
  return Boolean(theme?.panelIds.includes(panel.id));
}

export function makeBoard(
  seed: number,
  boardSize: BoardSize,
  boardMode: BoardMode = "normal",
  eventMonth = currentTokyoMonth(),
) {
  const random = seededRandom(seed);
  const theme = boardMode === "event" ? eventThemeForMonth(eventMonth) : null;
  const board = theme ? eventBoard(random, boardSize, theme) : normalBoard(random, boardSize);
  return {
    board,
    start: chooseRandomStart(board, random),
    eventTheme: theme,
  };
}
