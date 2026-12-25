# Two-Close Slope Regime · 双收盘斜率状态

Require two closes on the same side of a volatility-adjusted slope threshold before changing state.

Span sets both the linear regression and ATR windows. Pitch measures the fitted slope per bar divided by ATR and can move intrabar. Gate defaults to 0.12. State reads the two prior closed slopes, reporting 1 above Gate, −1 below its negative, and 0 otherwise. The default first state appears on bar 15. Insufficient history and a missing prior ATR leave a gap. A longer ATR seed may affect earlier readings.

## 双收盘斜率状态

连续两根收盘的标准化回归斜率都超过同向阈值后，才显示该方向的状态。

Span 同时控制线性回归与 ATR 窗口。Pitch 为每根回归斜率除以 ATR，盘中会变动。Gate 默认 0.12。State 读取前两根收盘斜率，均高于 Gate 为 1，均低于负阈值为 −1，其余为 0。默认第 15 根起显示状态。历史不足或上一根无法取得有效 ATR 时留空。更早历史会影响初始 ATR。

## Controls · 参数与输出

- Defaults / 默认值 — span = 12, gate = 0.12
- Output keys / 输出键 — pitch, state

## Reproducibility · 数值核验

Run the default settings on the 256 synthetic one-minute bars in wave-v1. Check the 12 samples in tests.json by output key and zero-based bar number. Compare the absolute difference against the listed tolerance. The preview uses the same synthetic prices. No future bars are read.

使用默认参数运行 wave-v1 的 256 根合成一分钟 K 线。按输出键与从零开始的序号复核 tests.json 中的 12 个样本，绝对误差不得超过各项给定容差。预览也仅使用这组模拟数据。公式不读取未来 K 线。

Original Locus Hub example · Locus Hub 原创示例 · MIT · Copyright (c) 2026 HZXJason and Locus Hub contributors
