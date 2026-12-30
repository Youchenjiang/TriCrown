/**
 * What people and AIs that write programs for the app get to read: the rules and the data of every
 * game in words, what a program did wrong, and programs to begin with. The words in Latin letters,
 * such as turn.moves or King, are names in the data and stay as they are in every language.
 */

const bullets = (lines: string[]) => lines.map(line => `- ${line}`).join('\n');
const list = (count: number) => Array.from({ length: count }, (_, i) => i).join('、');

/** The army's letters with their names and how many there are */
type Kinds = { letter: string; name: string; count: number }[];

export const programs = {
  // Moves, in words
  goes: (piece: string, from: string, to: string) => `${piece} ${from} 到 ${to}`,
  takes: (move: string, piece: string) => `${move}，吃${piece}`,
  /** Whose side a drawing shows */
  you: '你',
  player: (player: number) => `玩家 ${player}`,
  isOut: '，已出局',

  // What a program did wrong
  noSuchMove: (id: number, last: number) => `沒有第 ${id} 個走法，這一步只有 0 到 ${last}`,
  noAnswer: '沒有回答要走哪一步，請回傳 moves 裡的一個走法',
  unreadableAnswer: '看不懂這個回答，請回傳 moves 裡的一個走法',
  notAllowed: (move: string) => `不能這樣走：${move}`,
  tooLong: (seconds: number) => `想太久，超過 ${seconds} 秒`,
  cannotLoad: '程式讀不進來',
  noPlay: '找不到 play 函式',
  gameOver: '這一局已經結束',
  notYourTurn: '還沒輪到你',
  tooManySteps: (steps: number) => `走了 ${steps} 步還沒分出勝負`,
  // Trying a move out
  overAlready: '這一局已經結束，不能再試走',
  cannotTryFlip: '蓋著的棋翻開前不知道是什麼，不能先試走',
  cannotTrySetup: '大家都擺好前，不能先試走',
  cannotLookAhead: (game: string) => `${game}看不到別人的棋，不能先試走`,

  /** For a person to hand to any AI */
  guide: {
    more: (count: number) => `…共 ${count} 個`,
    order: (players: number) => `輪流的順序是 ${list(players)} 號，再回到 0 號。`,
    neverSkip: '輪到你時一定有得走，不必自己跳過。',
    /** `rules` is a list already, `example` a turn as JSON */
    text: (parts: {
      game: string;
      players: number;
      rules: string;
      fields: string[];
      canLookAhead: boolean;
      seconds: number;
      example: string;
    }) => `請用 JavaScript 寫一個會下「${parts.game}」的程式，${parts.players} 個人玩，另外${
      parts.players === 3 ? '兩個' : '一個'
    }對手是遊戲裡的電腦，各打各的。目標是贏越多局越好，和棋不算贏。

只要給我一段程式碼，裡面有一個函式 play(turn)。輪到我時它會被呼叫，回傳 turn.moves 裡的一個走法（或它的編號 id）。

## 規則
${parts.rules}

## turn 裡有什麼
${bullets([
  'you：我是幾號玩家，從 0 開始。players：幾個人玩。step：到現在總共走了幾步。',
  'cells：每一格上的棋，空格是 null，有棋是 { owner, color, kind }；owner 是幾號玩家的，color 是 red、green 或 black。',
  'moves：這一步所有能走的走法，每個都有 id 和 text（文字說明）。',
  'last：從我上一步之後，別人做了什麼。',
  'sides：每個玩家的 color、isOut（出局了沒）、score、pieces。',
  'countdown：倒數到 0 就結算（比分數或和棋，看規則），null 表示沒有這條規則。',
  'map：棋盤的樣子，map.cells[i] 說明第 i 格，整局不變。',
  ...parts.fields,
])}

## 先試走
${
  parts.canLookAhead
    ? bullets([
        'turn.after(move) 會回傳走了這一步之後的 turn，輪到下一家：you 是下一家的號碼，moves 是他能走的，還可以再接著 after。',
        '結束時 result 是 { winner, reason }，winner 是贏家的號碼，和棋是 null；還沒結束時 result 是 null。',
        '它不會改到真正的棋局。蓋著的棋不能試翻，開局的擺法也不能試，對 flip 和 layout 的走法用 after 會出錯。',
      ])
    : '- 這種棋看不到別人的棋，所以沒有試走的功能。'
}

## 限制
${bullets([
  `每一步最多想 ${parts.seconds} 秒，超過就輸掉那一局。建議用 Date.now() 自己算時間，0.05 秒內回答，因為要連打幾百局。`,
  '走了不能走的步、或程式出錯，也輸掉那一局。',
  '不能上網、不能用網頁的東西（document、window、localStorage），不能 import 套件。',
  '在函式外面宣告的變數整局都會留著，下一局從頭開始。',
])}

## turn 的例子
（清單太長，只列前幾個）
${parts.example}

## 最短的程式
function play(turn) {
  return turn.moves[0];
}
`,
    /** What is added when a program is to be mended */
    program: '## 現在的程式',
    mistake: '## 出錯了',
    turn: '當時的 turn：',
    mend: '請修好，給我完整的程式碼。',
  },

  darkChess: {
    flips: (cell: string) => `翻 ${cell}`,
    turnedOut: (move: string, piece: string) => `${move}，是${piece}`,
    endReasons: {
      'capture-all': '吃光對手',
      elimination: '另外兩方都出局',
      stalemate: '對手沒棋可走',
      'most-captures': '太久沒吃子，吃最多的贏',
      draw: '太久沒吃子',
    },
    threeRules: [
      '三方各有顏色，棋一開始全部蓋著。還沒有顏色的人翻到沒人拿的顏色，那個顏色就是他的；翻到別人的，下輪再翻。',
      '已經有顏色的人翻到沒人拿的顏色，那個顏色還是沒人拿。只剩一人沒顏色時，剩下的顏色就是他的。',
      '輪到你時做一件事：翻一顆蓋著的棋、走一步、或吃一顆翻開的敵棋。蓋著的棋不能走也不能被吃。',
      '走得到就能吃，不分大小。',
      '帥將俥車（King、Rook）直線走，不限距離，不能越過棋子。',
      '炮包（Cannon）直線走，不限距離；吃子時中間要剛好隔一顆棋（蓋著的也算）。',
      '傌馬（Horse）走日字，相象（Minister）斜走兩格，都不會被擋。',
      '仕士（Guard）斜走一格。兵卒（Pawn）前後左右走一格。',
      '綠 12 顆：帥、將、兵 5、卒 5。紅 10 顆：仕相俥傌炮各 2。黑 10 顆：士象車馬包各 2。',
      '棋被吃光、或輪到時沒有任何事能做，就出局；留在場上的棋還是可以被吃。最後留下的贏。',
      '連續 60 步沒人吃子就結束（翻棋和走棋都算一步）：還在場上的人裡，吃最多的贏，一樣多和棋。countdown 是還剩幾步。',
    ],
    twoRules: [
      '紅黑兩方，棋一開始全部蓋著。第一個翻到的顏色就是翻的人的。',
      '輪到你時做一件事：翻一顆蓋著的棋、走一步、或吃一顆翻開的敵棋。蓋著的棋不能走也不能被吃。',
      '每顆棋都是前後左右走一格。',
      '大吃小，一樣大也能吃：帥將 King > 仕士 Guard > 相象 Minister > 俥車 Rook > 傌馬 Horse > 炮包 Cannon > 兵卒 Pawn。',
      '例外：兵卒能吃帥將，帥將不能吃兵卒。',
      '炮包吃子不看大小，但要在同一直線上，中間剛好隔一顆棋（蓋著的也算）。',
      '每方 16 顆：帥 1、仕相俥傌炮各 2、兵 5。',
      '吃光對手，或對手沒棋可走就贏。',
    ],
    /** Phones with the app of before this rule play without it */
    quietRule: '連續 60 步沒人吃子就和棋（翻棋和走棋都算一步）。countdown 是還剩幾步。',
    fields: (rows: number, cols: number) => [
      `棋盤 ${rows} 列 ${cols} 欄，格子從左上角一排一排編號：編號 = 列 * ${cols} + 欄。`,
      'map.cells[i] 有 x（欄）、y（列）、near（上下左右的格子）。',
      'kind 是 King、Guard、Minister、Rook、Horse、Cannon、Pawn；蓋著的棋 kind 是 ?，owner 和 color 是 null。',
      '翻開了但那個顏色還沒人拿時，owner 是 null，color 有值。',
      '走法有兩種：flip（翻哪一格），或 from 和 to；吃子時 takes 是被吃的棋。',
      'unseen 列出還蓋著的是哪些棋、各幾顆，但沒人知道在哪一格。',
      'sides[i].score 是吃了幾顆，pieces 是還剩幾顆（含蓋著的）。還沒翻到顏色時 color 是 null。',
    ],
  },

  xiangqi: {
    inherits: (side: number, heir: number) => `${side} 號的棋歸 ${heir} 號`,
    ground: (whose: string, color: string, state: string, side: number) =>
      `${whose}的地盤（${color}${state}），格名開頭是 ${side}，第 5 排在河邊`,
    fields: (points: number, files: number) => [
      `每方一塊地盤，${points} 格：編號 = 玩家 * ${points} + 排 * ${files} + 路。排 0 是自己的底線，排 4 在河邊；路 0 到 8 是從那一方的左邊數起。`,
      'map.cells[i] 有 near（一步遠的格子）、lines（從這格出發的每條直線，由近到遠）、side、row、file、isPalace（九宮）。',
      'kind 是 General 帥將、Guard 士、Elephant 象、Horse 馬、Chariot 車、Cannon 炮、Soldier 兵；home 是它原本屬於哪一方，兵用它決定往哪邊走。',
      '走法有 from、to；吃子時 takes 是被吃的棋。moves 只列出不會讓自己被將軍的走法。',
      'sides[i].score 是還剩幾顆棋，不會用來算輸贏。',
    ],
    rules: (players: number, quietLimit: number) => [
      ...(players === 3
        ? [
            '紅、黑、綠三方，各有一塊地盤，中間是河。左邊四路過河通到左邊鄰居，右邊四路通到右邊鄰居，中間那一路兩邊都通。',
            '輪到你時，被將死或沒有合法的走法就出局。將不會真的被吃掉；出局的人剩下的棋，全部歸將死他的那一方。最後留下的贏。',
          ]
        : ['就是一般象棋。輪到你時，被將死或沒有合法的走法就輸。']),
      '車直線走不限距離。炮走法跟車一樣，吃子時中間要剛好隔一顆棋。馬走日字，會被拐馬腳。',
      '象走田字，會被塞象眼，不能過河。士斜走一格、將直走一格，都不能出九宮。',
      '兵沒過河只能往前一格；過河後可以往前或往左右一格，不能後退。',
      '兩個將不能在同一直線上直接對看。',
      `連續 ${quietLimit} 步沒人吃子，或同樣的局面出現第三次，就和棋。`,
    ],
  },

  armyChess: {
    setup: (layout: string) => `擺成 ${layout}`,
    ready: '擺好了',
    attacks: (move: string, piece: string) => `${move}，打${piece}`,
    left: { attacker: '攻方留下', defender: '守方留下', none: '同歸於盡' },
    ground: (whose: string, color: string, state: string, side: number) =>
      `${whose}（${color}${state}），第 1 排在前線，格名開頭是 ${side}`,
    centre: (crossings: string) => `中間三個路口 ${crossings}`,
    fields: (n: { ground: number; cols: number; centre: number }) => [
      `每方 ${n.ground} 格，編號 = 玩家 * ${n.ground} + 排 * ${n.cols} + 欄，排 0 在前線。三個人玩時，${n.centre} 到 ${n.centre + 2} 是中間的路口。`,
      'map.cells[i] 有 near（走一步能到的格子）、rails（鐵路的每個方向，由近到遠）、isCamp、isBase。',
      'kind 是棋子代號，別人的棋是 ?；home 是它一開始擺的格子，整局不變，可以用來記住它。',
      '走法有 from、to；打人時 takes 是被打的棋。開局的走法是 layout。',
      'attacks 是每一次交戰：attacker、defender（用 home 認棋）和 left（attacker、defender 或 none，誰留下）。',
      'sides[i].score 是吃了幾顆，pieces 是還剩幾顆。',
    ],
    rules: (players: number, kinds: Kinds, quietLimit: number) => [
      players === 3
        ? '三方各 25 顆棋，你看不到別人的棋是什麼（kind 是 ?）。奪下別人的軍旗，那一方就出局，最後留下的贏。'
        : '兩方各 25 顆棋，你看不到對手的棋是什麼（kind 是 ?）。奪下對手的軍旗就贏。',
      `代號從大到小：${kinds.map(({ letter, name, count }) => `${letter}=${name}x${count}`).join('、')}。`,
      '1 到 9 是大吃小，一樣大就同歸於盡。B 炸彈碰到誰都同歸於盡。M 地雷和 F 軍旗不會動。',
      '只有 9 工兵能挖掉地雷，別的棋撞上地雷就沒了（炸彈會同歸於盡）。',
      '每一步走一顆：走 near 的一格，或沿著鐵路 rails 直走不限步，不能越過棋子。工兵在鐵路上可以轉彎。',
      '行營 isCamp：在裡面的棋不能被打。大本營 isBase：進去就不能再走，那一方出局後才能進出。',
      '打完只看得到誰留下，看不到是什麼棋。attacks 記著每一次交戰，用棋子一開始擺的格子 home 來認。',
      '司令陣亡後，那一方的軍旗會亮出來。',
      '開局先擺棋：從 moves 選一種，或回答 {"layout":"25 個代號"} 自己擺，順序見 map.sides[你].layout。',
      '擺棋限制：軍旗在大本營，地雷在最後兩排，炸彈不能在第一排。',
      `連續 ${quietLimit} 步沒人交戰就結束，吃最多的贏，一樣多和棋。沒有棋能走也出局。`,
    ],
  },

  checkers: {
    board: (size: string, pieces: number) => `${size} ${pieces} 顆`,
    goes: (from: string, to: string, nearer: number) =>
      `${from} 到 ${to}，${
        nearer > 0 ? `前進 ${nearer}` : nearer < 0 ? `後退 ${-nearer}` : '橫移'
      }`,
    legend: '（每排從左邊數起，◎ 是你還空著的目標）',
    fields: (holes: number) => [
      `棋盤是六角星，${holes} 格，編號 0 到 ${holes - 1}，從最上面一排往下、每排從左到右。kind 都是 Marble。`,
      '棋盤有四種大小，格數和顆數不同，要照 map 算，不要寫死。',
      'map.cells[i] 有 near（旁邊的格子）和 cube（[x, y, z]）；兩格的距離是三個數字的差裡最大的那個。',
      'map.sides[你] 有 home（出發的格子）、goal（目標的格子）、goalTip（目標最尖端那格）。',
      '走法有 from、to，和 nearer：離目標尖端近了幾步，負數是變遠。',
      'sides[i].score 是到家顆數乘 1000，再扣掉所有棋離目標尖端的總步數。',
    ],
    rules: (n: { pieces: number; moves: number }, canBeBlocked: boolean) => [
      `每人 ${n.pieces} 顆，先全部走到對面的角就贏。目標的格子在 map.sides[你].goal。`,
      '每次走一顆：走到旁邊的空格，或跳過旁邊的一顆棋（誰的都可以）落在正後方的空格。',
      '跳完還能跳就可以一直跳，一次走完；moves 已經把所有能停的地方列出來。沒有吃子。',
      '到了目標的棋不能再出來。別人的角可以跳過，不能停。',
      ...(canBeBlocked ? ['對手賴著不走時，目標填滿、你的棋過半也算到家。'] : []),
      `每人 ${n.moves} 步還沒分出勝負，比到家的棋，再比誰離得近。`,
    ],
  },

  reversi: {
    places: (cell: string, turns: number) => `下 ${cell}，翻 ${turns} 子`,
    fields: [
      '格子從左上角一排一排編號：編號 = 列 * 邊長 + 欄，邊長是 9（三人）或 8（兩人）。kind 都是 Stone。',
      'map.cells[i] 有 x（欄）、y（列）、near（周圍八格）。',
      '走法是 place（下在哪一格）和 turns（翻幾子）。',
      'sides[i].score 是現在的棋子數。',
    ],
    rules: (players: number) => [
      `${players === 3 ? '黑、綠、紅輪流下，棋盤 9x9' : '黑、綠輪流下，棋盤 8x8'}。`,
      '放一顆自己的棋，要和自己的另一顆棋夾住中間一整排別人的棋，橫、直、斜都可以，一次能夾好幾排。',
      '被夾住的全部變成你的顏色，夾住的一排可以混著不同人的棋。',
      '沒有地方能夾就跳過這一輪。自己的棋全被翻走時，可以放在任何棋的旁邊。',
      '大家都不能下就結束，棋最多的贏，一樣多和棋。',
    ],
  },

  tanQi: {
    setup: (layout: string) => `排成 ${layout}`,
    ready: '排好了',
    towards: (x: number, y: number) => `往 (${x}, ${y})`,
    aimedAt: (owner: number, piece: string) => `彈向 ${owner} 號的${piece}`,
    shoots: (piece: string, way: string, strength: number, knocks: number, falls: number) =>
      [
        `${piece} ${way}`,
        `力道 ${strength}%`,
        ...(knocks > 0 ? [`撞出 ${knocks} 顆`] : []),
        ...(falls > 0 ? [`自己掉 ${falls} 顆`] : []),
      ].join('，'),
    preparing: '還在排兵，看不到別人帶什麼',
    where: (piece: string, x: number, y: number, away: number) =>
      `${piece} 在 (${x}, ${y})，離中心 ${away}`,
    allGone: '全部掉下去了',
    side: (whose: string, color: string) => `${whose}（${color}）`,
    arena: (radius: number, isFenced: boolean) =>
      `圓場半徑 ${radius}${isFenced ? '，現在有圍欄，不會掉下去' : ''}。括號前的數字是棋子編號`,
    fields: (leastPull: number, fullPull: number) => [
      '這種棋沒有格子，cells 是空的，棋子的位置在 pieces。pieces[i] 是第 i 顆棋 { owner, color, kind, x, y }，掉下去就是 null。0 到 4 是 0 號玩家的，5 到 9 是 1 號的，依此類推。',
      '圓場的中心是 (0, 0)，y 往下是正的。arena.radius 是現在的半徑，離中心比它遠就掉下去。arena.isFenced 是 true 時有圍欄，這一彈不會掉。',
      'kind 是 General 將、Rider 騎、Elephant 象、Catapult 車、Soldier 卒。map.units 有每一種的 radius（大小）、mass（重量）、speed（全力時的速度）；車是 flight（全力時飛多遠）。',
      `走法是 piece（彈哪一顆）、dx、dy（往哪個方向飛，越長越用力）。dx、dy 要整數，長度 ${leastPull} 到 ${fullPull}。`,
      'moves 只列出瞄準別人的幾種彈法，at 是瞄準哪一顆，knocks 和 falls 是會撞出別人幾顆、自己掉幾顆。',
      '也可以自己算方向，直接回傳 { piece, dx, dy }，用 turn.after 試得到結果。',
      'sides[i].score 和 pieces 都是還剩幾顆。countdown 是還剩幾輪。',
    ],
    rules: (
      players: number,
      n: { pieces: number; fenced: number; smallerFrom: number; rounds: number }
    ) => [
      `每人 ${n.pieces} 顆棋，輪流彈一顆，把別人的棋撞出圓場。只剩自己的棋在場上就贏。`,
      '將：撞出別人，而且自己還在場上，就能再彈一次。騎：最快。象：又大又重，推不太動。卒：個子小。',
      '車不滑，是飛過去，落地時把附近的棋都往外推，自己人也會被推。',
      `前 ${n.fenced} 彈有圍欄，誰都不會掉下去。`,
      `第 ${n.smallerFrom} 輪開始圓場每輪變小。${n.rounds} 輪下完，剩最多棋的贏，一樣多和棋。`,
      '自己的棋全部掉下去就出局。',
      '開局先排兵：從 moves 選一種，或回答 {"layout":"1E 3S 4R 5C 9G"} 自己排：五組「圓圈編號 0 到 11」加「兵種第一個字母」，同一種最多兩顆。',
      `map.sides[你].circles 是 12 個圓圈的位置。${players === 3 ? '三個人' : '兩個人'}都排好才看得到別人帶什麼。`,
    ],
  },

  /** Programs to begin with. Only what follows // may be translated. */
  examples: {
    random: {
      name: '隨便走',
      code: `// 從能走的裡面隨便挑一步
function play(turn) {
  const n = Math.floor(Math.random() * turn.moves.length);
  return turn.moves[n];
}
`,
    },
    greedy: {
      name: '愛吃子',
      code: `// 每個走法打個分數，挑最高分
function play(turn) {
  const score = move =>
    (move.takes ? 10 : 0) +   // 能吃就吃
    (move.turns || 0) +       // 黑白棋：翻越多越好
    (move.nearer || 0) +      // 跳棋：離目標越近越好
    (move.knocks || 0) * 10 - // 彈棋：撞出別人好，自己掉下去不好
    (move.falls || 0) * 10 +
    Math.random();            // 一樣好就隨便挑
  return turn.moves.reduce((a, b) => (score(b) > score(a) ? b : a));
}
`,
    },
    ahead: {
      name: '多想一步',
      code: `// 先試走，看下一家最多能讓我虧多少
const WORTH = { King: 9, Rook: 9, Cannon: 7, Horse: 6, Minister: 4, Guard: 4, Pawn: 3 };
const worth = piece => (piece ? WORTH[piece.kind] || 5 : 0);

function gain(move) {
  const pushed = (move.knocks || 0) - (move.falls || 0);
  return worth(move.takes) + (move.turns || 0) + (move.nearer || 0) + pushed * 10;
}

function play(turn) {
  let best = turn.moves[0];
  let bestScore = -Infinity;
  for (const move of turn.moves) {
    let score = gain(move) + Math.random();
    // 軍棋看不到別人的棋，翻棋和開局的擺法也不能先試，其他都可以
    const isHidden = move.flip !== undefined || move.layout !== undefined;
    if (turn.game !== 'three-luzhanqi' && !isHidden) {
      const next = turn.after(move);
      if (next.result) score += next.result.winner === turn.you ? 1000 : -1000;
      const danger = next.moves.map(m =>
        m.takes && m.takes.owner === turn.you ? worth(m.takes) : (m.turns || 0) / 2
      );
      score -= Math.max(0, ...danger);
    }
    if (score > bestScore) [best, bestScore] = [move, score];
  }
  return best;
}
`,
    },
  },
};
