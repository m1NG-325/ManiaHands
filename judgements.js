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
      notes.push({t:+t,lane});
      if(lazer && (kind&128) && parseInt(tail,10)>+t) notes.push({t:parseInt(tail,10),lane});
    }
    return notes.sort((a,b)=>a.t-b.t);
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
      acc:result?r.accuracy:p.accuracy,combo:p.combo?.current||0,rate,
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
      this.used=new Uint8Array(this.notes.length);this.index=this.offset=0;
      this.armed=this.active=this.finished=this.rewind=false;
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
      this.prev=f.state;
      if(play || !prior || (result&&!this.mods))this.mods=f.mods;
      const last=this.notes.at(-1)?.t||f.last,expected=this.notes.length||f.expected;
      if(play && total && (f.failed || (expected>0 && total>=expected) || (last>0 && f.t>=last)))this.finished=true;
      this.pause(f,now,total>0,same);
      if(play)this.time=f.t;
      this.active=play;
      this.status=!f.mania?"SELECT MANIA":!this.notes.length||f.random?"TOTAL ONLY":
        play?(this.confirmed?"PAUSED":"LIVE"):(result||prior?"LAST PLAY":"READY");
      if((!play&&!result)||f.h.some((v,i)=>v<this.all[i]))return;
      if(play||total>prior)this.combo=f.combo;
      const raw=percent(f.h);
      this.acc=!f.acc || Math.abs(f.acc-raw)<.0051?raw:f.acc;
      if(same)return;
      if(!f.random && this.notes.length)this.assign(f,total-prior);
      this.all=f.h.slice();
    }
    assign(f,count){
      // Only aggregate grades are available. Order new grades by error and
      // associate each one with an unused nearby head or release.
      const batch=[];
      f.h.forEach((v,g)=>{for(let i=this.all[g];i<v;i++)batch.push(g);});
      const errors=f.err.slice(this.offset,this.offset+count);
      this.offset=Math.min(f.err.length,this.offset+count);
      const ordered=[];
      batch.map((_,i)=>i).sort((a,b)=>Math.abs(errors[a]??Infinity)-Math.abs(errors[b]??Infinity))
        .forEach((slot,i)=>ordered[slot]=batch[i]);
      for(let i=0;i<count && this.index<this.notes.length;i++){
        const grade=ordered[i];
        let pick=this.index,best=Infinity;
        if(count<=16 && f.t-this.notes[pick].t<=240){
          const target=f.t-(grade===5?165:errors[i]||0)*f.rate;
          for(let k=this.index;k<Math.min(this.notes.length,this.index+20);k++){
            if(this.used[k])continue;
            const cost=Math.abs(this.notes[k].t-target)+(k-this.index)*12;
            if(cost<best){pick=k;best=cost;}
          }
        }
        const lane=this.notes[pick].lane;
        this.lanes[f.mirror?this.lanes.length-1-lane:lane][grade]++;
        this.used[pick]=1;
        while(this.used[this.index])this.index++;
      }
    }
  }
  return {Score,parse,frame,percent,format,sum};
})();
if(typeof module!=="undefined" && module.exports)module.exports=ManiaHands;
