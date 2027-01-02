# Android 安裝檔

GitHub 會把工作分支編譯成可以裝到手機上的 APK，設定在 `.github/workflows/android-apk.yml`。

## 第一次：同意 Android SDK 條款

編譯會用到 Google 的 Android SDK，條款要由專案的擁有者自己看過並同意：
<https://developer.android.com/studio/terms>

同意的方法是由擁有者自己在這個資料夾新增 `sdk-terms.md`，內容是：

```
I-accept-the-Android-SDK-License-Agreement
```

沒有這個檔案，編譯會直接停止。加進去之後會自動開始第一次編譯。

## 出新版本

先看建議的號碼，這一步什麼都不會改：

```
node scripts/raise-version.js last
```

把號碼和理由給專案的擁有者確認，同意後再給那個號碼，才會真的改：

```
node scripts/raise-version.js 1.9.2
```

- `middle`：多一種全新的棋或玩法，或一起玩的手機都要更新才能連，中間的數字加一
- `last`：其他都算，像改良已經有的功能、畫面、顏色、操作、電腦強弱和修正，最後的數字加一
- `first`：整個 App 大改，由專案的擁有者決定才升

完整的規則在 [開發說明](../docs/DEVELOPMENT.md#版本號)。

先在 `CHANGELOG.md` 的 Unreleased 最上面寫一到四行這版更新，每行最多 30 個字，會出現在設定頁和 Release。這個指令會一起改 `version.json`、`package.json`、`package-lock.json` 和更新紀錄，
提交後就會自動編譯 `tricrown-(版本).apk`。

## 編譯時同時跑全部測試

一推上去就會同時開始編安裝檔和跑全部測試（`.github/workflows/tests.yml`，分成三台）。

- 兩邊都過了，GitHub 會請專案的擁有者核准，再用他的金鑰簽章。簽好的檔案叫 `tricrown-(版本).apk`，才能裝、才能公開。
- 只有 `unsigned-(版本).apk` 的話，表示測試沒過、還沒跑完或還沒核准。它沒有簽章，手機不能裝，十四天後會自己消失。
- 沒改到的套件會沿用上次編好的，存在 GitHub 的快取裡，依內容比對。一個星期沒用、換分支或換套件時會從頭編，慢幾分鐘。

所以推上去前，在自己的電腦上只要跑跟修改有關的測試：

```
npx jest --findRelatedTests (改過的檔案)
```

改到 `src/net`、`src/store` 或 `src/core` 時再加 `npx jest tests/lan`：模擬手機是另外的程式，上面的指令找不到它們。

## 不換版本，只編一次來試

修改這個資料夾裡的 `request.md`，寫上日期或原因。檔名會多一段提交編號，例如 `tricrown-1.1.0-2e43bb0.apk`。

## 放到 Release，讓手機直接下載

把 `release.json` 改成要公開的版本和它的編譯編號，就會放到公開的預先發行頁（`.github/workflows/android-release.yml`）。
標題、說明和檔名都從 `version.json` 來。安裝的人另外要知道的事，寫在 `notes/(版本).md`，會接在說明後面。任何人都能下載，不用登入，所以每次都要由專案的擁有者同意後才改。

- `version`：例如 `1.1.0`
- `runId`：哪一次編譯

## Google Play 用的檔案（AAB）

改 `play-request.md` 就會編一次，設定在 `.github/workflows/android-bundle.yml`。編好會用 `scripts/check-bundle.py` 檢查 Google Play 對新上架 App 的要求：

- 對應 Android 16（API 36）以上
- 64 位元的程式能用 16 KB 記憶體分頁
- 版本號、權限都正確，不是開發用的版本

測試也全過後，GitHub 會請專案的擁有者核准，再用他的金鑰簽章。要上傳的是簽好的 `tricrown-play-(版本)-(提交).aab`，`unsigned-play-` 開頭的還沒簽，Google Play 不收。

擁有者要先在 `android-signing` 環境的 Deployment branches 加上用來編譯的分支，不然簽章那一步會直接失敗。

編號（versionCode）從 `version.json` 算出來，Google Play 不收用過的編號，所以每次上傳都要先升版本。

## 權限

App 可以要求的權限列在 `permissions.txt`，一行一個。編好的檔案多要了別的，編譯就會失敗。套件自己帶進來、遊戲用不到的，寫進 `app.json` 的 `blockedPermissions` 拿掉。

## 檔案大小

套件會帶很多遊戲用不到的東西進來，所以打包時有三件事讓檔案變小：

- **只放手機用的程式庫**：`plugins/withAskedProcessors.js`。Expo 51 不會自己拿掉套件帶來的 x86 版，多了別種處理器時編譯會失敗。
- **程式庫壓縮後才放進去**：`android-apk.yml` 裡的 `expo.useLegacyPackaging`。安裝時手機會自己解開要用的那一份。Google Play 會自己壓縮，所以只有 APK 這樣做。
- **拿掉用不到的程式和資料**：`plugins/withLessPackaged.js`。

第三項靠工具（R8）判斷哪些程式沒人用。只用名字去找的程式，它可能看不出來而拿掉，而且只有打包好的檔案才會出錯，測試和開發時都看不到。所以加套件或換套件版本之後，要用打包好的檔案，在最舊（Android 6）和最新的 Android 上試過開啟、六種棋、聲音、存檔、更新和連線。缺了什麼，就把它寫進 `withLessPackaged.js` 的 `KEEP`。

## 注意

- 安裝檔放在 GitHub 的 Actions 頁面，保留 30 天。專案是公開的，登入 GitHub 的人都能下載。
- 金鑰怎麼產生、放哪裡、怎麼核准，寫在 [SIGNING.md](SIGNING.md)。沒有金鑰就不會有安裝檔，不會改用測試金鑰。
