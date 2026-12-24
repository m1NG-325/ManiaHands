using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using Microsoft.Win32.SafeHandles;
using System.Security.Cryptography;

// Passive, version-pinned reader. Only follow the active player's scoring data.
sealed class Reader : IDisposable {
    readonly string Logs;
    [DllImport("kernel32.dll")] static extern SafeProcessHandle OpenProcess(int access,bool inherit,int pid);
    [DllImport("kernel32.dll")] static extern bool ReadProcessMemory(SafeProcessHandle h,long at,out long data,int bytes,out nint read);
    readonly SafeProcessHandle handle;
    readonly Process process;
    long root;
    long lastCheck;
    public Reader(string tosuDirectory){
        Logs=Path.Combine(tosuDirectory,"logs","latest.log");
        var path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"osulazer","current");
        process=Process.GetProcessesByName("osu!").First(p=>string.Equals(p.MainModule?.FileName,Path.Combine(path,"osu!.exe"),StringComparison.OrdinalIgnoreCase));
        void Check(string file,string expected){
            using var f=File.OpenRead(Path.Combine(path,file));
            if(Convert.ToHexString(SHA256.HashData(f))!=expected)throw new InvalidDataException("Unsupported game build");
        }
        Check("osu.Game.dll","410397F6AF7790F600F29E6C74D58A7EEC2D44B4DFB4F19A8E934591B31AD749");
        Check("osu.Game.Rulesets.Mania.dll","C7B9EC6B7CF5EC2DC1A36D495E6D5E4F442FA21FA6B053C4FF2611D5B8FDDB62");
        handle=OpenProcess(0x10,false,process.Id);
        if(handle.IsInvalid)throw new IOException("Read access unavailable");
    }
    public bool Exited=>process.HasExited;
    public void Dispose(){handle.Dispose();process.Dispose();}
    public long Read(long at,int bytes=8){
        if(at<65536||!ReadProcessMemory(handle,at,out var data,bytes,out var read)||read!=bytes)throw new IOException("No current gameplay data");
        return bytes==4?(int)data:data;
    }
    bool Valid(long p){
        try{return Read(Read(p))==8074555293696;}catch(IOException){return false;}
    }
    public long Screen(){
        if(!Valid(root)){
            if(Environment.TickCount64-lastCheck<1200)return 0;
            lastCheck=Environment.TickCount64;
            using var f=new FileStream(Logs,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete);
            using var log=new StreamReader(f);
            while(log.ReadLine() is string line){
                if(!line.Contains("lazer GameBase address updated:"))continue;
                var match=Regex.Match(line,@"=> ([\da-fA-F]+)");
                if(match.Success)root=Convert.ToInt64(match.Groups[1].Value,16);
            }
            if(!Valid(root))throw new IOException("Waiting for tosu game root");
        }
        var stack=Read(Read(root+1592)+800);
        var size=Read(stack+16,4);
        if(size is <1 or >64)return 0;
        return Read(Read(stack+8)+16+8*(size-1));
    }

    string Hash(long player){
        var info=Read(Read(player+1160)+8);
        var ptr=Read(info+40);
        if(ptr==0||Read(ptr+8,4)!=32)ptr=Read(Read(info+24)+88);
        if(Read(ptr+8,4)!=32)throw new InvalidDataException("map hash");
        char[] hash=new char[32];
        for(int i=0;i<32;i+=4){
            var val=Read(ptr+12+2*i);
            for(int k=0;k<4;k++)hash[i+k]=(char)(val>>(16*k));
        }
        return new string(hash);
    }
    readonly List<Hit> hits=new();
    long lastList,lastArray,lastFirst;
    int consumed;
    public LaneData? Snapshot(string hash,int keys,int[] expected){
        var player=Screen();
        if(player==0||Read(player+1016)!=Read(root+1080)||Read(player+1008)!=Read(root+1024))return null;
        var actual=Hash(player);
        if(!actual.Equals(hash,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("checksum mismatch");
        var list=Read(Read(player+1104)+656);
        long array=Read(list+8),size=Read(list+16,4);
        if(size<=0||size>200000||size>Read(array+8,4))return null;
        long first=Read(array+16);
        if(list!=lastList||array!=lastArray||first!=lastFirst||size<consumed){
            hits.Clear();consumed=0;
            lastList=list;lastArray=array;lastFirst=first;
        }
        try{
            for(;consumed<size;consumed++){
                var hit=Events.Decode(Read,array+16+64L*consumed);
                if(hit.HasValue)hits.Add(hit.Value);
            }
            if(Screen()!=player||Read(list+8)!=array||Read(list+16,4)<size)throw new IOException("Changed during read");
            return Events.Aggregate(hits,keys,expected);
        }catch{lastList=0;throw;}
    }
}
