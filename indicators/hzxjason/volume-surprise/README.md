# Volume Surprise · 成交量异常倍数

Compare current volume with a baseline fixed before this candle opened.

Lookback averages the previous 20 candles by default. Multiple divides the current volume by that mean. Amber dots mark readings at or above Trigger, initially 2. A zero baseline leaves a gap. Treat reopening spikes cautiously after a halt. Intrabar volume accumulates, so the live ratio changes. ClosedSpike reports the preceding completed bar as 1 or 0 and stays empty when its baseline was unavailable.

## 成交量异常倍数

用本根开盘前已经确定的成交量均值，比较当前放量程度。

Lookback 默认取此前 20 根的成交量均值。Multiple 为本根成交量除以该均值，达到 Trigger 阈值时出现金色圆点，默认阈值为 2 倍。基准为零时留空，停牌后刚恢复的高倍数需谨慎解读。成交量会在盘中累积。ClosedSpike 只显示前一根收盘时是否异常，1 为异常、0 为正常，缺少基准时留空。

## Controls · 参数与输出

- Defaults / 默认值 — lookback = 20, trigger = 2.0
- Output keys / 输出键 — multiple, threshold, spike, closedspike

## Reproducibility · 数值核验

Run the default settings on the 256 synthetic one-minute bars in wave-v1. Check the 17 samples in tests.json by output key and zero-based bar number. Compare the absolute difference against the listed tolerance. The preview uses the same synthetic prices. No future bars are read.

使用默认参数运行 wave-v1 的 256 根合成一分钟 K 线。按输出键与从零开始的序号复核 tests.json 中的 17 个样本，绝对误差不得超过各项给定容差。预览也仅使用这组模拟数据。公式不读取未来 K 线。

Original Locus Hub example · Locus Hub 原创示例 · MIT · Copyright (c) 2026 HZXJason and Locus Hub contributors
