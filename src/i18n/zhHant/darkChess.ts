/**
 * Dark chess, for three and the classic game for two
 */

const ORDER = ['第一', '第二', '第三'];

const LINE = '直線走多遠都行';
const DRAW = '60 步沒人吃子，算和棋';

export const darkChess = {
  modes: { classic: '經典暗棋', 'three-kingdoms': '三國暗棋' } as Record<string, string>,

  // What was played
  takes: (piece: string, taken: string) => `${piece}吃${taken}`,
  flips: (piece: string) => `翻${piece}`,
  moves: (piece: string) => `走${piece}`,
  suggestFlip: '翻藍圈那顆',
  suggestMove: (piece: string) => `${piece}走到藍圈`,

  // The line above the board
  flipOne: '翻一顆',
  flipFirst: '先翻一顆棋',
  notYours: '這是對手的棋',
  noUndoAfterFlip: '翻棋不能悔棋',
  /** Somebody else's piece was touched; what the marks around it mean */
  rivalPiece: (whose: string, piece: string, reach: 'takes' | 'moves' | 'none') =>
    `${whose}的${piece}${
      { takes: '，能吃圈起來的', moves: '能走到這些點', none: '現在不能走' }[reach]
    }`,
  /** What surprises people about a piece of their own */
  notes: {
    cannon: (piece: string) => `${piece}：隔一顆才能吃`,
    king: (piece: string) => `${piece}：不能吃兵卒`,
    pawn: (piece: string) => `${piece}：能吃帥將`,
  },

  // News that covers the line for a moment
  sideTaken: (side: string, name: string) => `${side}有人了，${name}下輪再翻`,
  drawSoon: (left: number) => `再 ${left} 步沒吃子就和棋`,
  countSoon: (left: number, leader: string | null) =>
    `再 ${left} 步結算，${leader === null ? '平手' : `${leader}領先`}`,

  // Actions left without a capture. `isCounted`: whoever took the most then wins
  countdown: (left: number, isCounted: boolean) => `再 ${left} 步${isCounted ? '結算' : '和棋'}`,
  countdownShort: (left: number) => `再 ${left} 步`,
  countdownSpoken: (left: number, isCounted: boolean) =>
    `再 ${left} 步沒人吃子就${isCounted ? '結算' : '和棋'}`,

  // Player cards
  leftSpoken: (count: number) => `剩 ${count} 顆`,
  seePieces: '看吃了哪些棋',
  taken: (count: number) => `吃 ${count}`,

  endReasons: {
    'capture-all': '吃光對手',
    elimination: '另外兩方出局',
    stalemate: '對手沒棋可走',
    'most-captures': '60 步沒人吃子，吃最多的贏',
    draw: '60 步沒人吃子，沒有人領先',
  },
  /** Where captures are not counted */
  drawReason: DRAW,

  /** Of the board, for screen readers; rows and columns count from 1 */
  cell: {
    place: (row: number, column: number) => `第${row}排第${column}個`,
    empty: '空位',
    faceDown: '還沒翻開',
    peeked: (side: string, piece: string) => `偷看到${side}${piece}`,
    piece: (side: string, piece: string) => `${side}${piece}`,
    canGo: '走得到',
    canTake: '吃得到',
  },

  // Choices that few people change
  teamUp: '電腦聯手',
  cheat: '作弊',
  yourSide: '你的陣營',
  anySide: '不選',
  yourOrder: '你的順序',
  order: ORDER,
  youPeek: '你偷看',
  allPeek: '你們偷看',
  computerPeeks: '電腦偷看',
  teamedUp: '聯手',
  cheatNotCounted: (reason: string) => `${reason}（作弊，不計戰績）`,

  // What was picked, for example 「你是綠方，第二個走」
  cheating: (what: string) => `作弊：${what}`,
  playsAt: (order: number) => `${ORDER[order]}個走`,
  namePlaysAt: (name: string, order: number) => `${name}${ORDER[order]}個走`,
  peeks: {
    you: '你偷看暗棋',
    people: '玩家偷看暗棋',
    computer: '電腦偷看暗棋',
    youAndComputer: '你和電腦都偷看暗棋',
    peopleAndComputer: '玩家和電腦都偷看暗棋',
  },

  /** Why something cannot be played, by what the rules say about it */
  errors: {
    'Must flip a piece first': '先翻一顆棋',
    "Not current faction's turn": '不是你的棋',
    'Destination not adjacent': '只能走一格',
    'Illegal move for this piece type': '走不到那裡',
    'Illegal capture for this piece type': '吃不到那裡',
    'Target not adjacent': '只能吃旁邊的',
    'Target not revealed': '蓋著的不能吃',
    'Cannon target not in straight line': '炮只能直線吃',
    'Cannon cannot capture adjacent piece': '炮要隔一顆才能吃',
    'Cannon requires exactly one screen to capture': '炮要剛好隔一顆',
    'King cannot capture Pawn': '帥將不能吃兵卒',
    'Invalid capture: rank too low': '對方比較大',
  } as Record<string, string>,
  otherError: '不能這樣走',

  rules: {
    /** How every piece goes, in the game for three */
    pieces: {
      King: { name: '帥將', spoken: LINE },
      Rook: { name: '俥車', spoken: LINE },
      Cannon: { name: '炮包', spoken: `${LINE}，吃子要剛好隔一顆棋` },
      Horse: { name: '傌馬', spoken: '走日字，不會被擋' },
      Minister: { name: '相象', spoken: '斜走兩步，不會被擋' },
      Guard: { name: '仕士', spoken: '斜走一步' },
      Pawn: { name: '兵卒', spoken: '前後左右走一步' },
    },
    turn: {
      line: '翻一顆，或走一顆',
      spoken: '輪到你時，翻開一顆蓋著的棋，或走一顆自己的棋',
    },
    three: {
      reach: { line: '點棋子，看怎麼走' },
      takes: {
        line: '走得到就能吃，不分大小',
        spoken: '兵先吃掉旁邊的俥，再吃掉旁邊的馬；蓋著的棋不能吃',
      },
      wins: { line: '吃光另外兩方就贏' },
      details: [
        '翻到別人的陣營，下輪再翻',
        '蓋著的棋不能吃',
        '炮包要剛好隔一顆棋才能吃',
        '馬和象不會被擋',
        '沒棋子或沒棋可走就出局',
        '60 步沒人吃子，吃最多的贏',
        '吃得一樣多就和棋',
      ],
    },
    two: {
      ranks: {
        line: '大吃小，一樣大也能吃',
        spoken: '從大到小：帥將、仕士、相象、俥車、傌馬、炮包、兵卒',
      },
      pawnAndKing: { line: '兵吃帥，帥不吃兵', spoken: '兵卒可以吃帥將' },
      cannon: { line: '炮要隔一顆才能吃', spoken: '炮包吃子要剛好隔一顆棋，什麼都能吃' },
      wins: { line: '吃光對手就贏' },
      details: [
        '第一顆翻到的顏色就是你的',
        '蓋著的棋不能吃',
        '炮包什麼都能吃',
        '對手沒棋可走，也算你贏',
        '60 步沒人吃子就和棋',
      ],
    },
  },
};
