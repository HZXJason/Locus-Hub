# Writing a standalone indicator · 编写独立指标

Start from the effect you want to observe. Decide whether it belongs on the price chart (`MAIN`) or on a separate scale (`SUB_PANE`). The [example manifest](../indicators/locus/atr-rails/manifest.json) and [numerical checks](../indicators/locus/atr-rails/tests.json) illustrate the exact field names.

先说明要观察的量。与价格同尺度的线放在主图，振荡值、比率等通常放在独立副图。参数和输出键必须采用编译器实际返回的拼写。

## A five-bar average · 五根均线

```text
Window := INPUT(5, 2, 40, 1, "Average bars");
Average : MA(C, Window), #24c6bc, LINETHICK2;
Previous : REF(Average, 1), #f0ad40, DASHED;
```

`:=` stores an intermediate series or declares an input. A single `:` exposes an output. End statements with `;`. The five arguments above are default, minimum, maximum, positive step and label. Use numeric, bounded inputs. The two lines have price units. Use `MAIN` for this example. If a formula declares `INDICATOR`, match its overlay setting to the manifest placement. Do not select an external timeframe.

`O H L C V` represent open, high, low, close and volume. Typical tools include `MA`, `EMA`, `HHV`, `LLV`, `ATR`, `RSI`, `REF`, `IF`, `MAX` and `ABS`. Output keys are taken from validation results. Keep names stable so saved styles, plans and alert references retain their meanings.

`:=` 定义参数或中间量，`:` 输出序列，分号结束一条语句。示例的五个输入参数依次为默认值、最小值、最大值、正步长和标签。主图使用 `MAIN`。若源码包含 `INDICATOR`，主副图声明须与清单一致。输出键以编译器校验结果为准，后续更新应保留原意和拼写。

## Timing and edge cases · 时序和边界

- `Average` includes the developing close and may change before confirmation. `Previous` uses the prior completed bar. Both use only history. Leave insufficient history unplotted. In the example, the first average is at index 4 and the first previous value at index 5.
- Compare a breakout with `REF(HHV(H, Window), 1)` to exclude the current high. Avoid future offsets or calculations that write back to past bars. To display a developing estimate, label it separately. Describe gaps, day boundaries, timezone assumptions and any chart interval restriction.
- Protect denominators with a positive range test. Use `NA` for an unavailable value. A flat bar, zero volume or missing history should not produce an arbitrary signal. A meaningful zero may be preferable for a neutral condition. Explain that choice.
- Use clearly distinguished hex colors and add a dash or thickness difference so color is not the only cue. Check both themes. Use `HISTOGRAM` for comparable values about a baseline and `NODRAW` for a numeric channel used by a condition. Keep one visible output. Inspect the actual chart, including zoom and the first visible bar.
- V1 accepts standalone numerical series. Keep up to 16 numeric inputs, 16 outputs and 16 reference levels, no external feeds, snapshots, imports, Pine, orders or alert emitters. Use a hidden numeric series for a user-configured alert. Keep functions simple and warmup below 2,001 bars. At least one output needs a finite fixture value. The reviewer checks default and extreme input settings and enforces limits on expression size, memory and execution.

盘中均值随价格变化。`REF(Average, 1)` 读取上一根完整 K 线。样本不足时留空，避免负偏移、提前读取未来值和回填历史信号。区间突破可用 `REF(HHV(H, Window), 1)` 排除当前最高价。跨分钟绘制需明确连续性、时区、缺口与收盘规则。分母为零、成交量为零或历史不足时，使用适当的缺失值或有定义的中性值。

颜色之外再用线型或粗细区分，检查深浅主题。`HISTOGRAM` 绘制柱状，`NODRAW` 可提供条件判断所需的隐藏数值。首版最多 16 个数值参数、16 个输出和 16 条参考线。只使用独立序列公式，避免请求外部数据、库、Pine、订单或主动发送提醒。初始回看上限为 2,000 根，默认参数须能在测试样本上产生有效值。

## Reproduce the arithmetic · 数值核对

Run `node tools/wave.mjs` from the repository root. The resulting JSON array contains 256 one-minute UTC bars. All prices are generated in integer cents. Indices 64–95 form a flat zone with zero volume. The timestamp and all inputs are specified by the generator. No feed, randomness or current date is involved.

```sh
node --input-type=module <<'JS'
import { wave } from './tools/wave.mjs';
const bars = wave();
for (const i of [4, 63, 95, 127, 255]) {
  const window = bars.slice(i - 4, i + 1);
  console.log(i, window.reduce((sum, bar) => sum + bar.close, 0) / 5);
}
JS
```

At index 4 the close values are 107.78, 107.77, 107.76, 106.96 and 106.95. Their average is 107.444. The last five closes average 111.914. The preceding average at index 5 should equal 107.444. Compare each finite sample using `abs(actual - expected) <= tolerance`. If the editor returns `average` and `previous` as keys, an example `tests.json` is

```json
{
  "fixture": "wave-v1",
  "checks": [
    { "output": "average", "bar": 4, "value": 107.444, "tolerance": 0.000001 },
    { "output": "previous", "bar": 5, "value": 107.444, "tolerance": 0.000001 },
    { "output": "average", "bar": 255, "value": 111.914, "tolerance": 0.000001 }
  ]
}
```

取 `wave-v1` 默认数据，从零编号。先独立手算再与真实引擎比对。前五个收盘值的均值应为 107.444，下一根显示的上一根均值应相同。最后五根均值为 111.914。测试还应覆盖预热结束、零量平台和平台后的第一段波动。禁止把缺失值写成零来绕过测试。

## Copyable prompts · 可复制提示词

> Read AGENTS.md, PROTOCOL.md and the Hub authoring guide. Write an original standalone indicator for [goal]. Explain the placement, timing, warmup, missing-data behavior and assumptions. Ask for my author and rights information. Produce a complete bilingual package including independently calculated wave-v1 expectations. Verify the actual compiler keys and default styles, run the checks and list anything still unverified. Do not submit or publish.

> 请遵守 AGENTS.md、PROTOCOL.md 与公式指南，为「目标」编写原创 Locus 指标。说明主副图、盘中与收盘差异、历史不足、零量和缺口处理。向我确认署名和授权信息。生成完整双语投稿目录，独立计算 wave-v1 预期值，核对真实编译器返回的键和样式，运行检查并列出未验证项。不要自动投稿或发布。

> Review the requested update to [author/slug]. Keep old output meanings, identify any parameter, placement and style changes, and propose a suitable stable version bump. Recalculate expected values independently. Update both languages and changelog. Keep the prior published release intact.
