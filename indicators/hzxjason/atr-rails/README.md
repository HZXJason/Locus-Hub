# Previous-Close ATR Rails · 前收确认 ATR 通道

Use the prior close to set both the centerline and the width for the entire next bar.

Span is the number of bars for the mean midpoint and Wilder ATR. Factor multiplies the prior ATR to set each rail. Observe whether the current price leaves this fixed envelope. OffsetATR shows the signed distance in ATR units and moves intrabar. It stays empty at zero volatility. The rails need Span completed bars. Earlier history can affect the ATR seed.

## 前收确认 ATR 通道

在前一根收盘时确定中线和轨宽，让当前 K 线内的参照水平保持稳定。

Span 为高低价中点均线与 Wilder ATR 的计算周期。Factor 控制上下轨相对中线的 ATR 倍数。观察当前价格是否离开这个固定区间。OffsetATR 显示带方向的 ATR 距离，盘中会变化，波动为零时留空。轨道需积累 Span 根已收盘数据，更早历史可以影响 ATR 初始值。

## Controls · 参数与输出

- Defaults / 默认值 — span = 16, factor = 1.8
- Output keys / 输出键 — basis, upperrail, lowerrail, offsetatr

## Reproducibility · 数值核验

Run the default settings on the 256 synthetic one-minute bars in wave-v1. Check the 21 samples in tests.json by output key and zero-based bar number. Compare the absolute difference against the listed tolerance. The preview uses the same synthetic prices. No future bars are read.

使用默认参数运行 wave-v1 的 256 根合成一分钟 K 线。按输出键与从零开始的序号复核 tests.json 中的 21 个样本，绝对误差不得超过各项给定容差。预览也仅使用这组模拟数据。公式不读取未来 K 线。

Original Locus Hub example · Locus Hub 原创示例 · MIT · Copyright (c) 2026 HZXJason and Locus Hub contributors
