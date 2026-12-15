/* Usable font stacks, color roles and direction travel with the project. */
(() => {
  "use strict";
  const sans = '"Helvetica Neue", Arial, "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
  const book = 'Baskerville, "Times New Roman", "Songti SC", "Noto Serif CJK SC", SimSun, serif';
  const mono = '"SFMono-Regular", Menlo, Consolas, "Noto Sans Mono CJK SC", monospace';
  const display = '"Arial Black", "Helvetica Neue", Impact, "PingFang SC", "Noto Sans CJK SC", sans-serif';
  const add = (id, values) => MD.style(id, {id, sans, mono, display:book, ...values});

  add("alloy", {
    name:"Alloy", zh:"银盐", paper:"#ecece9", ink:"#191c1e", accent:"#f34816",
    muted:"#5f6568", rule:"#c0c3c2", second:"#3d5562", display:sans,
    curve:"glide", beat:15,
    idea:"Let a single control explain the device.", concept:"让一颗有触感的按键解释整台设备。",
    grid:"Use an offset macro, a 5:7 split for the reveal, then one centered silhouette.",
    layout:"局部特写开场，整机与标题按 5∶7 分栏，最后只留一处轮廓。",
    motion:"A 30-frame glide carries weight. Cut a switch in 4 frames and give the click space.",
    rhythm:"整机移动用 30 帧渐入渐出，开关只用 4 帧，点击之后留白。",
    cut:"Match the control to a circle or the display to the next waveform.",
    transition:"按键接圆形遮罩，屏幕上的声纹直接延伸到下一镜。",
    sound:"Close mechanical transients and a four-note motif with a wide reprise.",
    audio:"近场机械轻响，四音动机在复现时扩展声场。"
  });
  add("ledger", {
    name:"Ledger", zh:"财刊", paper:"#f7f2e6", ink:"#162923", accent:"#bd3b28",
    muted:"#536057", rule:"#c8c5b2", second:"#126456",
    display:'Georgia, "Times New Roman", "Songti SC", "Noto Serif CJK SC", SimSun, serif',
    curve:"smooth", beat:15,
    idea:"Put the changing base and the arithmetic on the same page.", concept:"像排一张财经报纸，让算式与基数的变化同时可见。",
    grid:"Set one common baseline, a serif headline, wide numeric columns and a fixed source line.",
    layout:"衬线标题与大数字分栏，固定标尺、图例和来源。竖版图形置于算式下方。",
    motion:"Change one quantity in 30–60 frames. Keep its denominator still for a full beat.",
    rhythm:"每次只改变一个量，平滑过渡 30 至 60 帧，计算基数静置一拍。",
    cut:"Carry a line of type, a grid or one constant bar through each cut.",
    transition:"以固定的标尺、基准线或色块承接下一镜。",
    sound:"Dry wood on each observation. Leave the reading windows quiet.",
    audio:"木质短音标记数值落点，阅读区间让出声场。"
  });
  add("press", {
    name:"Overprint", zh:"套印", paper:"#eedf36", ink:"#181816", accent:"#ca2720",
    muted:"#544215", rule:"#958a1d", second:"#164699", display,
    curve:"release", beat:10,
    idea:"Use type as the image. Treat the crop as part of the print.", concept:"用字形搭建画面，让套印的错位产生速度感。",
    grid:"Stack two tightly spaced headlines. Crop only the decorative duplicate.",
    layout:"两行粗体紧排，正文完整，复制的字形可以出血。细小旁注与字头对齐。",
    motion:"Stagger slugs by 3 frames. Snap to a grid in 10 frames and hold before the reply.",
    rhythm:"错开 3 帧，10 帧内快速减速锁定网格，停一拍再回应。",
    cut:"Alternate pasted strips and a hard cut on the repeated word.",
    transition:"用条带遮挡或同一字形上的硬切换镜。",
    sound:"A print roller, two syncopated clacks and a clean stop.",
    audio:"滚筒摩擦、两次切分敲击，干净收住。"
  });
  add("nocturne", {
    name:"Nocturne", zh:"夜幕", paper:"#081419", ink:"#f8eacc", accent:"#ffab68",
    muted:"#a6b6af", rule:"#3c5863", second:"#458396",
    curve:"sine", beat:24,
    idea:"A light source reveals distance before the title names the place.", concept:"先以一道光交代远近，再让片名说出地点。",
    grid:"Keep a low horizon, one distant light, a title in negative space and foreground occlusion.",
    layout:"低地平线，远处一盏灯，近景遮挡形成纵深。标题写在安静的暗部。",
    motion:"Move depth planes over 96 frames, with the foreground passing four times faster.",
    rhythm:"96 帧正弦缓动横移，近景约为远景的四倍速度。",
    cut:"Let a dark foreground edge hide the cut. Match the horizon.",
    transition:"在前景暗部完成遮挡切换，保持地平线连续。",
    sound:"Low room tone and one distant metallic overtone. Long tail.",
    audio:"低频环境底与远处的金属泛音，保留长尾。"
  });
  add("cutout", {
    name:"Cut Paper", zh:"剪纸", paper:"#f7e9cd", ink:"#423329", accent:"#c14c30",
    muted:"#765845", rule:"#d8b797", second:"#27665d",
    display:'"Gill Sans", "Trebuchet MS", "Kaiti SC", "Noto Serif CJK SC", serif',
    curve:"settle", beat:18,
    idea:"A small moving hinge makes flat shapes feel handmade.", concept:"让纸片绕着折痕运动，用投影表现厚度。",
    grid:"A diagonal stem anchors the spread. Nest the title in the open corner.",
    layout:"沿对角线展开枝叶，标题放在纸张空出的一角。背景保留纤维颗粒。",
    motion:"Alternate 12-frame folds and 6-frame pauses, with a slight mechanical rebound.",
    rhythm:"12 帧翻折接 6 帧停顿，末端轻微回弹。纹理固定在纸面。",
    cut:"Use a turning leaf to reveal the next page.",
    transition:"以翻面的叶片遮住下一页的入场。",
    sound:"Soft paper taps answered by a plucked string.",
    audio:"纸张轻拍与短拨弦交替。"
  });
  add("phase", {
    name:"Phase", zh:"相位", paper:"#19152d", ink:"#fbf8ff", accent:"#d7ff55",
    muted:"#c5b4ef", rule:"#56517c", second:"#997aff",
    display:mono, curve:"linear", beat:12,
    idea:"Build the image from coherent, periodic motion.", concept:"让同一个周期在不同位置发生偏移，形成可追踪的波前。",
    grid:"Use a polar center and a hollow core. Keep type outside the densest arcs.",
    layout:"以极坐标中心和负形组织构图，文字避开轨迹最密集处。",
    motion:"Advance phase at constant speed. Change amplitude at 48-frame intervals.",
    rhythm:"相位匀速推进，每 48 帧改变振幅，形成呼吸。",
    cut:"Line up a crest on the entering and outgoing frames.",
    transition:"在波峰重合时切换几何结构。",
    sound:"A low oscillator and a pitched pulse at each convergence.",
    audio:"持续低音与有音高的脉冲在汇聚点重合。"
  });
})();
