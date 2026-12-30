/**
 * Reversi
 */

export const reversi = {
  stones: (count: number) => `${count} 子`,
  flips: (count: number) => `翻${count}子`,
  placed: '放一子',

  // The line above the board
  noStonesLeft: (side: string) => `${side}沒棋了，可放任何棋旁`,
  skipped: (sides: string) => `${sides}沒地方下，跳過`,
  mustTrap: '要夾住別人的棋才能下',
  canPlace: '可以下',

  /** `score` has everybody's stones, the most first */
  most: (score: number[]) => `棋子最多，${score.join('：')}`,
  level: (score: number[]) => `沒有人領先，${score.join('：')}`,

  rules: {
    trap: {
      line: '夾住一整排，全變你的',
      spoken: '黑棋下在空位，和另一顆黑棋夾住中間的棋，全部變成黑棋',
    },
    directions: {
      line: '橫、直、斜都可以夾',
      spoken: '下在角落，橫的、直的和斜的三排都翻過來',
    },
    most: { line: '下完時，棋最多的贏', spoken: '大家都不能下就結束，棋子最多的贏' },
    details: [
      '一定要夾得到才能下',
      '一次可以翻好幾排',
      '沒地方夾就跳過這一輪',
      '棋全被翻走，可放任何棋旁邊',
      '一樣多就和棋',
    ],
  },
};
