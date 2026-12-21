import { asset } from '@/lib/asset'
import type { Priority, Status, UserId, Horizon } from '@/types'

export const IMG = {
  hand_apple: asset('/assets/img/hand_apple.webp'),
  ryuk_moon: asset('/assets/img/ryuk_moon.webp'),
  winged_moon: asset('/assets/img/winged_moon.webp'),
  shinigami_moon: asset('/assets/img/shinigami_moon.webp'),
  cathedral_silhouette: asset('/assets/img/rose_window.webp'),
  cathedral_low: asset('/assets/img/cathedral_low.webp'),
  rose_light: asset('/assets/img/gothic_window.webp'),
  cologne: asset('/assets/img/cologne.webp'),
  gothic_interior: asset('/assets/img/gothic_interior.webp'),
  feather_swirl: asset('/assets/img/feather_swirl.webp'),
  feathers_white_a: asset('/assets/img/feathers_white_a.webp'),
  feathers_white_b: asset('/assets/img/feathers_white_b.webp'),
  feathers_black: asset('/assets/img/feathers_black.webp'),
  tokyo_fog: asset('/assets/img/tokyo_fog.webp'),
  tokyo_neon_red: asset('/assets/img/tokyo_neon_red.webp'),
  tokyo_bw: asset('/assets/img/tokyo_bw.webp'),
  tokyo_rain_lamp: asset('/assets/img/tokyo_rain_lamp.webp'),
  tokyo_alley: asset('/assets/img/tokyo_alley.webp'),
  library_ladder: asset('/assets/img/library_ladder.webp'),
  library_vault: asset('/assets/img/library_vault.webp'),
  candles: asset('/assets/img/candles.webp'),
  book_candle: asset('/assets/img/book_candle.webp'),
  notebook_white_ink: asset('/assets/img/notebook_white_ink.webp'),
  journal: asset('/assets/img/journal.webp'),
  hidden_order: asset('/assets/img/hidden_order.webp'),
  pen_writing: asset('/assets/img/pen_writing.webp'),
  fountain_pen: asset('/assets/img/fountain_pen.webp'),
  ink_splatter: asset('/assets/img/ink_splatter.webp'),
  ink_splatter_b: asset('/assets/img/ink_splatter_b.webp'),
  board_red_wall: asset('/assets/img/board_red_wall.webp'),
  board_red_room: asset('/assets/img/board_red_room.webp'),
  board_strings: asset('/assets/img/board_strings.webp'),
  apple_crimson: asset('/assets/img/apple_crimson.webp'),
  apple_dark: asset('/assets/img/apple_dark.webp'),
  apple_spot: asset('/assets/img/apple_spot.webp'),
  apple_reflect: asset('/assets/img/apple_reflect.webp'),
  apple_bitten: asset('/assets/img/apple_bitten.webp'),
  manga_cathedral: asset('/assets/img/manga_cathedral.webp'),
  manga_angel: asset('/assets/img/manga_angel.webp'),
} as const
export type ImgKey = keyof typeof IMG

export const PROJECT_COVERS: ImgKey[] = [
  'cologne', 'library_ladder', 'tokyo_neon_red', 'gothic_interior', 'book_candle', 'tokyo_alley',
  'cathedral_low', 'tokyo_fog', 'library_vault', 'rose_light', 'tokyo_bw', 'journal',
]

export const USERS_META: Record<UserId, { name: string; color: string; soft: string; deep: string; kanji: string }> = {
  banis: { name: 'Banis', color: '#d4162c', soft: '#f0727d', deep: '#560812', kanji: '紅' },
  hex: { name: 'Hex', color: '#c49a4c', soft: '#e7cf9a', deep: '#3d2e12', kanji: '金' },
}
export const SHARED_COLOR = '#ebe4d6'

export const PRIORITY: Record<Priority, { label: string; kanji: string; hint: string; color: string; rank: number }> = {
  low: { label: 'Whisper', kanji: '静', hint: 'Low priority', color: '#8f8a80', rank: 0 },
  medium: { label: 'Mark', kanji: '印', hint: 'Medium priority', color: '#c9c0ae', rank: 1 },
  high: { label: 'Omen', kanji: '急', hint: 'High priority', color: '#e7a54a', rank: 2 },
  fatal: { label: 'Fatal', kanji: '死', hint: 'Critical priority', color: '#e5384b', rank: 3 },
}
export const PRIORITIES: Priority[] = ['fatal', 'high', 'medium', 'low']

export const STATUS: Record<Status, { label: string; kanji: string; note: string }> = {
  todo: { label: 'To do', kanji: '未', note: 'unwritten' },
  doing: { label: 'In progress', kanji: '筆', note: 'the ink is wet' },
  review: { label: 'In review', kanji: '審', note: 'under watch' },
  done: { label: 'Done', kanji: '封', note: 'sealed' },
}
export const STATUSES: Status[] = ['todo', 'doing', 'review', 'done']

export const CATEGORIES = ['Work', 'Study', 'Health', 'Home', 'Creative', 'Finance', 'Errands', 'Personal']

export const HORIZON: Record<Horizon, { label: string; kanji: string }> = {
  daily: { label: 'Daily', kanji: '日' },
  weekly: { label: 'Weekly', kanji: '週' },
  monthly: { label: 'Monthly', kanji: '月' },
  long: { label: 'Long term', kanji: '永' },
}

export const COMPLETION_LINES = [
  'Fate sealed.',
  'Written, and so it was.',
  'One more name in the notebook.',
  'The ink has dried.',
  'Exactly as planned.',
  'Another page turned.',
  'Judgement delivered.',
  'It is done. Quietly.',
]

export const ACHIEVEMENTS: Record<string, { title: string; desc: string; kanji: string; img: ImgKey }> = {
  first_seal: { title: 'The First Name', desc: 'Sealed your first task in the notebook.', kanji: '始', img: 'apple_spot' },
  ten_seals: { title: 'Ten Pages Deep', desc: 'Completed ten tasks.', kanji: '十', img: 'apple_reflect' },
  fifty_seals: { title: 'A Heavy Notebook', desc: 'Completed fifty tasks.', kanji: '冊', img: 'apple_crimson' },
  fatal_seal: { title: 'Fatal Precision', desc: 'Completed a task marked Fatal.', kanji: '死', img: 'hand_apple' },
  shared_pact: { title: 'The Pact', desc: 'Completed a shared task together.', kanji: '契', img: 'apple_bitten' },
  deep_focus: { title: 'Deep Focus', desc: 'Finished four focus sessions in one day.', kanji: '集', img: 'candles' },
  early_hand: { title: 'Early Hand', desc: 'Sealed a task before 9 in the morning.', kanji: '暁', img: 'cologne' },
  goal_keeper: { title: 'Promise Kept', desc: 'Completed a goal.', kanji: '誓', img: 'rose_light' },
  streak_3: { title: 'Three Day Ritual', desc: 'Completed tasks three days in a row.', kanji: '続', img: 'feather_swirl' },
}

export const ROUTE_TITLES: Record<string, { title: string; kanji: string }> = {
  '/': { title: 'Dashboard', kanji: '帳' },
  '/tasks': { title: 'My Tasks', kanji: '記' },
  '/shared': { title: 'Shared Tasks', kanji: '契' },
  '/calendar': { title: 'Calendar', kanji: '暦' },
  '/boards': { title: 'Boards', kanji: '盤' },
  '/projects': { title: 'Projects', kanji: '計' },
  '/goals': { title: 'Goals', kanji: '誓' },
  '/focus': { title: 'Focus', kanji: '集' },
  '/analytics': { title: 'Analytics', kanji: '析' },
  '/activity': { title: 'Activity', kanji: '跡' },
  '/settings': { title: 'Settings', kanji: '設' },
}

export const NOTICE_KANJI: Record<string, string> = { assigned: '託', completed: '封', due: '刻', overdue: '遅', comment: '言', project: '計', goal: '誓', reminder: '鐘', achievement: '賞' }

export const ACTIVITY_KANJI: Record<string, string> = {
  'task.created': '記', 'task.completed': '封', 'task.assigned': '託', 'task.updated': '改', 'task.commented': '言', 'task.reopened': '戻',
  'project.created': '計', 'project.updated': '計', 'milestone.done': '標', 'goal.created': '誓', 'goal.progress': '進', 'goal.completed': '誓',
  'focus.completed': '集', 'event.created': '暦', achievement: '賞',
}

/** Curated ink colors a user can write in. Each keeps soft and deep companions so contrast holds everywhere. */
export const ACCENTS: { id: string; name: string; kanji: string; color: string; soft: string; deep: string }[] = [
  { id: 'crimson', name: 'Crimson', kanji: '紅', color: '#d4162c', soft: '#f0727d', deep: '#560812' },
  { id: 'gold', name: 'Gold leaf', kanji: '金', color: '#c49a4c', soft: '#e7cf9a', deep: '#3d2e12' },
  { id: 'ember', name: 'Ember', kanji: '焔', color: '#e0642a', soft: '#f4a77f', deep: '#4a1d08' },
  { id: 'wisteria', name: 'Wisteria', kanji: '藤', color: '#9a6ee0', soft: '#c9b0f2', deep: '#2b1747' },
  { id: 'moon', name: 'Moonlight', kanji: '月', color: '#9fb3c8', soft: '#d4dee9', deep: '#1d2733' },
  { id: 'jade', name: 'Jade', kanji: '翠', color: '#3fa37a', soft: '#93d8b9', deep: '#0f2c21' },
]
export const accentFor = (hex: string) => ACCENTS.find(a => a.color.toLowerCase() === hex.toLowerCase()) ?? ACCENTS[0]
