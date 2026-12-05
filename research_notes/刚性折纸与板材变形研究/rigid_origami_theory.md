# 刚性折纸（rigid origami）理论：一块板怎样划折痕、用不弯的板块折成几种形状，哪些形状做得到、哪些做不到

> 研究笔记，2026-12-05。为概念床的背板 / 座板 / 腿板分块问题而查。
> 标注约定：**【定理】** = 有证明的数学结论；**【演示】** = 论文里做出来 / 数值算出来的例子；**【经验】** = 设计启发、作者判断；**【推断】** = 本笔记据文献推的，不是文献原话，含床的数值时是按任务给的尺寸现算的示意。
> 读过全文的（pdftotext 逐段核对）：Abel et al. 2016、Akitaya et al. 2018、Chen & Santangelo 2017、He & Guest 2018/2019 两篇、Dudte et al. 2016（arXiv 版）、Hull & Tachi 2017、Dieleman et al. 2020、Stern et al. 2017 摘要。只读了摘要 / 检索摘要的另行注明。

---

## Q1 刚性可折的核心结论：自由度怎么数、4 度顶点怎么动、平面态的分岔、可平折与可刚性折的区别

### Takeaway
单个顶点：至少 4 条折痕、所有扇角都 < π、且**不是两条直线十字交叉**，才能让每条折痕都转起来（Abel et al. 2016 定理 2）；十字交叉的 4 度顶点只能沿其中一条直线折，不能两条一起折（Akitaya et al. 明说）。整张板的自由度 = 内部折痕数 j − 3 × 内部顶点数 i（− 6 × 洞数），但这只在"一般位置"成立，平面态本身是奇点，从平面出发有多条分岔，数量随顶点数指数增长。我们三条单点结论（3 度锁死、4 度 1 个自由度、十字只能折一条线）全部有文献直接支持；需要补一句：4 度顶点"1 个自由度"是在每个分支上，从平面出发有**两个**分支。

### Cited Findings

**单顶点的充要条件（Abel, Cantarella, Demaine, Eppstein, Hull, Ku, Lang, Tachi）**
- 文献：Z. Abel et al., "Rigid Origami Vertices: Conditions and Forcing Sets", *J. Computational Geometry* 7(1):171–184, 2016；arXiv:1507.01644（2015-07-06）。作者自称这是刚性可折的"基本定理"，地位相当于可平折里的 Kawasaki / Maekawa 定理。— [arXiv](https://arxiv.org/abs/1507.01644)
- 模型定义：刚性折纸 f 是连续单射，在每个面上是等距映射，只在折痕上不可微；折角 = 相邻两面偏离平面的有符号角；谷折为正、山折为负。要求单射 ⇒ 折角不能恰好等于 ±π。— [arXiv](https://arxiv.org/abs/1507.01644)
- 【定理 1】带山谷分配的单顶点折痕图能"从平面连续折到每条折痕折角都不为零"，**当且仅当**它含一个"鸟足"（bird's foot）：一个 tripod（三条同为山或同为谷的折痕，两两夹角都在 (0, π) 内，可以不相邻）或一个 cross（四条同类折痕，c1–c3 成一条直线、c2–c4 成一条直线），再加一条**相反**山谷的折痕。— [arXiv](https://arxiv.org/abs/1507.01644)
- 【例】4 条全是谷折的 4 度顶点"连一点点都折不动"（面会被迫弯曲）；在两条谷之间加一条山折就能折。— [arXiv](https://arxiv.org/abs/1507.01644)
- 【引理 3】4 度、5 度的鸟足顶点能刚性折；用 tripod 的鸟足最少 4 条折痕，用 cross 的鸟足最少 **5 条**（十字 + 1 条反向折痕）。【引理 2】刚性可折性对"加折痕"封闭：一个能折的顶点再加折痕仍能折。— [arXiv](https://arxiv.org/abs/1507.01644)
- 【定理 2】不给山谷分配时：单顶点折痕图可刚性折，当且仅当（a）至少 4 条折痕，（b）所有扇角严格小于 π，（c）它不是一个"未指定的十字"（恰好两条直线交叉的 4 条折痕）。— [arXiv](https://arxiv.org/abs/1507.01644)
  - 由此直接得：3 度顶点不可刚性折（条件 a）；有一个扇角 = π（两条折痕共线成直线）的顶点不能让所有折痕都折（条件 b）。
- 【推论 1】含山 tripod / 山 cross 的顶点可以折成"向上鼓"，含谷的可以"向下鼓"；两者都含的顶点可以在上鼓和下鼓之间**突跳**（snap）。— [arXiv](https://arxiv.org/abs/1507.01644)
- 【定理 3，强制集】最小强制集（给定这些折痕的山谷，其余折痕的山谷被唯一确定）大小：n ≥ 6 时 n − 3 ≤ |f(Cn)| ≤ n；5 度时 2–4；4 度时 1–2。— [arXiv](https://arxiv.org/abs/1507.01644)
- 作者明说：多顶点折痕图的刚性可折充要条件是**开放问题**，因为要让相邻顶点的折角一致。— [arXiv](https://arxiv.org/abs/1507.01644)

**十字交叉只能折一条线（Akitaya, Demaine, Horiyama, Hull, Ku, Tachi）**
- 文献：H. Akitaya et al., "Rigid Foldability is NP-Hard", arXiv:1812.01160（2018-12-04）；期刊版见 J. Computational Geometry。— [arXiv](https://arxiv.org/abs/1812.01160)；[JoCG 版 PDF](https://scripts.mit.edu/~jasonku/pdf/RIGID_HARD_JOCG.pdf)
- 原话（图 1）："a single vertex with four perpendicular lines … can rigidly fold either vertically or horizontally, but cannot fold using all four lines. So, it is rigidly foldable with optional creases, but not using all creases." — [arXiv](https://arxiv.org/abs/1812.01160)
- 两种定义：**"可选折痕"刚性可折** = 存在一个不是整体刚体运动的连续刚性折叠（有的折痕可以不动）；**"用全部折痕"刚性可折** = 每条折痕的二面角都严格单调变化。【定理】判定"用全部折痕"的刚性可折是**弱 NP 难**（归约自 Partition），判定"可选折痕"的是**强 NP 难**（归约自 1-in-3 SAT）。原因不是材料自交，而是多顶点折角速度的全局约束。— [arXiv](https://arxiv.org/abs/1812.01160)

**自由度计数（He & Guest；Tachi）**
- 文献：Z. He, S. D. Guest, "On Rigid Origami I: Piecewise-planar Paper with Straight-line Creases", arXiv:1803.01430（v3, 2021-01-02）。— [arXiv](https://arxiv.org/abs/1803.01430)
- 【定理级的计数式】板有 i 个内部顶点、j 条内部折痕、h 个洞时，约束方程数 = 3i + 6h（每个内部顶点 3 个方程 = 绕一圈旋转闭合；每个洞 6 个），变量数 = j（每条内部折痕一个折角）。在"正则点"（Jacobian 满秩）处，构型空间局部是 deg(t) = j − rank(J) 维光滑流形。正则点的自由度计数原出处为 T. Tachi 2010, "Geometric considerations for the design of rigid origami structures", IASS Symposium。— [arXiv](https://arxiv.org/abs/1803.01430)
- 【定理 4】一阶刚 ⇒ 刚；正则点上"刚"⇔"一阶刚"。— [arXiv](https://arxiv.org/abs/1803.01430)
- 【警告】按约束个数估计（"3i + 6h ≥ j 则刚"）可能失效，类似杆系里的"double banana"；**Miura-ori 就是一个"一般意义下是刚的"四边形折痕图的非一般（特殊几何）实现**——按计数它应该锁死，实际有 1 个自由度。— [arXiv](https://arxiv.org/abs/1803.01430)
- 【定理 6，引用 [15]】把折痕图看成板–铰框架 H：H 一般意义下是刚的，当且仅当 5H*（对偶图每条边换成 5 条平行边）含 6 棵边不相交的生成树。— [arXiv](https://arxiv.org/abs/1803.01430)
- 【定理 7，引 Demaine, Demaine, Huffman, Hull, Koschitz, Tachi 2016 "Zero-Area Reciprocal Diagram of Origami"，IASS】可展折痕板一阶可刚性折 ⇔ 折痕图有非平凡的互易图（reciprocal figure）；二阶可折 ⇔ 有非平凡的零面积互易图；单顶点和"可展且可平折的四边形折痕板"上，二阶可折 ⇔ 可刚性折。【命题 3】若每个内部顶点的度数都 ≥ 4，可展折痕板一阶可刚性折。— [arXiv](https://arxiv.org/abs/1803.01430)
- 单顶点：构型空间在平面态附近是 (n − 3) 维**双锥**，两片锥（nappe）对应顶点"向上鼓 / 向下鼓"。— [Chen & Santangelo, arXiv:1706.03869](https://arxiv.org/abs/1706.03869)

**平面态是奇点：分岔（Chen & Santangelo；Stern et al.；Dieleman et al.）**
- 文献：B. G. Chen, C. D. Santangelo, "Branches of triangulated origami near the unfolded state", arXiv:1706.03869（v2, 2017-12-05）。— [arXiv](https://arxiv.org/abs/1706.03869)
- 平面展开态的退化使线性化分析失效，需要二阶无穷小刚性理论。对"4 个边界顶点的三角化折纸"（此时 D = 1），平面态附近的构型集合由若干"分支"组成、在平面态相交，**分支数随顶点数指数增长**；数值上一般为 2^(内部顶点数)（约千分之一的例外可从折痕图识别），分支与"每个内部顶点向上鼓还是向下鼓"的选择一一对应（成对）；分支**不一定**能用山谷分配区分。作者结论：一般结构很可能被困在"错折"状态，控制每个顶点的鼓起方向可能是出路。— [arXiv](https://arxiv.org/abs/1706.03869)
- 自由度 D 随一般折痕图的**边界边数**增长（原文："scales with the number of boundary sides of a generic origami crease pattern"）。— [arXiv](https://arxiv.org/abs/1706.03869)
- M. Stern, M. Pinson, A. Murugan, "The difficulty of folding self-folding origami", arXiv:1703.04161（期刊版见 Phys. Rev. X 7, 041070, 2017）：即使只设计了一条折叠运动的折痕图，平面态的分岔处也不可避免地有**指数多个"干扰"分支**；重新折叠要在多条精心挑选的折痕上同时驱动，可用"剪出来单独也能折的子图（folding islands）"来理解。— [arXiv](https://arxiv.org/abs/1703.04161)；[期刊版 PDF（UChicago 库）](https://knowledge.uchicago.edu/record/11419/files/PhysRevX.7.041070.pdf)
- "所有 4 度顶点都有两条独立的折叠运动"（引 Waitukaitis et al. 2015 PRL）；非一般顶点分三类：**共线**（至少两处相邻扇角和为 π）、**可平折**（对角扇角和为 π）、有一对对角扇角相等；Miura-ori 的顶点既共线又可平折。— [Dieleman et al. 2020 PDF](https://ir.amolf.nl/pub/10194/16558M_M.van-Hecke.pdf)

**可平折 vs 可刚性折；Kawasaki 条件**
- 可平折的必要条件（4 度时）：每个顶点对角两扇角之和 = π（Kawasaki 在 4 度的形式）；全局可平折判定是 NP 完全的；Tachi 的结论：一个满足 Kawasaki 的非平凡广义 Miura 嵌入是全局可平折且可刚性折的；"可平折 ⇒ 非平凡构型可刚性折"。— [Dudte et al., arXiv:1812.08922](https://arxiv.org/abs/1812.08922)（引 T. Tachi, "Generalization of rigid foldable quadrilateral mesh origami"）
- 由可平折 4 度顶点（对角扇角互补）组成的网：有两个平面态（展开、折平）；只要存在一个合法 3D 态，就存在从展开到折平的连续路径；**各折痕半折角的正切彼此成比例，比例常数只由扇角决定**；顶点连成环形成"超约束但仍可动"的机构（1 自由度）。— [Hull & Tachi, "Double-line rigid origami", arXiv:1709.03210](https://arxiv.org/abs/1709.03210)
- 一般 4 度顶点刚性折时是 3 谷 1 山（或反过来），孤立那条山折两侧扇角之和 < 180°，所以一般 4 度顶点有至少两个可能的"孤立山折"位置（= 两个分支）。— [Hull & Tachi, arXiv:1709.03210](https://arxiv.org/abs/1709.03210)
- Huffman 1976 是曲率与折痕关系的奠基文献：D. A. Huffman, "Curvature and Creases: A Primer on Paper", *IEEE Trans. Computers* C-25(10):1010–1019, Oct. 1976, DOI 10.1109/TC.1976.1674542；内容涉及零曲率（可展）纸面在折痕与锥顶附近的行为，并用 4 度顶点分析锥顶附近的曲率与凸性（本次只读到书目与二手描述，未读全文）。— [Demaine et al. OSME 2010 引用页](https://erikdemaine.org/papers/Huffman_OSME2010/paper.pdf)

### Inferences
- **【推断】对照我们的三条单点结论，全部成立，且有直接出处：**
  1. "3 度顶点锁死" = Abel 定理 2 条件 (a)。若 3 条中两条共线（一条直线 + 一条支线，如髋线 + 从髋线中途出发的斜线），只能沿那条直线折，支线折角恒为 0（条件 b，扇角 = π）。我们背板斜线的端点 P 恰在髋线上（骨盆外缘），所以 P 是"直线 + 支线"的 3 度点：**髋线和斜线不能同时折**——这正是"台阶"出现的局部原因。
  2. "4 度 1 个自由度"：每个分支上是 n − 3 = 1，但平面态有两个分支（Dieleman / Hull & Tachi）。设计时要说清"走哪一支"。
  3. "两条直线交叉只能折一条" = Akitaya et al. 图 1 原话 + Abel 定理 2 条件 (c)。两条斜线在腰下方的交点就是这种十字点：一次只能绕一条斜线翻，这和方案里"只绕近侧斜线翻 20°"一致。
- **【推断】补充（我们没写到的）**：十字点再加**第 5 条**、山谷与十字相反的折痕，就成了"cross 型鸟足"，所有折痕可以同时折（Abel 引理 3）。所以如果想在 P 点让"髋线折 30°（背抬起）"和"斜线方向折 20°（侧翻）"同时成立，P 至少要是 5 度点：两条直线（髋线、斜线向座板方向的延长线）+ 1 条附加折痕，局部 2 个自由度。是否在全局上闭合要再算（见 Q2 推断）。
- **【推断】三角化板的自由度公式**：对没有洞、全部是三角形面的板，用 Euler 公式代入 j − 3i 得 D = V_b − 3（V_b = 边界顶点数），与 Chen & Santangelo"4 个边界顶点时 D = 1"一致。含义：**每让一条折痕多打到板边上一个点，就多一个自由度；内部顶点本身不加自由度**。四边形面每个比三角形多一个平面约束，自由度更少（Miura 那类靠特殊几何才动得了）。
- **【推断】给床用的数法**：把背板 / 座板 / 腿板的全部折痕画成平面图，数内部顶点 i、内部折痕 j，j − 3i 就是一般情况下的自由度；要"背抬 + 侧翻 + 腿抬"三个独立动作，至少要 3。若数出来 < 3 而又想要 3 个动作，要么多加打到板边的折痕，要么依赖特殊几何（像 Miura 那样），后者要逐个验证。

### Gaps
- Belcastro & Hull（2002，用仿射变换 / 旋转矩阵连乘 = 单位阵描述顶点闭合）、Demaine & O'Rourke《Geometric Folding Algorithms》、Lang《Twists, Tilings, and Tessellations》、Evans–Lang–Magleby–Howell 2015 "Rigidly foldable origami gadgets and tessellations"：本次未取到原文，没有引用其具体结论。He & Guest 的"每个内部顶点 3 个方程"即 Belcastro–Hull 闭合条件的计数，但出处细节没有核对。
- Maekawa 定理（山 − 谷 = ±2）与一般度数的 Kawasaki 交错和条件：本次只在文献里看到名字，没取到陈述原文。
- Chen & Santangelo 的期刊版（应为 Phys. Rev. X，2018）卷页没有核对，只用了 arXiv v2。
- Waitukaitis et al. 2015 PRL（"Origami multistability: from single vertices to metasheets"）只通过 Dieleman 的转述引用，没读原文。

---

## Q2 高斯曲率 / 可展性的限制：刚性平板为什么做不出光滑扭转、为什么"沿自由边渐渐降到零的抬升"有约束；做曲面的折纸需要额外什么

### Takeaway
刚性折纸每个面是平的、每个内部顶点扇角和 = 2π，折出来的东西在内蕴上是平的，只能用折线"拼出"弯曲或扭转的外观。Miura 一类褶皱板的鞍形、扭转变形**必须让面弯曲**（或在面上加对角折痕）；双曲率目标的广义 Miura 一般**不能刚性折**，要么突跳、要么加对角线。抬升沿板边渐弱本身不违反可展性（掀起板角就是），我们碰到的"边长 399 不够 408"其实是**不可伸长**造成的硬约束，比"板是刚的"更强：任何不能拉伸的材料、任何切法都做不到。

### Cited Findings
- 广义 Miura 网要成为可折的嵌入，还需两个额外约束：每个面是平面，每个顶点邻域**可展**，即顶点周围内角和 = 2π。— [Dudte, Vouga, Tachi, Mahadevan, arXiv:1812.08922](https://arxiv.org/abs/1812.08922)（期刊版 *Nature Materials* 15, 583–588, 2016，DOI [10.1038/nmat4540](https://link.springer.com/article/10.1038/nmat4540)）
- Miura-ori 四个性质：可刚性折（连续等距地从平面变到折叠态）；只有 1 个等距自由度（整张的形状由任一条折痕的折角决定）；负泊松比（折叠时两个平面方向的投影尺寸都缩小）；可平折。— [Dudte et al.](https://arxiv.org/abs/1812.08922)
- 【演示】逆向设计：给定曲面，用约束优化求空间调制的广义 Miura 网；"广义柱面"（平面曲线沿垂直方向拉伸成的可展面）的构造**保证**可刚性折、1 自由度、可平折；负高斯曲率（螺旋面 helicoid、双曲抛物面）的目标容易找到解，正曲率（球）的解空间小得多，要按旋转对称布初值；纸模型验证。— [Dudte et al.](https://arxiv.org/abs/1812.08922)
- 【演示 + 结论】双曲率目标上数值求出的广义 Miura 网**只保证离散可展，不保证可平折或可刚性折**：贴合曲面的态和平面态一般是**孤立**的两个态，来回要经过有应变的突跳；作者给每个四边形面加一条对角折痕（允许面"弯"）才能把它们展开——三角化后的双曲抛物面可以从平面刚性折到目标态。放宽 Kawasaki 残差一个数量级，能量势垒减半。— [Dudte et al.](https://arxiv.org/abs/1812.08922)
- 【演示】精度与"折得更细"的代价可以权衡：面越多越接近光滑曲面，但折叠后的面积（材料利用）随之变化。— [Dudte et al.](https://arxiv.org/abs/1812.08922)
- 【定理级结论 + 数值】Schenk & Guest, "Geometry of Miura-folded metamaterials", *PNAS* 110(9):3276–3281, 2013, DOI 10.1073/pnas.1217998110：刚性折纸模型下 Miura 板只有一个面内伸展模式（1 自由度），面内泊松比恒为负；平面 Miura 板能变成双曲率（鞍形）和扭转形，但"the facets of the Miura unit cell must bend"，"These modes can, therefore, not be captured in a rigid origami model without introducing additional fold lines"；面内与面外泊松比**符号相反**；建模时给每个平行四边形面加一条（较短的）对角线当折痕，一阶近似下选哪条对角线无关；模态分析确认弯曲与扭转是主导变形。— [PMC 全文](https://pmc.ncbi.nlm.nih.gov/articles/PMC3587190)
- 【定义】He & Guest 把"折叠"定义为去掉欧氏运动的**等距**映射，刚性折态里每一片上的等距映射是平移加旋转。— [He & Guest I, arXiv:1803.01430](https://arxiv.org/abs/1803.01430)
- 【演示】He & Guest, "Approximating a Target Surface with 1-DOF Rigid Origami", arXiv:1905.04773（v3, 2020-06-11）：可展四边形折痕板，用 1 自由度刚性运动从平面折到最终态（终止于**板块相撞**），能逼近**某些特定类型**的不可展曲面，但如何用有限自由度的可展折痕板逼近任意曲面尚不清楚；经验规律"自由度越少，能逼近的曲面越少"。— [arXiv](https://arxiv.org/abs/1905.04773)
- 【定理 / 算法】Demaine & Tachi 2017 的 Origamizer 通用算法能把平面折痕板折成任意分片多边形的可定向 2 流形（可逼近任意可定向曲面），为了"水密"在顶点和边上加小结构；代价是刚性折叠运动中**自由度很多**，并有很大比例材料藏在"tuck"一侧的连接和"墙"里。— [He & Guest 转述，arXiv:1905.04773](https://arxiv.org/abs/1905.04773)
- 软件页：Origamizer 由折痕图生成能折成给定多面体的折纸。— [Tachi 软件页](https://tsg.ne.jp/TT/software/)

### Inferences
- **【推断】刚性折纸的内蕴几何是平的。** 每个面平、每个内部顶点角和 2π（Dudte 的可展约束），所以任何刚性折态在内蕴上都与原平板等距；高斯曲率只能"集中"在顶点，而平板出发的顶点角亏为零，因此也是零。光滑的扭转面（螺旋面）或双曲面做不出来，只能用折线拼出近似，代价是：加对角线（更多自由度、面更碎）、褶皱吃掉材料（Miura 型）、或藏材料（tuck，Origamizer 型）、或者允许面弯（非刚性）。
- **【推断】"抬升沿自由边渐渐降到零"本身不违反可展性。** 平板掀起一个角（沿一条从板边到板边的直折痕翻起一个三角形）就是抬升沿两条边线性降到零。我们床上的问题不在"渐弱"，而在**铰线的端点 P 在板内部**（髋线上的骨盆外缘），而不是在板边上：内部端点就是内部顶点，要服从 Q1 的单顶点条件。如果斜线直线穿过 P 一直延伸到远侧床边（落在腿段某处），远侧那一整块（含部分座板、腿板）绕这条长直线一起翻，抬升沿床边线性降到这条线与床边的交点处为零——这是刚性可做的，但代价是座板、腿板的那一片也跟着侧翻，且此时髋线不能同时折（十字点，见 Q1）。
- **【推断】我们"399 vs 408"的结论应升级为不可伸长约束，不只是刚性约束。** 任何等距（不伸长）折叠都满足：折叠后两点的空间直线距离 ≤ 它们在原板上的内蕴距离。远侧床边上髋角 H 与膝角 K 在凸矩形板上的内蕴距离就是边长 399 mm；若侧翻要求 H 到达 H′ 而 K 不动、且 |H′K| = 408 mm > 399 mm，则**无论怎么切、用多少块、板块刚不刚、甚至换成不能拉伸的软布**，都不可能；唯一出路是让 K 也动（抬升继续往腿段传），或改变 H′（换翻转轴 / 角度），或让材料真的能伸长（床垫泡棉可伸长，但那就不是折纸问题了）。
- **【推断】背抬 30° 时 |H′K| = 323 mm < 399 mm，多出 76 mm 必须折到线外**——这是折纸能做的（褶皱 / tuck 就是干这个的），我们算出的"约 100 mm 鼓包"是只用一道折的情形。按等长锯齿估算：边长 399 拆成 2N 段、跨过 323 的直线距离，锯齿高 ≈ √(399² − 323²) / (2N) ≈ 234 / (2N) mm：N = 1（一个鼓包）约 117 mm，N = 2 约 59 mm，N = 4 约 29 mm，N = 8 约 15 mm。**褶越多鼓得越低**，这正是 Miura / 广义 Miura 用褶皱吸收长度差的原理（Dudte）；代价是每道褶从床边伸进板内都要终止在内部顶点上，顶点条件与全局闭合要另验，且褶本身在床面上就是起伏。（数是按任务给的 399 / 323 现算的示意。）
- **【推断】反过来，"边太短"（408 > 399）的情形，褶皱只有在原平面态就已经预先折着（存了余量）时才能"放长"**——Miura 板能面内伸展正因为它不是平的。床的平躺态要求平，所以这条路只有在接受平躺态带浅褶的前提下才成立。

### Gaps
- Theorema Egregium、"等距映射不增加空间距离（short map）"和 Burago–Zalgaller 关于短映射可被等距分片线性嵌入逼近的定理：本次没有取到可引用的一手出处，以上相关句子标为【推断】。
- Resch 图案、曲线折痕折纸（curved-crease，Demaine / Koschitz 等）作为"做曲面"的另一条路：本次没有专门检索，只在 Huffman 引用页看到曲线折痕研究的线索。
- Wei, Guo, Dudte, Liang, Mahadevan 2013 PRL "Geometric mechanics of periodic pleated origami"（arXiv:1211.6396）在检索中出现，与 Schenk & Guest 结论同类，未读全文。

---

## Q3 多自由度、"一图多形"的折痕图：怎样让一块板能到达几个目标形状，需要几个驱动 / 锁，怎样选分支

### Takeaway
一张折痕图从平面出发本来就有很多条分岔（4 度顶点每个 2 条，整张随顶点数指数增长），所以"一图多形"在数学上是常态，难的是**只走想要的那一条**。Dieleman et al. 2020 用 4 度顶点拼图，系统地造出可数出全部分支的"多能"折痕图，并做出一张能折成两个独立指定目标形状的板；选分支要靠在若干精心挑选的折痕上同时施加驱动（或预偏），一个顶点只设一两条折痕的山谷就能锁定其余。

### Cited Findings
- 文献：P. Dieleman, N. Vasmel, S. Waitukaitis, M. van Hecke, "Jigsaw puzzle design of pluripotent origami", *Nature Physics* 16:63–68, 2020, DOI 10.1038/s41567-019-0677-3。— [Springer](https://link.springer.com/article/10.1038/s41567-019-0677-3)；[作者稿 PDF](https://ir.amolf.nl/pub/10194/16558M_M.van-Hecke.pdf)
  - 做法：取 4 个一般扇角（和为 2π）的基础 4 度顶点，加上它的镜像（顺时针）、"互补"（扇角换成 π − αj）及其镜像，共 4 种顶点；只用这 4 种拼四边形网。每块四边形板周围的 4 个顶点（Kokotsakis 网）要满足两个相容条件。在 16⁴ = 65 536 种组合中得到 **140 种不同的可刚性折图块**，表示成拼图块；拼图块按规则拼合即编码可折的大折痕图。
  - 【定理级计数】所有图块都是"多能"的，有 2、4 或 6 条独立折叠分支；每个图块对应一个 5 自由度的折痕图族（可调扇角与横纵间距）。Huffman 图案不论 m × n 多大都只有 2 条分支；Mars 图案分支数 = 2^(m+1) + 2^(n+1) − 2；3D 打印的 3 × 3 图块实物折出了全部 14 条分支。分支计数要求基础顶点**不共线**；Miura-ori（全部顶点共线）的分支计数"复杂得多"。
  - 【演示】一个 11 × 6 的拼图对应的折痕图有两条分支：一条折成柱面，另一条边看时同时出现负、正、零曲率三段——**折出来的曲率符号由种子行、列的图块选择编码**；据此设计并制作了一张能折成**两个独立指定目标形状**的板。
- 【演示 + 讨论】Silverberg et al., "Using origami design principles to fold reprogrammable mechanical metamaterials", *Science* 345(6197), 2014, DOI 10.1126/science.1252876：在折好的 Miura 板上沿法向按一个顶点，使它"pop-through"突跳到另一种稳定态，压掉一条折痕并使相邻面弯曲——**这个缺陷要靠面弯曲才存在**；缺陷使整张板变硬且效应可叠加，方向相反的相邻缺陷可以抵消；作者把缺陷图样看成"程序"。（只读了检索摘要与新闻稿，没读全文数值。）— [作者组 PDF](https://cohengroup.ccmr.cornell.edu/userfiles/pubs/Silverberg_Science_2014.pdf)；[Cornell 新闻](https://news.cornell.edu/node/283398)
- 【理论】Tachi & Hull, "Self-Foldability of Rigid Origami", *J. Mechanisms and Robotics*, DOI 10.1115/1.4035558（索引年份 2016）：建立自折叠的数学模型，提出在施加一组力矩（"驱动力" driving force）时的"自折叠性"概念，用来判定一组驱动力是否保证可刚性折的折痕图以可预测方式折叠，并分析了几种基本图案。— [zendy 书目页](https://zendy.io/pdf-viewer/10.1115/1.4035558)；后续 Hull & Tachi "Self-foldability of monohedral quadrilateral origami tessellations"（[ar5iv:1809.04243](https://ar5iv.arxiv.org/html/1809.04243)）称该模型"尚未在很多折痕图上检验"。
- 【数值】折痕图只设计一条运动，平面态仍有指数多个干扰分支；要在多条精心挑选的折痕上驱动才能可靠地折到目标（Stern et al.）。— [arXiv:1703.04161](https://arxiv.org/abs/1703.04161)
- 【结论】分支对应"每个内部顶点向上鼓还是向下鼓"，控制顶点的鼓起方向可能是可靠自折叠的出路（Chen & Santangelo）。— [arXiv:1706.03869](https://arxiv.org/abs/1706.03869)
- 【定理】单顶点最小强制集大小：4 度 1–2 条、5 度 2–4 条、n ≥ 6 度 n − 3 到 n 条（Abel et al. 定理 3）；作者把它用于"只给一部分折痕编程就能得到想要的折态"的自折叠。— [arXiv:1507.01644](https://arxiv.org/abs/1507.01644)
- 【演示】Dudte et al. 的非刚性可折双曲率 Miura 网是**双稳**的：平面态和目标态都是能量极小，中间态有残余应变。— [arXiv:1812.08922](https://arxiv.org/abs/1812.08922)

### Inferences
- **【推断】驱动 / 锁的数目下限 = 想独立控制的自由度数**（j − 3i 一般情形），另外每个从平面出发的分岔点都要有东西"选支"：可以是预折（让板从不完全平的位置出发）、单向止挡、或在多条折痕上同时驱动。床的平躺态恰好是最糟的奇点——所有分支在这里相交。设计上可以让平躺态带一个极小的预折角（比如背板–座板永远保留 1–2°），把系统推离奇点、提前选好分支。
- **【推断】"多能"折痕图（Dieleman）给床的启发**：同一张折痕图本来就能折成好几种形状，问题是每种形状对应一组固定的分支选择，**不是**任意连续可调的形状。若想要"背抬、侧翻、腿抬"三种动作任意组合，需要的是一个 3 自由度的分支（或若干个 1 自由度分支能在平面态之外相互切换——通常只能在平面态切换）。
- **【推断】Silverberg 的 pop-through 和 Dudte 的双稳都依赖面弯曲**；如果床的板是真刚的（木板 / 金属框），这类"突跳换形"不可用；如果板有一定柔性或有床垫层分担，也许可以利用，但要按非刚性模型（Q5 的 MERLIN / Origami Simulator）去算。

### Gaps
- Silverberg et al. 2015 *Nature Materials* "Origami structures with a critical transition to bistability arising from hidden degrees of freedom"（方扭图案的隐藏自由度）：本次未检索到原文，结论未引。
- Waitukaitis et al. 2015 PRL 的 4 度顶点多稳态具体数值、Dieleman 补充材料里的分支计数公式：未读。
- 没找到专门研究"一张板在多个连续可调形状之间切换、需要几个驱动器"的工程设计论文（区别于离散分支）；可能需要在机器人学（可重构折纸机构）方向再查。

---

## Q4 带扭转的图案：Kresling、扭转 / 旋转图案、三角化圆柱、广义 Miura——能不能沿一条板带给出渐变的侧倾

### Takeaway
Kresling 和大多数扭转圆柱图案**不是刚性可折**的，靠面变形双稳；方扭图案部分山谷分配可刚性折。真正能刚性地做"沿带渐变扭转"的，是**所有顶点都在板边上**的三角形带（每条折痕从一条长边打到另一条长边），它没有内部顶点，自由度 = 折痕数；以及 Dudte 意义上的三角化广义 Miura（加对角线后可刚性展开）。

### Cited Findings
- 【综述性陈述】Kresling 折纸来自薄壁圆筒受压屈曲坍塌，有两个稳定平衡态。— [NSF PAR, Kresling 机器人关节论文](https://par.nsf.gov/servlets/purl/10224768)
- 【综述性陈述】Kresling 折纸是"非刚性折纸"的代表形式，压缩与扭转耦合；早期桁架模型只支持双稳，后来提出了三稳变体。— [PMC10096905, 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10096905/)
- 【文献线索】Guest & Pellegrino, "The folding of triangulated cylinders, Part I: Geometric considerations", *J. Appl. Mech.* 61(4):773–777, 1994：一条全等三角形的平带可以两种方式排在圆柱上，从而得到多稳结构。（据 Nawratil 摘要的转述，原文未读。）— [Nawratil, TU Wien 摘要](https://www.geometrie.tuwien.ac.at/nawratil/Abstract_CGTA2021.pdf)
- 【文献线索，只看到题目】方扭图案的刚性可折与山谷分配：Feng, Peng, Zang, Ma, Chen, "Rigid Foldability and Mountain-Valley Crease Assignments of Square-Twist Origami Pattern", arXiv:2003.12921 (2020)；非刚性方扭：Zang, Ma, Chen, arXiv:2109.12488 (2021)。— [arXiv:2003.12921](https://arxiv.org/abs/2003.12921)；[arXiv:2109.12488](https://arxiv.org/abs/2109.12488)
- 【演示】负曲率目标（螺旋面 helicoid、双曲抛物面）容易得到广义 Miura 逼近，但双曲率解一般不可刚性折；每个四边形面加一条对角线后，三角化的双曲抛物面图案可从平面刚性折到目标态。— [Dudte et al., arXiv:1812.08922](https://arxiv.org/abs/1812.08922)
- 【结论】Miura 的扭转变形模式需要面弯曲，刚性模型里要加折痕（面对角线）才能表达。— [Schenk & Guest 2013, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC3587190)
- 【计数式】自由度 = 内部折痕数 j − 3 × 内部顶点数 i − 6 × 洞数（正则点）。— [He & Guest I, arXiv:1803.01430](https://arxiv.org/abs/1803.01430)

### Inferences
- **【推断】给床最有用的一条：没有内部顶点的板，每条折痕都是独立的铰。** 由 j − 3i（i = 0）得自由度 = 折痕数。一块长条板，如果所有折痕都是从一条长边斜打到另一条长边（三角形带 / 斜条带，相邻折痕在板边上相交或不相交都可以，只要交点在边上），它就是一串首尾相连的铰链，每道铰可以独立设角度，能拼出"沿长度渐渐增加的侧倾"（离散的扭转带）。代价是：（1）这些折痕必须穿过整个板宽，即它们会把座板、腿板一起切开；（2）与横向的髋线、膝线一交叉，交点就成了内部顶点，回到 Q1 的顶点条件（十字点只能折一条线）。
- **【推断】所以"背板侧翻 + 下半身渐弱"与"背板抬起 + 膝弯"两类动作的折痕方向本质上互相冲突**：前者要斜向贯穿的铰，后者要横向贯穿的铰，交点处要么是只能二选一的十字点，要么要加第 5 条折痕变成 5 度点（局部 2 自由度），并逐点检查全局闭合。
- **【推断】Kresling / 三角化圆柱不适合**：它们本身就是靠面变形（或面里存应变）实现扭转的，刚性板做不出；而且是封闭筒结构，与平板床面的边界条件不同。

### Gaps
- 没有找到"平面三角形带作刚性扭转机构"的专门论文（可能出现在离散微分几何的"离散可展面 / PQ 条带"文献，如 Liu, Pottmann 等 2006 SIGGRAPH，或 Sadowsky / Wunderlich 的可展 Möbius 带问题），以上为推断，没有文献出处。
- 方扭图案哪些山谷分配可刚性折、Feng et al. 的具体结论：只看到题目，未读。

---

## Q5 设计 / 仿真工具：设计者可以拿什么来测一张床板折痕图

### Takeaway
三类工具：纯刚性运动学（Tachi 的 Rigid Origami Simulator、Freeform Origami）、允许微小面变形并把"哪里需要拉伸"画成热图的杆–铰模型（Ghassaei 的 Origami Simulator，浏览器即可用；Liu & Paulino 的 MERLIN 做非线性力学），以及厚板修正（Chen–Peng–You 厚板运动学、Hull & Tachi 的双线 / 偏置）。对床的问题，最快的检验是把折痕图画进 Origami Simulator 看应变图：目标态有成片红色 = 刚性 / 不可伸长做不到。

### Cited Findings
- **Tachi 的三个免费软件**（非商用免费，用于发表须引用对应论文）：Freeform Origami（在与折叠形交互时修改折痕图，有"Simulation Mode"与"Design Mode"，首版 0.1.0 Alpha，2010-10-16）；Origamizer（由多面体生成可折成它的折痕图，最新 0.47，2008）；Rigid Origami Simulator（读 *.opx 或 *.dxf 折痕图，模拟刚性折纸运动学）。— [Tachi 软件页](https://tsg.ne.jp/TT/software/)；[MIT 6.849 讲义](https://courses.csail.mit.edu/6.849/fall20/lectures/L05.html)
- **Origami Simulator**：A. Ghassaei, E. D. Demaine, N. Gershenfeld, "Fast, interactive origami simulation using GPU computation", Origami⁷（OSME 2018）。把折纸建成杆–铰结构（每条边是销接桁架里的一根杆，带轴向与角度约束），GPU 上用显式求解器，任何现代浏览器可跑；按每根杆长度相对原长的变化算应变，在顶点处平均后插值到面上，用蓝—红色标出。— [论文页](https://erikdemaine.org/papers/OrigamiSimulator_Origami7/)；[作者项目页](https://amandaghassaei.com/projects/origami_simulator)
  - 使用注意（二手）：2026 年一篇 Mars 图案论文用它的应变图指导在哪里加对角折痕，并说明只解读应变的**相对**空间分布、不解读绝对量；应用文档称应变是无量纲量。— [arXiv:2606.12228](https://arxiv.org/pdf/2606.12228)
- **MERLIN**：K. Liu, G. H. Paulino, "Nonlinear mechanics of non-rigid origami: an efficient computational approach", *Proc. R. Soc. A* 473(2206), 2017-10-01, DOI 10.1098/rspa.2017.0348：基于杆–铰模型的全非线性、位移法隐式静力 / 准静力分析，处理刚性理论忽略的板面柔性。— [PMC5666233](https://pmc.ncbi.nlm.nih.gov/articles/PMC5666233)
- 相关：E. T. Filipov, K. Liu, T. Tachi, M. Schenk, G. H. Paulino, "Bar and hinge models for scalable analysis of origami", *Int. J. Solids Struct.* 124:26–45, 2017。— [PDF](https://paulino.princeton.edu/journal_papers/2017/IJSS_17_BarAndHingeModelsForScalable.pdf)
- 判断方法（文献里的做法）：Dudte et al. 把每个四边形面分成两个三角形、当作带弹性铰的薄板，逐步把一条折痕从目标折角放到 0，每一步求静力平衡，用应变能量化"离刚性可折差多少"。— [arXiv:1812.08922](https://arxiv.org/abs/1812.08922)
- **厚板**：Y. Chen, R. Peng, Z. You, "Origami of thick panels", *Science* 349(6246):396–400, 2015-07-24：给有厚度的刚性板做运动学综合，假设折线只能在板面上、不穿过板厚，并指出 Miura、水弹（waterbomb）等多折痕汇于一点的图案在加厚后运动链会变化。（只读到摘要级信息。）— [Nature 新闻 "Origami for thick materials"](https://www.nature.com/articles/523505d)
  - 二手转述：零厚度时 3 自由度的 6 折痕顶点，按该方法做成厚板后变为 1 自由度；厚板模型普遍比零厚度对应物自由度少。— [Frontiers in Robotics and AI 2021 PDF](https://www.frontiersin.org/articles/10.3389/frobt.2021.730227/pdf)
- 【定理 + 方法】Hull & Tachi 的"双线"法：把一条折痕拆成两条平行折痕，在顶点处用附加结构连接；可平折 4 度顶点的双线版有刚性折叠运动，对称的 2n 度顶点也有；可把折角分摊到两条线上，避免板块在 180° 处相撞，是厚刚性折纸"折痕偏置法"的推广，并附带刚性可折的保证。— [arXiv:1709.03210](https://arxiv.org/abs/1709.03210)

### Inferences
- **【推断】床板检验的建议流程**：（1）先在 Rigid Origami Simulator / Freeform Origami 里画出折痕图，看能否在不变形的前提下同时到达"背抬 30° + 侧翻 20°"（能动 = 刚性可行）；（2）同一图放进 Origami Simulator，把面刚度调高、折痕刚度调低，驱动到目标态看应变热图——髋角—膝角那条边若持续发红，就是 Q2 的不可伸长约束在起作用；（3）要考虑 220 mm 床垫与板厚，再按厚板 / 偏置铰（Chen–Peng–You，Hull & Tachi）复核，厚度会减少自由度、改变铰的位置。
- **【推断】床垫的上层 50 mm 连续层本身就是一张"不可伸长近似"的面**：板下面怎么切，这层面都要服从 Q2 的距离约束；泡棉能伸长多少决定了"399 vs 408"的 9 mm 能不能靠床垫吃掉——这是材料问题，不再是折纸问题。

### Gaps
- Tachi 2009 "Simulation of rigid origami"（Origami⁴）与 Rigid Origami Simulator 的算法细节、Freeform Origami 的论文（Tachi 2010 "Freeform variations of origami"）：未取到原文。
- SWOMPS（Zhu & Filipov）等其他非刚性仿真包、以及 Grasshopper / Kangaroo 里的折纸插件：本次没有检索。
- Chen–Peng–You 厚板论文的方程与图未能核对（只看到摘要与二手转述），"6 折痕顶点 3 → 1 自由度"是二手说法。
