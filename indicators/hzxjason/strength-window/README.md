# Relative Strength Window · 相对强弱区间定位

Compare RSI with its location inside its own recent range. The two scales can tell different stories.

Period sets the RSI window. HistoryN measures the high and low of that RSI, using 24 readings by default. A blue Location near 100 means RSI is near its local high, even when the amber Strength is moderate. Location shows 50 for a flat window. Use 20 and 80 as visual guides. The default comparison needs 38 bars and can move before the current bar closes. Recursive RSI can change with a longer price history.

## 相对强弱区间定位

对照 RSI 绝对水平与其在近期高低区间内的位置，观察动量是否出现局部变化。

Period 控制 RSI 周期，HistoryN 默认对比最近 24 个 RSI 读数的高低点。蓝色 Location 接近 100 说明 RSI 位于近期高位，此时金色 Strength 本身可能仍然适中。窗口完全持平时定位值为 50。20 和 80 为参考线。默认至少需要 38 根，当前值随盘中价格变化。递推 RSI 会受到历史长度影响。

## Controls · 参数与输出

- Defaults / 默认值 — period = 14, historyn = 24
- Output keys / 输出键 — strength, location

## Reproducibility · 数值核验

Run the default settings on the 256 synthetic one-minute bars in wave-v1. Check the 12 samples in tests.json by output key and zero-based bar number. Compare the absolute difference against the listed tolerance. The preview uses the same synthetic prices. No future bars are read.

使用默认参数运行 wave-v1 的 256 根合成一分钟 K 线。按输出键与从零开始的序号复核 tests.json 中的 12 个样本，绝对误差不得超过各项给定容差。预览也仅使用这组模拟数据。公式不读取未来 K 线。

Original Locus Hub example · Locus Hub 原创示例 · MIT · Copyright (c) 2026 HZXJason and Locus Hub contributors
