# Prior Range Break · 前区间突破

Keep the current candle out of the high and low calculation so a new extreme cannot move its own threshold.

Window selects completed candles, initially 18. PriorHigh, PriorLow and Midpoint stay fixed throughout the current bar. ClosedBreak shows whether the preceding close finished above its prior range (1), below (−1), or inside (0). A wick through a boundary alone does not count. The rails require Window completed bars and the signal needs one more close.

## 前区间突破

剔除当前 K 线后计算前期高低点，避免本根新高或新低同时抬高突破门槛。

Window 选择已完成的 K 线数量，默认 18 根。PriorHigh、PriorLow 和 Midpoint 在当前 K 线内固定。ClosedBreak 为 1 表示前一根收盘价高于它自己的前区间上沿，−1 表示低于下沿，0 表示仍在区间内。仅影线穿越不计入。轨道需要 Window 根收盘数据，确认信号再多等一根。

## Controls · 参数与输出

- Defaults / 默认值 — window = 18
- Output keys / 输出键 — priorhigh, priorlow, midpoint, closedbreak

## Reproducibility · 数值核验

Run the default settings on the 256 synthetic one-minute bars in wave-v1. Check the 21 samples in tests.json by output key and zero-based bar number. Compare the absolute difference against the listed tolerance. The preview uses the same synthetic prices. No future bars are read.

使用默认参数运行 wave-v1 的 256 根合成一分钟 K 线。按输出键与从零开始的序号复核 tests.json 中的 21 个样本，绝对误差不得超过各项给定容差。预览也仅使用这组模拟数据。公式不读取未来 K 线。

Original Locus Hub example · Locus Hub 原创示例 · MIT · Copyright (c) 2026 HZXJason and Locus Hub contributors
