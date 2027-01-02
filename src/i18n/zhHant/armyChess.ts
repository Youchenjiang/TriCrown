/**
 * Army chess, with hidden pieces
 */

/** By the letter each kind goes by in the rules */
const KINDS: Record<string, string> = {
  '1': '司令',
  '2': '軍長',
  '3': '師長',
  '4': '旅長',
  '5': '團長',
  '6': '營長',
  '7': '連長',
  '8': '排長',
  '9': '工兵',
  B: '炸彈',
  M: '地雷',
  F: '軍旗',
};

export const armyChess = {
  kinds: KINDS,

  // Setting up
  swapTwo: '點兩顆棋可以交換',
  nextSetup: '換一種',
  begin: '開戰',
  ready: '擺好了',
  mineBehind: '地雷只能放後兩排',
  flagInBase: '軍旗只能放大本營',
  bombNotInFront: '炸彈不能放最前排',

  // What was played; it never names a piece
  toCamp: '進行營',
  toBase: '進大本營',
  moved: '走棋',
  tookFlag: '奪下軍旗',
  clashed: '交戰',
  clashes: { attacker: '吃掉一顆', defender: '撞輸了', none: '同歸於盡' },

  // The line above the board
  cannotMove: (kind: string) => `${kind}不能走`,
  stuckInBase: '在大本營裡不能走',
  /** What the own clashes tell about a piece: it is above `beaten`, or won so many times */
  rival: (hasMoved: boolean, beaten: string | null, wins: number) =>
    [
      hasMoved ? '動過' : '沒動過',
      ...(beaten !== null
        ? [`比${beaten}大${hasMoved ? '' : '，或地雷'}`]
        : wins > 0
          ? [`贏過 ${wins} 次`]
          : []),
    ].join('，'),

  endReasons: {
    lastOne: '其他軍隊都倒了',
    flag: '奪下對手的軍旗',
    stuck: '對手沒有棋能走',
    counted: '太久沒交戰，吃最多的贏',
    level: '太久沒交戰，沒有人領先',
  },

  /** Of the board, for screen readers */
  place: {
    camp: '行營',
    base: '大本營',
    crossing: '路口',
    station: '兵站',
    /** `side` is empty for a crossing in the middle */
    numbered: (side: string, ground: string, number: number) => `${side}${ground} ${number}`,
    empty: '空的',
    canGo: '走得到',
    canAttack: '可以攻擊',
    piece: (side: string, kind: string) => `${side}${kind}`,
    hidden: (side: string) => `${side}的棋`,
  },
  /** Written on the board where nobody can pass */
  mountains: '山界',

  rules: {
    ranks: {
      line: '大吃小，一樣大都消失',
      spoken: '從大到小：司令、軍長、師長、旅長、團長、營長、連長、排長、工兵',
    },
    special: {
      line: '工兵挖雷，炸彈換一顆',
      spoken: '只有工兵能挖地雷；炸彈碰到誰，兩顆都消失',
    },
    places: {
      line: '三種特別的地方',
      camp: '行營：吃不到',
      base: '大本營：不能走',
      railway: '鐵路：不限步',
    },
    flagForTwo: { line: '奪走軍旗就贏了', spoken: '走到對手的軍旗上，就奪走它' },
    flagForThree: { line: '奪走軍旗，那一方就出局', spoken: '走到對手的軍旗上，就奪走它' },
    details: (quietLimit: number, isForTwo: boolean) => [
      ...(isForTwo ? ['沒有棋能走，就輸了'] : ['最後留下的一方贏', '沒有棋能走，也出局']),
      `${quietLimit} 步沒人交戰，吃最多的贏`,
      '吃得一樣多就和棋',
      '交戰後只看得到誰留下',
      '點對手的棋，看你知道多少',
      '司令陣亡，軍旗會亮出來',
      ...(isForTwo ? [] : ['出局那方的大本營可以進出']),
      '細線一次走一步',
      '鐵路上不能越過棋子',
      ...(isForTwo ? ['左中右三條鐵路通到對面', '山界過不去'] : ['左右兩條鐵路直通隔壁']),
      '工兵在鐵路上可以轉彎',
    ],
  },
};
