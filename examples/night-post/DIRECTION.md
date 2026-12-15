# 一封信的夜间旅程 · Journey on a stamp

**委托**　做一部适合冬季寄送的无对白短片。让人看完记得一封信在夜里走过了多远。观众不知道收信人的故事，画面只给一行手写地址、一杯热饮和渐亮的天空。24 秒，六镜，横向银幕。

**Image rule**　Give the journey a single red object to follow. An ink mark leads to the engine, a painted wing on a sliding door, an envelope and finally a pillar box. Keep the brightest disc on the same side of the composition as the light changes from moon to sun.

## 分镜与动作落点

帧从零起算，包含开始帧，不含结束帧。切点记在新镜头上。借景遮切横跨切点，只占用一次时间。

| 帧区间 | 视线、动作与衔接 | 声音与复核 |
| --- | --- | --- |
| [0, 90) | 信封滑过木纹，戳柄落下。跟随邮票里的月亮，直到纸边离开画面。 | 第 36 帧接触。抬起时看波浪印有没有留在纸上。 |
| [90, 210) | 湖面展开，车头从近松后驶上石桥。镜头跟着红色前进，静水里也能找到列车。 | 第 128 帧第一组轮轴过桥。复核 128、154、179、202 的轮轨间隔逐步收紧。 |
| [210, 345) | 保持方向，切到车轮特写。跟拍镜头沿车身后退，车门上的信封图案靠近画面中央。 | 第 225 帧轮轴应在铜接缝正上方。贴近轮毂时留意轮辐混叠。 |
| [345, 510) | 一根斜梁掠过，露出车内真实的信。茶杯上的图案重复车身标志。窗外一盏灯带着暖光扫过信纸，隧道遮住月亮。 | 第 345 帧斜梁过中线。第 420 帧窗灯过中心，听瓷音。在被遮住的一侧不能透出车门。 |
| [510, 660) | 窗玻璃上的灯排列成隧道灯。拱圈变大，沿铁轨来到朝阳下的车站。列车减速，镜头从山谷退到纸面。 | 第 537 帧暖色洞口接近半幅。检查铁轨穿过洞口时是否错位，远处重复细线是否闪动。 |
| [660, 720) | 第二枚邮戳盖上。左侧留给中英片名，右侧仍有炊烟和飞鸟。 | 660 落在和弦起音。669 至 719 读清“夜邮”和“NIGHT POST”。 |

## 制作笔记

- `fx.water` 读取刚画好的桥和列车。波纹的行高、偏移与到岸边的距离有关。倒影之后再画近松和前景雪，避免把岸上的近物一并翻进水里。
- 同一条位移曲线负责轮轴、轨道接缝和轮辐角度。近景轮子以 138° 快门积 11 次局部曝光。邮票入画的快门则作用在整个画幅。车厢链上的滑动标志由 `cut.crossing` 的斜梁盖住，两侧各画一次独立场景。
- 隧道口与车站共用钢轨的消失点。以距离倒数投影站房、栅栏和灯，按速度积分减速。近轨枕保留硬边，远处细带收进平均色。
- 配乐用一段下行四度和回升半音的动机。过桥让轮轨接替节拍。车窗放慢，响度也松开。到站时同一动机转向降 D 大调。

For another story keep the contact clock and replace the motif. Recheck the moving object at the occluding edge, clear the frame around important lettering and choose an appropriate sound for the material. A portrait adaptation needs new sight lines for the engine, cabin and final stamp.
