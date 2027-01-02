# Changelog

## Unreleased

Moved to Expo 54 and React Native 0.81, which Google Play needs for Android 16. The app now needs
Android 7 or newer. The settings have a privacy policy.

## 1.9.7 - 2027-01-02

- 彈棋的困難和大師電腦變成老虎、狐狸、鱷魚、烏龜
- 動物隨機抽，同一桌不換，每一局會換打法
- 彈棋的五種打法差別更大，強度更平均
- 彈棋的大師變強了

## 1.9.6 - 2026-12-31

- Android 安裝檔從 67 MB 變成 15 MB
- 裝到手機後佔的空間也變少

## 1.9.5 - 2026-12-30

- 只有手機熱點也能一起玩，開熱點的那支也能開房間和加入

## 1.9.4 - 2026-12-30

- 網頁版的自訂電腦修好了，對打不會停住，也能選「大師」

## 1.9.3 - 2026-12-30

- 六種棋都有「大師」電腦了，回顧時能看它會怎麼下
- 彈棋的「穩重派」電腦變強，會用象守住中間、推開別人
- 彈棋電腦的個性「丟石頭」改叫「愛飛車」，打法一樣

## 1.9.2 - 2026-12-29

- 網頁版的彈棋也能把手機橫過來玩，不會再被「把手機轉直」蓋住

## 1.9.1 - 2026-12-29

- 彈棋多了「大師」電腦，回顧時能看它會怎麼彈
- 彈棋的困難電腦變強，和大師一樣各有五種個性
- 彈棋的卒變小，多支手機一起玩要更新到同一版
- 電腦網頁上的標題更清楚

## 1.10.0 - 2026-12-29

- 只上過網頁，內容和 1.9.1 一樣

## 1.8.1 - 2026-12-29

- 網頁版的自訂電腦能分開調，也能各貼各的程式

## 1.9.0 - 2026-12-29

- 可以跟自訂電腦下，每個位子坐誰自己選
- 自訂電腦先選簡單、普通或困難，再調個性
- 電腦對打時看得到誰贏，每一局都能點開來看
- 要打幾局自己填

## 1.8.0 - 2026-12-28

- 網頁版首頁多了「自訂電腦」，拉滑桿或貼程式都行

## 1.7.3 - 2026-12-28

- 彈棋悔棋後再彈，看得到棋子飛出去
- 軍棋悔棋時，不會重播上一次的交戰

## 1.7.2 - 2026-12-28

- 彈棋可以把手機橫過來玩，圓場和棋子都變大
- 跳棋和黑白棋的綠棋更鮮明，空格調淡

## 1.7.1 - 2026-12-28

- 三人各用手機玩，每局自動抽左右
- 比數跟著人走，換位子不歸零
- 出局後直接再來一局，上一局也會算出誰贏
- 選座位可以左右對調，圖示更好認

## 1.7.0 - 2026-12-27

- 出局後自動看電腦下到最後，隨時能再來一局
- 彈棋上場前，先點兵種也能換棋子，還能直接拖過去
- Android 版不再要求讀寫檔案和顯示在其他 App 上

## 1.6.0 - 2026-12-27

- 開房更穩，Wi-Fi 斷過再連也能開
- 軍棋可以兩個人玩了
- 首頁的「?」可以選看哪一種棋的玩法
- 兩人軍棋多支手機一起玩，每支都要更新到這版

## 1.5.0 - 2026-12-27

- 可以看三台電腦自己對戰，能暫停和調快慢
- 軍棋裡，出局那家的大本營可以自由進出
- 軍棋多支手機一起玩，每支都要更新到這版
- 第一局下完時，比數不再擋住棋盤

## 1.4.0 - 2026-12-27

- 比賽結束有動畫和音效，誰贏反應都不同
- 再來一局會寫出每個人幾勝幾敗
- 簡單、普通、困難的電腦圖示不一樣
- 回顧可以調快慢，也能直接再來一局

## 1.3.0 - 2026-12-26

- 六種棋都能聯機，最多三支手機一起玩
- 新棋「彈棋」取代打馬：選五顆棋子，往後拉再放開
- 象棋有新棋盤，跳棋有四種棋盤可以選
- 玩法圖卡會動了，三方棋子形狀一樣

In 彈棋 everybody first chooses five pieces out of five kinds, each with something it does best, and
where they stand. Checkers now begin on a smaller board. On small screens the words under the rule
pictures are no longer cut. Phones with an older version cannot join these rooms.

## 1.2.0 - 2026-12-26

- 玩法圖卡會動了，棋子走給你看
- 換了對手，「新的一局」就變成大按鈕
- 三方棋子形狀一樣，記號可在設定打開

Never published: all of it came with 1.3.0.

## 1.1.0 - 2026-12-26

- 多了五種棋：跳棋、黑白棋、軍棋、象棋、打馬
- 玩法改成圖卡，第一次玩會先看到
- 經典暗棋 60 步沒人吃子就和棋

Installed and played on an Android phone. Sound and speed there are not confirmed yet.

### Fixed

- Three Kingdoms games froze after a player was knocked out (275 of 300 random games)
- The last auto-assigned player could not move their own pieces
- A player with no legal action froze the match instead of being knocked out
- The 60-move draw counter lost two per move, and ignored flips that used the last count
- The Three Kingdoms cannon moved one step; it now slides in straight lines (FR-023)
- The board slid under the player badges, and pieces sat off their crossings
- The app drew under the Android status bar, and the back button closed it mid-game
- A side that was out for having no move was knocked out, and counted as lost, a second time
  when its last piece was captured
- Notices came back after undo or after leaving the menu
- The hint wrapped to a second line on phones with a wide font. It now has the full width, shorter
  texts and a fixed height, so the board stays put
- Another side's piece looked picked up when tapped. It now stays down, with corner marks and
  hollow dots of its own, and the hint starts with 「對手的」
- The buttons above the board ran off narrow screens at the largest text size
- A stray light line along the top edge of the board
- The board moved a little when a side became known, because the cards above it grew

### Changed

- How to play is now a few cards to swipe through, one picture and one short line each, in every
  game and before its first one. Every other rule stands behind 詳細
- Classic games end in a draw after 60 actions in a row without a capture, with a warning at 10.
  The computers close in, flip and take more care the longer nobody captures. Phones that play
  together must both have this version
- The app is now called 三人成棋, and TriCrown on phones set to English. The package id is now
  `com.youchenjiang.tricrown`, so it installs next to the old app and starts without its data
- New app icon and splash image: three stacked pieces and a crown, with a one-colour version for
  Android's themed icons
- Icons in place of the text buttons above the board, and a calmer area below them: only the player
  whose turn it is is filled in, one status line, one short countdown. The board is larger.
- The menu holds only the mode, the last setup in one line, and the start button. Opponent, level,
  teaming and cheats moved to a setup page.
- A side's card shows only its pieces left; pressing it lists what it took and lost. The row of captured
  pieces is gone, and who leads on captures shows only when they are about to be counted.
- Marks say what they mean when they show up: the hint names what a rival piece can do, and a press
  on the countdown says what is counted.
- About half as much text. The rules are move diagrams, with the exact rules behind a tap.

### Added

- 象棋, for three sides on one board or for two, and 打馬, a race with three dice from the Song
  dynasty. Six games on the menu now
- A web version, put on GitHub Pages by every merge into main. The browser's back button goes back a
  screen, arrow keys walk over the board, and sounds start with the first press
- Past games: the latest 20 decided games, played back from the menu. They are stored position by
  position, so a later rule change cannot alter how an old game ended
- Computer opponents for both modes, at three levels
- Three Kingdoms: a switch that has the two computers go for you first (off by default)
- Suggested action, legal targets, and one line on how the selected piece moves
- Undo (a flip cannot be taken back, and the button says so), saved game (undo and review survive a restart), results record
- Result dialog, review of a finished game step by step or played back, rules for both modes
- Tap another side's piece to see where it could go
- A choice to stop or watch after being knocked out
- A short introduction before the first game of each mode
- Who got which side, what the other players just did, and a bounce for the winning pieces
- Turn and piece descriptions for screen readers; layouts that hold at the largest text size
- Cheat mode against computers: pick your side and your place in the order, and
  let yourself or the computers see the face-down pieces; kept off the record
- Sounds for flips, moves, captures and wins, made by a program for this app
- Settings page: sound, vibration, and how long the computers wait
- Vibration on captures and at the end
- Wooden board and carved pieces, drawn for this app
- Slide, flip and capture animations; app icon and splash image

### Changed

- Three Kingdoms at level hard is much stronger: it sees what the third side can capture, counts
  captures, and flips only when it pays; hints use the same play

- Three Kingdoms: after 60 actions without a capture, the side still playing that captured the
  most wins; only a tie is a draw
- Player badges show how many pieces each side has captured
- One board component draws both modes, sized from the space it has
- The engine alone rotates turns and ends matches; the store only runs actions
