# ManiaHands 1.1.0

A live **osu!mania** judgement overlay for [tosu](https://tosu.app/), designed for osu!lazer. Compare left and right hand accuracy, inspect each lane's six judgement counts and MAX/300 ratio, and track pauses and custom speed mods.

[简体中文](#简体中文)

## Install

1. Extract `ManiaHands-tosu.zip` into tosu's `static` directory. Check that `static/ManiaHands/index.html` exists.
2. Start tosu and open the [local dashboard](http://127.0.0.1:24050/). Find **osu!mania 左右手实时判定** under **Installed**.
3. Add the overlay to your in-game layout, or use `http://127.0.0.1:24050/ManiaHands/` as an OBS browser source with **680 × 338** as a starting size. Use port 24050 for direct lane data.

Resize the source width and height independently. Tall windows put the lane table below the hand totals. Changing only the display scale keeps the same layout.

**Direct judgements require ManiaHands.Reader.exe** on Windows x64 with ASP.NET Core Runtime 10. This build checks the game assemblies and supports osu!lazer 2026.1222.0 with tosu 4.26.3. Enable debug logging in tosu. Run the reader after tosu, outside the static folder. The reader locates the running tosu installation, reads the current game's judgement events with read-only access, and serves counts on 127.0.0.1:24057. It exits within 30 seconds of tosu closing.

### Building from source

With .NET 10 SDK and PowerShell, run these commands from the repository root. Copy the six overlay files from the generated ManiaHands folder to static/ManiaHands. Keep ManiaHands-Reader outside static.

```powershell
dotnet publish LaneReader -c Release -o ManiaHands-Reader
.\ManiaHands-Reader\ManiaHands.Reader.exe --test
New-Item -ItemType Directory -Force ManiaHands
Copy-Item -Path index.html,judgements.js,overlay.js,metadata.txt,settings.json,README.md -Destination ManiaHands
Compress-Archive -LiteralPath ManiaHands -DestinationPath ManiaHands-tosu.zip -Force
```

## Settings and accuracy

- Under **Settings**, enter four space-separated labels in lane order, e.g. `D F J K`. Browser overlays cannot read your local lazer bindings. The default is `A S L ;`.
- Toggle the blurred background, opacity, pause display and visibility in menus or other game modes. By default, the overlay is hidden outside mania.
- DIRECT means that each lane comes from the judgement event’s own hit object. The map checksum and all six totals must match tosu. A chord retains each individual result. Odd layouts exclude the centre lane from both hands.
- Pauses require a paused game and a stationary clock for at least 200 ms during active play.

## Controls

- Combo switches to maximum combo on results. L−R is the left accuracy minus right accuracy in percentage points.
- Set FAST / LATE Start and End to select an inclusive grade range. The default counts 300, 200, 100 and 50. Choose MAX to include it. Selecting the same grade at both ends isolates it. Zero offsets and misses never count. The current play updates when you change the range.
- Background and Text opacity are independent (0–100%). The old opacity setting controls the background. Text defaults to 100%.
- TOTAL ONLY means that no matching event snapshot is available. There is no estimated fallback.
- 4K key lights reflect only held tosu HUD inputs or key events received by the focused page. Enable Key Overlay in tosu. Judgements can highlight cells only.
- Minimal shows hands only. Hide rows and columns with space-separated IDs listed in Settings. Choose blur, solid or clear, an installed font, 75–125% text size and six hex colours in judgement order.
- Recent plays replaces the table outside play. Up to ten results are stored in this browser origin. Disable Save locally to clear them. Use the same source to review them.

## 简体中文

**ManiaHands** 是面向 osu!lazer 的 osu!mania 左右手实时判定组件。支持左右手和各轨准确率、六档判定、MAX/300 比率、暂停次数与累计时长，以及自定义 Mod 倍率。

### 安装

1. 将 ManiaHands 文件夹放到 tosu 的 static 目录。确认 static/ManiaHands/index.html 存在。读取助手单独放在 static 外。
2. 启动 tosu，打开[本机控制台](http://127.0.0.1:24050/)，在 **Installed** 中找到 **osu!mania 左右手实时判定**。
3. 在游戏内布局编辑器中添加组件。使用 OBS 时，添加浏览器源 `http://127.0.0.1:24050/ManiaHands/`，初始尺寸可用 **680 × 338**。直接读取分轨时请使用端口 24050。

分别调节组件或浏览器源的宽、高，统计表会自动重排。窄高窗口中，各轨显示在左右手统计下方。只改等比缩放不会改变布局。

**逐轨判定需同时运行 ManiaHands.Reader.exe**。支持 Windows x64、ASP.NET Core Runtime 10、osu!lazer 2026.1222.0 和 tosu 4.26.3。请保留 tosu 调试日志。启动 tosu 后运行读取助手，它会定位运行中的 tosu，只读访问游戏判定事件，仅在本机 127.0.0.1:24057 提供统计。关闭 tosu 后约 30 秒内助手会退出。游戏更新后如版本校验未通过，将只显示总计。

从源码安装时，请先使用 .NET 10 SDK 在仓库根目录运行[编译命令](#building-from-source)，再按上述步骤安装。


### 设置与限制

- 在 **Settings** 中按从左到右的顺序填写四个键名，用空格分隔，例如 `D F J K`。网页无法自动读取本地键位，默认显示 `A S L ;`。
- 可调整背景、不透明度、暂停统计和显示时机。默认只在 mania 模式显示。
- DIRECT 表示读取到了逐音符判定。每次从同一条事件取得判定和实际轨道，再核对谱面校验值与六档总计。奇数轨中间轨不计入左右手。
- 暂停统计要求游玩中出现暂停标记，且谱面时钟连续静止至少 200 毫秒。

### 显示设置

- 游玩时显示当前连击，结算时显示最大连击。L−R 是左手 ACC 减右手 ACC，单位为百分点。
- FAST / LATE 起始判定和截止判定都包含在统计范围内。默认从 300 到 50，包含 300、200、100、50。起始选 MAX 可以计入 MAX，两端相同可只看一档。零偏差和 MISS 不计入。更改范围后会重新统计当前局的判定。
- 背景和文字不透明度分别设置，范围均为 0–100%。原有不透明度沿用为背景值，文字默认 100%。
- TOTAL ONLY 表示助手不可用或数据暂未对齐。此时分轨留空，不推测双押归属。
- 4K 键帽只响应 tosu 按住状态或页面收到的键盘事件。请在 tosu 开启 Enable Key Overlay。无按键输入时键帽保持熄灭，100、50、MISS 只高亮对应判定格。
- 极简模式只显示双手 ACC 和 MISS。隐藏行可填 FAST LATE，隐藏列可填 LANES 或轨号，多个项目以空格分隔。背景可填 blur、solid 或 clear。字号范围为 75–125%，判定色按 MAX、300、200、100、50、MISS 顺序填写六个十六进制色值。
- 开启显示历史后，非游玩状态显示最近 10 局。仅保存曲名、难度、Mod、准确率及最大连击。记录保存在当前浏览器来源，OBS、游戏组件和普通浏览器可能不共享记录。关闭保存历史会清空当前来源的记录。若浏览器不支持本地存储，记录仅保留在当前会话。
