# 这笔字放在这里，像什么？

[回到项目](../README.md) · [在自己的片子里试字](../skills/motion-director/references/typography.md) · [复核成片](verification.md)

![三帧竖版实片。左边的字印在帆旗上，中间的双鱼绕开墨迹，右边的机身遮住海报的留白。](premiere.jpg)

把片名遮起来，三部片应该仍然认得出来。再把画面遮住，只看字，也应该猜得到它属于哪一部。这是这次选字用的两个问题。

## 同一面旗，八款字

![逐风第 11 帧，八次独立取样。每排两款，第一排右侧为最终选择。](lettering.jpg)

固定《逐风》的镜头、布料、风、色版和时间。字先印在一张平展的图上，随后一起送进三维布面。第 11 帧的左上角已经有一道斜褶。先在缩略图读“逐”，再看“风”里面的交叉留了多少空。

| 从上到下 | 左列 | 右列 |
| --- | --- | --- |
| 第一排 | **无界黑**的粗笔扛得住远景。褶皱压到“逐”的内部，几处细小留白连在一起。 | **铁蒺藜体**的点是锐角，撇和捺又能撑开字腔。把上方的小帆移近看，两处切口的方向很像。选这一款。 |
| 第二排 | **霞鹜漫黑**的中段松，读得快。靠近帆标时，转角的手绘感更像一份活动手册。 | **寒蝉锦书宋粗体**收笔清楚，横细竖粗的反差把视线引到字的内部。更适合赛事年鉴。 |
| 第三排 | **漓雨手书**的提按很明显。布本身也在弯，双重起伏让基线难以辨认。 | **寒蝉无机体**形状稳定，主副题容易读成同一层。可以留给船号旁的说明。 |
| 第四排 | **霞鹜文楷**有亲近感。看到下方留白时，像到了航行日记的落款。 | **寒蝉锦书宋常规**的细横让海报安静下来，快速掠过的特写会损失一部分细节。 |

这些判断只针对两个字和这一条镜头。换片名就重新试。第 104 帧要看笔画本身能否成为图形，第 397 帧要看字离开布面之后能否单独撑起落版。[用同一条命令重建八个方案](../skills/motion-director/references/typography.md#compare-a-shot)。

## 一个能测量的剪接

![同一剪接的两版，左列为第209帧，右列为第210帧。上排为初版，下排为修改后的帆标。](flag-match.jpg)

在[逐风](../examples/upwind/README.md)里，旗面上的图形要在下一帧成为真船。初版的图案单独看很干净，一切到船，船底向下跳，右帆也往左挪。修订时把帆顶削平一点，改了左帆外缘、船身厚度和印刷位置，竖版另调一次推进。旗角、27 号船旗和落版沿用同一枚标记。

从两张解码图的中央区域取浅色轮廓。两张轮廓交集面积除以并集面积，另算两张图各自的重心。重心横移按原画幅换算。两种读数各管一件事。重心稳，轮廓仍可能完全不同。轮廓接近，也要回放检查速度和剪接前后两侧的留白。

| 画幅 | 初版重合度 | 修订后 | 重心横移 |
| --- | ---: | ---: | ---: |
| 1920 × 1080 | 48.4% | 88.2% | 约 46.3 px → 0.8 px |
| 1080 × 1920 | 55.7% | 88.3% | 约 41.1 px → 0.8 px |

## 另两种文字关系

**[洄游](../examples/homeward/README.md)** 的“洄”和“游”都有三点水。给它们各自的起笔，让手先写出一部分，观众才看见第二个字。21 笔是按这个片名画的路径。竖版把“游”落在“洄”下方，朱印移到左下。小号的 PreTesto 留出字距，最后才停稳。可改文案的[游墨片头](../skills/motion-director/assets/looks/current.js)采用漓雨手书，方便把另一个名字放回水纹里。

**[声迹](../examples/signal/README.md)** 开头只给一个名字和一台机器。让机器挡住部分海报，片尾再把名字完整交还。大字与面板标识用 Space Grotesk，计时和剪辑读数用 Kode Mono。对齐右侧时码的最后一位，让 4.03 切到 3.33 时，眼睛留在同一处。四个音高第二次出现时，光丝承担了第一次由波形承担的节奏。

## 八个片头，同一帧换字

![八套片头第 86 帧，分别用系统字和内置字排同一份文案。](type-pairs.jpg)

每组左侧使用这台 Mac 的系统字，右侧为推荐搭配。先看第六组“橘子熟了”。“橘”的斜角与果叶的切口相近，副题则用较松的圆笔，让小字离开红线。再看第三组“钱的时间”，粗宋体的竖画对着右侧的柱子，副题收小，给刊头的横线让出位置。第七组的区别更轻，留意 Forma 的字腔和器材刻度之间的留白。

### 字距最大时，鱼尾碰到了 H

![游墨竖版第 103 帧局部，左边的首字母碰到鱼尾，右边的英文题字留在水面中。](spacing-check.jpg)

把竖排“洄游”的字距拉到 0.30 em。左图中副题跟着“游”一起下移，鱼尾扫过 H 的左下角。右图给英文单独定了一条基线，副题宽度收在鱼尾转身时留下的空隙内。现在主标题从中间向两端伸展，副题留在原处。用英文和八字中文各检查第 96 到 110 帧，鱼尾与副题之间仍然留有空白。

## 参考片的时间表

读[原帖](https://x.com/stopslopai/status/2132502133333242105)时，把附片和文字清单分开看。研究用的公开版本为 720 × 900、30 fps，共 574 帧，视频轨约 19.13 秒。下表按这份画面的零起始帧号定位，别的转码可能略有差异。这里只记录观察与自己的取舍，未把原片、界面截图或他人的示例素材放进发行包。

| 帧 | 看见什么 | 转为本项目的选择 |
| --- | --- | --- |
| 36 附近 | 安静的浅底界面托着颜色明显的封面。 | 放映室控件退到画外。项目首屏直接放三幅有不同明暗和材质的运动画面。 |
| 79 附近 | 视线落在 Remotion 的演示区域。 | 每个镜头先选一个可辨认的主角。先见旗、鱼、按钮，再补解释。 |
| 204 → 245 | 同一段鲸的画面，控制台先出现，随后收起，画面占据更多面积。 | 《声迹》让波形跨过屏幕边框。编辑手柄只在需要剪辑时出现。 |
| 432–440，444–464，551 附近 | 前景淡出，图块错开出现，最后能在五列四行的总览中停下来读。 | 保留先后次序。总览留在放映室里，正片只交代一次变化，结尾留出阅读时间。 |

附片总览首尾是 Codex CLI 和 FFmpeg，文字清单从 affectUI 开始。下表按文字顺序，每一行给一个可回查的入口。同一仓库的不同子目录分行保留。阅读范围是对应源码、示例或说明。没有逐一安装，也无法由成片判断作者实际使用了哪些工具。

## 二十个入口，哪些做法值得留下

| 帖内顺序与阅读位置 | 读到的具体做法 | 落在这里的决定 |
| --- | --- | --- |
| 01　[affectUI 文字](https://github.com/flohoeller/affectui/blob/main/motion/text-reveal.tsx)、[数字](https://github.com/flohoeller/affectui/blob/main/motion/number-ticker.tsx) | 英文按词或字拆，空格有自己的处理。数字滚动时把分隔符留在原位。 | 《声迹》让词组整行进入。时间的冒号和小数点固定，数字换成等宽字。中文题字根据笔顺设计。 |
| 02　[Codex CLI](https://github.com/openai/codex/blob/main/README.md) | 从本地工程读、改、运行，可在同一份材料上继续迭代。 | 每次只改一个假设。保留上一版画面，像上面的 209 → 210 一样量同一位置。 |
| 03　[OpenAI plugins](https://github.com/openai/plugins/blob/main/README.md) | 插件用清单指向可用能力和配套文件。 | 风格、动作、字体搭配分开登记。安装包中每个字体文件和许可都有明确名称。 |
| 04　[Imagegen 的创作说明](https://github.com/openai/skills/blob/main/skills/.system/imagegen/SKILL.md) | 将主体、构图、材质、光源和需留白的区域分开说明。 | 《洄游》先画出题字占用的水面，再算两条鱼的轨迹。 |
| 05　[Hatch Pet 的小尺寸检查](https://github.com/openai/skills/blob/main/skills/.curated/hatch-pet/SKILL.md) | 在很小的格子里辨认剪影，再把动作序列拼起来看。 | 把帆标缩到旗角，再放大到占据整个画面。两种尺度都能辨认两片帆。 |
| 06　[Remotion 插件的构图](https://github.com/openai/plugins/blob/main/plugins/remotion/skills/remotion-create/video-layout.md)、[转场](https://github.com/openai/plugins/blob/main/plugins/remotion/skills/remotion-best-practices/remotion-markup/transitions.md) | 先确定视觉焦点。重叠转场会改变相邻镜头的总长度。 | 片头为竖屏另排，过渡直接写入一条时间线。F209、F210 各占一帧。 |
| 07　[HyperFrames 节奏](https://github.com/openai/plugins/blob/main/plugins/hyperframes/skills/hyperframes/references/motion-principles.md)、[数据](https://github.com/openai/plugins/blob/main/plugins/hyperframes/skills/hyperframes/data-in-motion.md) | 长短、缓急和停顿可以分配注意力。连续读数要在同一处更新。 | 《逐风》笔锋特写放慢，落版让文字停住。《声迹》只改变读数和选区。 |
| 08　[Sora 示例应用](https://github.com/openai/openai-sora-sample-app/blob/main/README.md) | 保留多个版本和各自输入，便于重看一次选择。 | 试字板给每款字独立预览、关键帧和工程副本。这里只采用版本比较的思路。 |
| 09　[Game Studio 资产流程](https://github.com/openai/plugins/blob/main/plugins/game-studio/skills/web-3d-asset-pipeline/SKILL.md) | 单位、朝向、支点和材质共享会影响后续动作。 | 旗杆、扣环、旗面使用同一套空间坐标，扣环跟随网格上的固定点。 |
| 10　[Shap-E 的环拍相机](https://github.com/openai/shap-e/blob/main/shap_e/util/notebooks.py) | 相机位置和观察方向可以成组计算，再从多个角度核对同一个对象。 | 《逐风》把船从侧影转到船头，再用俯视镜头看三条船的相对位置。 |
| 11　[Three.js 清漆](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_materials_physical_clearcoat.html)、[车体](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_materials_car.html)、[景深](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_postprocessing_dof2.html) | 面漆、底色、环境反射和焦点可分别控制。 | 《声迹》让红色按键边缘反光随行程移动，格栅微距可以看清背面深度。使用自己的 WebGL 着色器。 |
| 12　[Figma motion](https://github.com/openai/plugins/blob/main/plugins/figma/skills/figma-implement-motion/SKILL.md) | 画面状态和运动上下文分别提供信息。 | 分镜记录画什么、何时开始、何时读清。对齐终点后还要检查前一帧。 |
| 13　[LottieFiles 编排](https://github.com/LottieFiles/motion-design-skill/blob/main/skills/motion-design/director/choreography.md)、[动作结构](https://github.com/LottieFiles/motion-design-skill/blob/main/skills/motion-design/director/narrative-structure.md) | 明确主次，安排预备、动作、反应和收束。 | 先见鱼吻，再响水滴，最后墨色占满画面。节拍从实际游速确定。 |
| 14　[GSAP 的 stagger 实现](https://github.com/greensock/GSAP/blob/master/src/gsap-core.js) | 一组动作的起点可以按次序分配。 | “洄”先写，“游”在它收笔前接上。朱印另等一次，避免四处同时出现。 |
| 15　[Motion 的弹簧生成器](https://github.com/motiondivision/motion/blob/main/packages/motion-dom/src/animation/generators/spring.ts) | 位移和速度共同影响何时停稳。 | 主体停止前进时，尾鳍仍可延迟转向。需要阅读的字先停下来。 |
| 16　[Speech 的演出说明](https://github.com/openai/skills/blob/main/skills/.curated/speech/SKILL.md) | 分别保留要说的文本和声音演绎要求。 | 脚本标记重音与停顿。这三部示例没有解说，节拍让给拟音与旋律。 |
| 17　[OpenAI.fm](https://github.com/openai/openai-fm/blob/main/README.md) | 小型试听界面使用户可以直接听到一次选择的后果。 | 放映室可在同一位置单听效果、音乐或返回成片混音，切换时保留时钟。 |
| 18　[Whisper 的 timing.py](https://github.com/openai/whisper/blob/main/whisper/timing.py) | 时间对齐还要处理标点归属、词长和边界修正。 | 自动时间点是复听入口。对音乐用实际波峰和频率检查，口播仍要听前后文。 |
| 19　[Apps SDK 示例](https://github.com/openai/openai-apps-sdk-examples/blob/main/README.md) | 同一批信息可以服务列表、轮播和地图等不同视图。 | 放映室、章节、导演手记和交付索引共用一份片单。换画幅时保留所在位置。 |
| 20　[Remotion 的 spring 源码](https://github.com/remotion-dev/remotion/blob/main/packages/core/src/spring/index.ts) | 帧号、帧率、延迟共同确定一次求值。 | 直接跳转与顺序播放应看到同一帧。试字板把抓图和从链接打开的画面做像素比较。 |

## 把方法带到下一条片

给一句文案，先做一句能画出来的动作。挑出变化最大的一帧，连同开场和停留各看一次。在这三帧里换字体，保留其他条件。记录一处放弃的方案及其原因。最后再回到有声音的完整片子，看这个决定在正常速度下是否仍然成立。

字体目录来自 [jaywcjlove/free-font 的固定版本](https://github.com/jaywcjlove/free-font/tree/c4e2d854cde9cc0fcf7a864bc594a4aecff3dc84)。目录与字体各有许可。用到的字库、覆盖范围与原件摘要可查[字库记录](../skills/motion-director/assets/typebook/faces.json)。[铁蒺藜体](https://github.com/Buernia/Tiejili)、[漓雨手书](https://github.com/InkPantherType/LiyuShoushu)、[PreTesto](https://github.com/m-casanova/PreTesto)、[Space Grotesk](https://github.com/floriankarsten/space-grotesk)、[Public Sans](https://github.com/uswds/public-sans) 和 [Kode Mono](https://github.com/isaozler/kode-mono) 的原作者及许可随对应字库保留。
