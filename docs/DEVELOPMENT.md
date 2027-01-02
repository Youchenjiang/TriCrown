# 開發說明

三人成棋用 React Native 0.74、Expo 51 和 TypeScript（strict）寫成，狀態用 Zustand 管理，測試用 Jest。手機版和網頁版是同一份程式。

- [開始](#開始)
- [專案結構](#專案結構)
- [規則和畫面分開](#規則和畫面分開)
- [加一種新棋](#加一種新棋)
- [畫面上的字](#畫面上的字)
- [測試](#測試)
- [網頁版](#網頁版)
- [版本和發布](#版本和發布)

## 開始

需要 Node.js 20 和 npm。Expo CLI 會跟著套件一起裝好。

```bash
npm install
npm start          # 開發伺服器
npm run web        # 瀏覽器
npm run android    # Android
npm run ios        # iOS，需要 macOS，沒有打包和試過
```

`npm install` 之後會自動執行 `scripts/patch-tcp-socket.js`，修補連線套件。連線用到原生套件，Expo Go 裡沒有，要試多支手機請用打包好的 APK。

## 專案結構

```
src/
├── core/          # 暗棋的規則和電腦對手（純 TypeScript，不依賴 React）
├── games/         # 其他五種棋，一種一個資料夾
│   ├── types.ts   # 每種棋要提供什麼：規則、電腦、棋盤、玩法圖卡
│   ├── three-xiangqi/    # 象棋
│   ├── three-luzhanqi/   # 軍棋
│   ├── three-checkers/   # 跳棋
│   ├── three-reversi/    # 黑白棋
│   └── tan-qi/           # 彈棋
├── bots/          # 讓外面的程式和 AI 下棋：共用格式、沙盒、MCP
├── i18n/          # 畫面上所有的字，一種語言一個資料夾
├── net/           # 同一個 Wi-Fi 或熱點的房間和連線
├── store/         # Zustand：對局、座位、連線、悔棋、存檔、戰績
├── screens/       # 首頁、座位、對局、等人、加入、歷史對局、設定
├── components/    # 共用的元件
├── ui/            # 顏色、句子怎麼組、音效、暗棋的玩法圖卡
└── web/           # 只有網頁版用的鍵盤、上一頁和自訂電腦

tests/
├── unit/          # 暗棋規則、狀態、連線房間、腳本
├── games/         # 其他五種棋的規則、電腦和棋盤
├── bots/          # 外面的程式和 AI 看到什麼、能做什麼
├── i18n/          # 有沒有漏翻或寫死的中文
├── integration/   # 從畫面操作整個 App
├── lan/           # 模擬兩三支手機連線下棋
└── native/        # Android 連線套件的修補

docs/              # 完整規則、開發說明、README 的圖片
specs/             # 規劃和一月的功能規格
android-build/     # 打包 APK 和發布的方法
scripts/           # 升版本號、修補連線套件
```

## 規則和畫面分開

`src/core/` 和 `src/games/*/engine.ts` 不依賴 React，也不碰畫面：給一個局面和一步棋，算出新的局面，舊的不會被改。畫面透過 `src/store/` 跟規則溝通，存檔、悔棋和連線也在那裡處理。

多支手機一起玩時，手機直接互連，不經過伺服器。開房的手機保管整個局面，別人只收到自己看得到的部分，所以對局結束前，藏起來的棋子不會離開開房的手機。

開熱點的手機在 `expo-network` 裡沒有位址，所以 `scripts/patch-tcp-socket.js` 替連線套件加了 `getAddresses`，`src/net/ownAddresses.ts` 再從裡面挑出 Wi-Fi 和熱點的位址。熱點的位址每支手機、每次都可能不同，不要寫死。

改規則時，程式、測試、App 裡的玩法圖卡和 [RULES.md](RULES.md) 要一起改。

### 掃二維碼進房

等人的畫面按「二維碼」，會把 Wi-Fi 和熱點的位址放進一張圖，別人用手機內建的相機掃，App 不需要相機權限。

- `src/net/roomLink.ts` 做出和讀取連結：`https://youchenjiang.github.io/TriCrown/join#位址`，最多兩個位址。掃到的東西誰都能做，所以格式要完全符合，也只收區網位址。`#` 後面的字不會傳到網站。
- `src/ui/qrCode.ts` 自己畫二維碼，沒有用套件。
- `app.json` 的 `intentFilters` 讓 Android 用 App 打開這個連結。`src/ui/useInvitation.ts` 接到後先問，按了才加入。
- 沒有直接打開 App 時（沒裝、版本太舊、在 LINE 裡掃），會看到 `public/join.html`，上面的按鈕用 `tricrown://join/位址` 打開 App。那一頁改了程式碼，`script-src` 的雜湊也要跟著改，測試會檢查。

Android 12 以後，網站要說「這個 App 是我的」，連結才會直接打開 App。這個檔案要放在網站最上層，也就是 `youchenjiang.github.io` 那個專案的 `public/.well-known/assetlinks.json`，不是這裡。它的 `upload-pages-artifact` 預設會漏掉點開頭的資料夾，要加 `include-hidden-files: true`。手機在安裝 App 時檢查，所以檔案要比安裝檔先公開：

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "com.youchenjiang.tricrown",
      "sha256_cert_fingerprints": [
        "47:4D:6C:3C:EE:E5:DF:C8:21:A5:DD:DA:52:D9:A0:14:AD:99:34:07:49:AD:5B:B7:4F:A2:EA:BC:4F:5F:6C:16"
      ]
    }
  }
]
```

指紋就是 `android-build/signing-key.sha256`，換金鑰時兩邊要一起改。

## 加一種新棋

照 `src/games/types.ts` 做一個資料夾，再加進 `src/games/index.ts`。要讓外面的程式和 AI 也能下，再照 `src/bots/openGame.ts` 加一個檔。選單、座位、電腦停頓、悔棋、存檔、歷史對局和連線都由 App 處理。

## 畫面上的字

看得到、讀得出來的字都放在 `src/i18n/zhHant/`，用 `t` 讀，寫死在別處測試會不過。加一種語言和寫新功能要注意的事在 [TRANSLATING.md](TRANSLATING.md)。

## 測試

```bash
npm test                                  # 全部
npx jest --findRelatedTests (改過的檔案)    # 只跑有關的
npx jest tests/lan                        # 改到 src/net、src/store 或 src/core 時再加這個
npm run test:coverage                     # src/core 低於 100% 就算沒過
npm run lint                              # 檢查寫法，npm run lint:fix 會自動修
```

## 網頁版

```bash
npm run build:web   # 產生 dist/
```

合併到 `main` 後，`.github/workflows/deploy-web.yml` 會同時跑測試和產生網頁，兩邊都過了才更新 GitHub Pages。自己複製一份專案時，要先在 Settings > Pages 把 Source 改成 GitHub Actions。

- 只有網頁才用的部分在 `App.web.tsx`、`src/web/`、`src/ui/sounds.web.ts` 和 `public/`。
- 「自訂電腦」只有網頁版有（`src/screens/OwnComputerScreen.web.tsx`）。玩家貼上的程式在 `public/sandbox.html` 裡跑，那一頁沒有網路，也碰不到存檔。它由 `scripts/build-sandbox.js` 產生，`npm run web` 和 `npm run build:web` 會先做好，不用放進 git。「我來下」走的是聯機那條路：自訂電腦坐在別支手機的位子，只看得到那支手機看得到的。
- 滑桿是 `ThinkingOptions.style`，每種棋的 `computer.ts` 自己決定怎麼用；全部是 1 時，走法必須跟原本一樣（`tests/bots/character.test.ts`）。
- 大師學到的資料很大（`src/games/*/learned.ts`）。手機 App 直接裝在裡面；網頁版走到那種棋才抓（`learned.web.ts`、`src/games/learning.ts`），還沒抓到時先由「困難」代打，首頁才不會變慢。新的棋資料超過 50 KB 也這樣做。象棋和彈棋的比較小，跟著首頁一起載入。自訂電腦的 `sandbox.html` 不能連網路，由網頁把抓到的資料交給它；`tests/bots/sandboxPlays.test.ts` 會真的用打包好的那一頁，讓每種棋、每種程度都下過。
- 手機橫放時，`public/index.html` 會蓋上「把手機轉直」，只有可以橫放的棋（`GameDefinition.turns`）在畫面上時不蓋。`FreeToTurn.web.tsx` 負責做記號，也在第一次碰棋盤時請瀏覽器進全螢幕。瀏覽器的網址列還在時，高度只剩 270 dp 左右，改橫放的版面要連這個高度一起看。
- 對局和戰績存在瀏覽器裡，頁面不會把資料送到別的地方。
- 方向鍵可以在棋盤上移動，Enter 選棋和走棋，Esc 關閉對話框。

## 版本和發布

### 版本號

**升版本號之前，先把建議的號碼和理由給專案的擁有者確認，擁有者同意那個號碼才改。** 這和同意公開是兩件事。號碼會跳過用過的，像 1.8.1 之後變成 1.10.0 時，也要先說清楚。

建議的號碼看「玩家多了什麼」：

- **第一碼（2.0.0）**：整個 App 大改，像換一套玩法架構，由專案的擁有者決定才升。
- **中間（1.8.0）**：多一種全新的棋或玩法，像遠端聯機。一起玩的手機都要更新才能連時，也升這碼。
- **最後（1.7.2）**：其他都算。改良已經有的功能只升這碼，就算多了新的用法，像自訂電腦的調整。畫面、顏色、操作、電腦強弱和修正也是。

一次只升一碼，後面歸零，公開過的號碼不重複用，升版本號的指令會自動跳過。號碼升太多時，只有還沒出過安裝檔才能退回：1.9.0 只上過網頁，所以接著用 1.8.1；1.10.0 也只上過網頁，擁有者改成 1.9.1。Android 不能從大的號碼裝回小的。像彈棋橫放只是換個看法，所以算最後一碼。

### 發布

- App 的版本號在 `version.json`，用 `node scripts/raise-version.js` 升：給 `last`、`middle` 或 `first` 只會顯示建議的號碼，擁有者同意後，再給那個號碼才會改。更新內容寫在 [CHANGELOG.md](../CHANGELOG.md)。
- 打包 APK、試編和放到 Releases 的方法在 [android-build/README.md](../android-build/README.md)。每次公開都要由專案的擁有者同意。
- 接下來的規劃在 [specs/ROADMAP.md](../specs/ROADMAP.md)。

## README 的圖片

`docs/images/` 裡的六張畫面是 1.6.0 網頁版的實際截圖，都是 500 x 850。畫面改了以後，請用同樣的大小重拍。`title.png` 是首頁標題加上 App 的米色底，在 GitHub 的深色模式也看得清楚。
