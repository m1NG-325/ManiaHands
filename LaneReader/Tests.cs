static class Tests{
    public static void Run(){
        // Both events have identical timestamps and aggregate scores.
        foreach(bool swap in new[]{false,true}){
            var fields=new Dictionary<long,long>{
                [100]=1000,[164]=2000,[124]=swap?5:6,[188]=swap?6:5,
                [116]=0,[180]=0,[1064]=0,[1072]=0,[2064]=4000,[4064]=3
            };
            Hit Read(int a)=>Events.Decode((p,_)=>fields[p],a)!.Value;
            var events=new List<Hit>{Read(100),Read(164)};
            var snap=Events.Aggregate(events,4,[1,1,0,0,0,0])!;
            if(snap.lanes[0][swap?1:0]!=1||snap.lanes[3][swap?0:1]!=1)throw new Exception("chord");
            if(Events.Aggregate(events,4,[2,0,0,0,0,0])!=null)throw new Exception("mismatched totals");
            fields[124]=1;
            if(Read(100).Grade!=5)throw new Exception("miss");
            fields[124]=14;
            if(Events.Decode((p,_)=>fields[p],100)!=null)throw new Exception("ignored event");
        }
        var timed=Events.Aggregate([new(0,0,-5),new(0,0,5),new(0,1,-18),new(0,2,30),
            new(0,3,-60),new(0,4,75),new(0,5,-100),new(0,1,0)],4,[2,2,1,1,1,1])!;
        if(!timed.timing[0].SequenceEqual(new[]{2,2,5})||
           !timed.byGrade[0][0].SequenceEqual(new[]{1,1,2})||
           !timed.byGrade[0][1].SequenceEqual(new[]{1,0,2}))throw new Exception("timing ranges");
        Console.WriteLine("PASS timing by grade, default 300 to 50, zero offsets and misses");
        Console.WriteLine("PASS opposite simultaneous chords, miss, ignored event and mismatch");
    }
}
