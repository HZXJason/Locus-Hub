# Range Compression and Expansion · 波幅压缩与扩张

See how much the recent trading range has widened or narrowed against a slower baseline.

NearN and FarN set short and long windows, initially 5 and 28 bars. Pulse of 20 means the recent average true range is 20 percent wider. Gate places symmetric guides around zero. The guides separate quiet and active periods without assigning price direction. Pulse is blank when the long baseline is zero or the window is incomplete. Current values can change before the close.

## 波幅压缩与扩张

对比近期与长期真实波幅均值，用百分比描述收缩和扩张。

NearN、FarN 分别控制短、长窗口，默认 5 和 28 根。Pulse 为 20 表示短期平均真实波幅高出长期 20%。Gate 控制零线上下两条对称参考线，便于区分平静和活跃阶段，数值不指示价格方向。长期基准为零或样本不足时 Pulse 留空。当前读数在收盘前可能变化。

## Controls · 参数与输出

- Defaults / 默认值 — nearn = 5, farn = 28, gate = 18
- Output keys / 输出键 — pulse, expansion, compression

## Reproducibility · 数值核验

Run the default settings on the 256 synthetic one-minute bars in wave-v1. Check the 15 samples in tests.json by output key and zero-based bar number. Compare the absolute difference against the listed tolerance. The preview uses the same synthetic prices. No future bars are read.

使用默认参数运行 wave-v1 的 256 根合成一分钟 K 线。按输出键与从零开始的序号复核 tests.json 中的 15 个样本，绝对误差不得超过各项给定容差。预览也仅使用这组模拟数据。公式不读取未来 K 线。

Original Locus Hub example · Locus Hub 原创示例 · MIT · Copyright (c) 2026 HZXJason and Locus Hub contributors
