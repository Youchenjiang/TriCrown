/**
 * Words that every game shares: buttons, menus, seats, rooms, settings and results
 */

const NUMBERS = ['一', '二', '三'];

/** What stands between words that are put together */
export const marks = {
  comma: '，',
  /** Between things of equal rank */
  and: '、',
  semicolon: '；',
  colon: '：',
  stop: '。',
  /** Between the parts of a short label, such as 暗棋・困難 */
  dot: '・',
  /** Between two short sentences on one line */
  gap: '　',
};

export const common = {
  appName: '三人成棋',
  ok: '知道了',
  done: '完成',
  close: '關閉',
  back: '上一頁',
  menu: '選單',
  more: '更多',
  seeMore: '看更多',
  start: '開始',
  goOn: '繼續',
  on: '開',
  off: '關',
  play: '播放',
  pause: '暫停',
  howToPlay: '玩法',
};

export const sides = {
  /** As a name */
  names: { green: '綠方', red: '紅方', black: '黑方' },
  /** One character */
  short: { green: '綠', red: '紅', black: '黑' },
  /** Before the first piece is turned over */
  undecided: '未定',
  piece: (side: string) => `${side}棋`,
};

export const levels = { easy: '簡單', normal: '普通', hard: '困難', master: '大師' };
/** The strong computers of some games are animals. In two characters, which stand in for the level */
export const animals = {
  tiger: { hard: '老虎', master: '虎王' },
  fox: { hard: '狐狸', master: '狐仙' },
  croc: { hard: '鱷魚', master: '鱷霸' },
  turtle: { hard: '烏龜', master: '龜爺' },
};

export const players = {
  you: '你',
  computer: '電腦',
  /** People who share a phone; with their number */
  person: '玩家',
  /** Somebody at another phone */
  rival: '對手',
  /** A computer of one's own, on the web */
  own: '自訂',
  numbered: (kind: string, index: number) => `${kind}${NUMBERS[index]}`,
  is: (name: string, side: string) => `${name}是${side}`,
  isOut: (name: string) => `${name}出局`,
  /** A name and what was played, such as 電腦一俥吃包 */
  did: (name: string, what: string) => `${name}${what}`,
};

export const games = {
  darkChess: '暗棋',
  xiangqi: '象棋',
  armyChess: '軍棋',
  checkers: '跳棋',
  reversi: '黑白棋',
  tanQi: '彈棋',
};

/** On and above the board of every game */
export const play = {
  opening: '開局',
  ended: '結束',
  out: '出局',
  leads: '領先',
  left: (count: number) => `剩 ${count}`,
  youAreOut: '你出局了',
  allAreOut: '玩家都出局了',
  computerThinks: '電腦在想…',
  rivalThinks: '對手在想…',
  turn: (name: string) => `輪到${name}`,
  turnOf: (name: string, side: string) => `輪到${name}（${side}）`,
  again: '再來一局',
  waitForRival: '等對手…',
  playAgain: '再玩',
  restart: '重來',
  undo: '悔棋',
  hint: '提示',
  noUndoAfterResult: '結果出來了，不能悔棋',
  startPlaying: '開始玩',
  round: (number: number) => `第 ${number} 局`,
  passTo: (name: string) => `換${name}`,
  lookAtBoard: '看棋盤',
  taken: '吃了',
  lost: '被吃',
};

export const restart = {
  title: '重新開始？',
  text: '這一局會不見',
  confirm: '重新開始',
  cancel: '留著',
};

export const result = {
  draw: '和棋',
  wins: (name: string) => `${name}贏了！`,
  see: '看結果',
  review: '回顧',
};

export const record = {
  title: '戰績',
  none: '還沒下過',
  all: (wins: number, losses: number, draws: number) => `${wins} 勝 ${losses} 敗 ${draws} 和`,
  /** Draws only once there was one */
  tally: (wins: number, losses: number, draws: number) =>
    `${wins} 勝 ${losses} 敗${draws > 0 ? ` ${draws} 和` : ''}`,
  /** The same where there is hardly any room */
  shortTally: (wins: number, losses: number, draws: number) =>
    `${wins}勝${losses}敗${draws > 0 ? `${draws}和` : ''}`,
  notCounted: '不計戰績',
};

export const replay = {
  step: (step: number, last: number) => `${step}／${last} 步`,
  masterWould: (what: string) => `大師會這樣：${what}`,
  askMaster: '大師會怎麼做',
  first: '從頭',
  previous: '上一步',
  next: '下一步',
  speed: (times: number) => `速度 ${times} 倍`,
  changeSpeed: '換一個速度',
};

export const ruleCards = {
  forThree: '三人',
  forTwo: '兩人',
  of: (game: string) => `${game}玩法`,
  page: (page: number, count: number) => `第 ${page} 張，共 ${count} 張`,
  next: '下一張',
  previous: '上一張',
  pictures: '看圖',
  details: '詳細',
};

export const seats = {
  friend: '朋友',
  guest: '別支手機',
  empty: '空位',
  nobody: '不坐人',
  who: '誰坐這裡',
  computer: (level: string) => `電腦${level}`,
  /** Read out before who sits there */
  left: '左邊：',
  right: '右邊：',
  own: '這邊：',
  swap: '左右對調',
  watch: '看電腦下',
  newGame: '新的一局',
};

export const boards = {
  title: '棋盤',
  spoken: (name: string, note: string) => `棋盤${name}，${note}`,
};

export const home = {
  join: '加入',
  ownComputer: '自訂電腦',
  pastGames: '歷史對局',
  settings: '設定',
  goOnWith: (game: string) => `繼續${game}`,
  /** Lie the phone upright again, on the web */
  turnPhone: '把手機轉直',
};

export const settings = {
  title: '設定',
  sounds: '音效',
  vibration: '震動',
  pace: '電腦速度',
  slow: '慢',
  normal: '普通',
  fast: '快',
  sideMarks: '棋子記號',
  sideMarksSpoken: '給不容易分辨顏色的人：每一方的棋子多一個記號',
  language: '語言',
  /** Whatever the phone or the browser is set to */
  deviceLanguage: '自動',
  version: (version: string) => `三人成棋 ${version}`,
  seeNews: '看這版更新了什麼',
  news: (version: string) => `${version} 更新`,
  android: '下載 Android 版',
  opensBrowser: '用瀏覽器打開',
};

export const pastGames = {
  none: '還沒有對局',
  win: '贏',
  loss: '輸',
  draw: '和',
  wonBy: (side: string) => `${side}贏`,
  watched: '觀戰',
  withPhones: '聯機',
  withOwnComputer: '自訂電腦',
  today: (hours: number, minutes: number) => `今天 ${clock(hours, minutes)}`,
  yesterday: (hours: number, minutes: number) => `昨天 ${clock(hours, minutes)}`,
  /** `month` counts from 1 */
  date: (month: number, day: number) => `${month}/${day}`,
};
const clock = (hours: number, minutes: number) => `${hours}:${String(minutes).padStart(2, '0')}`;

export const room = {
  number: '房號',
  spoken: (number: string) => `房號 ${number}`,
  cancel: '取消',
  retry: '再試一次',
  searching: '正在找房間…',
  sameWifi: '手機都連同一個 Wi-Fi 或熱點',
  /** Whom each number is for, on a phone that shares a hotspot while it is on a Wi-Fi itself */
  forWifi: '連 Wi-Fi 的手機',
  forHotspot: '連熱點的手機',
  seats: { open: '還沒來', here: '到了', away: '斷線了' },
  left: (name: string) => `${name}離開了`,
  notBack: (name: string) => `${name}還沒回來`,
  reconnecting: '斷線了，正在連回',
  waitingFor: (name: string) => `${name}斷線，等對方回來`,
  leaveTitle: '離開對局？',
  leave: '離開',
  stay: '留下',
  wait: '再等等',
  letComputerPlay: '讓電腦接手',
  /** Why a room could not be opened or reached */
  problems: {
    'no-wifi': '先連上 Wi-Fi 或打開熱點',
    'no-port': '開不了房，再試一次',
    'not-found': '找不到房間',
    version: '版本不同，每支都要更新',
    full: '房間滿了',
    closed: '房間關了',
  },
};

/** public/privacy.html says the same at more length. A change to one has to change the other. */
export const privacy = {
  title: '隱私權政策',
  lines: [
    '三人成棋不收集你的資料，也不會傳給開發者或任何公司。沒有帳號、廣告和追蹤。',
    '對局、戰績和設定只存在你的裝置裡，移除 App 就會刪掉。如果手機開了 Google 備份，系統可能會存一份到你自己的 Google 帳號。',
    '幾支手機一起玩時，會在同一個 Wi-Fi 裡直接互連，只交換座位和棋局，不經過伺服器。',
    '有問題可以到 github.com/Youchenjiang/TriCrown 的 Issues 留言。',
  ],
};
