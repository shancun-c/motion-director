# 剪辑修订记录 · Editorial log

## 从粗剪到定剪

1. 960 × 540，592 帧。盖戳回弹太突然，F243 → F244 从列车原片 F242 跳到 F345，一根梁凭空插入。F396 瓷珠落点被上行声盖住，算法最近提示相差 14 帧。静止片尾则是阅读需要。看过 142 张抽帧、157 张连续帧及整段音频。
2. 调整开头至 45 帧。保留车门到车内的连续动作，使用《夜邮》F302 至 F391，分界为 F335。压低上行声，给 F404 的瓷音叠一层很短的墨点。初次竖裁切掉显示屏信息。换用竖版产品素材，另看 97 张取景试片，重排信封运动曲线，复查 [219,271) 的连续帧。
3. 两个 600 帧版本各核对 137 张抽帧和 159 / 163 张连续帧，另听完整音频。横版 F44 部分刻字卡在边上，F528 原片片名字样进入剪口。为红色按键补拍 45 帧，末帧对齐下一镜红漆圆心。利用原片产品 F655 的屏幕状态另拍两个 56 帧的拉远镜头，逐帧核对两次拉远。增加 30 帧并单列产品全景。三次补拍无声，均在浏览器正常速率播至片尾。
4. 630 帧版本的 F404 重音限制了全片增益，初混为 −20.8 LUFS。下调突出瞬态、开头的锁扣和低音，并收回第一段纸声。实际测量两版成片均为 −18.6 LUFS，真峰值 −3.1 dBTP。音轨一致。

## 最终核对

- **画面**　横、竖版分别查看 147、148 张定帧，覆盖每镜首、中、尾和沿途采样。另各看 187 张剪口附近的连续帧。调音后的两个 H.264 码流与对应的已审画面一致，295 张定帧也分别逐字节相同。
- **保留的提示**　横版 [51,54) 和竖版 [50,58) 有画面突变。复查 F39 至 F59 附近，黄铜邮戳迅速抬离，纸面印痕连续可见。保留动作和原始高等级提示。片尾 [574,630) 明确留作阅读，两行文字各核对 56 帧。
- **播放**　最终两版在 Chrome 159 中静音正常速率播放到结束，各 630 帧，浏览器报告零掉帧。逐段听完两个最终导出的音频。盖戳、过桥、轮轴、瓷珠、锁扣、片名六个标记分别在 F45、137、227、404、498、564 检出瞬态，换算到帧的误差均为 0。瞬态无法单独证明声音来源或主观同步。
- **独立复核**　[verify.py](verify.py) 另用 OpenCV 从八份输入中的画面文件重建 F0 至 F563。在横 192 × 108 或竖 108 × 192 检查两版各 564 帧。平均每通道绝对误差分别为 2.144、2.498，最大逐帧均值分别为 4.409、5.726，范围为 0 至 255。每版 30 帧叠化的最大均值为 2.614、2.864。各有六次故意换帧被定位。小区域错误或极近似的两帧仍可能漏检。该方法沿用源取景参数，无法判断选景是否好看。
- **工程**　从原片、补拍源码及混音重建工程，逐文件对照一致。带成片的横竖版交接包分别复读 778、779 份文件，含镜头表与两个画幅的输入。没有跨机像素一致性、实体手机、平台转码或真人验收结论。

## Review in English

Rough cuts exposed a discontinuous bridge post, missing corners in the portrait crop and a masked ceramic accent. The new cut keeps the door, post and interior on one continuous source clock. A second camera plate replaces the clipped engraving at the opening. Two product pickups prevent the previous film's end title from entering this one.

Each master was played at 1× in muted Chrome, with no reported drops. The sound was heard separately in full. The final remix retains the reviewed H.264 streams. Each cut still has one abrupt-change alert around the stamp's lift. Consecutive pictures retain a continuous imprint underneath. Both end lines match 56 planned frames. An independent test reconstructed 564 frames per aspect and caught six substituted frames in each. This low-resolution comparison ends where the full title card begins. No phone, platform or audience acceptance is implied.
