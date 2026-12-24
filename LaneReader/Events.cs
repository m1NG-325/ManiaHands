sealed record LaneData(int[][] lanes,int[][] timing,int[][][] byGrade);
readonly record struct Hit(int Lane,int Grade,double Offset);
sealed class Events {
    public static Hit? Decode(Func<long,int,long> read,long addr){
        int grade=(int)read(addr+24,4);
        if(grade is <1 or >6)return null;
        var note=read(addr,8);
        var bind=read(note+64,8);
        int col=(int)read(bind==0?note+72:bind+64,4);
        if(col is <0 or >17)throw new InvalidDataException("column");
        return new Hit(col,6-grade,BitConverter.Int64BitsToDouble(read(addr+16,8)));
    }
    public static LaneData? Aggregate(List<Hit> hits,int keys,int[] expected){
        int count=expected.Sum();
        if(hits.Count<count)return null;
        var lanes=Enumerable.Range(0,keys).Select(_=>new int[6]).ToArray();
        var timing=Enumerable.Range(0,keys).Select(_=>new int[3]).ToArray();
        var byGrade=Enumerable.Range(0,keys).Select(_=>Enumerable.Range(0,5).Select(_=>new int[3]).ToArray()).ToArray();
        int[] totals=new int[6];
        for(int i=0;i<count;i++){
            var h=hits[i];
            if(h.Lane>=keys)return null;
            lanes[h.Lane][h.Grade]++;
            totals[h.Grade]++;
            if(h.Grade!=5&&double.IsFinite(h.Offset)){
                var t=byGrade[h.Lane][h.Grade];
                t[2]++;
                if(h.Offset<0)t[0]++;
                if(h.Offset>0)t[1]++;
            }
        }
        // Keep legacy totals for older overlays, with the same default as the UI.
        for(int i=0;i<keys;i++)
            for(int grade=1;grade<5;grade++)
                for(int j=0;j<3;j++)timing[i][j]+=byGrade[i][grade][j];
        return totals.SequenceEqual(expected)?new LaneData(lanes,timing,byGrade):null;
    }
}
