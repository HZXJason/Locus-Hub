# Price and Volume Watch · 量价联合提醒

Expose separate live and completed-bar conditions for a price, direction and volume alert.

Span controls the close average and the earlier volume baseline. Factor requires a volume multiple, initially 1.4. A teal dot needs a close above the average, the open and the previous close. A coral dot uses the reverse. Both need elevated volume. LiveFlag can change intrabar. To review only completed candles, select ClosedFlag in the alert picker and compare with 1 or −1. No notification is created automatically. An unavailable baseline leaves both readings empty for the affected candle.

## 量价联合提醒

组合均价、收盘方向和成交量条件，分别输出盘中提示与收盘确认值。

Span 控制收盘均线和此前成交量均值。Factor 默认要求达到 1.4 倍成交量。放量且收盘高于均线、开盘价和前一根收盘价时画青点，反向条件画红点。LiveFlag 在盘中可能变化。只关注已完成 K 线时，在预警条件中选择 ClosedFlag，与 1 或 −1 比较。指标不会自动建立预警。成交量基准不可用时，该根对应的读数留空。

## Controls · 参数与输出

- Defaults / 默认值 — span = 12, factor = 1.4
- Output keys / 输出键 — meanprice, liveflag, closedflag, updot, downdot

## Reproducibility · 数值核验

Run the default settings on the 256 synthetic one-minute bars in wave-v1. Check the 19 samples in tests.json by output key and zero-based bar number. Compare the absolute difference against the listed tolerance. The preview uses the same synthetic prices. No future bars are read.

使用默认参数运行 wave-v1 的 256 根合成一分钟 K 线。按输出键与从零开始的序号复核 tests.json 中的 19 个样本，绝对误差不得超过各项给定容差。预览也仅使用这组模拟数据。公式不读取未来 K 线。

Original Locus Hub example · Locus Hub 原创示例 · MIT · Copyright (c) 2026 HZXJason and Locus Hub contributors
