# 台指期 Tradovate 看盤介面 最新版 code 匯出

- Artifact：台指期 Tradovate 看盤介面（slug：`tai-zhi-qi-tradovate-kan-pan-jie-mian`）
- 對應版本：v24（匯出當下最新版；GitHub 上一版 code 快照為 v20，commit `f37a1cd`）
- 匯出時間：2026-12-14T00:50:02.947976+08:00
- 來源目錄：`/home/hatch/workspace/ts-spaces/tai-zhi-qi-tradovate-kan-pan-jie-mian`
- 匯出方式：完整原始碼與設定檔逐檔複製，保持原目錄結構；排除 `node_modules/`、build 產物（`client/dist/`、`client/dist-cvm/`、`server/dist/`、`.space-build/`、`.space-build-cvm/`）、TypeScript 快取（`.tsbuildinfo*`）、audit 紀錄、`.harness/` 內部狀態、`app.db`/`app.db-wal`/`app.db-shm` 與任何密鑰/token（原始碼中無密鑰，匯出後已掃描確認）。

## 內容總覽

```text
taifex-latest-export/
├── EXPORT.md          本說明
├── SHA256SUMS         code/ 逐檔與 EXPORT.md 的 SHA-256（不含 SHA256SUMS 本身）
└── code/              完整原始碼與設定（保持原目錄結構）
```

code/ 共 27 個檔案、396,384 bytes。

## 資料未重新匯出

本次只匯出 code，資料未重新匯出。資料維持 GitHub `skpplus01/m1` 上 v17 全量匯出（2011-01-03～2026-12-11、3,906 個交易日，含 `data/database.sql.gz` 與各表 CSV.gz）加上每日增量同步（`data/incremental/YYYY-MM-DD.csv.gz`，基準日 2026-12-11）。還原資料方式見 v17 的 EXPORT.md。

## 相對 v20 code 快照的變更

- 新增指標「日K分型遮罩（底粉紅／頂粉綠）」：獨立開關、預設關閉。只由日K已確認分型決定顏色——底分型確認日的下一個交易日起主圖背景粉紅遮罩、頂分型確認日次日起粉綠；同類連續確認維持同色，第一個分型前無遮罩。以交易日為單位套用到日K、60分、5分、1分全週期（不看各週期自己的分型），績效區同步遮罩，讀值列顯示目前顏色與來源分型。回測不偷看未來：確認日當天不換色，次一交易日才換。
- 相鄰同類分型重疊合併（頂/底鏡像）：分型範圍最左為極值棒前一根、最右為確認棒；相鄰同類分型前者最右 ≥ 後者最左即合併——底保留低點較低者、頂保留高點較高者，涵蓋量加總、範圍取聯集、連續重疊鏈式合併，讀值列顯示「合併N個」。星號比較與日K遮罩改用合併後序列；回測時後一分型確認後才合併，不提前偷看。
- 新增指標「日K星號分型遮罩（★底粉紅／★頂粉綠）」：獨立開關、預設關閉，只有星號標記的頂/底分型才切換顏色，無星號分型不影響；其餘同一般遮罩（確認次一交易日生效、以交易日套用全週期、績效區同步、回測不偷看未來）。兩種遮罩互斥，開一種自動關另一種。
- 變更檔案（6 個）：`client/src/App.tsx`、`client/src/chart.tsx`、`client/src/chart.test.ts`、`client/src/indicators.ts`、`client/src/indicators.test.ts`、`DATA-PLAN.md`（同步記錄上述指標與合併規則）。其餘 21 個檔案與 v20 快照相同（server actions/schema、migrations、策略、逐筆 TICK 回測等未變更）。

## code/ 檔案清單

| 檔案 | bytes |
|---|---:|
| `code/AGENTS.md` | 1,068 |
| `code/DATA-PLAN.md` | 35,260 |
| `code/bun.lock` | 19,190 |
| `code/bunfig.toml` | 497 |
| `code/client/build.mjs` | 361 |
| `code/client/index.html` | 615 |
| `code/client/src/App.tsx` | 91,412 |
| `code/client/src/api.ts` | 935 |
| `code/client/src/chart.test.ts` | 3,634 |
| `code/client/src/chart.tsx` | 63,983 |
| `code/client/src/globals.d.ts` | 24 |
| `code/client/src/indicators.test.ts` | 61,553 |
| `code/client/src/indicators.ts` | 33,958 |
| `code/client/src/main.tsx` | 1,151 |
| `code/client/src/strategy.ts` | 8,570 |
| `code/client/src/theme.css` | 1,744 |
| `code/client/tsconfig.json` | 430 |
| `code/drizzle/0001_initial.sql` | 265 |
| `code/drizzle/0002_tx_bars_and_import_catalog.sql` | 1,755 |
| `code/drizzle/meta/_journal.json` | 352 |
| `code/icon.webp` | 33,646 |
| `code/package.json` | 971 |
| `code/server/src/actions.ts` | 32,119 |
| `code/server/src/schema.ts` | 1,606 |
| `code/server/tsconfig.json` | 343 |
| `code/space.json` | 307 |
| `code/tsconfig.base.json` | 635 |

包含前端（`client/src/`，含測試檔）、後端 actions 與 schema（`server/src/`）、Drizzle migrations（`drizzle/`）、`package.json`、`bun.lock`、`bunfig.toml`、TypeScript 設定、`space.json`、`DATA-PLAN.md`、`AGENTS.md` 與 `icon.webp`。

## 還原方式

1. 將 `code/` 內容放回 artifact 目錄（保持結構，`space.json` 在根目錄）。
2. 資料依 v17 全量匯出還原（`gzip -dc data/database.sql.gz | sqlite3 app.db`，還原前確保沒有舊的 `app.db-wal`/`app.db-shm` 殘留），再視需要套用 `data/incremental/` 每日增量。
3. 由 artifact runtime 安裝相依套件並建置（`package.json` 的 `@hatch/space-sdk` 指向 Hatch 本機套件路徑，需在 Hatch 環境中安裝；離開 Hatch 環境須提供相容 SDK 或改寫該層介面）。
4. 重新註冊每日排程：每日 07:56（Asia/Taipei）呼叫 artifact action `importData`，參數 `{"budgetMs":480000,"maxFiles":5000,"refreshCatalog":true}`；每日增量同步至 GitHub 的排程亦需在還原環境重新設定。

## 驗證紀錄（匯出時執行）

- code 27 個檔案與來源逐檔比對 SHA-256：全部一致。
- 密鑰掃描：對 code/ 全檔掃描常見密鑰/token 樣式（private key、GitHub/AWS/Google token、password/secret/api-key 指派等），無命中；資料來源為公開 Drive 資料夾，folder ID 寫在 `code/server/src/actions.ts` 與 `code/DATA-PLAN.md`，不需憑證。
- 用 `sha256sum -c SHA256SUMS`（在 taifex-latest-export/ 下）可驗證全部檔案完整性。
