# 增量資料

2026-12-11 之後的新交易日資料，每日同步一檔 `YYYY-MM-DD.csv.gz`，
欄位：tf,s,day,o,h,l,c,v（tf 為 1d/60m/5m/1m，s 為 K 棒起始時間 epoch 秒）。
`.last-synced` 記錄已同步的最新交易日。還原時先載入上層快照，再依日期套用增量檔。
