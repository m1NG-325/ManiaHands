using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using System.Diagnostics;
using System.Net;

if(args.Contains("--test")){
    Tests.Run();
    return;
}
var launch=Array.IndexOf(args,"--start-tosu");
var tosu=launch>=0&&args.Length>launch+1?Path.GetFullPath(args[launch+1]):
    Path.GetFullPath(Path.Combine(AppContext.BaseDirectory,"..","tosu.exe"));
if(launch>=0&&!Process.GetProcessesByName("tosu").Any()){
    if(!File.Exists(tosu)||!Path.GetFileName(tosu).Equals("tosu.exe",StringComparison.OrdinalIgnoreCase))return;
    Process.Start(new ProcessStartInfo(tosu){WorkingDirectory=Path.GetDirectoryName(tosu)!,WindowStyle=ProcessWindowStyle.Hidden});
}
using var instance=new Mutex(false,@"Local\ManiaHands.ReadOnly",out bool first);
if(!first)return;
var builder=WebApplication.CreateSlimBuilder();
builder.Logging.ClearProviders();
builder.WebHost.ConfigureKestrel(k=>k.Listen(IPAddress.Loopback,24057));
var app=builder.Build();
Reader? reader=null;
var gate=new object();
long nextAttempt=0;
int probes=0,matched=0,requests=0;
app.MapGet("/v1/status",(HttpContext c)=>{
    var origin=c.Request.Headers.Origin.ToString();
    if(origin!=""){
        Interlocked.Increment(ref probes);
        c.Response.Headers.AccessControlAllowOrigin="*";
        return Results.Text("ok");
    }
    return Results.Json(new {probes,matched,requests});
});
app.MapGet("/v1/lanes",(HttpContext c)=>{
    Interlocked.Increment(ref requests);
    var req=c.Request;
    string origin=req.Headers.Origin.ToString();
    if(req.Host.Host!="127.0.0.1" || origin is not ("" or "tosu://server" or "http://127.0.0.1:24050" or "http://localhost:24050"))return Results.StatusCode(403);
    if(origin!="")c.Response.Headers.AccessControlAllowOrigin=origin;
    c.Response.Headers.CacheControl="no-store";
    if(!int.TryParse(req.Query["keys"],out var keys)||keys is <1 or >18)return Results.BadRequest();
    string map=req.Query["map"].ToString();
    if(map.Length!=32||!map.All(Uri.IsHexDigit))return Results.BadRequest();
    var values=req.Query["counts"].ToString().Split(',');
    int[] h=new int[6];
    if(values.Length!=6)return Results.BadRequest();
    for(int i=0;i<6;i++)if(!int.TryParse(values[i],out h[i])||h[i] is <0 or >200000)return Results.BadRequest();
    lock(gate){
        try{
            if(reader?.Exited==true){reader.Dispose();reader=null;}
            if(reader==null){
                if(Environment.TickCount64<nextAttempt)return Results.NoContent();
                nextAttempt=Environment.TickCount64+3000;
                var running=Process.GetProcessesByName("tosu").FirstOrDefault()?.MainModule?.FileName;
                reader=new Reader(Path.GetDirectoryName(running??tosu)!);
            }
            var data=reader.Snapshot(map,keys,h);
            if(data!=null)Interlocked.Increment(ref matched);
            return data==null?Results.NoContent():Results.Json(data);
        }catch(Exception e) when(e is IOException or InvalidDataException or InvalidOperationException or UnauthorizedAccessException or System.ComponentModel.Win32Exception){
            return Results.NoContent();
        }
    }
});
app.Lifetime.ApplicationStopped.Register(()=>reader?.Dispose());
_ = Task.Run(async ()=>{
    while(true){
        await Task.Delay(30000);
        if(!Process.GetProcessesByName("tosu").Any()){app.Lifetime.StopApplication();return;}
    }
});
await app.RunAsync();
