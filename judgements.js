"use strict";
// Keep the score model independent of the overlay host and DOM.
const ManiaHands = (() => {
  const sum = a => a.reduce((n,x)=>n+x,0);
  const zeros = () => Array(6).fill(0);
  const grades = h => ["geki","300","katu","100","50","0"].map(k=>Number(h?.[k])||0);
  const percent = h => (305*h[0]+300*h[1]+200*h[2]+100*h[3]+50*h[4])*100/(305*Math.max(1,sum(h)));
  const format = (v,n=2) => (Math.floor(v*10**n+1e-8)/10**n).toFixed(n);

  function parse(text,keys,lazer=true) {
    const notes=[];
    let active=false;
    for(const line of text.split(/\r?\n/)){
      if(line.startsWith("[")){active=line.trim()==="[HitObjects]";continue;}
      if(!active || !/^\d+,/.test(line))continue;
      const [x,,t,kind,,tail]=line.split(",");
      const lane=Math.max(0,Math.min(keys-1,Math.floor(+x*keys/512)));
      if(!Number.isFinite(+t))continue;
      const head={t:+t,lane};notes.push(head);
      if(lazer && (kind&128) && parseInt(tail,10)>+t) notes.push({t:parseInt(tail,10),lane,head});
    }
    notes.sort((a,b)=>a.t-b.t);
    notes.forEach((note,i)=>{note.index=i;});
    return notes;
  }
  function frame(d) {
    const b=d.beatmap,p=d.play,r=d.resultsScreen,state=d.state.number;
    const live=grades(p.hits), final=grades(r?.hits);
    const result=state===7 && sum(final)>0 && sum(final)>=sum(live);
    const mods=result && r.mods?.name?r.mods:p.mods;
    const speed=mods?.array?.find(m=>m.settings?.speed_change)?.settings.speed_change;
    const rate=Number(speed||mods?.rate)||1, name=mods?.name||"";
    const keys=Math.max(1,Math.min(18,Math.round(b.stats.cs.converted)||4));
    const lazer=d.client==="lazer";
    const obj=b.stats.objects||{};
    return {
      id:[b.checksum||d.directPath?.beatmapFile||b.id,keys,lazer].join(":"),
      title:b.title||"Waiting for osu!",diff:b.version||"",state,keys,lazer,
      mania:b.mode.number===3, t:b.time.live,last:b.time.lastObject,
      expected:(obj.total||0)+(lazer?(obj.holds||0):0),failed:!!p.failed,
      paused:!!d.game?.paused,h:result?final:live,err:p.hitErrorArray||[],
      acc:result?r.accuracy:p.accuracy,combo:p.combo?.current||0,maxCombo:(result?r.maxCombo:0)||p.combo?.max||0,rate,
      mirror:name.includes("MR"),random:name.includes("RD"),
      mods:[name==="NM"?"":name,rate!==1?"x"+Number(rate.toFixed(3)):""].filter(Boolean).join(" ")
    };
  }
  class Score {
    constructor(notes=[],keys=4){
      this.notes=notes;
      this.reset(keys);
    }
    reset(keys){
      this.all=zeros();this.lanes=Array.from({length:keys},zeros);
      this.byGrade=null;this.exact=false;this.round=(this.round||0)+1;
      this.armed=this.active=this.finished=this.rewind=false;
      this.played=false;this.peak=0;this.flashes=[];
      this.pauses=this.elapsed=this.seconds=this.combo=this.acc=this.time=0;
      this.since=this.cleared=null;this.confirmed=false;
      this.status="READY";this.mods="";
    }
    hand(left){
      const h=zeros(), n=this.lanes.length;
      this.lanes.forEach((lane,i)=>{
        if(left?i<Math.floor(n/2):i>=Math.ceil(n/2))lane.forEach((x,j)=>h[j]+=x);
      });
      return h;
    }
    pause(f,now,scored,unchanged){
      const running=f.state===2 && this.active && scored && !this.finished;
      if(running && !f.paused && f.t>this.time && f.t>0)this.armed=true;
      if(this.armed && running && f.paused && unchanged && f.t===this.time){
        this.since??=now;
        if(now-this.since>=200 && !this.confirmed){this.pauses++;this.confirmed=true;}
      }else{
        if(this.confirmed){
          if(unchanged && (f.state===7 || (this.finished && f.t===this.time)))this.pauses--;
          else this.elapsed+=now-this.since;
        }
        this.since=null;this.confirmed=false;
      }
      this.seconds=(this.elapsed+(this.confirmed?now-this.since:0))/1000;
    }
    update(f,now=performance.now()){
      const play=f.state===2,result=f.state===7,total=sum(f.h);
      let prior=sum(this.all),same=f.h.every((v,i)=>v===this.all[i]);
      if(play && !this.active && this.prev===7 && prior && same)return;
      let retry=false;
      if(play && this.active && prior){
        const back=f.t<this.time-250;
        if(back && total>=prior){this.rewind=true;return;}
        retry=total<prior && (back||this.rewind||f.t<0);
        if(!total && (!retry || !f.t)){
          this.cleared??=now;
          if(now-this.cleared<300)return;
          retry=true;
        }
        if(total && total<prior && (this.cleared!==null || f.t<(this.notes[0]?.t||0)))retry=true;
      }
      this.rewind=false;this.cleared=null;
      if(play && (!this.active||retry)){this.reset(f.keys);prior=0;same=!total;}
      if(play)this.played=true;
      this.prev=f.state;
      if(play || !prior || (result&&!this.mods))this.mods=f.mods;
      const last=this.notes.at(-1)?.t||f.last,expected=this.notes.length||f.expected;
      if(play && total && (f.failed || (expected>0 && total>=expected) || (last>0 && f.t>=last)))this.finished=true;
      this.pause(f,now,total>0,same);
      if(play)this.time=f.t;
      this.active=play;
      this.status=!f.mania?"SELECT MANIA":
        play?(this.confirmed?"PAUSED":"LIVE"):(result||prior?"LAST PLAY":"READY");
      if((!play&&!result)||f.h.some((v,i)=>v<this.all[i]))return;
      this.peak=Math.max(this.peak,f.maxCombo||0,f.combo||0);
      this.combo=result?(f.maxCombo||this.peak):f.combo;
      const raw=percent(f.h);
      this.acc=!f.acc || Math.abs(f.acc-raw)<.0051?raw:f.acc;
      if(same)return;
      this.all=f.h.slice();
      this.exact=false;
    }
    timingRange(ids,start,end){
      const grades=["MAX","300","200","100","50"];
      const index=(name,fallback)=>{const i=grades.indexOf(String(name));return i<0?fallback:i;};
      const a=index(start,1),b=index(end,4);
      const t={fast:0,late:0,n:0};
      if(!this.byGrade)return t;
      for(const i of ids)for(let g=Math.min(a,b);g<=Math.max(a,b);g++){
        const [fast,late,n]=this.byGrade[i][g];
        t.fast+=fast;t.late+=late;t.n+=n;
      }
      return t;
    }
    accept(data,now=performance.now()){
      const valid=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isSafeInteger(x)&&x>=0);
      const {lanes,timing}=data||{}, n=this.lanes.length;
      if(!Array.isArray(lanes)||lanes.length!==n||!lanes.every(x=>valid(x,6))||
         !Array.isArray(timing)||timing.length!==n||!timing.every(x=>valid(x,3))||
         this.all.some((v,j)=>sum(lanes.map(h=>h[j]))!==v))return false;
      if(sum(this.lanes.map(sum)))lanes.forEach((h,i)=>{
        for(let j=5;j>=3;j--)if(h[j]>this.lanes[i][j]){
          this.flashes[i]={at:now,grade:j};break;
        }
      });
      this.lanes=lanes;
      this.byGrade=Array.isArray(data.byGrade)&&data.byGrade.length===n&&data.byGrade.every((row,i)=>
        Array.isArray(row)&&row.length===5&&row.every((x,g)=>valid(x,3)&&x[0]+x[1]<=x[2]&&x[2]<=lanes[i][g]))
        ?data.byGrade:null;
      this.exact=true;
      return true;
    }
  }
  return {Score,parse,frame,percent,format,sum};
})();
if(typeof module!=="undefined" && module.exports)module.exports=ManiaHands;
