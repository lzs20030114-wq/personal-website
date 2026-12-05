# 剪纸（kirigami）、拉胀切割与可变形表面：能否让床的坐面跟着背板侧抬、沿床长逐渐消失

> 背景（研究员自己的换算，下文多处要用）：要的面是「髋线处远侧床边抬高 δ = 126 mm，沿床长到某条线处回到 0，近侧床边始终 0」，最简单的写法是双线性曲面 z = δ·(x/a)·(1 − y/L)（a = 1200 mm 床宽，L = 消失距离），即一块双曲抛物面（hypar）。它的高斯曲率 K ≈ −(δ/(aL))² ≠ 0，所以不可展，刚性铰接板做不出来；但它是双直纹面（沿 x、沿 y 两族直线），这一点决定了下文「板条」方案为什么可行。
> 远侧床边若平面位置钉死、只许上下动：那条边的 3D 长度要从 L 变成 √(L²+δ²)，需要的伸长 ε = √(1+(δ/L)²) − 1：L = 300 → 8.46 %；500 → 3.13 %；700 → 1.61 %；1000 → 0.79 %；1500 → 0.35 %。若那条边长度不变、改成允许它在平面上沿床长滑动，需要的滑动量 = L − √(L²−δ²)：L = 500 → 16.1 mm；700 → 11.4 mm；1000 → 8.0 mm。（纯几何计算，非文献数据。）

## 1. 剪纸 / 拉胀切割能提供多少面内伸缩与转动？能不能做出扭转或「逐渐消失的鼓包」？能不能承重（做床板，或夹在床板与床垫之间）？

### Takeaway
三角形「旋转三角」拉胀切割（Konaković 2016/2018）在理想情况下每处最多线伸长 2 倍（面积 4 倍），足以覆盖本床所需的 0.4–8 % 伸长，也能逼近带负高斯曲率的面（Choi 2019 的目标面之一就是双曲抛物面）；但这类结构在完全张开前是零刚度机构，论文里的成品要么靠金属塑性变形「定住」、要么靠气压/重力撑开，承重和永久刚化都被作者明确列为未解决的问题——作为床板本身不成熟，作为夹层也没有额外价值（220 mm 泡棉本身就能吸收几个百分点的拉伸）。

### Cited Findings
- **Konaković, Crane, Deng, Bouaziz, Piker, Pauly (2016)**, "Beyond developable: computational design and fabrication with auxetic materials", ACM Transactions on Graphics (SIGGRAPH 2016), DOI 10.1145/2897824.2925944。【理论 + 实物原型】
  - 切割图案：在片材上切缝形成三角形连杆，拉开后三角形近似刚体绕铰点转动、开出六边形孔；作者观察到「triangles remain close to rigid」，变形集中在铰点 — [PDF](https://adg.csail.mit.edu/wp-content/uploads/2022/12/2016SIGGRAPH_RegularAuxetics.pdf)
  - 定量上限：「An idealized version of our linkage can at most double in size (σ = 2)」——面积从闭合态到全开态 ×4，即线尺度 ×2；实物里 σ 必须严格小于 2，因为铰点大变形会断，各材料的 σ 上限靠实验确定 — [PDF](https://adg.csail.mit.edu/wp-content/uploads/2022/12/2016SIGGRAPH_RegularAuxetics.pdf)
  - 由于共形缩放因子 ≤ 2，「at most a half-sphere can be realized with a single regular patch」；高斯曲率大的形状要靠「锥奇点」（不规则度数的顶点）分散面积畸变 — [PDF](https://adg.csail.mit.edu/wp-content/uploads/2022/12/2016SIGGRAPH_RegularAuxetics.pdf)
  - 实物：穿孔铜板（Max Planck 头像，单张板）、近乎不可伸长的皮革上衣（接缝用针固定）、鞋、灯罩；「Metals … deform plastically to retain the deformed state, while the plastics we experimented with deform elastically and push back towards the rest state」；「our current fabrication technique produces a single rigid surface」；如何机械驱动形状切换「is an interesting question for future work」 — [PDF](https://adg.csail.mit.edu/wp-content/uploads/2022/12/2016SIGGRAPH_RegularAuxetics.pdf)
  - 方法框架：先算有界缩放因子的全局共形映射，再非线性优化 — [CMU RI 页](https://www.ri.cmu.edu/publications/beyond-developable-computational-design-and-fabrication-with-auxetic-materials)
- **Konaković-Luković, Panetta, Crane, Pauly (2018)**, "Rapid deployment of curved surfaces via programmable auxetics", ACM TOG 37(4), Article 106, DOI 10.1145/3197517.3201373。【理论 + 仿真 + 实物原型】
  - 在平面状态里预设空间渐变的开口，让每处的「最大可张开量」不同；张到最大时自动鼓成目标曲面，不需要引导面。「stretching the material to four times its original area fully opens the linkage, blocking further expansion」；全开态「rigid (albeit unstable)」，需要重力或气压来稳定 — [PDF](https://adg.csail.mit.edu/wp-content/uploads/2022/12/2018SIGGRAPH_ProgrammableAuxetics.pdf)
  - 驱动方式只有两种：充气（普通橡胶气球顶住）或悬挂受重力；能达到的形状只能是**正平均曲率**的面（目标形状里可以同时含正、负高斯曲率区域，但平均曲率必须 > 0）；材料本身分不清凸包和凹包（同一度量），作者建议加「strings connecting certain vertices」才能扩大可达形状 — [PDF](https://adg.csail.mit.edu/wp-content/uploads/2022/12/2018SIGGRAPH_ProgrammableAuxetics.pdf)
  - 仿真与目标最大相对偏差 0.0018（最大顶点距离 0.0513 / 包围盒对角线 28.5）；应用案例含冠脉支架、可搬迁充气穹顶、四层材料叠成的自由曲面椅子（重力展开的「design study」，非承重测试）— [PDF](https://adg.csail.mit.edu/wp-content/uploads/2022/12/2018SIGGRAPH_ProgrammableAuxetics.pdf)
  - 局限原话：需要优化连接三角形的铰；「it also would be interesting to test techniques for permanently rigidifying the deployed structure」——即承重 / 刚化未做 — [PDF](https://adg.csail.mit.edu/wp-content/uploads/2022/12/2018SIGGRAPH_ProgrammableAuxetics.pdf)；书目见 [Crossref](https://api.crossref.org/works/10.1145%2F3197517.3201373)
- **Choi, Dudte, Mahadevan (2019)**, "Programming shape using kirigami tessellations", Nature Materials 18(9):999–1004, DOI 10.1038/s41563-019-0452-y。【理论 + 仿真 + 实物模型】
  - 逆向设计：给定目标形状，求切缝数量、大小、方向，使一块闭合紧凑的正规剪纸镶嵌张开后近似目标；约束包括边界吻合、「可收缩性」（相邻边等长、内点角和 2π）、不重叠，MATLAB fmincon 求解 — [Springer](https://link.springer.com/article/10.1038/s41563-019-0452-y)；[ar5iv 全文](https://ar5iv.arxiv.org/html/1812.08644)
  - 3D 目标面包括**双曲抛物面**、抛物面、有峰谷的地形面、帽形面；张开后每块瓦片保持平面，「the curvatures of the underlying surfaces indeed reside at the holes」；四边形（旋转方块）图案是 1 自由度机构；铰粗 → 单稳，铰细 → 双稳；实物用激光切割的「super-stretchable abrasion-resistant natural rubber」，分辨率 4×4 到 20×20 — [ar5iv](https://ar5iv.arxiv.org/html/1812.08644)
  - 全文页面没有给出承重、刚度或锁定的讨论 — [ar5iv](https://ar5iv.arxiv.org/html/1812.08644)
  - 新闻稿示例：方变圆、平片变斗篷 — [Harvard SEAS](https://www.seas.harvard.edu/news/2019/08/shape-shifting-sheets)
- **Celli, …, Daraio (2018)**, "Shape-morphing architected sheets with non-periodic cut patterns", Soft Matter 14:9744–9749, DOI 10.1039/C8SM02082E。【实验 + 理论】单一材料弹性片、瓦片 + 柔性铰；非周期切割图案在边界特定点被拉时屈曲成穹顶或褶皱等 3D 形状；后续扩展到弹塑性材料以保持形状 — [RSC](https://pubs.rsc.org/en/content/articlelanding/2018/sm/c8sm02082e)；[arXiv 1806.10851](https://arxiv.org/abs/1806.10851v1)（只读了摘要层面，未取到具体数值）
- **Jin, Forte, Deng, Rafsanjani, Bertoldi (2020)**, "Kirigami-inspired inflatables with programmable shapes", Advanced Materials 32(33):2001863, DOI 10.1002/adma.202001863。【实验 + 仿真】
  - 构造：76.2 μm 聚酯片（E = 4.33 GPa）切正交缝，外涂约 0.5 mm Ecoflex 00-50 硅胶（μ = 40.5 kPa）成管状气囊；单胞宽 L = 12 mm；工作气压 6.4–20 kPa — [ar5iv](https://ar5iv.labs.arxiv.org/html/2007.07312)
  - 变形量：最大径向膨胀 1.43 倍、最大轴向伸长 1.46 倍；能做弯曲、**弯—扭耦合**（把较硬单胞分布在不同列）、钩形、局部鼓包（去掉整块单胞）；弯曲曲率有上限（L = 12 mm、每环 8 胞时约 14.4 1/m）；周向凸脊需要额外的绳或撑；文中**没有任何承重测试** — [ar5iv](https://ar5iv.labs.arxiv.org/html/2007.07312)
- **Callens & Zadpoor (2018)**, "From flat sheets to curved geometries: Origami and kirigami approaches", Materials Today 21(3):241–264, DOI 10.1016/j.mattod.2017.10.004。【综述】折纸/剪纸受可展性约束，但折叠与切割能让几乎不可伸长的片材呈现「表观」内禀曲率；作者做了实物模型比较各技术可行性 — [TU Delft 仓库](https://repository.tudelft.nl/record/uuid:fdb73fe1-0c6e-4a00-b622-ff3aa96d9fb6)

### Inferences
- **伸缩量够，但不缺伸缩量**：本床所需的面内伸长只有 0.35–8.5 %（视消失距离 L，见文首），远小于旋转三角图案的理论 100 %（σ = 2）；Jin 2020 的 43–46 % 也绰绰有余。真正卡住的是「刚」与「能变形」不能兼得：剪纸在全开前是零刚度机构（2018 原文），而床板要承受人的体重。
- **扭转 / 逐渐消失的面在几何上可达**：Choi 2019 直接把双曲抛物面当目标；Konaković 2018 虽然只能做平均曲率 > 0 的面（充气/重力驱动），但本床要的双线性面在中心平均曲率 ≈ 0，充气或重力驱动不能单独给出，要用作者说的「拉绳」或外部支点（推断）。
- **作为床板**：所有论文的实物都是薄片（76 μm 聚酯、橡胶、铜板、皮革），没有一篇做过人体量级载荷；要承重只能靠「到最大张开即锁死」（2018 的面积 ×4 锁定）或金属塑性定形（2016），前者只锁一个形状，后者不可逆——都不适合「平 ↔ 侧抬」反复切换（推断）。
- **作为床板与床垫之间的夹层**：220 mm 泡棉本身能吸收几个百分点的拉伸，剪纸夹层不解决床板台阶问题，只会把台阶原样传上去；它有意义的位置只在「刚性块之间的跨缝蒙皮」（见第 4 问）（推断）。
- 唯一可能有用的剪纸思路：在一整块板（胶合板、铝板）上局部切割，**降低它的扭转刚度**而保留弯曲/面外承载，让整板可以扭（见第 2 问）。这在家具「kerf bending / living hinge」里常见，但本次没有检索到定量文献（列入 Gaps）。

### Gaps
- Rafsanjani & Bertoldi 关于屈曲诱导剪纸（buckling-induced kirigami）的论文本次未取到原文，伸长率、面外翘起量没有核对，未写入。
- 没有找到任何剪纸/拉胀结构在人体载荷（几百 N 到 1 kN、分布压力几 kPa）下的承重或疲劳数据。
- Celli 2018 的具体伸长与屈曲幅值未读到全文数字。
- 板材上「降低扭转刚度、保留抗弯」的切割（kerf / 弹性铰）在胶合板上的允许扭转量没有找到定量研究。

## 2. 弯曲主动 / 板扭转：一整块柔性板在抬起一个角时能否平滑地扭成双曲抛物面？有没有工程上可用的扭转计算依据？

### Takeaway
能。板的「扭转」是标准力学情形：对角两点支承、另一对角两点加载的方板会变成反弯曲（anticlastic，近似双曲抛物面），ASTM D3044 就用它测胶合板等结构板的剪切模量；三角支承抬第四角在静力上等价于纯扭。难点不在小变形理论，而在本床变形量远大于板厚（126 mm 对约 18 mm），进入大挠度区，必须允许远侧床边在平面上滑动约 8–16 mm，否则需要 0.8–3 % 的面内伸长，木材/金属板做不到。

### Cited Findings
- **ASTM D3044-16(2023)**, "Standard Test Method for Shear Modulus of Wood-Based Structural Panels"（1994 版名为 "Shear Modulus of Plywood"）：方形板在一条对角线两端支承、另一条对角线两端加载而扭转，沿对角线测相对中心的挠度，由载荷—挠度求剪切模量；要求两条对角线方向的 EI 相等。【标准 / 实验方法】 — [ASTM 商店页](https://store.astm.org/d3044-16r23.html)；[ASTM D3044-16](https://store.astm.org/d3044-16.html)
- 复合材料对应标准 **ISO 15310:1999**：板支承于一条对角线上两点、另一条对角线上两点由横梁同时加载 — [ISO](https://www.iso.org/standard/26468.html)【标准】
- **Avilés et al. (2009)**, Experimental Mechanics（铝面 + PVC 泡沫芯夹层方板对角加载扭转）：经典层合板理论（CLPT）在芯材不够硬时大大低估板的柔度，因为没计入芯材横向剪切；有限元吻合得多 — [Springer](https://link.springer.com/article/10.1007/s11340-008-9199-0)【实验 + 有限元】
- Whitney (1968) 指出板扭转试验只适用于正交铺层和非对称角铺层复合材料，用于对称 ±45° 层合板误差可超 100 %（经检索摘要转述，未读原文）— [Springer 页面引用信息](https://link.springer.com/article/10.1007/s11340-008-9199-0)【二手】
- **Lienhard, Alpermann, Gengnagel, Knippers (2013)**, "Active bending, a review on structures where bending is used as a self-formation process", International Journal of Space Structures 28(3–4):187–196, DOI 10.1260/0266-3511.28.3-4.187：把「通过弯曲成形」的结构分类综述，动机是弯曲是做曲面构件最容易的方法 — [structurae](https://structurae.info/litterature/article-de-revue/active-bending-a-review-on-structures-where-bending-is-used-as-a-self-formation-process)；扩展见 Lienhard 博士论文 — [Uni Stuttgart](https://elib.uni-stuttgart.de/bitstream/11682/124/1/Diss_Bending_Active_Structures_Julian_Lienhard.pdf)【综述】（只读到摘要，没有板扭转的定量内容）

### Inferences
- **纯扭的小挠度解（经典 Kirchhoff 板理论，研究员推导，非文献引文）**：均匀扭矩 M_xy = M 的板，挠度 w = M·x·y/(D(1−ν))，四角支反力交替为 ±2M；D(1−ν) = G·h³/6。三个角支承、第四角抬起，四角力的交替分布正好满足平衡，所以就是纯扭。代入得角点抬起 δ 所需力 P = G·h³·δ/(3·a·b)；表面最大面内剪应变 γ = h·δ/(a·b)。这与 ASTM D3044 的测量原理一致（D3044 由 P、对角线距离、挠度、板厚反算 G）。
- **代入本床（假设值，需核对）**：a = 1200 mm、b = 500 mm（消失距离）、h = 18 mm、δ = 126 mm：扭率 δ/(ab) = 2.1×10⁻⁴ /mm，板面剪应变 γ ≈ 3.8×10⁻³（主应变 ±0.19 %）。若取胶合板面内剪切模量约 0.5 GPa（未查证），P ≈ 200 N——即**小挠度理论下所需力很小、应变也不大**。
- **但小挠度理论在此失效**：δ/h ≈ 7，属大挠度。双曲抛物面 K ≈ −(2.1×10⁻⁴)² ≈ −4.4×10⁻⁸ /mm²，按 |K|·尺度²/8~16 估算的最小膜应变量级约 1–5×10⁻³（研究员粗估）。若再把远侧床边的平面位置钉死，要求伸长 3.13 %（L = 500）或 0.79 %（L = 1000），远超木材、铝的弹性范围。**结论：整板扭转可行的前提是远侧支承允许沿床长滑动（L = 500 时约 16 mm，L = 1000 时约 8 mm）且边可以自由弯曲**，并用非线性有限元校核（Avilés 2009 也说明简单板理论会低估柔度）。
- 这条路线正好对应「弯曲主动」：一块整板在两三个支点之间被强迫扭成曲面，曲面由材料自己的弯曲平衡决定，过渡天然光滑、没有台阶；代价是形状不能逐点指定（只能给角点/边界条件），且大扭转时薄板可能跳到「沿一条对角线弯折」的近可展形态（未查到文献，属力学常识性推断，需 FEA 验证）。

### Gaps
- 没取到 ASTM D3044 原文的公式与「挠度不得超过板厚若干倍」之类的适用限值（两份 PDF 404/403）。
- 没找到胶合板、桦木多层板、铝板在大扭转（δ/h > 5）下的实验或允许扭率数据；也没找到「三角支承、单角顶起」的大挠度板解析/实验文献。
- 弯曲主动的家具或建筑案例里，用整块板做反复扭转（非一次成形）的疲劳数据未检索到。

## 3. 离散 / 主动驱动的表面：形状显示器、针阵、可动板条、多气室床垫、点弹性床架——哪些能给出沿身体逐渐消失的侧倾？数字是多少？

### Takeaway
形状显示器（inFORM）能做任意 2.5D 形状，但 900 根针只覆盖 0.145 m²、每针 1.08 N，放大到床面需约 1.5 万根执行器，承载远不够；医疗翻身床垫的侧倾气囊在商品中已做到每侧 20–45°，但专利描述的气囊是沿身体全长布置的，侧倾沿床长并不衰减；要「沿床长逐渐消失」需要沿长度分区的气室或分段支承。几何上最省的离散方案是横向板条：双线性扭转面本身是直纹面，每根横向板条保持直线、只改两端高度，就能精确铺出这块面，板条之间的缝吸收全部长度变化。

### Cited Findings
- **inFORM**：Follmer, Leithinger, Olwal, Hogge, Ishii, "inFORM: Dynamic Physical Affordances and Constraints through Shape and Object Actuation", UIST '13, pp. 417–426, DOI 10.1145/2501988.2502032。【实验室原型】
  - 「30×30 motorized white polystyrene pins, in a 381×381 mm area」；针截面 9.525 mm（原文写作「9.525 mm2 footprint」）、针间距 3.175 mm、最大伸出 100 mm；推拉杆连接执行器，使系统总高 1100 mm；执行器为电动滑动电位器（ALPS RSA0N11M9A07），150 块控制板、60 Hz 刷新 — [UIST 论文 PDF](https://courses.media.mit.edu/2013fall/mas834/wp-content/uploads/sites/6/2013/10/uist335-follmer.pdf)
  - 每针力 1.08 N（约 100 g），平均上升 / 下降速度 0.644 m/s / 0.968 m/s；900 针理论峰值功耗 2700 W，实测运动时约 700 W，保持形状 < 300 W（摩擦使针在断电时保持位置）；作者自述「one actuator per pin」的架构在成本与占地上难以放大 — [UIST 论文 PDF](https://courses.media.mit.edu/2013fall/mas834/wp-content/uploads/sites/6/2013/10/uist335-follmer.pdf)；[MIT DSpace](https://dspace.mit.edu/handle/1721.1/92273)
  - 同组后来的 shapeShift 针最多伸出 50 mm（检索摘要，未读全文）— [shapeShift UIST 2017 demo](https://shape.stanford.edu/research/shapeShift/shapeShift-UIST-demo-2017.pdf)【实验室原型】
- **医疗侧倾（翻身）气囊床垫**（以下为专利文本中的设计描述，不是临床标准；检索结果把多份专利一起摘录，具体哪句出自哪一份未逐一核对）：【专利 / 商品设计描述】
  - 持续侧倾治疗（CLRT）：两侧翻身气囊错相充放气，使患者左右交替翻转约 20°–45°；侧向减压（LPR）类似循环约 10° — [US 6892405 (Justia)](https://patents.justia.com/patent/6892405)；[US 9204732](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/9204732)；[US 8789224](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8789224)
  - 较早专利称旋转角至少约 25° 才有治疗价值，角度过大会让人滚向床边 — [US 5611096](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/5611096)
  - 常见做法是在床垫下沿身体左右两侧**全长**纵向布置两只气囊并交替加压；某床型翻身辅助气囊在约 20–50 s 内把人翻到约 20°（视体型），床头角超过约 40° 时禁止充气 — [US 7506390](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7506390)；[US 5611096](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/5611096)
- **点弹性 / 板条床架**：专利文献中有用弹性波纹管、弹簧板或「elastic wings」把板条彼此连接的弹性支承 — [US 2008/0185760 (Justia)](https://patents.justia.com/patent/20080185760)【专利】；板条端部弹性支承的欧洲专利 — [EP 0519321 B1](https://data.epo.org/gpi/EP0519321B1)【专利】

### Inferences
- **inFORM 放大到床面（研究员换算）**：1200×2000 mm = 2.4 m²，是 inFORM 面积（0.145 m²）的约 16.5 倍，同密度需约 14 900 根执行器；单针 1.08 N 摊在 12.7 mm 节距（161 mm²）上 ≈ 6.7 kPa，900 根合计 972 N（约 99 kg 等效）——全阵列均匀受力才勉强托起一个成人。床上有 220 mm 床垫做「低通滤波」，不需要 12.7 mm 分辨率，100–150 mm 节距的粗阵列（约 100–300 个执行器）就能给出床垫面可感知的连续曲面，但每个执行器要能承受数百 N 级（推断，需按人体压力分布另算）。
- **翻身气囊**：已商品化的 20–45° 侧倾说明「侧向抬起一侧」本身没问题，且气囊+床垫天然没有台阶；但按专利描述气囊沿全长布置，翻身是整体的。要让侧抬沿床长衰减，需要把侧向气囊沿长度分区（例如背、臀、大腿分段），每段压力递减——是同一技术的直接延伸（推断，未找到分区衰减的产品数据）。
- **横向板条 = 本问题的「精确离散解」**（几何推断）：z = δ·(x/a)·(1 − y/L) 在每个固定 y 上是一条直线（板条方向），斜率随 y 线性变小。每根横向板条刚性、只需让远端高度 δ·(1 − y/L)、近端 0；相邻板条之间有缝，缝两侧的长度差全被缝吸收，**不需要任何材料伸长**。远侧床边那排板条端点在 3D 中排成一条斜线，端点之间沿床长的间距略变（L = 500 时总共约 16 mm），所以远端支承要允许板条端在纵向小幅滑动或绕竖轴转动。驱动只需「远侧一条可变高度的轨道」：一根斜置的远侧纵梁（在髋端被抬起、在消失线处铰支），每根板条远端搭在它上面、近端搭在固定梁上——这比任何剪纸或针阵都简单。
- 点弹性床架（Tellerrost 类的碟形弹性单元）在原理上也能跟随任意高度场，但被动弹簧只会「被压下」，不会主动抬起一侧；要主动抬就退回到「多执行器针阵」（推断）。

### Gaps
- Lattoflex「Flügelfeder」（翼形弹簧）床架的翼数、单元刚度、单元行程等官方数据没有检索到；Materiable（Nakagaki 等, CHI 2016）未取到原文。
- 没找到「沿床长分区、侧倾逐段衰减」的商用翻身床垫或其气室数量、压力的公开规格。
- 气室式机器人床垫（多气室独立控制）的单元数、行程、压力，本次未取到可靠一手数据。
- 侧倾翻身专利中各数字与具体专利号的对应关系未逐份核对。

## 4. 变形蒙皮：航空可变形机翼怎样覆盖刚性分段之间的台阶？蒙皮能承受多大应变？能否直接用作「分段床板上方的连续舒适层」？

### Takeaway
航空界把可变形蒙皮归成波纹结构、分段结构（重叠滑动片）、增强弹性体、嵌在低模量膜里的柔性基体复合管几类；弹性体蒙皮配零泊松比蜂窝芯被报道可达约 100 % 面积变化（二手数据）。这些思路可以直接借到床上，但床的情况更宽松：床垫本身就是一块 220 mm 厚、可大变形的弹性体蒙皮，真正需要「蒙皮」的只是床板分块之间跨缝的那一层。

### Cited Findings
- **Thill, Etches, Bond, Potter, Weaver (2008)**, "Morphing skins", The Aeronautical Journal 112(1129):117–138, DOI 10.1017/S0001924000002062：综述，侧重主承力沿展向传递、靠弦向柔性实现变形的结构；列出的蒙皮形式为「corrugated structures, segmented structures, reinforced elastomers or flexible matrix composite tubes embedded in a low modulus membrane」— [Cambridge Core](https://www.cambridge.org/core/journals/aeronautical-journal/article/abs/morphing-skins/912AB6CFD2C2075099CC5D362D8BCB60)；[Bristol 仓库](https://research-information.bris.ac.uk/en/publications/morphing-skins/)【综述】（只读到摘要，无应变数值）
- **Bubert, Woods, Lee, Kothera, Wereley (2010)**, "Design and fabrication of a passive 1D morphing aircraft skin", Journal of Intelligent Material Systems and Structures 21:1699–1717：柔性蜂窝芯 + 弹性纤维复合面层，报道 100 % 表面积变化——**此数字来自一份美国专利对该文的转述，未读原文** — [US 11273902 专利 PDF](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11273902)【二手，实验室原型】
- 零泊松比（ZPR）蜂窝：多数已有 ZPR 蜂窝只适用于一维机翼变形（检索摘要中归于 Gong et al. 2015，未核对原文）— [core.ac.uk](https://core.ac.uk/download/73981483.pdf)；一种 3D ZPR 蜂窝测得平均泊松比 0.0038 — [Biomimetics 2022, PMC9680459](https://pmc.ncbi.nlm.nih.gov/articles/PMC9680459)【仿真 + 实验】
- 拉胀与 ZPR 结构的泊松比强烈依赖应变，在大变形下会限制性能（检索摘要，来源为 2023 年左右的研究，未读全文）— [Engineering Research Express, DOI 10.1088/2631-8695/acfd81](https://doi.org/10.1088/2631-8695/acfd81)【研究，二手摘要】

### Inferences
- 「分段结构」蒙皮（重叠、可滑动的刚性片，像鱼鳞）正对应床上的问题：刚性背板块与座板之间加一排搭接的薄板，翘起时彼此滑开、遮住缝，但不消除台阶的高度差——它只把台阶「盖住」，不把高度差摊开（推断）。
- 「增强弹性体 + ZPR 芯」相当于一块单向可伸长、横向不缩的厚垫：用在床上，可以让跨在座板与背板分块缝上的那条区域拉长几个百分点而宽度不变；与床垫泡棉相比优势在于可控方向性和较高的面外刚度（推断）。
- 定量对照：床所需伸长 0.35–8.5 %（文首），远低于报道的 100 % 面积变化；所以「蒙皮材料够不够伸」不是瓶颈，瓶颈仍是**下面的支承是否连续**——蒙皮只能把台阶抹圆、摊宽一点，200 mm 量级的过渡宽度要靠下层支承本身渐变（推断）。

### Gaps
- Thill 2008 与 Bubert 2010 原文未读，各类蒙皮的许用应变、面外刚度、承压数据没有一手数字。
- 没有找到把航空变形蒙皮用于床或座椅的案例。
- 「床垫泡棉跨过 126 mm 台阶时，表面过渡宽度是多少」属于另一位研究员的范围（床垫挤压/拉伸），本笔记未处理。

## 5. 综合：哪些方法能现实地让座板远侧跟着背板侧抬、并沿床长逐渐降为 0？各自代价是什么？

### Takeaway
按「结构正确、不考虑量产」的标准，最可行的是两条：（A）横向板条——每根刚性直板条只改远端高度，精确铺出双线性扭转面，零面内应变，只需远侧一根可动斜梁和端部滑动；（B）整块弹性板扭转——一块板三点支承、远侧角抬起，自然扭成光滑的双曲抛物面，但必须让远侧支承纵向可滑 8–16 mm 并做非线性校核。气囊分区是可行的第三条；针阵与剪纸在这个尺度和载荷下都不现实。

### Cited Findings
- 刚性折纸/铰接板的限制来自可展性：切割与折叠只能在近乎不可伸长的片材上产生「表观」内禀曲率 — [Callens & Zadpoor 2018](https://repository.tudelft.nl/record/uuid:fdb73fe1-0c6e-4a00-b622-ff3aa96d9fb6)【综述】
- 剪纸/拉胀结构在全开前是机构，全开时「rigid (albeit unstable)」，刚化未解决 — [Konaković-Luković et al. 2018](https://adg.csail.mit.edu/wp-content/uploads/2022/12/2018SIGGRAPH_ProgrammableAuxetics.pdf)【原型】；实物要么靠金属塑性保持形状，要么塑料弹回 — [Konaković et al. 2016](https://adg.csail.mit.edu/wp-content/uploads/2022/12/2016SIGGRAPH_RegularAuxetics.pdf)【原型】
- 双曲抛物面可以由剪纸镶嵌逼近（曲率集中在孔上）— [Choi, Dudte, Mahadevan 2019](https://ar5iv.arxiv.org/html/1812.08644)【原型】
- 板扭转（对角加载 → 反弯曲面）是结构板材的标准试验工况 — [ASTM D3044](https://store.astm.org/d3044-16r23.html)【标准】
- 针阵：900 针 / 0.145 m² / 每针 1.08 N / 运动时约 700 W，一针一执行器难以放大 — [inFORM, UIST 2013](https://courses.media.mit.edu/2013fall/mas834/wp-content/uploads/sites/6/2013/10/uist335-follmer.pdf)【原型】
- 侧倾气囊：商品设计 20–45° 每侧、约 20° 用 20–50 s，气囊沿身体全长 — [US 6892405](https://patents.justia.com/patent/6892405)；[US 7506390](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7506390)【专利】

### Inferences
- **方案对比（研究员综合，非文献结论）**：

| 方案 | 能否精确给出「侧抬、沿床长归零」的面 | 需要的面内伸长 | 执行器数 | 承重 | 主要代价 |
|---|---|---|---|---|---|
| A 横向刚性板条 + 远侧可动斜梁 | 能，精确（双线性面是直纹面，板条即直母线） | 0（缝吸收） | 1（抬远侧斜梁的髋端），或沿用背板那根推杆联动 | 好，与普通板条床架同 | 远侧板条端需纵向滑动 / 转动约 8–16 mm；板条缝要由床垫跨过；近侧不动 |
| B 整块弹性板扭转（弯曲主动） | 能，光滑，但形状由板自身平衡决定 | 远侧边钉死时 0.8–3 %（不可行）；远侧可滑时约 0.1–0.5 % 量级 | 1（抬一个角或一段边） | 好（板本身） | 必须允许远侧纵向滑动；大挠度需非线性 FEA；板厚、材料、疲劳未知 |
| C 分区侧倾气囊 | 能近似（逐段压力递减） | 无（气囊 + 泡棉） | 每区 1 个阀，3–5 区 | 中（气垫支承，侧倾后稳定性需另查） | 气泵、阀、噪声；支承偏软；与刚性背板混用要处理边界 |
| D 针阵 / 形状显示器 | 能，任意形状 | 无 | 粗阵列约 100–300，inFORM 密度约 14 900 | 单针 1.08 N 远不够，需重型执行器 | 执行器数量、功耗、高度（inFORM 机身 1100 mm 高） |
| E 剪纸 / 拉胀床板 | 几何上能逼近 | 理论最多 100 % | 无主动驱动方式（只有充气/重力，且只得正平均曲率） | 未验证，全开前是零刚度机构 | 反复切换、锁定、承重都无先例 |
| F 变形蒙皮跨缝 | 只能盖住 / 摊开台阶，不能自己产生渐变 | 0.35–8.5 % 足够 | 0 | 依附下层 | 只是辅助层 |

- **为什么 A 能绕开「刚性远侧床边太长/太短」**：用户证明的矛盾在于远侧床边是一根连续刚性线。板条方案里远侧床边不再是一根刚性线，而是一串分离的板条端点；需要变长的只是端点之间的间距，由缝和端部滑动吸收。所以它不是「更多铰接板」，而是把铰线方向从「沿床长」改成「横向、且相邻板条之间不铰接」。
- **B 与 A 的关系**：B 是 A 的连续极限；B 需要的那一点点膜应变，正是 A 里由缝承担的部分。两者都要求远侧纵向能滑动——这条约束看来是任何「沿床长渐变的侧抬」都绕不开的（几何推断：远侧点从 (a, 0, δ) 到 (a, L, 0) 的空间距离必然 > L）。
- 与现有背板设计衔接（推断）：背板三角块绕近侧斜线翻 20° 时，髋线处远侧高出 126 mm；若座板做成横向板条，最靠髋线的一根板条远端被带到 126 mm、往脚端逐根递减到消失线归零，台阶就在髋线处变成连续的「扭」，背板与座板在髋线上的那条边高度一致。消失距离 L 越长，板条单根倾角变化越平缓、远侧滑动越小（L = 1000 时约 8 mm），但大腿下也被抬起，需与人体工学一并定（不在本笔记范围）。

### Gaps
- 没有找到「横向板条逐根变倾角、构成扭面」的床架产品或专利（家具里可能有，但本次未检索到）；该方案目前只是几何推断，没有实物或文献验证。
- 整板扭转方案缺少大挠度（δ/h ≈ 7）的板材数据与失效判据，需要 FEA 或小样试验。
- 各方案在 220 mm 床垫下的表面平顺度（床垫能把 100–150 mm 的板条缝、分区边界抹平到什么程度）没有数据。
- 人体在侧抬 + 扭转面上的稳定性、滑移风险没有检索。
