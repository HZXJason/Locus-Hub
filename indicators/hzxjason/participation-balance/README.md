# Participation Balance · 量加权收盘位置

Weight each close by its position within the candle and the share of volume it represents.

Span sets the volume window and SmoothN the length of the amber average. Balance ranges from −100 at the lows to 100 at the highs. Zero-range candles contribute neutral weight. Missing or negative volumes contribute no weight. A zero total leaves a gap. The current candle can move both readings. These are OHLCV estimates only. They cannot identify trade initiators or reconstruct the order book.

## 量加权收盘位置

根据收盘价在本根区间的位置与成交量占比，衡量近期交易偏向。

Span 为成交量窗口，SmoothN 为金色平滑线的长度。Balance 从收在最低点时的 −100 到最高点时的 100。零振幅 K 线贡献中性值，缺失或负成交量不参与加权，窗口总量为零则留空。两个读数都可能在盘中变化。仅使用 OHLCV 估算，无法识别主动买卖方向或还原盘口。

## Controls · 参数与输出

- Defaults / 默认值 — span = 18, smoothn = 5
- Output keys / 输出键 — balance, smoothed

## Reproducibility · 数值核验

Run the default settings on the 256 synthetic one-minute bars in wave-v1. Check the 10 samples in tests.json by output key and zero-based bar number. Compare the absolute difference against the listed tolerance. The preview uses the same synthetic prices. No future bars are read.

使用默认参数运行 wave-v1 的 256 根合成一分钟 K 线。按输出键与从零开始的序号复核 tests.json 中的 10 个样本，绝对误差不得超过各项给定容差。预览也仅使用这组模拟数据。公式不读取未来 K 线。

Original Locus Hub example · Locus Hub 原创示例 · MIT · Copyright (c) 2026 HZXJason and Locus Hub contributors
