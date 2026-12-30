<h1 align="center">
  <img src="docs/images/title.png" alt="三人成棋 TriCrown" width="480">
</h1>

<p align="center">
  <a href="https://youchenjiang.github.io/TriCrown/"><b>打開就能玩</b></a>
  ｜ <a href="https://github.com/Youchenjiang/TriCrown/releases">下載 Android 版</a>
  ｜ <a href="docs/RULES.md">完整規則</a>
</p>

棋盤通常只有兩邊，第三個人只能在旁邊看。這裡的六種棋都能三個人下，紅、綠、黑各坐一方，誰也不用等下一盤。

三個人下起來很不一樣。你跟左邊打得兩敗俱傷，撿便宜的是右邊；等你快贏了，另外兩家多半會一起來對付你。

<table>
  <tr>
    <td width="50%" valign="top">
      <p align="center"><img src="docs/images/dark-chess.jpg" alt="三國暗棋的棋盤，棋子放在交叉點上，有些還蓋著" width="250"></p>
      <b>暗棋</b><br>
      開局沒有人知道自己是哪一方，翻到才算。棋子不分大小，走得到就能吃，小卒也吃得掉車。
    </td>
    <td width="50%" valign="top">
      <p align="center"><img src="docs/images/xiangqi.jpg" alt="三國象棋的棋盤，三個半盤在中間相接" width="250"></p>
      <b>象棋</b><br>
      三個半盤隔著河接在一起。將死一家，他剩下的棋全部歸你，下一家要面對的就是兩家的兵馬。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p align="center"><img src="docs/images/army-chess.jpg" alt="三國軍棋的棋盤，自己的棋看得到字，另外兩家只看得到棋背" width="250"></p>
      <b>軍棋</b><br>
      別人的棋只看得到背面，撞上去才知道誰大。鐵路通往左右兩家，往一邊進攻，另一邊就空了。
    </td>
    <td width="50%" valign="top">
      <p align="center"><img src="docs/images/checkers.jpg" alt="跳棋的棋盤，三種顏色的棋子在中間交錯" width="250"></p>
      <b>跳棋</b><br>
      三家的棋都要穿過中間。誰的棋都可以踩著跳，別人辛苦搭的橋，你也能用。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p align="center"><img src="docs/images/reversi.jpg" alt="三色黑白棋的棋盤，黑、綠、紅三種棋子" width="250"></p>
      <b>黑白棋</b><br>
      多了第三種顏色。剛翻過來的一排，等輪回你的時候，可能已經換過兩次顏色。
    </td>
    <td width="50%" valign="top">
      <p align="center"><img src="docs/images/tan-qi.jpg" alt="彈棋的圓形沙場，騎兵、大象和戰車站在上面" width="250"></p>
      <b>彈棋</b><br>
      挑五顆棋，往後拉再放開，把別人撞出沙場。拖得越久，沙場縮得越小，太用力自己也會掉下去。
    </td>
  </tr>
</table>

## 人不夠也能玩

- **少一個人：** 空位可以坐電腦，有簡單、普通、困難和大師四種。
- **只有兩個人：** 六種棋都有兩人的玩法，暗棋、象棋和軍棋會換成一般的棋盤。
- **只想看：** 三個位子都坐電腦，看它們自己下。

第一次玩會先看到會動的玩法圖卡。下到一半可以按「提示」，也可以悔棋，不過翻開的棋子不能再蓋回去。

## 三支手機下同一盤

不想傳來傳去共用一支手機，可以各用各的。兩支或三支 Android 手機連同一個 Wi-Fi，或是由其中一支開熱點，其他人連上去：

1. 開房的人選一種棋，把座位改成「別支手機」，按「開始」，會看到房號。
2. 其他人在首頁按「加入」，輸入房號。
3. 人到齊就開始。

有人斷線會等他回來，也可以讓電腦接手。開房的人離開，那一局就結束。網頁版不能開房或加入，不在同一個 Wi-Fi 或熱點也還不能一起玩。

## 裝到 Android 手機

到 [Releases](https://github.com/Youchenjiang/TriCrown/releases) 下載最新的 `tricrown-(版本).apk`，打開後照手機的指示允許安裝。之後更新也一樣，直接裝上去，戰績和對局都會留著。

目前還是測試版，用公開的測試金鑰簽署，沒有上架，所以請只從這裡下載。還沒有 iPhone 的安裝檔，可以先用[網頁版](https://youchenjiang.github.io/TriCrown/)。

## 開發

用 React Native、Expo 和 TypeScript 寫成，手機版和網頁版是同一份程式。

```bash
npm install
npm run web
```

- [開發說明](docs/DEVELOPMENT.md)：專案結構、測試、怎麼加一種新棋
- [規劃](specs/ROADMAP.md)：做到哪裡、還沒做什麼
- [更新內容](CHANGELOG.md)
- [打包和發布](android-build/README.md)

授權是 [MIT](LICENSE)。
