# Confirmed and Live Minute Blocks · 跨分钟均线确认与预览

Compare the last three completed minute blocks with an estimate that includes the developing block.

Use continuous, UTC-aligned one-minute bars. Minutes defaults to 5. The amber Confirmed line averages the last three completed block closes and updates at the next block boundary. The blue Developing line includes the current price and the last two completed blocks. It can change intrabar. Both series stay blank on slower intervals or until four blocks of minute continuity are observed after a gap. Blocks start on Unix epoch multiples, without exchange session realignment. No secondary feed is requested.

## 跨分钟均线确认与预览

在连续一分钟图上，对照最近三个完整区块的均线与包含当前区块的预估均线。

适用于 UTC 整分钟对齐的连续一分钟图。Minutes 默认 5。金色 Confirmed 对最近三个完整区块的收盘价取均值，在下一区块起点更新。蓝色 Developing 用当前价和前两个完整区块收盘价估算，盘中可变。其他较长周期或缺口后尚未重新积累四个区块的连续分钟间隔时均留空。区块依 Unix 纪元的整数倍对齐，不按交易所开盘时间重置，无需第二路行情。

## Controls · 参数与输出

- Defaults / 默认值 — minutes = 5
- Output keys / 输出键 — confirmed, developing

## Reproducibility · 数值核验

Run the default settings on the 256 synthetic one-minute bars in wave-v1. Check the 11 samples in tests.json by output key and zero-based bar number. Compare the absolute difference against the listed tolerance. The preview uses the same synthetic prices. No future bars are read.

使用默认参数运行 wave-v1 的 256 根合成一分钟 K 线。按输出键与从零开始的序号复核 tests.json 中的 11 个样本，绝对误差不得超过各项给定容差。预览也仅使用这组模拟数据。公式不读取未来 K 线。

Original Locus Hub example · Locus Hub 原创示例 · MIT · Copyright (c) 2026 HZXJason and Locus Hub contributors
