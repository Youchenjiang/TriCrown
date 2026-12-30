# 簽章金鑰

Android 靠簽章認出「這個更新和手機裡的 App 是同一個人做的」。1.7.3 以前用的是開發工具附的測試金鑰，人人都有，所以別人也做得出能蓋過這個 App 的檔案。之後改用專案擁有者自己的金鑰。

## 怎麼安排

- **只有一把金鑰**，GitHub 的安裝檔和 Google Play 都用它。兩邊的簽章一樣，玩家可以互相更新，不用重裝。
- 第一次放上 Google Play 時選「用自己的金鑰」，把加密過的一份交給 Google。如果讓 Google 另外產生一把，兩邊就不能互相更新，正式公開後也很難再改。
- 金鑰只在兩個地方：擁有者自己的備份，和 GitHub 的 `android-signing` 環境。每次要用，都要擁有者按核准。
- 金鑰和密碼不放進程式庫、對話、紀錄或共用資料夾。

## 給擁有者：產生金鑰

只用手機就能做，不用電腦。金鑰由 [make-key.html](make-key.html) 這個網頁在手機上產生。它設定成不能連到任何網路，開著飛航模式也能用，所以金鑰和密碼不會離開手機。

### 1. 在 GitHub 建一個要核准才能用的地方

用手機的瀏覽器登入 GitHub，打開專案的 **Settings → Environments → New environment**，名字打 `android-signing`：

1. 勾 **Required reviewers**，加自己。不要勾 **Prevent self-review**，不然自己不能核准。
2. 按 **Save protection rules**。
3. **Deployment branches** 選 **Selected branches and tags**，加一條 `claude/improve-three-kingdoms`。

這一步要在放金鑰之前做好。

### 2. 產生金鑰

把 `make-key.html` 存到手機，用 Chrome 打開，按 **產生新的金鑰**。

- **密碼：** 抄在紙上，或存進密碼管理程式。
- **金鑰檔：** 按 **存金鑰檔**，會在「下載」資料夾存成 `tricrown-key.txt`。放兩個不同的地方，例如雲端硬碟和另一個帳號或裝置。

檔案和密碼不要放在一起。兩樣少一樣就不能用，也沒有人能補發。

### 3. 檢查備份

在同一頁選剛才存好的檔案，照抄下來的打密碼。打得開才會出現下一步。

### 4. 放進 GitHub

在 `android-signing` 的 **Environment secrets** 按 **Add environment secret**，加兩個。內容用網頁上的按鈕複製：

| 名字                        | 內容           |
| --------------------------- | -------------- |
| `ANDROID_KEYSTORE_BASE64`   | 按「複製金鑰」 |
| `ANDROID_KEYSTORE_PASSWORD` | 按「複製密碼」 |

要放在 Environment secrets，不是 Repository secrets，後者不用核准就能讀。GitHub 存進去後，連自己也看不到內容，只能換掉。放好後，到鍵盤的剪貼簿把這兩段刪掉。

如果中途關掉網頁，再打開它，按 **我已經有金鑰檔**，就能從第 3 步繼續。

### 5. 告訴 Claude 指紋

網頁最下面的指紋是公開的，每個安裝檔裡都看得到，可以貼出來核對。金鑰檔和密碼不要貼。

### 檔案的格式

`tricrown-key.txt` 是 Java 的金鑰庫（PKCS #12），寫成 base64 文字。以後有電腦的話，`base64 -d tricrown-key.txt > tricrown.p12` 就能給 `keytool` 或 Android Studio 用，別名是 `tricrown`。

## 每次出新版

安裝檔編好、測試也全過，GitHub 會通知擁有者。打開那次執行，按 **Review deployments**，勾 `android-signing`，再按 **Approve and deploy**，才會簽章。手機的瀏覽器就能做。不是自己知道的版本就不要核准。只有擁有者能核准，其他人和自動化工具都不行。

第一次簽好後，把指紋（小寫、不含冒號）寫進 `signing-key.sha256`，和擁有者自己看到的核對。沒有這個檔案，或安裝檔的簽章對不上，就不會公開。

## 第一次放上 Google Play

上傳第一個版本以前，在 Play 管理中心的「應用程式簽署」按 **變更金鑰**，選「請提供應用程式簽署金鑰副本」。之後才換的話，已經上傳的版本要重傳，測試的人也要重裝。

Google 的加密工具（PEPK）要用 Java 執行，手機不能直接跑，所以改在 GitHub 上跑（`.github/workflows/android-play-key.yml`）：

1. 擁有者從那一頁下載加密公開金鑰，放進專案，檔名是 `android-build/play-encryption-key.pem`。
2. GitHub 先用臨時金鑰試一次，再等擁有者核准，才用 Google 的工具把金鑰加密。做出來的檔案只有 Google 打得開。
3. 擁有者下載 `encrypted-key-for-google.zip`，上傳到同一頁，再按儲存。GitHub 上的檔案最多留一天，用完就刪。

工具的指紋記在 `pepk.sha256`。Google 換了新的工具就會停下來，要先看過、試過，才更新指紋。

萬一這條路走不通，就讓 Google 另外產生一把。代價是 GitHub 版和 Google Play 版不能互相更新，要換的人得先移除再裝，紀錄會不見。

上傳的 AAB 也用同一把金鑰簽：`scripts/sign-android.sh unsigned.aab signed.aab`。

## 從測試金鑰換過來

`scripts/sign-android.sh` 會用舊的測試金鑰簽一份聲明，說「之後由新的金鑰接手」。聲明裡的 `--set-permission true` 不能拿掉，不然 Android 會拒絕更新。

2026-12-29 在 Android 8、9、11、13、14、15 的模擬手機上，用三人成棋 1.7.3 和 1.8.0 試過（用一把臨時金鑰）：

| 手機           | 從 1.7.3 以前更新 | 測試金鑰做的假更新 | 和 Google Play 版互相更新 |
| -------------- | ----------------- | ------------------ | ------------------------- |
| Android 9 以上 | 直接裝，紀錄還在  | 裝不上去           | 可以                      |
| Android 8 以下 | 直接裝，紀錄還在  | 還是裝得上去       | 不行，要先移除            |

從 1.7.3 以前的版本直接換成 Google Play 版不行，要先裝過一次 GitHub 上用新金鑰的版本。

`public-test-key.keystore` 就是那把人人都有的測試金鑰，只用來簽這份聲明。過一陣子大家都更新後，就可以連同聲明一起拿掉。拿掉後，還在用 1.7.3 以前版本的人要先移除再裝。

## 換金鑰的版本要告訴玩家的事

- 直接裝上去就好，不用移除，戰績和對局都會留著。
- 自己先移除的話，紀錄會不見。
- 想改用 Google Play 版的人，先從 GitHub 更新到這一版，再從 Google Play 更新。
- Android 8 以下的手機以後要改用 Google Play 版時，要先移除再裝，紀錄會不見。
- 還是只從專案的 Releases 或 Google Play 下載。手機跳出「與現有套件衝突」之類的訊息時不要硬裝，那個檔案可能不是我們做的。

## 金鑰不見或外流

- **不見了：** 上架後 Google 有一份，Google Play 的更新不受影響，GitHub 的安裝檔可以改用從 Play Console 下載的那份。還沒上架就不見，所有人都要移除重裝。
- **外流了：** 馬上到 GitHub 刪掉那兩個 secret，再到 Play Console 要求更換金鑰。
