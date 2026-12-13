# 台指期 Tradovate 看盤介面 v17 完整匯出

- Artifact：台指期 Tradovate 看盤介面（slug：`tai-zhi-qi-tradovate-kan-pan-jie-mian`）
- 版本：v17（目前最新版快照）
- 匯出時間：2026-12-13T22:49:57.114789+08:00
- 來源目錄：`/home/hatch/workspace/ts-spaces/tai-zhi-qi-tradovate-kan-pan-jie-mian`
- 匯出方式：原始碼逐檔複製；資料庫先以 SQLite backup API 建立一致性快照，再從快照匯出 SQL dump 與各表 CSV.gz。
- 資料庫 integrity_check：`ok`

## 內容總覽

```text
taifex-v17-export/
├── EXPORT.md          本說明
├── SHA256SUMS         全部匯出檔案的 SHA-256（不含 SHA256SUMS 本身）
├── code/              完整原始碼與設定（保持原目錄結構）
└── data/              資料庫 schema、完整 SQL dump、各表 CSV.gz、manifest.json
```

code/ 共 26 個檔案、326,496 bytes。

## 資料覆蓋

- 已匯入交易日：2011-01-03 ～ 2026-12-11
- catalog 狀態：imported 3,906、fake（非交易日假檔）885、failed 2
- failed 日期保留在 catalog 中（2016-01-28、2026-11-23），每日排程會重試；fake 為來源資料夾中的非交易日假 ZIP。
- 逐筆 TICK 不存資料庫：回測時由 server action `getDayTicks` 即時下載並解析該交易日檔案，因此資料匯出的是 catalog 與 1分/5分/60分/日K彙整表。

## 資料表清單

| 資料表 | 列數 | CSV 檔 | CSV 未壓縮 bytes | CSV.gz bytes |
|---|---:|---|---:|---:|
| `__drizzle_migrations` | 2 | `data/__drizzle_migrations.csv.gz` | 183 | 176 |
| `bars_1d` | 3,906 | `data/bars_1d.csv.gz` | 273,518 | 95,494 |
| `bars_1m` | 3,082,063 | `data/bars_1m.csv.gz` | 208,173,322 | 37,228,101 |
| `bars_5m` | 625,930 | `data/bars_5m.csv.gz` | 42,747,561 | 8,769,124 |
| `bars_60m` | 52,231 | `data/bars_60m.csv.gz` | 3,628,511 | 948,012 |
| `catalog` | 4,793 | `data/catalog.csv.gz` | 440,478 | 204,986 |
| `sqlite_sequence` | 0 | `data/sqlite_sequence.csv.gz` | 9 | 55 |

- `data/schema.sql`：1,781 bytes（建表與索引 DDL）
- `data/database.sql.gz`：49,304,575 bytes（未壓縮 387,258,333 bytes；完整 schema + 全部資料列，為權威還原來源）
- `data/manifest.json`：每張表的欄位、列數、檔案大小與 SHA-256，以及 code 檔案清單與雜湊。
- CSV 有標題列，UTF-8、LF 換行；NULL 以 `\N` 表示（與空字串區分）。`sqlite_sequence` 為 SQLite 內部表，v17 中 0 列，僅匯出標題列 CSV，還原時不需手動建立。

## code/ 檔案清單

| 檔案 | bytes |
|---|---:|
| `code/AGENTS.md` | 1,068 |
| `code/DATA-PLAN.md` | 30,788 |
| `code/bun.lock` | 19,190 |
| `code/bunfig.toml` | 497 |
| `code/icon.webp` | 33,646 |
| `code/package.json` | 971 |
| `code/space.json` | 307 |
| `code/tsconfig.base.json` | 635 |
| `code/client/build.mjs` | 361 |
| `code/client/index.html` | 615 |
| `code/client/tsconfig.json` | 430 |
| `code/server/tsconfig.json` | 343 |
| `code/client/src/App.tsx` | 83,927 |
| `code/client/src/api.ts` | 935 |
| `code/client/src/chart.tsx` | 58,469 |
| `code/client/src/globals.d.ts` | 24 |
| `code/client/src/indicators.test.ts` | 26,607 |
| `code/client/src/indicators.ts` | 20,121 |
| `code/client/src/main.tsx` | 1,151 |
| `code/client/src/strategy.ts` | 8,570 |
| `code/client/src/theme.css` | 1,744 |
| `code/server/src/actions.ts` | 32,119 |
| `code/server/src/schema.ts` | 1,606 |
| `code/drizzle/0001_initial.sql` | 265 |
| `code/drizzle/0002_tx_bars_and_import_catalog.sql` | 1,755 |
| `code/drizzle/meta/_journal.json` | 352 |

包含前端（`client/src/`）、後端 actions 與 schema（`server/src/`）、Drizzle migrations（`drizzle/`）、`package.json`、`bun.lock`、`bunfig.toml`、TypeScript 設定、`space.json`、`DATA-PLAN.md`、`AGENTS.md` 與 `icon.webp`。

## 還原方式

### 1. 只還原資料庫（SQLite）

```bash
gzip -dc data/database.sql.gz | sqlite3 app.db
sqlite3 app.db "PRAGMA integrity_check;"
```

還原後應得到：catalog 4,793 列、bars_1d 3,906、bars_60m 52,231、bars_5m 625,930、bars_1m 3,082,063、__drizzle_migrations 2。此流程已在匯出時實際測試通過（integrity_check = ok，列數與來源一致）。

若只要建空表：`sqlite3 app.db < data/schema.sql`。若要用 CSV 匯入，先套 schema.sql，再逐表匯入（注意 `\N` 需轉回 NULL；一般情況直接用 SQL dump 即可，不需 CSV）。

### 2. 還原成 Muse / Hatch web artifact

1. 將 `code/` 內容放回 artifact 目錄（保持結構，`space.json` 在根目錄）。
2. 依上一節把 `data/database.sql.gz` 還原為 artifact 根目錄的 `app.db`（還原前確保沒有舊的 `app.db-wal` / `app.db-shm` 殘留）。
3. 由 artifact runtime 安裝相依套件並建置（`package.json` 的 `@hatch/space-sdk` 指向 Hatch 本機套件路徑，需在 Hatch 環境中安裝）。
4. 重新註冊每日排程（見下）。

### 3. 在一般環境安裝 / 建置

```bash
cd code
bun install
bun run typecheck
bun run build
```

注意：`package.json` 中 `@hatch/space-sdk` 為 `file:/opt/hatch/skills/spaces/ts-runtime/dist/space-sdk.tgz`，且 client/server 使用該 SDK 的 action、DB 與建置 API。離開 Hatch 環境時，必須提供相容的 SDK 或改寫這層介面，否則無法直接 `bun install` / 執行；原始碼本身完整無缺。

### 4. 每日排程設定

排程不屬於 code，需在還原環境重新註冊：

- 頻率：每日 07:56:15（Asia/Taipei）
- 動作：呼叫 artifact action `importData`，參數 `{"budgetMs":480000,"maxFiles":5000,"refreshCatalog":true}`
- 效果：重新掃描公開 Drive 資料夾（TaifexRPT）找新交易日、匯入新日K資料並重試 failed 日期。資料來源為公開資料夾，不需任何憑證；folder ID 寫在 `code/server/src/actions.ts` 與 `code/DATA-PLAN.md`。

## 未匯出 / 無法匯出的部分

- `node_modules/`、build 產物（`client/dist/`、`server/dist/`、`.space-build/` 等）、TypeScript 快取（`.tsbuildinfo`）、audit 紀錄與 `.harness/` 內部狀態：皆可由原始碼重建，故排除。
- `app.db` 二進位檔與 WAL/SHM：資料已完整以 SQL dump + CSV.gz 匯出，不另附二進位 DB。
- Hatch runtime 與 `@hatch/space-sdk` 本體、artifact 版本歷史（v1～v17）、排程註冊本身、GitHub 連接授權：屬平台狀態，不在 artifact 目錄內，無法隨 code 匯出；還原時依上節重新設定。
- server 記憶體中的逐日 TICK 快取與前端 UI 即時狀態（指標開關、回測位置等）：屬執行期狀態，未持久化，不在匯出範圍。
- 密鑰/憑證：原始碼中無任何密鑰（已掃描確認）；資料來源為公開 Drive 資料夾。

## 驗證紀錄（匯出時執行）

- code 26 個檔案與來源逐檔比對 SHA-256：全部一致。
- 全部 `.gz` 通過 `gzip -t`；CSV 行數 = 列數 + 1（標題列），1分K為 3,082,064 行。
- `database.sql.gz` 實際還原至暫存 SQLite：integrity_check ok，六張表列數與來源一致。
- `schema.sql` 可單獨套用到空資料庫。
- 用 `sha256sum -c SHA256SUMS` 可驗證全部檔案完整性。
