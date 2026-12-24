# ManiaHands

[下载 v1.1.0 · Windows x64](https://github.com/m1NG-325/ManiaHands/releases/download/v1.1.0/ManiaHands-1.1.0.zip) · [English](#english)

通过 [tosu](https://tosu.app/) 实时显示 osu!mania 左右手和各轨的判定、ACC、FAST / LATE。

## 安装

1. 安装 [ASP.NET Core Runtime 10](https://dotnet.microsoft.com/download/dotnet/10.0)，解压上方完整包。
2. 把 `ManiaHands` 放进 tosu 的 `static` 目录，`ManiaHands-Reader` 放在 `static` 外。
3. 启动 tosu，开启调试日志，运行 `ManiaHands-Reader/ManiaHands.Reader.exe`。
4. 在 tosu 游戏内布局中添加「osu!mania 左右手实时判定」。键位、统计范围和透明度可在组件设置中调整。

**DIRECT** 表示已读取游戏逐轨判定。**TOTAL ONLY** 表示仅显示总计，请检查助手是否运行、游戏版本是否匹配。

适配 osu!lazer 2026.1222.0 和 tosu 4.26.3（端口 24050）。助手只读访问游戏判定，仅在本机端口 24057 提供数据。

## English

[Download for Windows x64](https://github.com/m1NG-325/ManiaHands/releases/download/v1.1.0/ManiaHands-1.1.0.zip) · Live osu!mania judgements, accuracy and FAST / LATE counts per hand and lane.

1. Install [ASP.NET Core Runtime 10](https://dotnet.microsoft.com/download/dotnet/10.0) and extract the ZIP.
2. Put `ManiaHands` in tosu’s `static` folder. Keep `ManiaHands-Reader` outside it.
3. Start tosu with debug logging enabled, run `ManiaHands.Reader.exe`, then add **osu!mania 左右手实时判定** to your in-game layout.

**DIRECT** shows verified lane data. **TOTAL ONLY** shows totals when the reader or compatible game data is unavailable.

Tested with osu!lazer 2026.1222.0 and tosu 4.26.3 on port 24050. The reader accesses judgement events in read-only mode and serves counts on localhost port 24057.
