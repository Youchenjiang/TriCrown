# 三人成棋（TriCrown）

給三個人玩的棋。目前有暗棋、象棋、軍棋、跳棋、黑白棋和彈棋，每種也都能兩個人玩。使用 React Native 與 Expo 開發。

**[打開就能玩](https://youchenjiang.github.io/app-dark-chess/)**，手機、平板和電腦都可以，不用安裝。

## 怎麼玩

| 想要 | 怎麼做 |
|---|---|
| 馬上玩 | 用瀏覽器打開[網頁版](https://youchenjiang.github.io/app-dark-chess/) |
| 裝在 Android 手機 | 到 [Releases](https://github.com/Youchenjiang/app-dark-chess/releases) 下載最新的 `tricrown-(版本).apk`，打開後照手機的指示允許安裝 |
| 更新手機版 | 下載新的 APK 直接裝上去，戰績和對局會留著 |
| 多支手機一起玩 | 看下面的[多支手機一起玩](#多支手機一起玩) |

安裝檔還是測試版，用公開的測試金鑰簽署，沒有上架。請只從這個專案的 Releases 下載。目前沒有 iOS 安裝檔。

### 多支手機一起玩

兩支或三支 Android 手機連同一個 Wi-Fi 就能玩，六種棋都可以。

1. 開房的人選一種棋，把座位改成「別支手機」，按「開始」，會看到房號。
2. 其他人在首頁按「加入」，輸入房號。
3. 人到齊就開始。剩下的座位可以坐電腦，也可以坐共用手機的朋友。

- 每支手機都更新到最新版最保險。版本不合時 App 會說。
- 有人斷線會等他回來，也可以讓電腦接手。
- 開房的人離開，那一局就結束。
- 網頁版不能開房或加入。不在同一個 Wi-Fi 也還不能一起玩。

## 六種棋

每一種都能三個人或兩個人玩。完整規則在 [docs/RULES.md](docs/RULES.md)，App 裡按「?」有圖卡。

| 棋 | 三個人 | 兩個人 |
|---|---|---|
| 暗棋 | 三國暗棋：9x5 交叉點棋盤，不分大小，三方子力 12、10、10 | 經典暗棋：8x4 棋盤，大吃小 |
| 象棋 | 三個半盤相接，將死誰，誰的棋就歸你 | 一般象棋 |
| 軍棋 | 三方暗子，鐵路通往兩家，奪走軍旗就讓那一方出局 | 一般棋盤 |
| 跳棋 | 各坐一個角，四種棋盤可以選 | 坐對面 |
| 黑白棋 | 三色，9x9 | 黑綠兩色，8x8 |
| 彈棋 | 各選五顆棋子，把別人撞出沙場 | 一樣 |

## 功能特色

- 🤖 每個座位都能坐電腦（簡單、普通、困難）或輪流用同一支手機的朋友，也能只看電腦對戰
- 🤝 三國暗棋可以開「電腦聯手」，兩台電腦會優先對付你（預設關閉）
- 👀 選棋子時會標出能走和能吃的位置，點對手的棋子也能看
- 📖 玩法是會動的圖卡，每種棋第一次玩會先看到
- 💡 「提示」會建議下一步
- ↩️ 悔棋（看到新東西後不能悔，例如翻開的棋子），關掉 App 後可以接著下
- 🕘 歷史對局留下最近 20 局，可以一步步回顧或從頭播放
- 🏆 記錄對電腦的勝敗，再來一局時會寫出每個人幾勝幾敗
- 🎭 暗棋的作弊模式可以選陣營和順序，也能偷看蓋著的棋，不計戰績
- 🔊 音效、震動和勝負動畫，設定頁可以開關音效和震動
- ⚙️ 設定頁可以調電腦走棋的速度，也能替每一方的棋子加上記號，給不容易分辨顏色的人
- 🎨 木質紋理介面，所有文字使用繁體中文

## 技術架構

### 核心技術棧
- **框架**: React Native 0.74 + Expo 51（Managed Workflow）
- **語言**: TypeScript（strict mode）
- **狀態管理**: Zustand
- **多支手機**: `react-native-tcp-socket` 和 `expo-network`，手機直接互連，不經過伺服器
- **測試**: Jest + React Native Testing Library
- **Linting**: ESLint + Prettier

### 專案結構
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
├── net/           # 同一個 Wi-Fi 的房間和連線
├── store/         # Zustand：對局、座位、連線、悔棋、存檔、戰績
├── screens/       # 首頁、座位、對局、等人、加入、歷史對局、設定
├── components/    # 共用的元件
├── ui/            # 顏色、文字、音效、暗棋的玩法圖卡
└── web/           # 只有網頁版用的鍵盤和上一頁

tests/
├── unit/          # 暗棋規則、狀態、連線房間、腳本
├── games/         # 其他五種棋的規則、電腦和棋盤
├── integration/   # 從畫面操作整個 App
├── lan/           # 模擬兩三支手機連線下棋
└── native/        # Android 連線套件的修補

docs/              # 完整規則
specs/             # 規劃和一月的功能規格
android-build/     # 打包 APK 和發布的方法
scripts/           # 升版本號、修補連線套件
```

加一種新棋：照 `src/games/types.ts` 做一個資料夾，再加進 `src/games/index.ts`。選單、座位、電腦停頓、悔棋、存檔、歷史對局和連線都由 App 處理。

## 開發指南

### 環境需求
- Node.js 20（GitHub 上打包和測試用的版本）
- npm

Expo CLI 會跟著套件一起裝好，不用另外安裝。

### 安裝與執行
```bash
# 安裝依賴
npm install

# 啟動開發伺服器
npm start

# 在模擬器或實機上執行
npm run android  # Android
npm run ios      # iOS (需 macOS)
npm run web      # Web 瀏覽器
```

`npm install` 之後會自動執行 `scripts/patch-tcp-socket.js`，修補連線套件。連線用到原生套件，Expo Go 裡沒有，要試多支手機請用打包好的 APK。

### 測試
```bash
# 執行所有測試
npm test

# 只跑跟修改有關的測試
npx jest --findRelatedTests (改過的檔案)

# src/core 的覆蓋率，低於 100% 就算沒過
npm run test:coverage

# Watch 模式
npm run test:watch
```

改到 `src/net`、`src/store` 或 `src/core` 時，再加 `npx jest tests/lan`。

### Linting
```bash
# 執行 ESLint
npm run lint

# 自動修復
npm run lint:fix
```

### 版本和發布

- App 的版本號在 `version.json`，用 `node scripts/raise-version.js` 升，更新內容寫在 [CHANGELOG.md](CHANGELOG.md)。
- 打包 APK、試編和放到 Releases 的方法在 [android-build/README.md](android-build/README.md)。每次公開都要由專案的擁有者同意。
- 接下來的規劃在 [specs/ROADMAP.md](specs/ROADMAP.md)。

### 網頁版
```bash
npm run build:web   # 產生 dist/
```

合併到 `main` 後，`.github/workflows/deploy-web.yml` 會同時跑測試和產生網頁，兩邊都過了才更新 GitHub Pages 上的網頁版。第一次要先在 Settings > Pages 把 Source 改成 GitHub Actions。

- 跟手機版共用同一份程式，只有網頁才用的部分在 `App.web.tsx`、`src/web/`、`src/ui/sounds.web.ts` 和 `public/`
- 對局和戰績存在瀏覽器裡，頁面不會把資料送到別的地方
- 方向鍵可以在棋盤上移動，Enter 選棋和走棋，Esc 關閉對話框

## Clean Architecture 原則

### 分層架構
```
UI Layer (React Components)
     ↓ 呼叫
Store Layer (Zustand)
     ↓ 呼叫
Core Logic Layer (Pure TypeScript)
```

### 核心原則
1. **遊戲規則完全獨立**
   - `src/core/` 和 `src/games/*/engine.ts` 不依賴 React，也不碰畫面
   - 給一個局面和一步棋，算出新的局面，舊的不會被改
   - `src/core/` 的測試覆蓋率要 100%，打包時會檢查
   - 對局結束前，藏起來的棋子不會離開開房的手機：別人只收到自己看得到的部分

2. **UI 元件只負責顯示與互動**
   - 不包含遊戲規則
   - 透過 Zustand store 與規則溝通

3. **狀態管理作為中介層**
   - Zustand store 協調畫面、規則、存檔和連線
   - 錯誤處理與訊息翻譯

## 設計決策

### 為何選擇 Clean Architecture?
- **可測試性**:純邏輯函數易於單元測試
- **可維護性**:規則變更不影響 UI
- **可移植性**:手機版和網頁版共用同一份規則

### 為何選擇 Zustand?
- 輕量級,無樣板代碼
- TypeScript 支援優秀
- 非侵入式,易於整合

### UI 設計理念
- **傳統中式美學**:木質紋理、簡約線條
- **繁體中文 UI**:所有使用者介面文字
- **響應式設計**:適配不同螢幕尺寸

## 授權

MIT License

## 開發者

Built with ❤️ using React Native + Expo
