# 选机宝 PickMyPC

从**真实需求**出发的购机决策网站:回答几个问题,帮你定位 笔记本 / 一体机 / 台式整机 / DIY 组装配置单,
列出多渠道参考价(CNY/HKD),并支持敲定、导出最终购买方案。

## 快速开始

```bash
npm install
npm run dev        # 开发:http://localhost:5173
npm test           # 42 项单元/端到端测试
npm run build      # 生产构建 → dist/
npm run preview    # 本地预览生产构建
```

## 功能

1. **需求问卷**:用途(办公/学习/影音/网游/3A/创作/开发/本地AI)**支持多选**(第一项为主用途、权重更高),预算(¥/HK$)、便携性、品牌偏好与回避、升级意愿、DIY 意愿
2. **透明推荐**:按用途规格门槛过滤 + 加权评分,每个推荐都给出"为什么推荐它"
3. **四类方案对比页**:笔记本 / 一体机 / 台式整机&迷你主机 / DIY 配置单
4. **DIY 配置单生成器**:按用途预算份额自动选件(2026-08 高位内存行情已计入),兼容性校验覆盖:
   CPU 插槽 ↔ 主板、DDR 代数、核显显示输出、散热解热能力、电源功率余量(含厂商推荐电源)、机箱板型/显卡限长/散热器限高/冷排支持
5. **配置单微调**:任一部件可下拉替换,兼容性实时重校验,存在硬性冲突时禁止敲定
6. **购买渠道比价**:京东 / 天猫 / 拼多多百亿补贴 / 华为商城 / Apple CN·HK / 丰泽 / 百老汇 / 卫讯 / HKTVmall / Shoppy / csl / Amazon US 等,标注日常价/促销价/补贴价
7. **最终方案页**:双币合计(CNY+HKD)、复制文本方案、下载 JSON、localStorage 自动保存

## 使用说明

```bash
npm install && npm run dev   # 打开 http://localhost:5173
```

1. 首页点「开始需求问卷」,按提示选择用途(可多选)、预算、便携性、品牌偏好等
2. 推荐结果页有四个标签:笔记本 / 一体机 / 台式整机&迷你主机 / DIY 组装配置单
3. 成品卡片上可勾选购买渠道(价格自动按所选币种折算),点「敲定这个方案」
4. DIY 标签页可「进入配置单微调」,替换配件实时重校验兼容性,冲突清零后才能敲定
5. 方案页自动保存到浏览器;下次打开首页可一键查看上次方案
6. 价格快照仅供参考,下单前以渠道页面实时价为准

## 数据说明(重要)

- 所有价格为 **2026-08-24 调研快照**,来源包括:IT之家、ZOL 中关村在线、太平洋电脑网、什么值得买、逛丢、上海证券报/经济日报华强北探市、Apple 官网、丰泽/百老汇/卫讯/HKTVmall/price.com.hk、**电器帮 ElecBoy(elecboy.com.hk,Apple 港行基准价)**、**中田電腦 CentralField(centralfield.com,深水埗 DIY 硬件龙头)** 等;每条价格带 `updatedAt`。
- 香港渠道观察(2026-08):内存类香港比大陆便宜约 10–23%,Apple 官方定价香港低约 8%,显卡现货两地趋同;CentralField 部分"配机价"存在 10–15% 隐藏折扣(未计入单品标价)。
- 未能核实到可靠报价的项目**宁缺毋滥**(如联想刃7000K 现价未入库)。
- 少数物理参数(非公版显卡长度、机箱限高、240/360 水冷标称解热)取该级别产品的行业典型值,用于兼容性演示。
- 汇率基准:1 CNY ≈ 1.156 HKD(2026-08 外管局中间价);Amazon US 价格以 USD 存储、按 1 USD ≈ 6.76 CNY 折算展示。

## 更新价格

```bash
node scripts/update-prices.mjs --validate            # 校验数据结构
node scripts/update-prices.mjs --export prices.csv   # 导出 118 条价格记录
# 人工核价后修改 CSV 的 price 列(priceType/updatedAt 可一并更新)
node scripts/update-prices.mjs --import prices.csv   # 无损合并回 JSON
```

电商页面价格由 JS 渲染且反爬严格,故交付"人工核价 + 脚本批量回写"工作流而非爬虫;
核价入口清单见 `scripts/update-prices.mjs` 文件头注释。

## 架构

```
src/
  types.ts          领域类型(Product/Component/BuildSpec/NeedsProfile/Plan…)
  data/             种子数据(JSON):laptops/desktops/components/channels/meta
  lib/
    currency.ts     CNY/HKD/USD 换算与格式化
    pricing.ts      最优渠道价、跨币种取价
    psu.ts          电源功耗估算(峰值功耗×1.35 与厂商推荐取大)+档位选取
    compat.ts       兼容性纯函数校验器(error/warn 两级)
    builder.ts      预算分配选件 + 冲突自动修复 + 降级策略
    recommender.ts  用途权重评分、预算贴合度、空结果放宽回退
    plan.ts         方案条目/合计/文本导出
  components/       Wizard 问卷 / Results 推荐 / BuildEditor 配置单 / PlanPage 方案
tests/              Vitest:42 项(引擎单测 + 数据完整性 + UI 端到端)
scripts/            update-prices.mjs 价格维护工具
docs/               设计文档与实施计划(superpowers 流程产物)
```

## 已知边界

- 推荐基于规格档位与快照价格,不含实时库存/优惠券链路
- DIY 目录聚焦主流价位段;水冷标称解热为厂标口径,极限超频场景请自行留余量
- 港行仅收录有公开定价的商品(Apple 全线、丰泽等),大陆品牌多数无港行 SKU
