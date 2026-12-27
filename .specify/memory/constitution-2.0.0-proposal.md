# 開發守則 2.0.0 修改提案

**狀態：等專案擁有者同意。** 同意前，現行守則還是 [constitution.md](constitution.md) 的 1.0.0。

守則規定修改要寫下內容、理由和影響，並經過同意。前三項在這裡。同意後，用下面的英文全文取代 `constitution.md`，再刪掉這個檔案。

## 改了什麼，為什麼

| 項目 | 現在（1.0.0） | 提案（2.0.0） | 理由 |
|---|---|---|---|
| 棋盤 | 一定是 4x8 | 每種棋用自己的棋盤，要能配合螢幕大小 | 現在六種棋裡，只有經典暗棋是這個大小 |
| 測試放哪裡 | 跟程式放在一起 | 放在 `tests/` | 從一開始就都放在 `tests/` |
| 測試範圍 | 遊戲核心 100% | `src/core/` 維持 100%；其他五種棋每一條規則都要有測試，還要跑完整局 | 100% 的檢查現在只算 `src/core/`，沒有算到後來加的五種棋 |
| 什麼時候跑測試 | 每次提交前 | 提交前跑有關的，公開前全部都要過 | 現在打包和更新網頁時會自動跑全部 |
| 純規則程式 | 只提到遊戲核心 | 加上每種棋的 `engine.ts` | 後來的棋不在核心資料夾裡 |
| 畫面文字 | 沒寫 | 圖和棋子優先，文字越少越好 | 專案擁有者在 2026-12-26 要求的，現在的畫面已經照這樣做 |
| 公平和隱私 | 沒寫 | 藏起來的棋不傳給別人的手機，電腦不偷看（作弊模式除外），加伺服器要先同意 | 把現在的做法寫下來 |
| 公開版本 | 沒寫 | 每次公開 APK 或更新網頁都要專案擁有者同意 | 把現在的做法寫下來 |
| 誰同意修改 | Tech Lead | 專案擁有者 | 這個專案沒有另外的 Tech Lead |
| 訂立日期 | 2025-01-27 | 2026-01-21 | 這個專案 2026-01-21 才建立，原本的日期應該是寫錯了 |

版本跳到 2.0.0，是因為棋盤和測試位置這兩條改成跟原本相反的要求。

## 影響

- **程式和測試：** 不用為了這次修改動程式。各棋的規則都有測試，但沒有逐條比對測試有沒有漏掉哪一條。
- **範本：** `.specify/templates/plan-template.md` 的檢查項目還寫著 4x8，同意後一起改。
- **舊規格：** 001 和 002 當紀錄留著，不改。

## 2.0.0 全文

守則原本就是英文，所以全文維持英文。

---

# TriCrown Constitution

## Core Principles

### I. React Native with Expo Framework

The project MUST use React Native with the Expo Managed Workflow, and strict TypeScript throughout.
Android and the website MUST be built from the same code. Code for one platform only MUST stay in
files of its own, such as `*.web.ts`.

### II. Clean Architecture Separation

The rules of every game MUST be separated from React UI components. `src/core/` and every
`src/games/*/engine.ts` MUST be pure TypeScript with zero UI dependencies: from a position and an
action they make a new position and leave the old one as it was. A new game MUST plug in through
`src/games/types.ts`.

### III. Comprehensive Testing (NON-NEGOTIABLE)

- `src/core/` MUST keep 100% unit test coverage.
- Every rule of every other game MUST be verified by an automated test, and whole games MUST be
  played through by the computers.
- Nothing is published while any test fails.

Wrong rules spoil a strategy game, so they are what is tested first.

### IV. Minimalist Traditional Chinese Aesthetic

The UI MUST be minimalist with a traditional Chinese feel: wooden textures or simple, muted colors.
Each game has the board its rules ask for, and every board MUST fit the screen it is on. Pictures,
pieces and marks come first. Words appear only where a player would otherwise be stuck, and as few
as possible.

### V. Language Standards

Code comments and git commit messages MUST be written in English. All text players see MUST be in
Traditional Chinese (繁體中文).

### VI. State Management with Zustand

Game state MUST be managed using Zustand.

### VII. Fair Play and Privacy

- What a player hides MUST NOT be sent to another player's phone before the game has ended.
- Computers MUST NOT look at hidden pieces, except where cheat mode says so.
- Games run on the players' own devices. Adding a server or sending data elsewhere MUST be approved
  by the project owner first.

### VIII. Releases

- The version number MUST be raised with `scripts/raise-version.js`, with what is new for players in
  `CHANGELOG.md`.
- Every public release of the Android file and every update of the website MUST be approved by the
  project owner.

## Development Standards

### Code Quality

- TypeScript strict mode MUST be enabled, and ESLint MUST pass
- Code reviews MUST verify architecture separation compliance
- UI components MUST NOT contain game rules

### Testing Requirements

- Tests live in `tests/`: `unit`, `games`, `integration`, `lan` and `native`
- User interactions are covered by integration tests, and play between phones by `tests/lan`
- Tests related to a change MUST run before it is pushed
- All tests MUST pass before an Android file or the website is published

### Rules and Documents

- `docs/RULES.md` holds the full rules of every game. A change to a rule MUST change the code, its
  tests, the cards in the app and that document together

## Governance

This constitution supersedes all other development practices and guidelines. Amendments require:
- Documentation of the proposed change
- Justification for the modification
- Impact assessment on existing code and tests
- Approval from the project owner

Versions follow semantic versioning: MAJOR when a principle is removed or redefined, MINOR when one
is added or widened, PATCH for wording.

All pull requests and code reviews MUST verify compliance with these principles. Any violation MUST
be addressed before merge. Complexity additions MUST be justified against simpler alternatives.

**Version**: 2.0.0 | **Ratified**: 2026-01-21 | **Last Amended**: (day of approval)
