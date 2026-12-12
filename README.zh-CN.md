<div align="center">

# BioScape

交互式三维生物图鉴，探索结构与生命过程。

[进入 BioScape ↗](https://sldyns.github.io/bioscape/) &nbsp; · &nbsp; [English](README.md)

</div>

[![看见微观，理解生命——BioScape 主页实景](docs/media/readme/home-zh.png)](https://sldyns.github.io/bioscape/)

[正式版本 v1.1.6](https://github.com/sldyns/bioscape/releases/tag/v1.1.6) · [更新日志](CHANGELOG.md) · [自动检查](https://github.com/sldyns/bioscape/actions/workflows/ci.yml)

工作台加载失败时，关闭提示即可继续探索当前场景。重新加载页面前会保存视角和进度。查看[版本说明](docs/releases/v1.1.6.md)。

## 从一个模型开始

首页按「细胞与稳态」「遗传与延续」「代谢与环境」「运动与感知」四章组织 12 个主题，也可从标本或生命过程进入。分类图鉴有 10 种标本、51 个核心结构、90 个生命过程和 19 组并排比较。可在结构卡片下切换标本，点「细节」查看局部。包括内部结构在内，全部 191 个模型节点均支持中英文检索。

例如，在「神经与肌肉」中，先对照无髓轴突的连续传导和有髓轴突的跳跃式传导，再转到肌纤维内的钙信号与肌丝滑动。点击主题页的观察顺序，便能在场景内切换这四个示例。

<table>
<tr>
<td width="33%" align="center">
<a href="https://sldyns.github.io/bioscape/#/cell"><img src="public/home/models/cell.webp" alt="动物细胞" width="260" /></a><br/>
<a href="https://sldyns.github.io/bioscape/#/cell"><strong>动物细胞</strong></a><br/>
<sub>细胞器与内部结构</sub>
</td>
<td width="33%" align="center">
<a href="https://sldyns.github.io/bioscape/#/plant"><img src="public/home/models/plant.webp" alt="植物细胞" width="260" /></a><br/>
<a href="https://sldyns.github.io/bioscape/#/plant"><strong>植物细胞</strong></a><br/>
<sub>光合叶肉细胞</sub>
</td>
<td width="33%" align="center">
<a href="https://sldyns.github.io/bioscape/#/bacterium"><img src="public/home/models/bacterium.webp" alt="细菌" width="260" /></a><br/>
<a href="https://sldyns.github.io/bioscape/#/bacterium"><strong>细菌</strong></a><br/>
<sub>革兰阴性杆菌</sub>
</td>
</tr>
<tr>
<td width="33%" align="center">
<a href="https://sldyns.github.io/bioscape/#/yeast"><img src="public/home/models/yeast.webp" alt="出芽酵母" width="260" /></a><br/>
<a href="https://sldyns.github.io/bioscape/#/yeast"><strong>出芽酵母</strong></a><br/>
<sub>单细胞真菌</sub>
</td>
<td width="33%" align="center">
<a href="https://sldyns.github.io/bioscape/#/paramecium"><img src="public/home/models/paramecium.webp" alt="草履虫" width="260" /></a><br/>
<a href="https://sldyns.github.io/bioscape/#/paramecium"><strong>草履虫</strong></a><br/>
<sub>纤毛与口沟</sub>
</td>
<td width="33%" align="center">
<a href="https://sldyns.github.io/bioscape/#/phage"><img src="public/home/models/phage.webp" alt="T₂ 噬菌体" width="260" /></a><br/>
<a href="https://sldyns.github.io/bioscape/#/phage"><strong>T₂ 噬菌体</strong></a><br/>
<sub>感染细菌的病毒</sub>
</td>
</tr>
<tr>
<td width="33%" align="center">
<a href="https://sldyns.github.io/bioscape/#/erythrocyte"><img src="public/home/models/erythrocyte.webp" alt="红细胞" width="260" /></a><br/>
<a href="https://sldyns.github.io/bioscape/#/erythrocyte"><strong>红细胞</strong></a><br/>
<sub>成熟人红细胞</sub>
</td>
<td width="33%" align="center">
<a href="https://sldyns.github.io/bioscape/#/neuron"><img src="public/home/models/neuron.webp" alt="神经元" width="260" /></a><br/>
<a href="https://sldyns.github.io/bioscape/#/neuron"><strong>神经元</strong></a><br/>
<sub>有髓多极神经元</sub>
</td>
<td width="33%" align="center">
<a href="https://sldyns.github.io/bioscape/#/muscleFibre"><img src="public/home/models/muscleFibre.webp" alt="肌纤维" width="260" /></a><br/>
<a href="https://sldyns.github.io/bioscape/#/muscleFibre"><strong>肌纤维</strong></a><br/>
<sub>人骨骼肌纤维</sub>
</td>
</tr>
<tr>
<td colspan="3" align="center"><img src="public/home/models/rodPhotoreceptor.webp" alt="视杆细胞" width="260" /><br/>
<strong>视杆细胞</strong><br/><sub>成年小鼠视网膜</sub></td>
</tr>
</table>

## 从结构，看到过程

旋转模型、打开剖面、拆解各部分。沿结构层级从完整细胞深入分子尺度，再进入发生于其中的生命过程。

模型图鉴支持按中英文结构名直接进入深层部位。模型或过程的图版中可选「双图对照」，拖动分界线观察两个视角或阶段。在成年小鼠视杆细胞中，从外节可以观察光转导和膜盘更新，从突触小球可以看到光照如何改变谷氨酸释放。

<table>
<tr>
<td width="50%"><img src="docs/media/zh/structures.jpg" alt="中文界面中的动物细胞、细胞器与结构导航" width="460" /></td>
<td width="50%"><img src="docs/media/zh/transcription.jpg" alt="中文界面中，RNA 沿 DNA 模板逐步合成" width="460" /></td>
</tr>
<tr>
<td valign="top"><strong>深入一层</strong><br/>选择一个结构，查看组成、阅读说明，找到与它相关的过程。</td>
<td valign="top"><strong>看清每一步</strong><br/>播放、暂停或逐步查看；回到结构时，仍保留刚才的视角。</td>
</tr>
</table>

可以先看[转录](https://sldyns.github.io/bioscape/#/cell?view=process&process=transcription)、[光合作用](https://sldyns.github.io/bioscape/#/plant?view=process&process=photosynthesis)，或[动作电位传播](https://sldyns.github.io/bioscape/#/neuron?view=process&process=actionPotential)。

## 留下自己的观察

**并排比较。** 从一个部位进入对比，可直接看到对应的标本或上一级结构。也可以选择「连接纤毛与运动纤毛」等主题，在任一侧定位部位，独立旋转和缩放。两侧各自取景，导出图会标明标本来源。

**影像创作。** 在影像工作台中选择横版、竖版或方形构图，导出可带透明背景的 PNG，也可以把旋转、拆解或生命过程录成短片。

**继续与分享。** 从主页接着上次的场景探索。通过链接分享模型、进行中的过程或双模型对比，保留视角与显示设置。

<details>
<summary>查看双模型对比</summary>

![双模型对比，各自保留独立视角与结构标签（英文界面）](docs/media/exploration/comparison.jpg)

</details>

<details>
<summary>观看介绍短片</summary>

https://github.com/user-attachments/assets/905f474c-2173-4c98-b542-b1d3c5a84258

</details>

<details>
<summary>导出与分享说明</summary>

图片支持 1920 或 2560 像素长边。视频根据浏览器能力保存为 MP4 或 WebM。视频生成保留所选分辨率；复杂画面的处理耗时可能超过成片时长，请在完成前保持标签页可见。标题与标签可选；画面保留 BioScape 项目标识和教学说明，不添加作者姓名水印。

视频时长可选 6、10 或 15 秒。支持的浏览器会异步准备画面，保持帧顺序和输出质量；生成中可以取消并重新尝试。一次匹配的本机测试中，6 秒 1080p 视频的平均生成时间由 3.99 秒降至 2.55 秒。此结果限定于该测试场景与设备，详见[测量方法及验证范围](docs/performance/video-export-2026-11-05.md)。

分享链接使用当前站点地址。在本地服务中生成的链接，需要接收方也能访问该服务。

</details>

## 关于模型

BioScape 用于生物学探索与教学。各模型附有适用范围、说明和参考资料；几何形态、比例与时间经过教学简化，实验结构单独注明来源。

[科学审查](docs/science-audit/acceptance/README.md) · [验证范围](docs/science-audit/acceptance/VALIDATION.md) · [第三方声明](docs/legal/THIRD_PARTY_NOTICES.md)

## 本地运行

需要 Node.js 22.12 或更新版本：

```sh
npm ci
npm run dev
```

在本地图鉴首页选择标本后，可以开启交互预览，也可以直接进入完整模型。工作区顶部的布光选项可以在同一机位切换柔光和侧光。[设计与实测](docs/performance/specimen-atlas-2026-11-24.md)

依次运行 `npm run build` 和 `npm run preview` 可在本地查看正式构建。发布前运行 `npm run check`。

[维护指南](.github/CONTRIBUTING.md) · [文档索引](docs/README.md) · [影片制作](scripts/media/README.md)

---

**[Kun Qian](https://sldyns.github.io/)** 创作 · © 2026

依[非商业许可](LICENSE)使用；商用须获得[书面授权](mailto:kunqian@stu.pku.edu.cn)。

分享导出的图片或视频时，请在配文、视频简介或致谢中保留项目与作者署名、作者主页及适用的许可说明。
