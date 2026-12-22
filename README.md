# ManiaHands

A live **osu!mania** judgement overlay for [tosu](https://tosu.app/), designed for osu!lazer. Compare left and right hand accuracy, inspect each lane's six judgement counts and MAX/300 ratio, and track pauses and custom speed mods.

[Download ManiaHands-tosu.zip](https://github.com/m1NG-325/ManiaHands/releases/latest/download/ManiaHands-tosu.zip) · [简体中文](#简体中文)

## Install

1. Extract `ManiaHands-tosu.zip` into tosu's `static` directory. Check that `static/ManiaHands/index.html` exists.
2. Start tosu and open the [local dashboard](http://127.0.0.1:24050/). Find **osu!mania 左右手实时判定** under **Installed**.
3. Add the overlay to your in-game layout, or use `http://127.0.0.1:24050/ManiaHands/` as an OBS browser source at **680 × 338**. Adjust the port if needed.

No build step or separate desktop app is required. To install from source, copy the repository contents into `static/ManiaHands/`.

## Settings and accuracy

- Under **Settings**, enter four space-separated labels in lane order, e.g. `D F J K`. Browser overlays cannot read your local lazer bindings. The default is `A S L ;`.
- Toggle the blurred background, opacity, pause display and visibility in menus or other game modes. By default, the overlay is hidden outside mania.
- Overall judgements come from tosu. Hand and lane values are estimates derived from the map and hit offsets. Chords, misses and joining mid-play can affect attribution. The centre lane of odd-key maps is excluded from both hands.
- With random lanes or unavailable map data, only the overall score is reliable. Pauses require a paused game and a stationary clock for at least 200 ms during active play.

## 简体中文

**ManiaHands** 是面向 osu!lazer 的 osu!mania 左右手实时判定组件。支持左右手和各轨准确率、六档判定、MAX/300 比率、暂停次数与累计时长，以及自定义 Mod 倍率。

### 安装

1. [下载组件压缩包](https://github.com/m1NG-325/ManiaHands/releases/latest/download/ManiaHands-tosu.zip)，解压到 tosu 的 `static` 目录。确认文件路径为 `static/ManiaHands/index.html`。
2. 启动 tosu，打开[本机控制台](http://127.0.0.1:24050/)，在 **Installed** 中找到 **osu!mania 左右手实时判定**。
3. 在游戏内布局编辑器中添加组件。使用 OBS 时，添加浏览器源 `http://127.0.0.1:24050/ManiaHands/`，宽 **680**，高 **338**。如果改过端口，请替换 24050。

无需编译或另开桌面程序。请通过 tosu 加载组件，直接打开 HTML 无法连接数据源。

### 设置与限制

- 在 **Settings** 中按从左到右的顺序填写四个键名，用空格分隔，例如 `D F J K`。网页无法自动读取本地键位，默认显示 `A S L ;`。
- 可调整背景、不透明度、暂停统计和显示时机。默认只在 mania 模式显示。
- 总判定来自 tosu，左右手和各轨判定根据谱面与打击偏差推算。双押、漏键、中途加载时可能有偏差。奇数轨的中间轨不计入左右手。
- 随机排列或缺少谱面时，请以总计为准。暂停统计要求游玩中出现暂停标记，且谱面时钟连续静止至少 200 毫秒。
