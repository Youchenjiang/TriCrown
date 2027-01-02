/**
 * Chinese checkers
 */

/** Numbers of pieces, in words */
const COUNTS: Record<number, string> = { 6: '六', 10: '十' };
const inWords = (count: number) => COUNTS[count] ?? ` ${count} `;

export const checkers = {
  sizes: { small: '小', six: '小', standard: '標準', large: '大' },
  pieces: (count: number) => `${count} 顆`,

  isHome: (count: number) => `到家 ${count}`,
  oneHome: '一顆到家',
  step: '走一步',
  jump: '跳一下',
  jumps: (count: number) => `連跳 ${count}`,

  // The line above the board
  cannotMove: '這顆現在不能走',
  notYours: '這是別人的棋',
  onlyInCorner: '到家了，只能在角裡動',
  pressDot: '點黃點走過去',
  countSoon: (left: number) => `再 ${left} 步就比誰走得遠`,
  goToCorner: '走到對面同色的角',

  endReasons: {
    home: '全部到家',
    counted: '步數用完，走得最遠的贏',
    level: '步數用完，沒有人領先',
  },

  /** Of the board, for screen readers */
  goalOf: (side: string) => `${side}終點`,

  rules: {
    step: { line: '走到旁邊的空洞', spoken: '一次走一顆，走到旁邊的空洞' },
    jump: {
      line: '隔一顆棋跳，能一直跳',
      spoken: '隔壁有棋，後面是空的，就能跳過去；跳完還能跳就可以繼續',
    },
    home: (count: number) => ({
      line: `${inWords(count)}顆先全到對面就贏`,
      spoken: `${inWords(count)}顆棋先全部走到對面的角就贏`,
    }),
    details: (movesPerPlayer: number, canBeBlocked: boolean) => [
      '誰的棋都能跳過，不會被吃',
      '對面的角圈著你的顏色',
      '到家的棋不能再出來',
      '別人的角可以跳過，不能停',
      ...(canBeBlocked ? ['對手不肯走：角填滿，你過半也算'] : []),
      `每人 ${movesPerPlayer} 步後比到家棋數`,
      '一樣多就比誰離得近',
      '誰先走用抽的',
    ],
  },
};
