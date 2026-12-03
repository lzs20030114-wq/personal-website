# 非矩形分割的可变形支撑面：几何与机构选项（床板尺度，约 2000 × 900–1500 mm，承 50–100 kg）

检索日期 2026-12-03。凡标「估算」的都是本笔记自己算的，算式写在旁边；凡标「凭记忆、本次未核对」的没有打开原文，不能当出处用。

## 1. 几何基础：三角网格、铰接板镶嵌的自由度、曲率与缝

### Takeaway
把床板做成「板 + 铰」的折纸式曲面时，自由度由边界决定：三角网格的内部自由度 = 边界边数 − 3，四边形网格一般是锁死的（Miura-ori 这类靠对称性才留下 1 个自由度），六边形、五边形的铰接板根本折不动，只能做成各自独立的「块」放在执行器或软膜上。要做出双曲面（鼓包、马鞍），刚性板之间必须开缝或只在顶点相连，缝由弹性膜、鳞片或床垫盖住。

### Cited Findings
- 刚性折纸的定义：分片线性的可展曲面，把面换成刚性板、折线换成铰链就得到一个展开机构；Tachi 列出它在建筑尺度的三条好处：水密的连续面、不靠材料弹性所以在重力下更稳、用很少的自由度控制整体变形。— [Tachi 2010, IASS, "Geometric Considerations for the Design of Rigid Origami Structures"](https://www.tsg.ne.jp/TT/cg/DesignOfRigidOrigamiStructures_tachi_IASS2010.pdf)
- 自由度公式（圆盘拓扑、板不相碰）：DOF = N_Ei − 3·N_Vi − 6·N_L + N_S（内部折线数 − 3×内部顶点数 − 6×孔数 + 冗余约束数）；用欧拉公式改写成 DOF = N_Eo − 3·N_L − 3 + N_S − Σ(k−3)·(k 边形面数)，N_Eo 是边界上的边数。— [Tachi 2010](https://www.tsg.ne.jp/TT/cg/DesignOfRigidOrigamiStructures_tachi_IASS2010.pdf)
- 三角网格（无奇异）：DOF = N_Eo − 3·N_L − 3，「网格的运动完全由边界的构形控制」；例：6 条边界边、3 条销接腿的「三角化三脚架」，内部 3 个变形自由度 + 6 个刚体自由度 = 9，三条腿各约束 3 个，整体静定，腿一固定就成了静结构。— [Tachi 2010](https://www.tsg.ne.jp/TT/cg/DesignOfRigidOrigamiStructures_tachi_IASS2010.pdf)
- 四边形网格：把上式的 Σ 项代入四边形（每面扣 1）得 DOF = N_Eo − 3·N_L − 3 − N_facets + N_S（论文式 (7) 印作「+ 3」，与式 (5) 不一致，按 2 × 2 格手算核对应为「− 3」，疑为原文排印错误）；面数随边界边数的平方增长，所以四边形网格折纸「一般不是刚性可折的」，能折的都靠奇异性（对称性）；好处是恰好 1 个自由度（一个执行器控制全部）且有冗余（拿掉几块板仍能工作）。典型例子是 Miura-ori 和 eggbox。— [Tachi 2010](https://www.tsg.ne.jp/TT/cg/DesignOfRigidOrigamiStructures_tachi_IASS2010.pdf)
- 展平状态是奇异位形：展平时每个顶点都可以沿法向做无穷小的任意位移，这种位移在有限意义上不成立、不能用于结构设计（Tachi 的说法是机构必须「不晃」）。— [Tachi 2010](https://www.tsg.ne.jp/TT/cg/DesignOfRigidOrigamiStructures_tachi_IASS2010.pdf)
- Miura-ori 是 1 个自由度、从展平到完全折叠的机构，用于太阳能板收纳；Resch 与 Christiansen 提出过一种由一张板折出三维穹顶的运动板机构（图示为三角化的 Resch 图案）。— [Tachi 2010](https://www.tsg.ne.jp/TT/cg/DesignOfRigidOrigamiStructures_tachi_IASS2010.pdf)
- 周期性的三角化图案：折角变量数与约束方程数相等，但实际是 2 个自由度的机构，一个是折叠—展开，另一个是改变「卷起轴」的方向；这类板在不同的圆柱形态之间刚性折叠。— [McInerney 等，引述 Tachi 的结果](https://par.nsf.gov/servlets/purl/10308716)；原始论述疑为 [Tachi 2015, Proc. R. Soc. A（PMC4593671）](https://pmc.ncbi.nlm.nih.gov/articles/PMC4593671)（链接归属按检索摘要推断，未打开全文核对）
- 有厚度的板：Tachi 另有一篇专讲厚板刚性折纸（铰线不能再共面，要把板削斜或把铰移到板面），并给出三角化模型自由度的上界。— [Tachi, Thick Rigid Origami, 5OSME](https://origami.c.u-tokyo.ac.jp/~tachi/cg/ThickRigidOrigami_tachi_5OSME.pdf)（只读到检索摘要）
- Resch 图案在力学分析里常按 Schenk–Guest 的「杆 + 铰」桁架模型处理。— [Paulino 组论文](https://paulino.scholar.princeton.edu/document/1121)（只读到检索摘要）
- 用折纸逼近曲面：Dudte、Vouga、Tachi、Mahadevan 从 Miura-ori（1 个可折叠自由度）出发，让四边形单元缓慢变化，用几何构造和约束优化逼近常曲率或变曲率曲面；广义柱面有直接构造，任意曲面用数值算法；文章量化了逼近精度与折痕变密之间的取舍。Nature Materials 15, 583–588 (2016)。— [DOI 10.1038/nmat4540](https://www.doi.org/10.1038/NMAT4540)；[arXiv 1812.08922](https://arxiv.org/abs/1812.08922v1)
- 综述：折纸与剪纸两条路线都受「板近似不可伸长」的限制，要靠折痕与切缝的排布让板获得「表观」的内禀曲率。Callens & Zadpoor, Materials Today 21(3), 241–264 (2018)。— [DOI 10.1016/j.mattod.2017.10.004，TU Delft 存档](https://repository.tudelft.nl/record/uuid:fdb73fe1-0c6e-4a00-b622-ff3aa96d9fb6)
- 开缝的做法（auxetic）：在近似不可伸长的板材（金属板、塑料、皮革）上切缝，板就能在一定限度内均匀伸展，从而用平片逼近球面这类双曲面。Konaković 等, ACM TOG 35(4), 2016。— [CMU RI 页面](https://www.ri.cmu.edu/publications/beyond-developable-computational-design-and-fabrication-with-auxetic-materials)
- 剪纸镶嵌的反问题：给定目标形状，求切缝的数量、大小、方向，让闭合的规则剪纸镶嵌展开后贴合二维或三维目标。Choi, Dudte, Mahadevan, Nature Materials 18, 999–1004 (2019)。— [arXiv 1812.08644](https://arxiv.org/pdf/1812.08644)；[期刊页](https://link.springer.com/article/10.1038/s41563-019-0452-y)
- 「鳞片盖缝」的先例：Liu、Hacker、Daraio 的机器人曲面分四层——两层主动网（人工肌肉，液晶弹性体条 + 可拉伸加热线圈）、一层被动网（骨架）、一层盖片（人工皮肤），能变形并搬动物体。Science Robotics 6(53), eabf5116 (2021)。— [Caltech 存档](https://authors.library.caltech.edu/109120/)

### Inferences
- **把 Tachi 的公式用到床板上（估算，都是代入公式的结果）**：
  - 一块矩形板加一条对角铰：边界 4 条边 → 4 − 3 = **1** 个内部自由度（扭转）。
  - 两块矩形首尾相接、各加一条对角线（即「背板 + 腿板」各切一刀）：边界 6 条边 → **3** 个自由度（两条对角铰 + 一条横铰，无内部顶点，三者独立）。
  - 2 × 2 的矩形格、每格一条对角线：边界 8 条边 → **5** 个自由度（核对：内部折线 8 条 − 3 × 1 个内部顶点 = 5）。
  - 4 × 2 的矩形格（每格 500 × 450 mm）全部加对角线：边界 12 条边 → **9** 个自由度。
  - 不加对角线的矩形格（横铰 + 纵铰）：2 × 2 是 8 − 3 − 4 = 1 个自由度（十字折痕一次只能沿一条线折），3 × 3 是 12 − 3 − 9 = 0，锁死。这解释了为什么常规电动床只有横铰：横铰和纵铰同时存在时，板子不能既抬背又侧倾，除非把矩形切成三角形。
  - 六边形铰接板：每个顶点 3 条折线、3 个约束，单个顶点就是 0 自由度；按公式每个六边形再扣 3。所以六边形（以及五边形、圆）不能做成连续的铰接板，只能是各自独立的块，靠下面的执行器、气囊或软膜决定姿态。
- **边界顶点数 = 所需的升降点数（推论）**：三角化圆盘的内部自由度是 N_Eo − 3，加上升降、俯仰、侧倾 3 个整体自由度正好是 N_Eo，也就是「每个边界顶点下面一个竖向执行器」在一般位置上恰好定住整块板。一块带一条对角铰的矩形 = 4 个角各一个升降点；背板 + 腿板各一条对角线 = 6 个升降点。
- **展平状态要另外处理（推论）**：公式只在折起来以后成立。展平时内部顶点可以上下窜动，人躺上去会把它压下去，所以内部顶点下面要有止挡或托架，或者让板在「平」的名义位置其实保留几度折角。只靠边界支撑的平板状三角网格是不稳的。
- **曲率带来的缝有多大（估算）**：半径 R 的球冠上，测地半径 r 处的周长比平面少约 (r/R)²/6。取 r = 450 mm（半个床宽）：R = 2000 mm 时少 0.84%，周长 2827 mm 上共差约 24 mm，摊到 12 条缝每条约 2 mm；R = 1000 mm 时少 3.4%，共约 95 mm，每条缝约 8 mm。鼓包（正曲率）处板要互相挤或叠，马鞍（负曲率）处开缝。床板尺度的曲率半径大多在 1 m 以上，缝是毫米级，弹性罩面或床垫本身就能吸收。
- 三角形是唯一「每块板自己保持平面、整体又能取任意形状」的铰接分割；四边形要么靠 Miura 式的对称性换来 1 个自由度（形状种类少、但只要一个执行器），要么切成三角形。

### Gaps
- Waterbomb、Yoshimura 图案的自由度没有找到可引用的原文。凭记忆、本次未核对：Yoshimura 是全三角图案，按上面的三角网格公式属多自由度；waterbomb 镶嵌的一般运动是多自由度，对称折叠时是 1 个自由度（Chen、Feng、Ma、Peng、You 2016, Proc. R. Soc. A）。
- Kagome / 旋转多边形镶嵌的具体数字没有核对。凭记忆：Konaković 的三角形连杆网可以局部把长度放大到约 2 倍，对应「缩放因子有界的共形映射」。
- Callens & Zadpoor 综述只读到摘要级信息，分节论点未核对。
- 厚板铰链偏移对床板的影响（6–20 mm 厚的板，铰线不共面）没有找到床具行业的数据。

## 2. 可驱动曲面的先例：单元形状、执行器、行程、单元承载

### Takeaway
现有先例分成两个量级：桌面的「针阵」每根针约 1 N，房间尺度的装置每个单元几十到几千牛。能承人的只有三类：气缸或电缸阵列（Hyposurface、Adapa 模具）、气囊阵列（减压床垫、汽车座椅）、少数几块大板加床用推杆（医用床）。针阵的密度搬不到床上。

### Cited Findings
- inFORM（MIT Tangible Media, UIST 2013）：900 个机械执行器，支持可变刚度的触觉反馈。— [Google Research 论文引述](https://research.google.com/pubs/archive/46730.pdf)；[项目页](https://tangible.media.mit.edu/project/inform)
- TRANSFORM 与 inFORM 用同一套硬件：针的伸出量 100 mm，最大力 1.08 N。— [NIME 2016 论文](https://resenv.media.mit.edu/pubs/papers/nime2016_paper0051.pdf)（该文的针截面写法疑有单位错误，未采用）
- inFORCE：10 × 5 根针，带闭环力控，是另一套硬件。— [项目页](https://tangible.media.mit.edu/project/inforce)
- Aegis Hyposurface（dECOi / Mark Goulthorpe）：一说 896 个气动活塞，MIT 论文说原型控制 500 多个执行器使柔性表面变形；活塞长 26 in（660 mm）、行程 22 in（559 mm）；带蒙皮运行时超过推荐载荷，活塞密封圈磨损加快。两个来源的执行器数量不一致。— [we-make-money-not-art](https://we-make-money-not-art.com/aegis_hyposurfa/)；[MIT 论文](https://dspace.mit.edu/handle/1721.1/40412)
- Kinetic Rain（ART+COM，新加坡樟宜机场，2012）：1216 个铜包铝水滴、1216 台电机，每个水滴 180 g，覆盖 75 m²，高 7.3 m。— [ART+COM](https://artcom.de/?p=875)；[Wikipedia](https://en.wikipedia.org/wiki/Kinetic_Rain)
- BMW Kinetic Sculpture（ART+COM, 2008）：714 个金属球挂在细钢丝上，6 m² 的场地。— [ART+COM](https://artcom.de/?p=528)
- Adapa 可重构模具：最大一台 8.2 × 5 m，最小曲率半径 400 mm（有项目在做 200 mm）；机型 1–16 m²，建筑上常用 2 × 3 m 一块板；激光定位公差 0.2 mm/m；曲率下限由膜的构造决定（2015 年原型约 0.4 m）。— [CompositesWorld](https://compositesworld.com/products/adapa-reconfigurable-mold-technology-replaces-one-off-fabrication)；[Adapa 手册](https://www.metyx.com/wp-content/uploads/2021/04/ADAPA-Brochure-2021-1.pdf)；[GRCA 2015 论文](https://grca.org.uk/pdf/congress-2015/03%20Adaptive%20mould%20-%20A%20cost-effective%20mould%20system%20linking%20design%20and%20manufacturing%20of%20double-curved%20GFRC%20panels.pdf)
- 另一个多曲面自适应成形平台（学术）：按 Timoshenko 梁理论算出最佳控制点间距 100 mm，用 6 × 6 执行器阵列。— [Research Square 预印本](https://assets-eu.researchsquare.com/files/rs-7542696/v1/88a964c6e5e5b0a9e7f12de6.html)
- Festo WaveHandling（2013）：216 个波纹管模块（12 × 18），每个 5.2 × 5.2 × 11.5 cm，伸缩约 1–2 cm，整台 93.6 × 62.4 cm；模块上面是波纹管、下面是集成阀和电路，像积木一样拼成矩阵，上面蒙一层面料，靠行波搬运物体；是方格不是六边形。— [Festo 手册](https://www.festo.com/PDF_Flip/corp/Festo_WaveHandling/en/index.html)；[automation.com](https://www.automation.com/article/festo-develops-conveyor-system-that-moves-products)
- 软体行波搬运：硅胶管式行波执行器的搬运速度只有约 3.5 mm/s。— [MDPI 论文](https://www.mdpi.com/2813-6640/2/1/3/html)
- 其他软体曲面：嵌入式气路产生双向行波的建模与实验（[arXiv 2108.07579](https://arxiv.org/abs/2108.07579)）；软操作曲面一文把 WaveHandling 列为先例，并指出这类曲面因非线性而难控（[arXiv 2411.14290](https://arxiv.org/pdf/2411.14290v2)）；环形模块的蠕动式气动搬运，只用压力反馈（[arXiv 2412.06823](https://arxiv.org/abs/2412.06823v1)）；EPFL 的真空驱动软执行器方格模块（[EPFL Infoscience](https://infoscience.epfl.ch/server/api/core/bitstreams/43cbfd27-7040-4b9c-9047-5d3e31c52744/content)）。
- 交替充气减压床垫：Arjo Alpha Trancell Deluxe 为 10 分钟周期、两组气室轮换（1-in-2）；Alpha Active 4 为 10 分钟，可延长到 20 分钟，床垫整体约 8 in（203 mm）高；Pulsair Choice 为四组轮换（1-in-4）、16 分钟周期、泵噪声 33.5 dBA；Rossmax AM20 为 12 分钟。— [Arjo Alpha Trancell Deluxe](https://arjo.com/int/products/pressure-injury-prevention---pip/alternating-pressure/alpha-trancell-deluxe)；[Arjo Alpha Active 4](https://arjo.com/int/products/pressure-injury-prevention---pip/alternating-pressure/alpha-active-4)；[Pulsair Choice 规格](https://ilsau.com.au/wp-content/uploads/2019/11/Pulsair-Choice-System-Specifications.pdf)；[Rossmax AM20](https://healthmanagement.org/products/view/hospital-bed-mattress-alternating-pressure-am20-rossmax-international)
- 汽车多轮廓座椅：Continental 与 Mercedes 的气垫系统用 14 个可单独驱动的气囊；一台气泵供气，阀线性控制；老款 C 级靠背里两个气室做腰托、两侧各一个、坐垫前端一个调长度。— [WardsAuto](https://www.wardsauto.com/news/archive-wards-the-most-comfortable-car-seats-in-the-world/783670/)；[Continental 气动座椅系统](https://www.continental-automotive.com/en/components/seat-comfort-system/pneumatic-seat-systems.html)

### Inferences
- 对照表（承载一栏除标注外是本笔记按来源数字的归类）：

| 先例 | 单元 | 执行器 | 行程 | 单元承载量级 | 能否承人 |
|---|---|---|---|---|---|
| inFORM / TRANSFORM | 方针，900 根 | 电机推杆 | 100 mm | 约 1 N（来源数字） | 否 |
| Kinetic Rain / BMW | 悬挂的球、水滴 | 每个一台电机 | 米级 | 约 2 N（180 g） | 否 |
| Festo WaveHandling | 52 mm 方格 | 气动波纹管 | 10–20 mm | 搬运小件 | 否 |
| Hyposurface | 三角面板墙 | 气动活塞 | 559 mm | 带蒙皮即超载 | 否（且很吵，见下） |
| Adapa 模具 | 膜 + 执行器阵列 | 电动 | 曲率半径 ≥ 400 mm | 承湿混凝土、复材铺层 | 量级够，但慢、只为定形 |
| 交替充气床垫 | 横向长条气室 | 气泵 + 阀 | 气室高度以内 | 承全身 | 是 |
| 汽车多轮廓座椅 | 14 个气囊 | 气泵 + 阀 | 厘米级 | 承上身局部 | 是 |
| 医用床侧倾 | 整块床面 | 床用推杆 | ±15° | 250 kg | 是 |

- 能承人的先例都满足「单元少（十几个以内）或单元是气囊」。针阵思路在床上不成立，原因是每个单元都要按人坐在上面来设计（见第 3 节估算）。
- 气囊的好处是泵可以放远，床边只剩阀的声音（33.5 dBA 的泵已有产品）；坏处是位置不可精确控制、充放慢。

### Gaps
- inFORM 针的截面、间距、执行器型号本次没有读到原文（UIST 论文 PDF 超出抓取大小）。凭记忆、未核对：针截面约 9.5 mm 见方、间距约 3 mm、30 × 30 排列、电动滑杆电位器经推拉杆驱动。
- Hyposurface 的三角面板尺寸、速度、噪声没有找到数字；「很吵」是对气动活塞阵列的一般判断，没有出处。
- 没有检索到：Materiable、PneUI、aeroMorph 的具体参数；多点成形（multi-point forming）；可变几何桁架；Stewart 平台阵列；张拉整体曲面。这些在本次检索配额内没有覆盖，报告里如要引用需另查。
- ROHO 气囊坐垫的单元尺寸没有查到。凭记忆、未核对：单元高度有约 5.5 / 8.5 / 10 cm 三档，单元之间连通、靠空气在单元间流动均压，不是主动驱动。
- 汽车座椅气囊的工作压力（kPa）没有查到。
- 两条只看到链接、没有读内容的线索：Cornell 的一种机器人曲面（[ICRA 2019](https://arl.human.cornell.edu/linked%20docs/Design%20and%20Char%20ICRA%202019.pdf)）、Stanford 的气动卷尺式执行器（[Hammond ICRA 2017](https://shape.stanford.edu/research/pneumaticReelActuator/Hammond_ICRA_2017.pdf)）。

## 3. 人体尺度：有意义的分辨率、最少几个独立区域、力与噪声

### Takeaway
隔着床垫，小于床垫厚度的单元没有意义；有意义的区域大小是 250–450 mm，也就是骨盆、肩这一级。整块床面任意方向倾斜只要 3 个升降点；「抬背 + 侧倾 + 抬一个角」用 4–6 个执行器就够。力的量级是每个执行器几千牛，正是现有床用推杆的规格；噪声 48–50 dB 在卧室里听得见。

### Cited Findings
- LINAK LA40：1500 / 4000 / 6000 / 8000 N 四个版本，最大速度 16 mm/s（未分版本给出），IPX6；厂家只说「低噪声」，产品页没有 dB 值。— [LINAK LA40](https://www.linak.com/products/linear-actuators/la40)
- LINAK LA31：推力最高 6000 N、拉力 4000 N，最大速度 32 mm/s；推力超过 4000 N 时最大行程 250 mm。— [LINAK LA31](https://www.linak.com/products/linear-actuators/la31-careline)；[LA31 手册](https://manualmachine.com/linak/bb3/24076637-user-manual/)
- 捷昌 JC35L9（医用床推杆）：4000 N 与 6000 N 两档，速度 3.9 与 5.9 mm/s，满载约 4 mm/s，噪声 ≤ 48 dB。— [MedicalExpo 上的捷昌页面](https://www.medicalexpo.com/prod/jiecang-linear-motion/product-300619-1003710.html)（经销平台页面，非厂家数据表）
- Moteck FD60：推力 6000 N，空载约 33.3 mm/s，6000 N 满载约 2.9 mm/s，噪声 ≤ 50 dB。— [DirectIndustry 上的 Moteck 页面](https://directindustry.com/prod/moteck-electric-corp/product-112893-1568705.html)（同上）
- 侧向翻身系统的角度：Opera AutoTurn 0–30°，每 30 / 60 / 90 分钟翻一次，要求床有护栏；Leva Turn All 左右交替 30°，另加 5° 反向倾斜防下滑；Wellell Optima Turn 可设 10° / 20° / 30°（靠气室，不是倾斜平台）；Komfitilt 约 22°（最大 25°）。厂家引用的依据是「30° 侧卧比 90° 侧卧压疮更少」的护理指南。— [Opera AutoTurn](https://www.mobilityworld.co.uk/products/opera-autoturn-lateral-turning-system)；[Leva Turn All（EASTIN）](https://www.eastin.eu/en/searches/products/detail/database-hj%C3%A6lpemiddelbasen/id-72997)；[Wellell Optima Turn](https://www.wellell.com/en/products/optima-turn)；[Komfitilt（NHS 资料）](https://berkshirehealthcare.nhs.uk/media/110205505/chst-komfitilt-3-vikta-2025.pdf)
- 医用床整床侧倾：Linet Eleganza 5 侧倾 ±15°，安全工作载荷 250 kg，最大病人体重 185 kg。— [Linet Eleganza 5 手册（美版）](https://www.linet.com/-/media/Media-Catalogue/brochures/7/6/5/BrochureEleganza5US052021-1pdf.pdf)；[产品页](https://www.linet.com/en-US/products/beds-stretchers/med-surg/eleganza-5-us)
- 减压床垫气泵 33.5 dBA。— [Pulsair Choice 规格](https://ilsau.com.au/wp-content/uploads/2019/11/Pulsair-Choice-System-Specifications.pdf)

### Inferences
- **抬半个身体的力矩（估算）**：70 kg 的一半 = 35 kg → 343 N。板长 600 mm、绕一边的铰转动、载荷作用在板中点（力臂 0.3 m）：343 × 0.3 ≈ 103 N·m。加上这块板上的床垫（按 10 kg：98 N × 0.3 ≈ 29 N·m）和板自重（按 5 kg：约 15 N·m），合计约 **150 N·m**。若推杆经 100 mm 的曲柄臂、起始传动角 30°（有效力臂 50 mm），推力 = 150 ÷ 0.05 = **3000 N**。100 kg 的人、800 mm 的背板、上半身按 60 kg 作用在 0.4 m 处：589 × 0.4 ≈ 235 N·m → 约 **4700 N**。所以 4000–6000 N 是这类机构的自然规格，不是余量过大。
- **侧倾需要的行程与时间（估算）**：900 mm 宽的床面绕中线倾 15°，边缘升 450 × sin15° ≈ 116 mm；绕一侧边倾 15°，另一侧升 900 × sin15° ≈ 233 mm；10° 时分别是 78 mm 和 156 mm。按满载 4–6 mm/s，116 mm 要 19–29 s，233 mm 要 39–58 s。行程在床用推杆的范围内（LA31 高载时行程上限 250 mm）。
- **「移动重心」实际移动多少（估算）**：倾角 θ 时沿床面的重力分量是 g·sinθ，10° 时为 0.17 g，70 kg 的人受约 119 N 的侧向力；床垫面料与衣物的摩擦系数一般大于 0.18，人不会滑走，变的是压力分布和人感受到的方向。若转轴在床板面、人体重心在其上方约 250 mm（床垫厚度 + 半个躯干厚度），10° 倾斜带来的重心水平位移约 250 × 0.17 ≈ 43 mm。所以设计陈述应写「改变支撑面的朝向和压力分布」，重心本身只移动几厘米；要让人真的滚过去，需要翻身系统那种 20–30°，并且要有护栏或反向倾斜。
- **分辨率（估算）**：泡沫床垫把板上的一个凸起按大约 45° 向上扩散，床垫厚 t 时，床面上的影响范围 ≈ 单元宽 + 2t。t = 150–250 mm 时，小于约 150–200 mm 的单元在人身下分辨不出来。骨盆宽约 35 cm、肩宽 40–45 cm、躯干长 50–60 cm（任务书给的尺寸），所以有意义的区域是 250–450 mm：2000 × 900 的床面最多约 5–6（纵向）× 2–3（横向）= 10–18 个区域。要更细，就得把床垫做薄（≤ 50 mm）或者让气室本身当床垫。
- **各种动作最少要几个独立驱动（推论）**：
  - 抬头：1 个（现有做法）。
  - 整床朝任意方向倾斜（侧倾、对角倾、头高脚低）：3 个升降点托一块刚性床架（三点定一个平面）；若床架一端做成球铰，2 个就够。
  - 抬起一个角（扭转）：矩形板加一条对角铰、4 个角各一个升降点，共 4 个（第 1 节：1 个内部自由度 + 3 个整体自由度）。
  - 抬背 + 两段各自扭转：6 个升降点（第 1 节：3 + 3）。
  - 把人往床边送：侧倾 + 床面的行波，至少需要沿横向 2–3 个可交替起伏的区域；行波按 5 mm/s 升 50 mm 要 10 s，相邻区域错开 10 s，波沿床面的推进速度约 0.04 m/s（估算），是很慢的涌动，不是振动。
- **针阵式床面的代价（估算）**：300 mm 的单元铺满 2000 × 900 约 7 × 3 = 21 个。人可能坐在床边，一两个单元要承整个人的重量（100 kg ≈ 1000 N，再乘安全系数），所以每个单元都得是千牛级执行器，等于 21 台床用推杆；常规电动床用 2–4 台。重量、成本、噪声都按数量放大。
- **噪声（推论）**：床用推杆标称 48–50 dB，减压床垫的气泵 33.5 dBA。执行器就在睡着的人身下，电动推杆的声音会被听到；若设计意图是在人醒之前缓慢改变姿态，气动（泵放远）或很低的速度更说得通；若动作本身就是叫醒手段，推杆的声音可以算进去。

### Gaps
- 体段质量占比没有读到原表（exrx.net 拒绝访问）。可查的出处：de Leva 1996（[PDF](https://ebm.ufabc.edu.br/wp-content/uploads/2013/12/Leva-1996.pdf)）、Plagenhoef 等 1983（表在 [exrx.net](https://exrx.net/Kinesiology/Segments.html)）。凭记忆、未核对：男性躯干约占体重 43–55%（两套数据口径不同，Plagenhoef 各段相加超过 100%），头约 7–8%，单侧大腿约 10–14%。上面估算里「上半身 60 kg / 100 kg」是按这个量级取的。
- 卧室夜间背景噪声的基准没有核对。凭记忆：WHO 的社区噪声指南给卧室夜间约 30 dB(A)。
- 床垫对板面位移的衰减没有找到实测，45° 扩散是本笔记的简化假设；乳胶、弹簧、分区泡沫的差别未知。
- LINAK 的噪声 dB 值与分版本速度在 29 页的数据表里，本次没有打开；Okin / DewertOkin、TiMOTION 的数据表没有检索到。捷昌、Moteck 的数字来自经销平台页面。
- 没有找到「为叫醒而倾斜床面」的研究（这部分由其他研究者负责，这里只记几何与机构）。

## 4. 少执行器策略：一两个电机带动整片镶嵌

### Takeaway
一个执行器带动整片的路子有三条：用 1 自由度的图案（Miura 类四边形网格，形状固定为一族）；用选择性锁止让同一个驱动做出不同形状（论文里有，尺度都很小）；用气囊托被动的板（一台泵 + 若干阀）。没有找到「单电机 + 选择性锁止」做到家具尺度并承人的已发表例子。

### Cited Findings
- 四边形网格刚性折纸恰好 1 个自由度，「一个执行器即可控制，与整体复杂度无关」，且结构有冗余、拿掉几个元件仍能工作。— [Tachi 2010](https://www.tsg.ne.jp/TT/cg/DesignOfRigidOrigamiStructures_tachi_IASS2010.pdf)
- 一张板折出多种形状：An、Benbernou、Demaine、Rus 研究同一组铰线的自折叠板折成多个预定形状；其中「穿线」模型需要的执行器更少，但能折出的目标形状也更少。Robotica, 2011。— [MIT CSAIL PDF](https://people.csail.mit.edu/nbenbern/Robotica.pdf)；[Autodesk Research 存档](https://research.autodesk.com/app/uploads/2023/03/planning-to-fold-multiple.pdf_recH1d5nHglHbrdXL.pdf)
- 锁止铰产生不同的刚度模式。— [EPFL, RAL 预印本](https://infoscience.epfl.ch/record/255644/files/RAL_preprint-ZZ.pdf?version=1)（只读到检索摘要）
- 自锁折纸：靠面与面贴合（facet-binding）保持构形，不需要额外的锁止件或执行器。— [NSF PAR 10197968](https://par.nsf.gov/biblio/10197968)（只读到检索摘要）
- 充气折纸结构：单一压力输入驱动出多种变形模式。— [KU Leuven 存档](https://lirias.kuleuven.be/retrieve/671066)（只读到检索摘要）
- 单自由度机构利用分岔点切换多种构形（仿千足虫的可重构机器人）。— [Oxford ORA](https://ora.ox.ac.uk/objects/uuid:8ee9a34f-1c66-4d02-afeb-cc6c869beeb2/files/s5x21th72h)（只读到检索摘要）
- 层级折纸：一个结构用不到 3 个驱动自由度切换到一万种以上的构形。— [NSF PAR 10529860](https://par.nsf.gov/biblio/10529860/media/xml)（只读到检索摘要，标题与作者未核对）
- 2026 年的预印本：在一张板上选择性触发双稳态凹坑阵列，定义可重编程的铰线网络，在多个稳态之间切换。— [arXiv 2605.01531](https://arxiv.org/pdf/2605.01531)（只读到检索摘要）
- 气路方案的现成结构：一台泵 + 线性控制的阀 + 多个气囊（汽车座椅 14 个气囊）。— [Continental](https://www.continental-automotive.com/en/components/seat-comfort-system/pneumatic-seat-systems.html)；[WardsAuto](https://www.wardsauto.com/news/archive-wards-the-most-comfortable-car-seats-in-the-world/783670/)

### Inferences
- 对作者已有的工具最顺手的三种做法（推论）：
  1. **1 自由度图案 + 一台推杆**：把床面做成 Miura 类或其变体，一个输入驱动全部折线。能做的只有这一族形状（一种起伏），做不了「任意方向」。优点是机构可以用平面连杆求解器逐截面核对。
  2. **多自由度的三角化板 + 锁止铰**：例如 2 × 2 加对角线的板有 5 个内部自由度，若每条铰线可锁，一两台推杆配不同的锁止组合就能做出抬背、左倾、右倾、抬一角几种形状。锁止件要承受第 3 节算出的 100–250 N·m 量级的力矩，这是真正的难点，论文里的锁止都在厘米尺度。
  3. **被动的多边形板浮在气囊上**：三角形、六边形或圆形的板各自独立（第 1 节：它们本来就不能铰成一片），下面按区域分 4–8 个气囊。泵放在远处。形状精度低，但六边形、圆形在这里才有正当理由——它们是「块」，不是「折面」。
- 凸轮轴行波：一根轴上若干相位错开的凸轮顶起一排板，可以用一台电机做出沿床长方向的行波（推论，没有检索到床或家具尺度的出处；动态雕塑里有这种做法，凭记忆、未核对）。它只有一种波形，幅度固定。
- 肌腱驱动：作者做过的三腱触手就是「少量驱动 + 被动柔顺」的例子；搬到床面上，腱要承受的是千牛级的力，卷线机构与导向的摩擦、蠕变是主要问题（推论）。

### Gaps
- 没有找到用离合器或制动器做「一个电机、多种曲面」的形状显示或家具的论文；检索到的锁止与多稳态例子都是厘米到分米尺度，不承人。凭记忆、未核对：Stanford 有用静电制动器做高分辨率触觉针阵的工作（Zhang & Follmer），也是小尺度。
- 能承 100–250 N·m 的小型可锁铰（棘爪、电磁制动、液压锁）在床具或家具里的现成件没有查。
- 上面带「只读到检索摘要」的条目，报告引用前应打开原文确认标题与结论。

## 5. 对角与非横向的铰线；家具、担架、座椅里的先例

### Takeaway
几何上，对角铰是让矩形床板获得侧倾和扭转的最省的办法：一条对角线给 1 个扭转自由度，两段各一条对角线给 3 个。医用设备里的做法几乎都是「整块床面侧倾」或「床垫下垫一层翻身气囊」，没有检索到带对角铰的床板产品。

### Cited Findings
- 三角网格的自由度由边界边数决定，「运动完全由边界构形控制」；三条腿支撑的三角化曲面在腿定位后成为静结构。— [Tachi 2010](https://www.tsg.ne.jp/TT/cg/DesignOfRigidOrigamiStructures_tachi_IASS2010.pdf)
- 医用床的侧倾是整块床面绕纵轴转：Linet Eleganza 5 为 ±15°。— [Linet 产品页](https://www.linet.com/en-US/products/beds-stretchers/med-surg/eleganza-5-us)
- 翻身系统多数是垫在床垫下面的独立装置，或者就是床垫里的气室：Opera AutoTurn 装在床垫下、0–30°；Leva Turn All 垫在配套床垫下、30° 加 5° 反向倾斜；Wellell Optima Turn 用交替气室、10–30°，厂家称可把翻身所需护理人数从 2–3 人减到 1 人。— [Opera](https://www.mobilityworld.co.uk/products/opera-autoturn-lateral-turning-system)；[Leva（EASTIN）](https://www.eastin.eu/en/searches/products/detail/database-hj%C3%A6lpemiddelbasen/id-72997)；[Wellell](https://www.wellell.com/en/products/optima-turn)
- 汽车座椅用气囊做局部轮廓（腰托、侧翼、坐垫长度），而不是分割硬板。— [WardsAuto](https://www.wardsauto.com/news/archive-wards-the-most-comfortable-car-seats-in-the-world/783670/)

### Inferences
- **几条对角线能做什么（推论，依据第 1 节的公式）**：
  - 整块床板一条对角铰 + 四角升降：升降、俯仰、侧倾、扭转四样都有，「抬起一个角」是它的本征动作。
  - 背板、腿板各一条对角线：背板可以一边高一边低地抬起，等于抬背的同时把上身往一侧送；腿板可以反向扭，形成沿身体长轴的扭转。
  - 两条对角线方向相同（都是「/」）与相反（「/」和「\」）给出的动作不同：相同时两段的扭转连成螺旋，相反时在横铰处形成一个尖点（V 形谷或脊），后者更像把人往一个角落聚拢或推开。这一点建议用作者的连杆求解器或纸模型直接验证。
  - 放射状分割（从骨盆位置向四周发出折线）在几何上是一个高度数的单顶点：n 条折线的单顶点有 n − 3 个自由度，6 条折线有 3 个。骨盆是身体最重的部位，把顶点放在骨盆下面意味着最重的载荷压在铰线交汇处，结构上最不利；把顶点放在床面之外（折线延长后在床外相交，即锥面的展开）可以避开。
- 行业里选「整块侧倾」或「气囊」而不选对角铰，可能的原因（推论）：床垫是矩形分区的，对角折线会让床垫起皱；护栏、床头板都沿矩形边安装；整块侧倾只要 1–2 个执行器。概念设计若采用对角铰，应当同时回答床垫怎么跟着折。

### Gaps
- 没有检索到：牙科椅、手术台分腿板、救护椅、3D 轮廓座椅的具体机构数据；折纸家具、Zaha Hadid 等的动态家具概念；可变形家具的专利。本次检索配额用在了几何与执行器数据上，这一块需要另查设计媒体与专利库（建议检索词：split leg section operating table、lateral tilt table top、origami furniture rigid foldable、transformable furniture patent diagonal hinge）。
- 没有找到任何带对角铰线床板的产品或专利；「不存在」不能由此断定，只能说本次没查到。

## 6. 实际问题：夹手、盖缝、床垫贴合、维护、成本、重量，概念设计能否自圆其说

### Takeaway
概念设计可以成立的前提是把规模压在「4–8 个床用执行器或气囊区、三角化或独立块、一层连续的弹性罩面」以内，并在图上交代展平状态的支撑、板缝的夹手防护和床垫如何跟随。几十个独立驱动单元的方案在承载、噪声、成本上都说不通。

### Cited Findings
- 带蒙皮运行使执行器超载、密封件磨损加快（Hyposurface 的实测教训）。— [MIT 论文](https://dspace.mit.edu/handle/1721.1/40412)
- 自适应模具的最小曲率半径由膜的构造决定（Adapa 原型约 0.4 m）。— [GRCA 2015 论文](https://grca.org.uk/pdf/congress-2015/03%20Adaptive%20mould%20-%20A%20cost-effective%20mould%20system%20linking%20design%20and%20manufacturing%20of%20double-curved%20GFRC%20panels.pdf)
- 软曲面因非线性而难以控制其上物体的运动。— [arXiv 2411.14290](https://arxiv.org/pdf/2411.14290v2)
- 侧向翻身装置要求床有护栏；30° 侧倾的产品另加 5° 反向倾斜防止下滑。— [Opera AutoTurn](https://www.mobilityworld.co.uk/products/opera-autoturn-lateral-turning-system)；[Leva Turn All](https://www.eastin.eu/en/searches/products/detail/database-hj%C3%A6lpemiddelbasen/id-72997)
- 床用推杆在满载下只有约 3–6 mm/s，标称噪声 48–50 dB。— [捷昌 JC35L9](https://www.medicalexpo.com/prod/jiecang-linear-motion/product-300619-1003710.html)；[Moteck FD60](https://directindustry.com/prod/moteck-electric-corp/product-112893-1568705.html)
- 鳞片式盖片可以在变形的同时保持表面连续并承托物体（实验室尺度）。— [Liu、Hacker、Daraio 2021](https://authors.library.caltech.edu/109120/)
- 四边形 1 自由度图案的冗余使它在缺失几个元件时仍能工作。— [Tachi 2010](https://www.tsg.ne.jp/TT/cg/DesignOfRigidOrigamiStructures_tachi_IASS2010.pdf)

### Inferences
- **夹手**：相邻刚性板之间的缝在运动中开合，是剪切点。可行的处理（推论）：铰线处用连续的柔性铰带（没有敞开的缝）；板缘倒大圆角并让缝要么始终小于手指、要么始终大于手掌；整个板面上面蒙一层连续罩面，下面用裙边围住。板数越多、缝的总长度越长：4 × 2 加对角线的三角化板，内部铰线总长约 3 × 0.9 + 1 × 2.0 + 8 × 0.67 ≈ 10 m（估算：3 条横铰、1 条纵铰、8 条对角线各约 0.67 m）。
- **盖缝**：床板尺度的曲率下缝是毫米级（第 1 节估算），一层有弹性的针织罩面就够，不需要鳞片；鳞片在这里更多是造型选择。
- **床垫贴合**：床垫是整件设计里最大的低通滤波器。整块泡沫床垫抗扭、抗双向弯曲，会抵消对角铰的动作；需要分区切槽的泡沫、独立袋装弹簧，或让床垫自己也按同一套折线分块（推论）。
- **展平状态的稳定**：三角化板展平时内部顶点要有止挡（第 1 节）。可以把止挡画成固定在下层床架上的托座，板落平时坐在上面，人正常睡觉时所有载荷走托座、不走执行器。这同时解决了执行器长期受载和断电时的安全问题（推论）。
- **维护与重量（估算）**：按每台床用推杆约 1–2 kg、6 台加控制盒与电源约 10–15 kg（单台重量是本笔记的量级估计，没有数据表出处），与常规 2–4 台电机的电动床同一量级。21 个单元的针阵方案是其 3–5 倍，且任一单元失效都会在床面上留下一个坑或一个包。
- **值得画的两三个方向（推论，供取舍）**：
  1. **对角铰的三角化床板，4–6 个升降点**：自由度可以用 Tachi 的公式写在图上（1、3、5），动作有抬背、侧倾、抬一角、沿身体长轴的扭转。几何清楚、执行器数量与现有电动床相当，最容易自圆其说。难点是床垫跟随和展平支撑。
  2. **独立的多边形块（六边形、三角形或圆）浮在 4–8 个气囊区上，上面一层连续罩面**：非矩形的形状在这里有几何上的理由（它们不能铰成片，只能做块）；泵放远，安静；能做侧倾、缓慢的行波。难点是位置不精确、充放慢、形状「软」。
  3. **1 自由度的折面或凸轮行波，一台电机**：机构最干净，可用平面连杆求解器逐截面验证，适合做小模型。只能做一种动作，做不了「任意方向」，应当如实写成「一种波」。
- **不建议的方向**：桌面针阵的放大版（几十个千牛级执行器）；用液晶弹性体、形状记忆合金等软执行器直接承人（已发表的都在小尺度）；把六边形或五边形板用铰连成整片（几何上折不动）。

### Gaps
- 床具的夹手与卡陷间隙标准没有核对。凭记忆：IEC 60601-2-52（医用床）规定了护栏与床面之间各区域的间隙尺寸，家用电动床另有各地区的标准；具体数值需查标准原文。
- 没有找到床用推杆的单价、单台重量的厂家数据；成本只能定性比较。
- 没有找到分块床垫跟随非横向折线的实测或产品。
- 本节的方向建议是从前五节的数字推出来的判断，没有经过样机验证；作者做小模型（哪怕是纸板 + 胶带铰）能最快检验对角线方向、展平稳定性这两点。
