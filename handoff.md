# 🤝 AI 交接說明文件 (AI Handover Document)

> 任何 Agent、任何電腦接手前**必讀**；收工時**必更新**。
> **本檔請維持在 100 行內**：只寫現況、下一步與地雷。完成的細節寫進 commit 訊息，舊紀錄在 `output/handoff_歷史紀錄_至階段82.md`（要查才搜尋，不要整份讀）。
> 頁面清單與檔案結構見 `CLAUDE.md`；專案藍圖見 `AGENTS.md`。

## ⏯️ 目前做到哪

全站 60 頁（首頁、57 款工具、3D 營運島、隱私權政策），GitHub Pages 發布於 `main`。第 1~27 款工具有通行碼頁，第 28~57 款開放使用。

**2026-12-22：文件工具資料正確性修正**

- 轉租同意書、買賣不破租賃通知、委託管理契約、定金收據、合租公約、公證約定書：條文或簽名欄原本會殘留範例姓名／地址，已改為與輸入同步
- 設址營業、用電用火、公證、修繕工單、違規通知、欠租催告：欄位留空時改印空白底線，不再自動補上範例人物、電話或帳號
- 身分證調正工具：範例改為虛構資料；辨識失敗會明確提示並清空欄位（原本會填入範例資料）；上傳照片時清除範例；範例資料不能帶入租約
- 公司電話與地址統一為 07-791-2288、0968-863-880、中安路 825 號；移除一處營業員證號
- 欠租催告書、分期清償協議書、存證信函、租金收據：預設的收款銀行與帳號改為空白，留空時文件、圖卡、LINE 文字都印底線；水電分攤結算單同樣改空白，留空時顯示「請洽管理員確認匯款帳戶」
- 買賣不破租賃通知、合租公約、退租押金結算、提前終止協議書、委託管理契約：屋主／租客／室友的範例銀行資料也改為空白，留空時印底線（押金結算印「現場現金點交或另行提供匯款帳戶」）；舊草稿裡的範例帳號載入時自動清空
- `sw.js` 升至 `ganju-pwa-v6.10`，房源資料改為優先讀網路，避免顯示已下架房源

## ➡️ 下一步

1. 向業主確認資安待辦（細節不寫在這份公開檔案）
2. 5 個頁面有兩個 `<h1>`：arrears-installment、dispute-mediation、household-registration、image-converter、pet-addendum
3. `output/verify_project_health.py` 只檢查標籤與連結是否存在，**A+ 不代表功能正確**；應補上「填入新值／清空後，文件不得殘留範例值」的檢查

## ⚠️ 注意事項

- 🔴 **本倉庫與 GitHub Pages 都是公開的**，`output/`、`obsidian/`、本檔也能直接從網址讀到。真實姓名、身分證字號、地址、帳號、密碼一律不可提交
- 🔴 **範例值不可當備援**：不要寫 `value || '王小明'`，留空請印 `＿＿＿＿＿＿`。同一個值要出現多次時，其餘位置用 `data-bind="id"`，不要重複 `id`
- 🔴 **CSS 層疊**：各頁 CSS 在檔首 `@import css/components.css`。共用組件樣式只寫在 `components.css`，頁面 CSS 不要重複宣告 `display`，否則會蓋掉 RWD 規則
- 色碼一律用 `css/tokens.css` 變數；改了靜態檔要一併升 `sw.js` 的 `CACHE_NAME`
- 結構化資料與公司資料不可編造，以 `CLAUDE.md` 第 4 節為準；不對外顯示營業員證號
- `data/listings.json` 由「出租物件自動刊登」系統更新，不要手動編輯
- `.git` 放在 Google 雲端硬碟上，曾發生 pack 檔毀損與殘留 `index.lock`。同一時間只在一台電腦操作 git，換電腦前先等同步完成
- KEN-NB 沒有 Python（`python` 只是 Microsoft Store 捷徑），有 Node 與 `gh`；`.claude/launch.json` 的伺服器設定需要 Python

## 🔗 網址

- 倉庫：`https://github.com/ganggo880/ganju-website.git`
- 網站：`https://ganggo880.github.io/ganju-website/`
- 規格書：`output/SPECIFICATION.md`

## 🕐 最後更新

- 2026-12-22，Claude Code (Opus 5.6) @ KEN-NB
