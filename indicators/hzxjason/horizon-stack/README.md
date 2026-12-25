# Three-Horizon Alignment · 三窗均线确认

Track price across three ordered windows. A separate readout waits for the slow line to confirm direction.

Quick weights the most recent closes more heavily. Middle and Anchor give equal weight to every bar. FastN, MidN and SlowN default to 6, 18 and 40 bars. Their ranges keep them ordered. ClosedStack uses the previous bar only. A reading of 1 means Quick was above Middle, Middle above Anchor and Anchor rising. The opposite gives −1. Mixed readings give 0. The first confirmed reading needs 42 bars. All three lines use the current chart interval and can move while the candle is open.

## 三窗均线确认

对比短、中、长三个窗口的价格重心，用长均线的方向确认排列。

Quick 对近期收盘价赋予更高权重，Middle 和 Anchor 使用等权均线。FastN、MidN、SlowN 默认分别为 6、18、40 根，取值范围互不重叠。ClosedStack 只读上一根已收盘 K 线。短线高于中线、中线高于长线且长线抬升时为 1，反向为 −1，其余为 0。默认第 42 根起才有确认读数。三条线都使用当前图表周期，盘中会变化。

## Controls · 参数与输出

- Defaults / 默认值 — fastn = 6, midn = 18, slown = 40
- Output keys / 输出键 — quick, middle, anchor, closedstack

## Reproducibility · 数值核验

Run the default settings on the 256 synthetic one-minute bars in wave-v1. Check the 21 samples in tests.json by output key and zero-based bar number. Compare the absolute difference against the listed tolerance. The preview uses the same synthetic prices. No future bars are read.

使用默认参数运行 wave-v1 的 256 根合成一分钟 K 线。按输出键与从零开始的序号复核 tests.json 中的 21 个样本，绝对误差不得超过各项给定容差。预览也仅使用这组模拟数据。公式不读取未来 K 线。

Original Locus Hub example · Locus Hub 原创示例 · MIT · Copyright (c) 2026 HZXJason and Locus Hub contributors
