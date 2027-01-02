/**
 * 彈棋, in which pieces are flicked off the sand
 */

export const tanQi = {
  /** In the order of the kinds in src/games/tan-qi/units.ts; `word` is one short word */
  units: [
    { word: '將', skill: '撞出別人，再彈一次' },
    { word: '騎', skill: '衝得最快最遠' },
    { word: '象', skill: '又大又重，推不太動' },
    { word: '車', skill: '飛過去，落地震開大家' },
    { word: '卒', skill: '個子小，不容易被撞到' },
  ],
  unit: (word: string, skill: string) => `${word}：${skill}`,

  /** What a computer is like, in three characters */
  personalities: {
    bold: '愛進攻',
    central: '躲中間',
    steady: '穩重派',
    distant: '愛飛車',
    patient: '撿便宜',
  },

  // Lining up
  waitForOthers: '等別人排好',
  pressPiece: '點棋子，換兵種或換位置',
  pressToChange: (word: string) => `點要換成${word}的棋子`,
  mostOf: (word: string, most: number) => `${word}最多帶 ${most} 顆`,
  brings: (count: number) => `帶了 ${count} 顆`,
  nextTeam: '換一組',
  begin: '開戰',
  ready: '排好了',

  // What was played
  knockedOff: (count: number) => `撞出${count}顆`,
  fellOff: '自己掉了',
  hit: (word: string) => `${word}撞一下`,
  missed: (word: string) => `${word}沒撞到`,

  // The line above the board, and on it
  pullBack: '往後拉，再放開',
  holdAndPull: '按住棋子往後拉',
  round: (round: number) => `第 ${round} 輪`,

  endReasons: {
    together: '最後一起掉下去',
    lastOne: '別人的棋子都掉下去了',
    counted: (rounds: number) => `${rounds} 輪下完，剩最多棋子的贏`,
    level: (rounds: number) => `${rounds} 輪下完，沒有人領先`,
  },

  rules: {
    pull: { line: '往後拉，放開就彈出去', spoken: '手指按住紅棋往後拉，放開後往前衝' },
    knock: { line: '撞出沙場就沒了', spoken: '紅象把黑卒撞出沙場' },
    kinds: { line: '開局從五種裡選五顆' },
    lastOne: { line: '最後還有棋子就贏', spoken: '別人的棋子都掉下去，只剩紅棋' },
    details: (n: { mostOfAKind: number; fenced: number; smallerFrom: number; rounds: number }) => [
      `同一種最多 ${n.mostOfAKind} 顆，站到圈圈裡`,
      '大家都排好才看得到別人的',
      '拉得越遠，彈得越用力',
      `前 ${n.fenced} 次出手有圍欄，不會掉`,
      '自己的棋子掉下去也算',
      '將自己也掉下去就不能再彈',
      `第 ${n.smallerFrom} 輪起，沙場越來越小`,
      `${n.rounds} 輪後，剩最多棋子的贏`,
      '誰先彈用抽的',
    ],
  },
};
