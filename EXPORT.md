# 台指期 Tradovate 看盤介面 最新版 code 匯出

- Artifact：台指期 Tradovate 看盤介面（slug：`tai-zhi-qi-tradovate-kan-pan-jie-mian`）
- 對應版本：v20（匯出當下最新版；GitHub 上一版 code 快照為 v17）
- 匯出時間：2026-12-13T23:43:36.998623+08:00
- 來源目錄：`/home/hatch/workspace/ts-spaces/tai-zhi-qi-tradovate-kan-pan-jie-mian`
- 匯出方式：完整原始碼與設定檔逐檔複製，保持原目錄結構；排除 `node_modules/`、build 產物（`client/dist/`、`client/dist-cvm/`、`server/dist/`、`.space-build/`、`.space-build-cvm/`）、TypeScript 快取（`.tsbuildinfo*`）、audit 紀錄、`.harness/` 內部狀態、`app.db`/`app.db-wal`/`app.db-shm` 與任何密鑰/token（原始碼中無密鑰，匯出後已掃描確認）。

## 內容總覽

```text
taifex-latest-export/
├── EXPORT.md          本說明
├── SHA256SUMS         code/ 逐檔與 EXPORT.md 的 SHA-256（不含 SHA256SUMS 本身）
└── code/              完整原始碼與設定（保持原目錄結構）
```

code/ 共 27 個檔案、345,134 bytes。

## 資料未重新匯出

本次只匯出 code，資料未重新匯出。資料維持 GitHub `skpplus01/m1` 上 v17 全量匯出（2011-01-03～2026-12-11、3,906 個交易日，含 `data/database.sql.gz` 與各表 CSV.gz）加上每日增量同步（`data/incremental/YYYY-MM-DD.csv.gz`，基準日 2026-12-11）。還原資料方式見 v17 的 EXPORT.md。

## 相對 v17 code 快照的變更

- X 軸交易日修正：日K軸標籤與十字線標籤改用交易日顯示（不再用前一晚夜盤起始時刻曆日）；盤中週期夜盤日期顯示交易日、時間保留實際時刻。交易清單進出場時間、計算範圍、分型確認時間、績效區游標、回測 tick 時間一併改為交易日日期。
- 分型往回找門檻新規則（頂/底鏡像）：更新暫時底點時若新暫時底點 H 高於前一根 H，往回逐根找第一根 H 高於新暫時底點 H 的K棒，以其 H 為確認門檻前H；往回找到前一個底分型確認棒那根仍找不到，就放棄該暫時底點。頂分型鏡像（往回找第一根 L 低於新暫時頂點 L 者為前L，找到前一個頂分型確認棒仍找不到就放棄）。其餘分型規則不變（形成條件、極值突破優先於確認、嚴格大於/小於、涵蓋量與金色星號等）。
  - 連帶結果（使用者已確認符合預期）：2024-02-20 暫時底點依新規則放棄、不標底分型；2026-07-09 暫時底點前H往回掃至 47,500，07-10 未突破、不再於 07-10 確認；2026-07-01 頂分型維持。
- 新增 `client/src/chart.test.ts`（X 軸交易日標籤回歸測試）；`client/src/indicators.test.ts` 增加往回找門檻規則回歸案例。
- `DATA-PLAN.md` 同步更新上述規則與修正紀錄。
- 其餘檔案與 v17 快照相同（server actions/schema、migrations、策略、指標開關、逐筆 TICK 回測等未變更）。

## code/ 檔案清單

| 檔案 | bytes |
|---|---:|
| `code/AGENTS.md` | 1,068 |
| `code/DATA-PLAN.md` | 33,097 |
| `code/bun.lock` | 19,190 |
| `code/bunfig.toml` | 497 |
| `code/client/build.mjs` | 361 |
| `code/client/index.html` | 615 |
| `code/client/src/App.tsx` | 84,090 |
| `code/client/src/api.ts` | 935 |
| `code/client/src/chart.test.ts` | 2,040 |
| `code/client/src/chart.tsx` | 59,245 |
| `code/client/src/globals.d.ts` | 24 |
| `code/client/src/indicators.test.ts` | 36,976 |
| `code/client/src/indicators.ts` | 23,102 |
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
