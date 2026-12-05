# 厚板折纸（thick-panel origami）：铰轴放在哪、山折谷折、碰撞、可选折法、上面盖软层

> 用途：给「床板 + 220 mm 床垫当成刚块、所有折轴放在床垫顶面」的方案找文献依据。
> 记号：T = 从铰轴量到块底面的厚度（本案约 220 mm 床垫 + 板厚，下文例算取 T = 250 mm）；ρ = 折角（两块从共面转开的角度）；δ = π − ρ。
> 凡标「推断」的是笔者按引文原理做的几何推导，不是文献原话；凡标「转述」的是从二手来源（学位论文综述、摘要、检索摘要）读到的，没有读到原文。

## 问题 1：有哪些厚度处理技术（thickness accommodation），各自保留什么、牺牲什么

### Takeaway
主流技术约七类：轴移位（axis-shift / hinge shift，把铰放到板的上或下表面）、偏置铰（Hoberman）、膜铰（membrane）、楔形板 / 体积修剪（Tachi 2011）、偏置折痕 / 双铰（Ku & Demaine 2016）、空间连杆（Chen, Peng & You 2015，Bennett / Myard / Bricard）、偏置板（offset panel，Edmondson et al. 2014），外加滚动接触铰（Lang et al. 2017）。没有一种同时保住「运动学与零厚度原型相同」「完整 0–180° 行程」「展开时上表面完全平」「单自由度」四样；只折一条直线时，轴移位（门铰）最简单，能从 0 折到 π。

### Cited Findings
- **综述本身**：Lang, R. J., Tolman, K. A., Crampton, E. B., Magleby, S. P., Howell, L. L. (2018) "A Review of Thickness-Accommodation Techniques in Origami-Inspired Engineering", *Applied Mechanics Reviews* 70(1): 010805, DOI 10.1115/1.4039314。笔者没拿到全文（ASME 付费；作者之一 Tolman 的硕士论文 2017 "Developing Hybrid Thickness-Accommodation Techniques for New Origami-Inspired Engineered Systems" 被网站拦截）。据论文页摘要，Tolman 论文还提出了混合技术与「split vertex」技术，并用在可展开的机车头整流罩上 — [Lang et al. 2018 DOI](https://doi.org/10.1115/1.4039314)；[Tolman 2017 BYU 论文页](https://scholarsarchive.byu.edu/etd/6360)
- **Morgan et al. 2016 的对比表**（Table 1，四列：保留运动学 / 保留行程 ROM / 单自由度 / 展开为平；按版式读出的列序，笔者核对过与正文描述一致）：
  - 轴移位（Tachi 2011）：否 / 是 / 是 / 是；「只适用于部分折纹」。
  - 偏置铰（Hoberman 1991, 2010）：否 / 是 / 是 / 是（板厚可变）；只适用于部分折纹。
  - 膜铰（Zirbel et al. 2013）：否 / **是，前提是板间缝 ≥ 2 倍板厚** / 否（缝允许多余活动）/ 是；展开态要在边缘张紧膜。
  - 楔形板（Tachi 2011）：是 / 否 / 是 / 是；楔形限制几何与材料。
  - 偏置折痕（Abel et al. 2015）：否 / 是 / 否 / 是；顶点处要切掉材料防自交。
  - 空间连杆（Chen et al. 2015）：否 / 是 / 是 / 否；「折角与板厚受空间机构限制」。
  - 偏置板（Edmondson et al. 2014）：是 / 是 / 是 / 否；可能要在板上开缺口防自交。
  — [Morgan, Lang, Magleby, Howell 2016, *Mechanical Sciences* 7: 69–77, DOI 10.5194/ms-7-69-2016](https://ms.copernicus.org/articles/7/69/2016/ms-7-69-2016.pdf)
- Morgan et al. 2016 的总原则：把折纸看作耦合的球面机构，「只要转轴位置不变，构件的形状或大小怎么改，运动都相同」 — [Morgan et al. 2016](https://ms.copernicus.org/articles/7/69/2016/ms-7-69-2016.pdf)
- **轴移位 / 门铰**（Tachi 原话）：最简单的厚刚性折纸就是门铰，「转轴位于折线的谷侧」，称为 axis-shift；它也能把没有内部顶点的山谷交替波纹做成厚板折屏，「可以从 0 到 π 完全折叠与展开」。但对有内部顶点的折纹，轴移位后各折线不再共点，每个内部顶点在整个运动中产生 6 个约束（3 转 + 3 移），一般成为过约束、无连续运动；即便在有限个状态上做成相容的图案，也只是多稳态而非刚性可折 — [Tachi 2011, "Rigid-Foldable Thick Origami", Origami⁵](https://origami.c.u-tokyo.ac.jp/~tachi/cg/ThickRigidOrigami_tachi_5OSME.pdf)
- **Hoberman 偏置铰**：Hoberman (1988, US 4,780,344) 用两级厚度的板连接移位后的轴，做出对称 Miura 型 4 度顶点、0 到 π 的单自由度折叠；局限是不能用于非对称或非平折顶点，对平折 4 度顶点做变体会成为「双稳态、除完全展开或完全折叠外连接会断开」的结构 — [Tachi 2011](https://origami.c.u-tokyo.ac.jp/~tachi/cg/ThickRigidOrigami_tachi_5OSME.pdf)。Morgan et al. 引的另两件 Hoberman 专利：US 4,981,732 (1991) "Reversibly expandable structures"、US 7,794,019 (2010) "Folding Structures Made of Thick Hinged Panels" — [Morgan et al. 2016 参考文献](https://ms.copernicus.org/articles/7/69/2016/ms-7-69-2016.pdf)
- **可滑动铰**（Trautz & Künstler 2009, IASS）：让折线沿转轴滑动来补偿翻倍的约束，对称 4 度顶点可折到 π − δ（δ 与滑动量有关）；但滑动量由相邻顶点共享，Tachi 给出一个滑动量累积到某一铰、导致体块分离或相交的反例 — [Tachi 2011](https://origami.c.u-tokyo.ac.jp/~tachi/cg/ThickRigidOrigami_tachi_5OSME.pdf)
- **楔形板 / 体积修剪**（Tachi 2011 本人方法）：转轴正好放在理想零厚度折纸的棱上（中面），先向两侧等距加厚，再用相邻面二面角的平分面切掉会相撞的体积；运动与零厚度刚性折纸完全相同；但任何折线都折不到 π，最大折角定为 π − δ。原型：2.5 m × 2.5 m 方形模型，两层各 10 mm 双瓦楞纸板中间夹一层布，布即铰（转轴在中面）；单自由度，推一下边缘即可平稳运动 — [Tachi 2011](https://origami.c.u-tokyo.ac.jp/~tachi/cg/ThickRigidOrigami_tachi_5OSME.pdf)
- 楔形板的缺点（Cao 转述 Edmondson 2015、Ku & Demaine 2016）：不能完整行程、展开不到完全平面、折不成无空隙的紧凑体，斜面与不规则板不利于批量制造 — [Cao 2017 Oxford 硕士论文 "Rigid Origami of Thick Panels and Deployable Membranes"](https://ora.ox.ac.uk/objects/uuid:ba7f6875-d277-420e-9c4e-ead603834e49/files/ma0c77d761d3a0c6cd90a53d90f810486)
- **偏置板**（Edmondson, Lang, Magleby, Howell 2014, ASME IDETC2014-35606 "An Offset Panel Technique for Thick Rigidily Foldable Origami"）：选一个「铰平面」，所有铰都在零厚度折痕上，厚板移离该平面，用刚性伸出件把板接回铰平面；可容纳任意板厚，同一机构里板厚可以不同 — [检索摘要 / 题录 DOI 10.1115/DETC2014-35606](https://doi.org/10.1115/DETC2014-35606)；[BYU 论文页](https://scholarsarchive.byu.edu/facpub/1605)。Morgan et al. 2016：OPT「同时保留行程与运动学」，代价是展开后不是平面、呈台阶状（tiered）；实例有板厚 1 in 的动态雕塑、板厚 0.75 in 的方扭折桌子（展开到中间位置、可承重）、0.75 in MDF 的反折升降机构（机械增益开口时约 20、最高点降到约 5） — [Morgan et al. 2016](https://ms.copernicus.org/articles/7/69/2016/ms-7-69-2016.pdf)。Cao 转述：伸出件细长，物理模型里要非常结实，否则易断 — [Cao 2017](https://ora.ox.ac.uk/objects/uuid:ba7f6875-d277-420e-9c4e-ead603834e49/files/ma0c77d761d3a0c6cd90a53d90f810486)
- **偏置折痕 / 双铰**（Ku & Demaine 2016, *J. Mechanisms and Robotics* 8(3): 031003, DOI 10.1115/1.4031954）：把平折图案里每条折痕换成两条平行、对称偏置的理想铰，每条铰各转 90°（合起来 180°）；折痕不再共点，顶点附近要挖掉材料（会出洞），并在折痕一侧去掉部分表面材料以防自交；给出了不自交的条件（面为凸、折痕不触到别的折痕内侧）和可达最大厚度的上界 — [Ku & Demaine, arXiv:1601.05747](https://arxiv.org/pdf/1601.05747)
- Cao 2017 证明：偏置折痕后 4 度顶点变成 8R 空间连杆，与原 4R 球面连杆运动学等价（θ_4R = 2θ_8R，即每对平行铰各转一半），5R、6R 同样成立，「不论附加板多厚」；折痕宽度：两层各厚 λ 时最小折宽 2λ，顶点处最宽那条折痕宽度等于其余三条之和（a₁₂ + a₃₄ + a₇₈ = a₅₆，即 6λ），Miura 沿水平折线第 μ 条宽 C^H_μ = (4μ − 2)λ；被挖掉区域的形状取决于板厚、折宽、扇角，论文没有给出定量算法 — [Cao 2017](https://ora.ox.ac.uk/objects/uuid:ba7f6875-d277-420e-9c4e-ead603834e49/files/ma0c77d761d3a0c6cd90a53d90f810486)
- **空间连杆法**（Chen, Y., Peng, R., You, Z. 2015, "Origami of thick panels", *Science* 349(6246): 396–400, DOI 10.1126/science.aab2870）：4 折痕顶点的厚板版本若能动，必为 Bennett 连杆（唯一的空间 4R 连杆）；5、6 折痕对应 Myard、Bricard 等；在 Chen 的图里，那一条（谷）铰放在板的上表面，另三条（山）铰放在下表面；相邻构件的偏距为零 — [Yang 2022 Oxford 博士论文 "Origami- and Kirigami-Adapted Thick-Panel Folding"（转述 Chen 2015）](https://ora.ox.ac.uk/objects/uuid:eec8835a-6868-442a-b8f8-4c9a240e50c6/files/dtx31qj173)。Bennett 的几何条件 a₁₂ = a₃₄、a₂₃ = a₄₁、a₁₂ / a₂₃ = sin α₁₂ / sin α₂₃（a 为相邻轴间距，即由板厚决定），Bennett 连杆要求扇角满足平折条件 — [Cao 2017](https://ora.ox.ac.uk/objects/uuid:ba7f6875-d277-420e-9c4e-ead603834e49/files/ma0c77d761d3a0c6cd90a53d90f810486)；检索摘要称其运动与零厚度的球面 4R 相同、单自由度 — [Science DOI](https://doi.org/10.1126/science.aab2870)（原文未读到）
- 空间连杆法的代价：每块板厚度须按运动约束专门设计，展开面不一定完全平；不自然地折成无空隙的紧凑体 — [Yang 2022](https://ora.ox.ac.uk/objects/uuid:eec8835a-6868-442a-b8f8-4c9a240e50c6/files/dtx31qj173)
- **膜铰**（Zirbel, Lang, Thomson, Sigel, Walkemeyer, Trease, Magleby, Howell 2013, "Accommodating Thickness in Origami-Based Deployable Arrays", *J. Mechanical Design* 135(11): 111005, DOI 10.1115/1.4025372）：厚板背衬一层薄膜，加宽谷折处的板间距，膜吸收厚度；板的运动因膜柔性而难以预测 — [Yang 2022](https://ora.ox.ac.uk/objects/uuid:eec8835a-6868-442a-b8f8-4c9a240e50c6/files/dtx31qj173)；NASA JPL 技术简报：两种办法是用膜铰连接板，或在合适宽度处加同厚的铰；目标功率 250 kW 级的太阳翼需大收展比 — [NASA Tech Briefs NPO-48861, Jan 2014](https://ntrs.nasa.gov/api/citations/20140002353/downloads/20140002353.pdf)
- **滚动接触铰**：Lang, Nelson, Magleby, Howell (2017) "Thick Rigidly Foldable Origami Mechanisms Based on Synchronized Offset Rolling Contact Elements", *J. Mechanisms and Robotics* 9(2): 021013, DOI 10.1115/1.4035686（题录经 Crossref 核对）；Yang 转述：均匀厚度板、单自由度，但完全折叠后仍有空隙，滚动接触铰比转动铰难造得多 — [Yang 2022](https://ora.ox.ac.uk/objects/uuid:eec8835a-6868-442a-b8f8-4c9a240e50c6/files/dtx31qj173)
- 非流形（三块以上板汇于一条棱）情况，现有技术难以适用；2026 年 Toyota 中研与 Tachi 用「分层堆叠的模块化铰板 + 剪式连杆同步」保住单自由度 — [Tomita et al. 2026, arXiv:2608.19763](https://arxiv.org/html/2608.19763)

### Inferences
- 本案的「所有折轴放在床垫顶面」在文献分类里就是**轴移位 / 门铰**：铰在谷侧。Tachi 明确说这一类对单条直折线可以 0 到 π 全程工作；问题只出在「内部顶点」上（见问题 2）。
- 对本案最关键的原则是 Morgan / Tachi 共同的那句：运动只由转轴位置决定。因此若**所有铰轴都在同一个面（床垫顶面）上**，各轴共面、在顶点处共点，等于把零厚度折纸的「纸」放在床垫顶面——顶面的运动学与零厚度刚性折纸完全相同，块的形状只影响碰不碰撞（推断，依据 Tachi 的「轴落在理想棱上即保留运动学」和 Morgan 的总原则）。Tachi 自己把轴放在中面，本案把它放到顶面，原理相同。
- 本案块厚 / 板宽比很大（T ≈ 250 mm 对板宽几百毫米），文献里靠「顶点附近挖洞」「楔形修剪」的方法（Ku-Demaine、Tachi 楔形板）挖掉的量与厚度成正比，到这个比例会挖得很大；只用单条直线折、铰在顶面的门铰式做法最不受厚度影响（推断）。

### Gaps
- Lang et al. 2018 综述原文没读到，其中的分类、混合技术、split vertex 等只能从 Tolman 论文摘要与 Yang / Cao 的转述得知。
- Chen et al. 2015、Edmondson et al. 2014 原文没读到，细节来自学位论文转述与 Morgan et al. 2016。
- Abel et al. 2015（Morgan 表中「offset crease」的出处）原文未查。

## 问题 2：铰在上表面时，山折与谷折各发生什么；山谷混合的顶点怎么处理；缝宽 / 倒角与厚度、折角的关系

### Takeaway
铰在哪一面，那一面就是这条折线的「谷侧」：铰在顶面时，谷折（顶面凹）底面张开、不碰；山折（顶面凸）底面相撞，必须预先切掉一个 V 形楔或把铰挪到底面。文献给出的定量关系有三条：Tachi 的平分面修剪（铰在中面时修剪退距 = t·cot(δ/2) = t·tan(ρ_max/2)，且 tan(δ/2) ∝ t）、膜铰需板间缝 ≥ 2 倍厚、偏置折痕最小折宽 2λ。一个能动的 4 度顶点从平面折起，必然是「三山一谷或三谷一山」，所以只要一个顶点上有几条折线同时动，就一定有山折。

### Cited Findings
- 门铰：「转轴位于折线的谷侧」 — [Tachi 2011](https://origami.c.u-tokyo.ac.jp/~tachi/cg/ThickRigidOrigami_tachi_5OSME.pdf)
- 轴移位：按折叠方向把铰移到板的上或下表面，轴偏移量等于材料厚度以消除碰撞；对一维图案可无间隙地刚性折叠，但对镶嵌图案常限制全程运动，且折线不共面，运动学一般不同于零厚度原型 — [Cao 2017](https://ora.ox.ac.uk/objects/uuid:ba7f6875-d277-420e-9c4e-ead603834e49/files/ma0c77d761d3a0c6cd90a53d90f810486)；Ku & Demaine 也说轴移位「对一维折叠好用，对二维折痕网络较难，全程运动受限」 — [Ku & Demaine 2016](https://arxiv.org/pdf/1601.05747)
- Chen et al. 2015 的厚板 4 度顶点：谷铰在上表面、三条山铰在下表面 — [Yang 2022](https://ora.ox.ac.uk/objects/uuid:eec8835a-6868-442a-b8f8-4c9a240e50c6/files/dtx31qj173)
- 4 度顶点（球面 4R 连杆）由三条山一条谷或三条谷一条山组成（Cao 引 Miura 1989）；平折条件 α₁₂ + α₃₄ = α₂₃ + α₄₁ = π（Hull 1994）；Chen et al. 2015 给出的转角关系 θ₂ = θ₄、θ₁ = −θ₃，以及 tan(θ₁/2) / tan(θ₂/2) = −sin((α₂₃ − α₄₅)/2) / sin((α₂₃ + α₄₅)/2)；保持可动的最少折痕数是 4 — [Cao 2017](https://ora.ox.ac.uk/objects/uuid:ba7f6875-d277-420e-9c4e-ead603834e49/files/ma0c77d761d3a0c6cd90a53d90f810486)
- **Tachi 平分面修剪的公式**：板朝两侧各加厚 t，用相邻面二面角的平分面切；最大折角为 π − δ 时，顶面棱相对原棱的退距为 t·cot(δ/2)（pdftotext 把分式 δ/2 渲染成「2δ」，按几何核对为 δ/2）；退距受板尺寸限制，故 tan(δ/2) ∝ t，「板越厚，收纳效率越低」；因任何折线都到不了 π，单个顶点不能做出「四个 π/2 角那种奇异的两种运动」，所以该法最适合各折线同时折的机构 — [Tachi 2011](https://origami.c.u-tokyo.ac.jp/~tachi/cg/ThickRigidOrigami_tachi_5OSME.pdf)
- Tachi 的「全局碰撞」：上述只考虑折线处的局部碰撞；非相邻板之间也可能碰，办法是对每对相交的面求平分面（准确说是扫掠面）再切 — [Tachi 2011](https://origami.c.u-tokyo.ac.jp/~tachi/cg/ThickRigidOrigami_tachi_5OSME.pdf)
- 膜铰：板间缝 ≥ 2 倍厚才保留全程；Morgan 的示意图标注「为谷折加缝」 — [Morgan et al. 2016](https://ms.copernicus.org/articles/7/69/2016/ms-7-69-2016.pdf)
- 偏置折痕：谷折附近两条宽 λ 的条带要预先切掉以容纳折痕厚度 — [Cao 2017](https://ora.ox.ac.uk/objects/uuid:ba7f6875-d277-420e-9c4e-ead603834e49/files/ma0c77d761d3a0c6cd90a53d90f810486)
- Peng & Chirikjian 2025 的厚板折纸管：为避免谷折处干涉，要去掉谷折相邻板的材料（截面呈楔形的那块绿色板）；山折附近的板可以不改 — [Peng & Chirikjian 2025, "Thick-panel origami structures forming seamless surfaces", *Nature Communications* 16: 3881](https://www.nature.com/articles/s41467-025-59141-2)（全文经 [Europe PMC PMC12022054](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC12022054/fullTextXML) 读取）
- 混合山谷的内部顶点在轴移位下一般过约束（6 个约束），Chen 的解法是让板厚满足 Bennett 条件，使空间 4R 仍能动 — [Tachi 2011](https://origami.c.u-tokyo.ac.jp/~tachi/cg/ThickRigidOrigami_tachi_5OSME.pdf)；[Cao 2017](https://ora.ox.ac.uk/objects/uuid:ba7f6875-d277-420e-9c4e-ead603834e49/files/ma0c77d761d3a0c6cd90a53d90f810486)

### Inferences
以下为笔者几何推导（与 Tachi 平分面修剪一致：把 Tachi 的中面轴换成顶面轴，修剪只发生在「折向的那一侧」，深度从 t 变成 T）。设铰轴在床垫顶面，块从轴到底面厚 T，折角 ρ：
- **谷折（块往上抬，顶面凹）**：底部两角沿半径 T 的圆弧分开，底角距离 = 2T·sin(ρ/2)。T = 250 mm 时 ρ = 10° / 20° / 30° 分别约 44 / 87 / 129 mm；T = 220 mm 时约 38 / 76 / 114 mm。这正是床垫底部支撑层切缝张开的量，无碰撞，与「不去掉材料、只切缝」相容。
- **山折（块往下落，顶面凸）**：两块底部重叠。刚块要不碰，必须在底面预切 V 形槽，每侧退距 T·tan(ρ/2)，总宽 2T·tan(ρ/2)（= Tachi 的 t·cot(δ/2) 取 t = T、δ = π − ρ）。T = 250 mm、ρ = 20° 时约 88 mm；T = 220 mm 时约 78 mm。这与「不去掉材料」矛盾；只能靠芯层被压缩吸收（材料问题，超出折纸文献）。
- **铰不在最顶面时顶层的变形**：若轴在顶面以下 e 处（例如放在 50 mm 舒适层的底面，e = 50 mm），谷折时轴以上的顶角互相靠拢约 2e·tan(ρ/2)（顶层被挤，ρ = 20° 时约 17.6 mm），山折时分开约 2e·sin(ρ/2)（顶层被拉，约 17.4 mm）。所以「轴严格在顶面」是顶层既不拉也不挤的条件。
- 若照 Chen 的做法把山折的铰挪到底面，那条折线的顶面就会被拉开约 2T·sin(ρ/2)（T = 250、20° 时约 87 mm），连续的顶层盖不住；所以对「顶层连续 + 底层切缝」的床垫，**山折本质上不相容**，除非顶层允许大拉伸或预留褶量（推断）。
- **4 度顶点必有山折**：Cao 引的「三山一谷或反之」意味着一个内部顶点上若同时有 ≥ 2 条不共线的折线在动，就一定有一条是山折（或三条是山折）。对铰全在顶面的床板，这样的顶点必然有底面碰撞。可行的做法是：同一时刻只让通过该顶点的「一条直线」动（两段共线折痕一起转，其余锁死），或者把顶点处某条边做成切缝（kirigami）让它分开（推断）。
- **单轴转动时非铰边界会张开**：一组板绕一根轴转 ρ 时，这组板与静止部分之间凡是不落在这根轴上的边界，都必须是切缝；边界上离轴垂距 d 的点移动弦长 2d·sin(ρ/2)，ρ = 20° 时为 0.347·d（例如 d = 550 mm 处约 190 mm）。顶层盖在这种切缝上会被大幅拉伸。若床板背板是两条对角线交叉成 X（头三角、骨盆三角、两侧三角），「头三角 + 远侧三角」恰好以一条完整对角线为全部分界，绕它转是一条干净的直折线；若背板分法让活动组还沾着髋线的一段，那段就必须是可分离的切缝（推断，需对照实际分块核对）。

### Gaps
- 没找到文献直接给出「铰在顶面、山折、刚块」所需 V 槽宽度的公式；上面是从 Tachi 平分面修剪推出的。
- 没找到处理「软芯层被压缩吸收山折楔形」的厚板折纸文献；这属于泡沫力学问题。
- Peng & Chirikjian 2025 正文里给出的干涉条件见问题 4；其「谷折板截面楔形」的具体角度公式在补充材料里，未读。

## 问题 3：同一套厚板折纸能否按锁住不同铰、走不同分支，折成不止一种构型

### Takeaway
能。零厚度 4 度顶点在平展态本身就有至少两个运动分支在此交汇（Waitukaitis et al. 2015），有共线折痕的特殊几何分支更多；厚板版本有专门设计的多稳态、可分岔结构（Miao et al. 2025；Liu W. et al. 2024；Liu C. et al. 2026），以及「两个单自由度连杆合并、各占一个分支」的可变形厚板折纸（Peng & Chirikjian 2024）。用「锁住哪个铰」来改机构拓扑，在机构学里叫变胞机构（metamorphic mechanism，Dai & Rees Jones 1999，起源于纸盒折叠）。但普通 Chen 式厚板（每条铰定在山或谷的那一面）把山谷指派固定下来，通常只剩一个分支。

### Cited Findings
- 刚性板 4 度顶点的构型空间「至少由两个不同分支组成，在平展态交汇」；单个顶点最多可有 5 个稳态，带共线折痕与对称的特殊几何会出现更多分支，最多 6 个稳态 — [Waitukaitis, Menaut, Chen, van Hecke 2015, "Origami Multistability: From Single Vertices to Metasheets", *Phys. Rev. Lett.* 114: 055503, arXiv:1408.1607](https://arxiv.org/abs/1408.1607)（据摘要与检索摘要；DOI 10.1103/PhysRevLett.114.055503）
- 厚板 4 折痕顶点的运动模型等价于（对称）Bennett 连杆，单自由度 — [Yang 2022](https://ora.ox.ac.uk/objects/uuid:eec8835a-6868-442a-b8f8-4c9a240e50c6/files/dtx31qj173)；[Chen et al. 2015 DOI](https://doi.org/10.1126/science.aab2870)
- **可变形厚板折纸**：Peng, R., Chirikjian, G. S. "Morphable thick-panel origami", *Mechanism and Machine Theory* 192: 105528（2023 年在线，2024 年 2 月卷期），DOI 10.1016/j.mechmachtheory.2023.105528：把两个单自由度连杆接起来、去掉共用部分，得到的可重构连杆有两个运动分支（各对应一个原连杆），每个分支单自由度，用来替换厚板折纸里的 Bennett 与球面 4R 连杆 — [检索摘要](https://www.sciencedirect.com/science/article/abs/pii/S0094114X23002999)；题录经 Crossref 核对。原文未读。
- **多稳态厚板**：Miao, Wang, Zhou, Liu, Ye, Li (2025) "Multi-stable origami with thick panels", *Cell Reports Physical Science* 6(2): 102402, DOI 10.1016/j.xcrp.2025.102402：在某条件下 4 度机构转成 Bennett 连杆；做出并测试了双稳态 4 度与三稳态 6 度顶点 — [检索摘要](https://www.cell.com/cell-reports-physical-science/fulltext/S2666-3864(25)00001-3)。原文被拦截未读。
- **厚板堆叠折纸管的分岔控制**：Liu, Song, Chen, Zhang (2024) "Reconfigurable Thick-Panel Structures Based on a Stacked Origami Tube", *J. Mechanisms and Robotics* 16(12): 121005, DOI 10.1115/1.4064836：指出厚板形态难以可靠分岔，借厚板理论加切口，样机用单个驱动器实现可靠的分岔控制 — [检索摘要](https://bvbvf1.bib-bvb.de/vufind/PrimoRecord/cdi_crossref_primary_10_1115_1_4064836)
- **分岔驱动的重构机器人**：Liu, He, Williams, Maiolino, You (2026) "Toward Mechanically Intelligent Reconfiguration via Origami Bifurcations", *IEEE/ASME Trans. Mechatronics* 31(3): 3535–3546, DOI 10.1109/TMECH.2025.3647559：厚板刚性折纸链利用构型空间里的分岔点，不重连模块、不增加自由度就到达盘卷、波浪、三角等构型；柔性铰还产生了理想模型以外的构型 — [ORA 页面](https://ora.ox.ac.uk/objects/uuid:8ee9a34f-1c66-4d02-afeb-cc6c869beeb2)
- **变胞机构**：Dai, J. S., Rees Jones, J. (1999) "Mobility in Metamorphic Mechanisms of Foldable/Erectable Kinds", *J. Mechanical Design* 121(3): 375–382, DOI 10.1115/1.2829470：把纸盒的折痕当铰、板当构件，机构在折叠 / 立起过程中改变结构与自由度 — [检索摘要](https://data.zhenzhi.com/details/1/865523536)；题录经 Crossref 核对。没查到原文是否讨论「锁铰」。
- 顺序展开：2026 年 arXiv 论文用厚板样机编程「运动学转变前沿」，把 Bennett 情形视为让空间 4R 过约束而仍可动的条件之一 — [arXiv:2605.04473（检索摘要）](https://arxiv.org/pdf/2605.04473)

### Inferences
- 床板「左出口 / 右出口用插销选哪条对角线当铰」在文献语言里是：一个（平展态的）分支点，加上用锁选择分支的变胞机构。若背板两条对角线完整交叉成 X（4 度顶点、两两共线），从平展态出发的刚性运动就是两支：绕对角线 A 一条直线折，或绕对角线 B 一条直线折，两条不能同时折（同时折会违背问题 2 的「三山一谷」）。这正好对应左、右两个出口模式（推断；依据 Waitukaitis 的「多分支在平展态交汇、共线折痕有额外分支」，具体分支方程未在原文核对）。
- 因为本案所有铰都在顶面、只用谷折，两支都只能「往上抬」；任何需要某块板往下落到板面以下的模式都会变成山折、底面相撞（推断）。
- 文献里的厚板分岔多靠「专门设计的板厚 / 连杆」或柔性；本案靠插销直接锁死不用的铰，更接近变胞机构的思路，几何上不需要 Bennett 条件（因为所有轴共面、同一时刻只一条直线在动）（推断）。
- 锁的设计要点（推断）：(1) 选中模式里不动的铰必须刚性锁死，否则平展态是分支点，受载时可能「滑」进另一支；(2) 活动组与静止部分之间所有不在活动轴上的连接都要能脱开。

### Gaps
- 没找到「同一条折线可由锁选择谷折或山折」「用插销在两条对角铰之间切换」的厚板专门文献；只有上述分岔 / 变胞的一般理论与样机。
- Peng & Chirikjian 2024、Miao et al. 2025、Liu W. et al. 2024 原文均未读到，锁 / 选择分支的具体做法不详。

## 问题 4：厚板上盖柔性层（软垫、蒙皮、膜、布）时，板与板之间的缝 / 台阶怎么处理

### Takeaway
文献里的软层基本是「薄膜当铰」：Tachi 把布夹在两层纸板中间当中面铰；Zirbel 把薄膜背衬在厚板上，靠加宽谷折处缝隙吸收厚度，展开时要在边缘张紧膜；Peng & Chirikjian 2025 用「去掉谷折处的板、把相邻板加长」得到无缝顶面，但只在完全展开态无缝。像床垫这样厚而软、盖在刚板上的连续层，厚板折纸文献里没有找到直接先例；航空的变形蒙皮综述（Thill et al. 2008）是最接近的一般性参考。

### Cited Findings
- Tachi 2011：转轴在中面，所以可以「把一层结实的布或膜夹在两层板之间」做成非机械铰；2.5 m 方形样机用两层 10 mm 双瓦楞纸板夹布 — [Tachi 2011](https://origami.c.u-tokyo.ac.jp/~tachi/cg/ThickRigidOrigami_tachi_5OSME.pdf)
- 膜铰（Zirbel et al. 2013）：板间缝 ≥ 2 倍板厚时保留全程；缝允许多余活动，不是单自由度；展开态需在边缘施加张力把膜绷紧 — [Morgan et al. 2016](https://ms.copernicus.org/articles/7/69/2016/ms-7-69-2016.pdf)；膜背衬使六边形 flasher 能用刚性板折叠 — [NASA Tech Briefs NPO-48861](https://ntrs.nasa.gov/api/citations/20140002353/downloads/20140002353.pdf)
- **无缝顶面**（Peng & Chirikjian 2025）：普通厚板折纸展开后顶面有槽，被板间铰打断；以往办法要么两面都有铰破坏连续，要么用虚拟铰把实体铰都挪到背面（铰数增加、稳定性下降）。本文去掉含谷折的顶层板，把相邻板加长填满；「从机构角度，转轴决定连杆运动，只改板形不改铰位置不影响整体折叠运动」；「结构只在完全展开态（工作态）无缝」；山折附近的板可不改或可减少。干涉条件 α ≤ γ（α 为蓝板楔角），γ 由板厚 h、两虚拟铰间距 d、加长量 t 决定；t/d = 0.5（两板俯视对称）时不论板多厚 γ 恒为 0，所以加长部分必须不对称；h 越小 γ 越大，h → 0 时 γ → π/2（正文给的式子经 XML 提取后为「γ = −arctan(−t/d + 1/2)/(h/d)」的形式，按文中所述极限可读作 γ = arctan((t − d/2)/h)，笔者重建，需核原文）。样机为 3D 打印，参数 h = 3.5、d = 20.5、t = 20.5（单位文中未在摘录处写明），顶层板数从 18 减到 12；应用场景列了可展开体育场顶、防水屋面、遮阳、家具、可展开厨房家具、敞篷车、天线 — [Peng & Chirikjian 2025](https://www.nature.com/articles/s41467-025-59141-2)；[Europe PMC 全文](https://www.ebi.ac.uk/europepmc/webservices/rest/PMC12022054/fullTextXML)
- 偏置折痕：两层各厚 λ 的布局可视为一块厚 2λ、铰在正中的板；除被挖掉的区域外保持恒厚，原因是只有单层厚板或只有膜的区域会非常薄弱；家具面板、太阳翼等应用都希望面尽量平 — [Cao 2017](https://ora.ox.ac.uk/objects/uuid:ba7f6875-d277-420e-9c4e-ead603834e49/files/ma0c77d761d3a0c6cd90a53d90f810486)
- 柔性连续臂的折纸模块：3D 打印刚性折纸骨架上层压 TPU 涂层织物，初步测试表明折叠主要靠厚板之间缝里的柔性织物 — [CORE 上的论文 "Designing Origami-adapted Deployable Modules for Soft Continuum Arms"（仅检索摘要；作者未核；该链接是检索结果给的带签名临时链接，可能已失效）](https://pdf.core.ac.uk/corefilesystem/pdf/619/226977665.pdf?se=2026-10-15T13%3A12%3A33Z&sp=r&sv=2026-06-06&sr=b&rscd=inline%3B+filename%3D%22226977665.pdf%22&rsct=application%2Fpdf&sig=U9TUrzzUM4yHYLJXcx79yrCre%2BzrLC5SugzmHd7ufi4%3D)
- 航空变形蒙皮综述：Thill, Etches, Bond, Potter, Weaver (2008) "Morphing skins", *The Aeronautical Journal* 112(1129): 117–139, DOI 10.1017/S0001924000002062；摘要说是以变形蒙皮为重点的变形概念综述 — [Cambridge Core](https://www.cambridge.org/core/journals/aeronautical-journal/article/abs/morphing-skins/912AB6CFD2C2075099CC5D362D8BCB60)（只读到摘要）
- 有研究把厚板与双稳态复合材料铰结合做可展开板："Novel Deployable Panel Structure Integrated with Thick Origami and Morphing Bistable Composite Structures" — [Materials 2022, DOI 10.3390/ma15051942（只见检索摘要，卷期与作者未核）](https://doi.org/10.3390/ma15051942)

### Inferences
- 本案「顶层 50 mm 连续、底部支撑层沿折线切缝」与 Tachi 的「布夹在中间当铰」、Zirbel 的「膜当铰」是同一思路，区别是把这层「膜」放在最顶面、而且有 50 mm 厚。按问题 2 的推导，只要几何铰线严格落在这层的顶面、且只做谷折，这层就不拉不挤；若铰线落在这层的底面（芯层顶面），20° 谷折时顶层要被挤约 17.6 mm（推断）。
- Peng & Chirikjian 的结论「只改板形、不改铰位置不影响运动」可直接用于床垫：床垫块的外形（倒角、切缝的形状、两侧块怎么延伸盖住缝）都可以自由改，只要铰轴位置不变；但他们的无缝面同样只在展开态成立，折起时谷折处顶面形成一条折角，这对软顶层是可以接受的（推断）。
- 软顶层是实际的铰，它本身有一点柔性，就像膜铰那样会给机构带来额外自由度；文献对膜铰的评价是「运动难以预测、不是单自由度」。所以床板的运动要靠刚性的机械铰（定在顶面高度上）来定，软顶层只跟随，不能指望它当结构铰（推断）。

### Gaps
- 没找到厚而软的连续层（垫子、床垫）盖在刚性折叠板上的折纸 / 可展开结构研究；也没找到「顶层连续、底层切缝」的定量研究。
- Thill et al. 2008 只读到摘要，蒙皮的具体设计要求（面内柔、面外刚等）没有核对到原文，不作引用。
- 可展开帐篷 / 军用折叠掩体（Thrall & Quaglia 2014, "Accordion shelters: A historical review of origami-like deployable shelters developed by the US military", *Engineering Structures* 59: 686–692, DOI 10.1016/j.engstruct.2013.11.009）只核对了题录，没读到它如何处理板间的布 / 防水层。

## 问题 5：带数字的工程实例

### Takeaway
找到的带数字实例集中在 BYU / Oxford / NASA JPL：Tachi 的 2.5 m 纸板样机、Morgan 的 0.75–1 in 板厚家具与升降机构、Zirbel 的 1/20 缩比 flasher 太阳翼、Hunter 等的 flasher 光学阵列、Peng 的 3D 打印无缝面。没有找到与床垫厚度（200 mm 量级）相当的厚板折纸实例。

### Cited Findings
- Tachi 2011：2.5 m × 2.5 m 四边形板刚性折纸，两层各 10 mm 双瓦楞纸板夹布，单自由度，自重平衡，轻推边缘即可平稳运动 — [Tachi 2011](https://origami.c.u-tokyo.ac.jp/~tachi/cg/ThickRigidOrigami_tachi_5OSME.pdf)
- Morgan et al. 2016（偏置板技术）：板厚 1 in 的展开雕塑（BYU 美术馆展出）；方扭折桌子板厚 0.75 in，设计成展开到非完全展开的中间位置，可承受相当重量；反折升降机构用 0.75 in MDF，机械增益开口时约 20，到最高点降到约 5 — [Morgan et al. 2016](https://ms.copernicus.org/articles/7/69/2016/ms-7-69-2016.pdf)
- Zirbel et al. 2013：flasher 太阳翼厚度模型，做了 1/20 缩比样机，收展直径比 9.2（检索摘要的说法，原文未读）；配套 NASA 简报的背景是 250 kW 级功率要求大收展面积比 — [Lang Origami 出版物页](https://langorigami.com/publication/accommodating-thickness-in-origami-based-deployable-arrays/)；[NASA Tech Briefs NPO-48861](https://ntrs.nasa.gov/api/citations/20140002353/downloads/20140002353.pdf)
- Hunter, Roubicek, Stephen, Magleby, Howell (IDETC 2023, NASA 非版权版) "Preliminary Design of a Deployable Optical Space Array Based on a Thickened Origami Flasher Pattern"：在楔形板技术上做了补充；选五边形旋转阶数（四边形展开时角位移太大），dr 参数 1.6 以获得足够的稳定宽高比 — [NASA NTRS PDF](https://ntrs.nasa.gov/api/citations/20230004438/downloads/IDETC_2023_Flasher_Thickness_Accommodation__Non_Copyright_Version.pdf)
- Peng & Chirikjian 2025：3D 打印样机 h = 3.5、d = 20.5、t = 20.5；顶层板 18 → 12；曲线轨迹闭环结构几何条件 α₁ + β₁ ≤ π/2，中心孔大小由绿板宽度与板厚决定，两者趋零孔才趋零 — [Peng & Chirikjian 2025](https://www.nature.com/articles/s41467-025-59141-2)
- Morgan 2016 的 OPT 例子还有工具箱等；BYU 设计评论的教学文章用 Tachi-Miura 图案、每块板 5 mm（两侧各 2.5 mm）厚演示偏置板 + 铰移位 — [BYU Design Review](https://www.designreview.byu.edu/collections/beyond-paper-how-to-make-origami-out-of-thick-materials)
- Tomita et al. 2026：模块化铰板做大尺度可展开系统，称有高承载力（具体数字在正文，未摘录） — [arXiv:2608.19763](https://arxiv.org/html/2608.19763)

### Inferences
- 文献实例的厚度 / 板宽比多在百分之几到十几（10 mm 纸板对 2.5 m 模型、0.75 in 对桌面尺寸），本案约 250 mm 对 600–1200 mm，厚得多；凡是「挖洞 / 楔形修剪随厚度放大」的方法都不适合，单线门铰最合适（推断）。
- 家具实例（Morgan 的桌子、Peng 提到的厨房家具）说明厚板折纸做可承重、展开面要平的家具在研究界已有原型，但都是硬面，不带软垫（推断）。

### Gaps
- 没查 NASA / JPL 星光遮罩（starshade）内盘折叠的具体尺寸与厚度处理；没查 Miura 太阳翼（Space Flyer Unit）数字。
- 没找到 Thrall & Quaglia 2014 里军用折叠掩体的板厚、尺寸数据。
- Zirbel 2013 的样机尺寸、板厚、膜材料只有检索摘要，未核原文。
