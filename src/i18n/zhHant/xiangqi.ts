/**
 * Chinese chess for three, and the ordinary game for two
 */

const LINE = '直線走多遠都行';

export const xiangqi = {
  // What was played, together with the shared words of dark chess
  givesCheck: (what: string) => `${what}將軍`,

  // The line above the board
  rivalPiece: (side: string, piece: string, reach: 'takes' | 'moves' | 'none') =>
    `${side}的${piece}，${
      { takes: '能吃圈起來的', moves: '能走到這些點', none: '現在不能走' }[reach]
    }`,
  stopCheckFirst: '要先擋住將軍',
  isStuck: (piece: string) => `${piece}現在不能走`,
  joined: (side: string) => `${side}的棋歸你了`,
  inCheck: '你被將軍了',

  endReasons: {
    checkmate: '將死對手',
    stalemate: '對手無路可走',
    repeated: '同樣的局面出現三次',
    quiet: '太久沒吃子',
  },

  /** Of the board, for screen readers; rows and files count from 1 */
  place: (side: string, row: number, file: number) => `${side}這邊第${row}排第${file}個`,

  rules: {
    pieces: {
      general: { name: '帥將王', spoken: '在九宮裡直走一步' },
      guard: { name: '仕士', spoken: '在九宮裡斜走一步' },
      elephant: { name: '相象', spoken: '斜走兩步，不能過河' },
      chariot: { name: '俥車', spoken: LINE },
      horse: { name: '傌馬', spoken: '走日字' },
      cannon: { name: '炮包', spoken: `${LINE}，吃子要剛好隔一顆棋` },
      soldier: { name: '兵卒', spoken: '往前走一步' },
    },
    reach: { line: '點棋子，看怎麼走' },
    blocked: {
      line: '馬腳、象眼會被擋住',
      spoken: '馬直走的那一步有棋，就跳不過去；象斜走的中間有棋也一樣',
    },
    middleFile: {
      line: '中間那條線通往兩家',
      spoken: '中間那條線通往兩家，走到中央可以選一邊',
    },
    inherit: {
      line: '將死誰，誰的棋就歸你',
      spoken: '將死黑方，黑方的車和馬就變成你的',
    },
    lastOneWins: { line: '留到最後的人贏' },
    checkmateWins: { line: '將死對手就贏' },
    places: ['帥將王和仕士不出九宮', '相象不過河', '兵卒過河後能往左右走'],
    forThree: [
      '收來的兵卒照原方向走',
      '不能直接吃帥將王',
      '輪到你還擋不住將軍就出局',
      '沒棋可走也出局',
      '兩家一起將軍，棋歸下一家',
    ],
    forTwo: ['對手沒棋可走，也算你贏'],
    limits: (quietLimit: number) => [
      '帥將王不能隔空對望',
      '一直將軍，不能重複同樣局面',
      `${quietLimit} 步沒人吃子就和棋`,
      '同樣的局面出現三次也和棋',
    ],
  },
};
