/**
 * The page for computers of one's own, which only the web version has
 */

export const ownComputer = {
  players: '人數',
  board: '棋盤',
  game: '棋',
  who: '誰下',
  watch: '電腦對打',
  join: '我來下',
  rivals: '對手',
  seats: '座位',
  seat: (label: string, number: number) => `${label}${number}`,
  tuning: '正在調',
  kind: '自訂的',
  habits: '調個性',
  program: '寫程式',
  brain: '大腦',
  play: '開始下',
  begin: '開打',
  stop: '停止',
  unreachable: '沒開起來，請連上網路再試',

  games: '打幾局',
  mostGames: (most: number) => `最多 ${most}`,
  points: (points: number) => `總共 ${points} 點，拉高一根，別根就會降`,
  /** What the sliders are about */
  traits: {
    greed: '愛吃子',
    care: '愛防守',
    chase: '專打領先',
    curious: '愛翻棋',
    rush: '往前衝',
    together: '不丟下隊友',
  },
  /** Taking pieces is something else in these games */
  greedInTanQi: '愛撞人',
  greedInReversi: '愛翻多',

  // How the games go
  playing: '進行中',
  draw: '和',
  foul: '出錯',
  stopped: '沒打完',
  chooseGame: '選一場來看',
  numbered: (number: number, how: string) => `第 ${number} 場，${how}`,
  winner: (name: string) => `${name}贏`,
  wonBecause: (name: string, reason: string) => `${name}贏：${reason}`,
  drawBecause: (reason: string) => `和局：${reason}`,
  programFailed: '程式出錯',
  whichStep: '第幾步',
  played: (played: number, total: number, draws: number) =>
    `打完 ${played}／${total} 局${draws > 0 ? `，和 ${draws} 局` : ''}`,
  won: (name: string, won: number, percent: number) => `${name}，贏 ${won} 局，${percent}%`,
  rate: (percent: number) => `贏 ${percent}%`,
  even: (percent: number) => `黑線：大家一樣強（${percent}%）`,

  // Writing a program
  example: '範例',
  chooseExample: '選一個',
  code: '程式碼',
  pasteHere: '貼上程式',
  nothingToRun: '先貼上程式，或選一個範例',
  copyGuide: '不會寫？複製說明給 AI',
  copyMistake: '複製錯誤，請 AI 修',
  copied: '複製好了，貼給任何 AI',
  cannotCopy: '這個瀏覽器不能複製',
  inLine: (line: number, message: string) => `第 ${line} 行：${message}`,
};
