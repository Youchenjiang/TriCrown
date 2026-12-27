<!--
Sync Impact Report:
Version change: 1.0.0 → 2.0.0 (approved by the project owner on 2026-12-28)
Why MAJOR: the 4x8 board and tests next to their source files are no longer required; each was
redefined.
Modified principles:
  - I: Android and the website come from the same code
  - II: also covers src/games/*/engine.ts, which came after the first version
  - III: 100% coverage stays for src/core/; every rule of the other games needs a test
  - IV: every game has its own board; pictures before words
Added principles: VII. Fair Play and Privacy, VIII. Releases
Added sections: Rules and Documents
Removed: the fixed 4x8 grid, tests next to their source files, UI/UX Guidelines (now in IV)
Governance: the project owner approves, in place of a Tech Lead. The ratification date was corrected
from 2025-01-27, a year before the repository began, to 2026-01-21.
Impact on code and tests: none needed
Templates requiring updates:
  ✅ .specify/templates/plan-template.md - Constitution Check
  ✅ .specify/templates/spec-template.md - nothing to change
  ⚠ .specify/templates/tasks-template.md - calls tests optional; for game rules, III says otherwise
Follow-up TODOs: the note in tasks-template.md
-->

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

**Version**: 2.0.0 | **Ratified**: 2026-01-21 | **Last Amended**: 2026-12-28
