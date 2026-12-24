"use strict";
(() => {
  const {Score,parse,frame,percent,format,sum}=ManiaHands;
  const root=document.querySelector("main"),art=document.querySelector("img");
  const ctx=document.querySelector("canvas").getContext("2d");

  const host=location.protocol==="tosu:"||!location.host?"127.0.0.1:24050":location.host;
  const ssl=location.protocol==="https:";
  const base=(ssl?"https://":"http://")+host;
  const folder=encodeURIComponent(window.COUNTER_PATH||decodeURIComponent(location.pathname.split("/")[1])||"ManiaHands");
  const options={"keys":"A S L ;","art":true,"opacity":100,"textOpacity":100,"timingStart":"300","timingEnd":"50","onlyPlay":false,"maniaOnly":true,"pauses":true,"minimal":false,"timing":true,"delta":true,"lights":true,"flash":true,"hideRows":"","hideCols":"","background":"blur","panelColor":"#101827","font":"Segoe UI","fontSize":100,"colors":"","history":false,"saveHistory":true};
  const mint="#67f4d0",coral="#ffb48d",white="#f5f8ff",muted="#acb8cc",rule="#d7e6ff28";
  const colors=["#99eeff","#66ccff","#b2d844","#88b300","#ffcc22","#ed1121"];
  let model=new Score(),current,connected=false;
  let artUrl="",mapId="",retry,controller;
  // Measure in CSS pixels. Only the backing bitmap uses the device pixel ratio.
  const canvas=ctx.canvas;
  let width=680,height=338;
  function resize(){
    width=root.clientWidth;height=root.clientHeight;
    if(!width||!height)return;
    const d=Math.min(Math.max(2,devicePixelRatio),4096/Math.max(width,height));
    const w=Math.round(width*d),h=Math.round(height*d);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    ctx.setTransform(w/width,0,0,h/height,0,0);
  }
  const backdrop=root.querySelector(".backdrop");
  let backgroundAlpha=1,textAlpha=1;
  function box(x,y,w,h,color,r=0,alpha=backgroundAlpha){
    ctx.globalAlpha=alpha;
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  }
  function label(text,x,cy,w,size,color,align="center",truncate=false){
    if(w<=0||!text && text!==0)return;
    let str=String(text);size*=scale;
    ctx.globalAlpha=textAlpha;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="alphabetic";
    const font=()=>{ctx.font="700 "+size+"px '"+family+"',sans-serif";};
    font();
    const measured=ctx.measureText(str).width;
    if(measured>w){
      if(truncate){
        const chars=Array.from(str);
        while(chars.length && ctx.measureText(chars.join("")+"…").width>w)chars.pop();
        str=chars.join("")+"…";
      }else{size*=w/measured;font();}
    }
    ctx.fillText(str,x+(align==="center"?w/2:align==="right"?w:0),cy+size*.35);
  }
  const tokens=v=>String(v).trim().toUpperCase().split(/[ ,]+/);
  const valid=v=>/^#[\da-f]{6}$/i.test(v);
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,+x||100));
  // v2/precise exports the first four HUD triggers in their original order.
  // Keep them entirely separate from judgement attribution and the table clock.
  const held=new Set(),caps=[],buttons=["k1","k2","m1","m2"];
  let pressed=0,lastInput=0;
  function repaintCaps(mask=15){
    if(root.hidden||!options.lights)return;
    for(let i=0;i<4;i++)if(mask&(1<<i))caps[i]?.(true);
  }
  function clearInput(){
    pressed=0;held.clear();
  }
  function precise(keys){
    if(!connected||!options.lights||current?.state!==2||!current.mania||current.keys!==4)return;
    // Only current input can light a cap. Counters and judgement packets never do.
    let down=0;
    for(let i=0;i<buttons.length;i++){
      if(keys?.[buttons[i]]?.isPressed===true)down|=1<<i;
    }
    lastInput=performance.now();
    const changed=pressed^down;
    pressed=down;
    if(changed)repaintCaps(changed);
  }
  setInterval(()=>{
    if(pressed&&performance.now()-lastInput>300){pressed=0;repaintCaps();}
  },150);
  let family,scale,lastPaint="",expiry,history=[],entry,storageOK=true;
  const storeKey="ManiaHands.recent.v1";
  try{
    const saved=JSON.parse(localStorage.getItem(storeKey)||"[]");
    if(Array.isArray(saved))history=saved.filter(x=>typeof x?.title==="string").slice(0,10);
  }catch{storageOK=false;}
  function save(){
    try{
      if(options.saveHistory)localStorage.setItem(storeKey,JSON.stringify(history));
      else localStorage.removeItem(storeKey);
    }catch{storageOK=false;}
  }
  function record(f,s){
    if(f.state!==7){if(f.state===2)entry=null;return;}
    if(!options.saveHistory||!sum(f.h)||!f.mania||!s.played)return;
    const value={title:f.title+" / "+f.diff,mods:s.mods,acc:format(s.acc),combo:s.combo,
      left:!s.exact?"–":accuracy(s.hand(true)),
      right:!s.exact?"–":accuracy(s.hand(false))};
    if(!entry){entry={};history.unshift(entry);history.length=Math.min(10,history.length);}
    if(JSON.stringify(entry)!==JSON.stringify(value)){Object.assign(entry,value);save();}
  }
  function accuracy(h){return sum(h)?format(percent(h)):"–";}
  function redraw(){lastPaint="";draw();}
  function draw(){
    const s=model,f=current,now=performance.now(),playing=f?.state===2;
    const hidden=!!f && ((options.maniaOnly&&!f.mania)||(options.onlyPlay&&![2,7].includes(f.state)));
    if(root.hidden!==hidden)root.hidden=hidden;
    if(hidden){lastPaint="";return;}
    if(!width||!height)resize();
    if(!width||!height)return;
    const flashes=s.flashes.map(x=>x&&playing&&options.flash&&x.grade>=3&&now-x.at<310?x:null);
    const status=!connected?"OFFLINE":sum(s.all)&&!s.exact?"TOTAL ONLY":s.exact&&playing&&!s.confirmed?"DIRECT":s.status;
    const sig=JSON.stringify([width,height,status,s.all,s.combo,s.mods,s.pauses,s.seconds.toFixed(1),s.acc,
      f?.title,f?.diff,playing,flashes,artUrl,s.exact,s.lanes,f?.random,s.notes.length,history[0]]);
    if(sig===lastPaint)return;
    lastPaint=sig;
    clearTimeout(expiry);
    const active=flashes.filter(Boolean);
    if(active.length)expiry=setTimeout(draw,Math.max(1,Math.ceil(Math.min(...active.map(x=>x.at+310-now)))));
    const clear=options.background==="clear";
    backdrop.style.background=clear?"transparent":valid(options.panelColor)?options.panelColor:"#101827";
    const opacity=v=>Number.isFinite(Number(v))?Math.min(100,Math.max(0,Number(v)))/100:1;
    backgroundAlpha=clear?0:opacity(options.opacity);
    textAlpha=opacity(options.textOpacity);
    backdrop.style.opacity=backgroundAlpha;
    art.hidden=!options.art||clear||options.background==="solid"||!artUrl;
    family=String(options.font).replace(/["'\\\n]/g,"").slice(0,80);
    scale=clamp(options.fontSize,75,125)/100;
    const palette=tokens(options.colors),grades=colors.map((v,i)=>valid(palette[i])?palette[i]:v);
    const W=width,H=height,n=s.lanes.length,mini=options.minimal;
    caps.length=0;
    ctx.clearRect(0,0,W,H);
    const hide=new Set(tokens(options.hideCols)),skip=new Set(tokens(options.hideRows));
    if(skip.has("SLOW"))skip.add("LATE"); // Legacy hidden-row preference.
    const keys=tokens(options.keys),all=s.lanes.map((_,i)=>i);
    function column(name,h,color,ids,lane=-1){
      const t=s.timingRange(ids,options.timingStart,options.timingEnd);
      return {name,h,color,t,lane};
    }
    const l=s.hand(true),r=s.hand(false),usable=s.exact;
    const summary=[column("ALL",s.all,white,all),column("LEFT",l,mint,all.slice(0,Math.floor(n/2))),
      column("RIGHT",r,coral,all.slice(Math.ceil(n/2)))].filter(c=>mini?c.name!=="ALL":!hide.has(c.name));
    const lanes=mini||hide.has("LANES")?[]:s.lanes.map((h,i)=>column(n===4&&keys.length===4?keys[i]:String(i+1),
      h,i<Math.floor(n/2)?mint:i>=Math.ceil(n/2)?coral:white,[i],i)).filter(c=>!hide.has(String(c.lane+1)));
    if(!summary.length&&!lanes.length)summary.push(column("ALL",s.all,white,all));
    const stacked=summary.length&&lanes.length&&W/H<Math.min(1.85,1.31+Math.max(0,lanes.length-4)*.1) && (H>=440||W/H<1.31);
    const u=Math.min(W/(mini?310:stacked?420:640),H/(mini?104:stacked?600:320)),pad=12*u;
    if(mini){
      if(!connected){label("OFFLINE",0,H/2,W,18*u,coral);return;}
      summary.forEach(({name,h,color},i)=>{
        const x=W*i/2,w=W/2;
        label(name,x,H*.19,w,15*u,color);
        label(usable&&sum(h)?accuracy(h)+"%":"–",x,H*.5,w,30*u,white);
        label("MISS  "+(usable?h[5]:"–"),x,H*.81,w,15*u,h[5]?grades[5]:muted);
      });
      box(W/2,H*.1,1,H*.8,rule);return;
    }
    const head=Math.min(H*.2,60*u),side=Math.min(W*.235,122*u),tx=side+pad*1.5;
    if(!clear)box(0,0,W,head,"#07102068");
    box(0,head-1,W,1,rule);
    label(status,pad,head*.32,side,13*u,connected?mint:coral,"left");
    if(options.pauses)label("Ⅱ "+s.pauses+"  ·  "+s.seconds.toFixed(1)+"s",pad,head*.7,side,13*u,muted,"left");
    label(connected?f?.title||"Waiting for osu!":"Waiting for tosu",tx,head*.32,W-tx*2,18*u,white,"center",true);
    const gap=percent(l)-percent(r);
    const delta=options.delta&&usable&&sum(l)&&sum(r)?"L−R ACC "+(gap>=0?"+":"")+gap.toFixed(2)+"%":"";
    const centerWidth=W-tx*2;
    if(delta&&centerWidth>245*u){
      label(f.diff,tx,head*.71,centerWidth*.6,13*u,muted,"center",true);
      label(delta,tx+centerWidth*.6,head*.71,centerWidth*.4,13*u,mint);
    }else label(delta||f?.diff||"",tx,head*.71,centerWidth,13*u,muted,"center",true);
    label(s.combo+"×",W-pad-side,head*.32,side,21*u,white,"right");
    label(s.mods||(f?.state===7?"MAX COMBO":"COMBO"),W-pad-side,head*.71,side,13*u,muted,"right");
    if(options.history&&!playing){
      const rows=[[storageOK?"RECENT":"SESSION","ACC","LEFT","RIGHT","MAX"],...history.map(v=>[v.title+" "+v.mods,v.acc,v.left,v.right,v.combo+"×"])];
      const rh=Math.min(42*u,(H-head)/rows.length);
      rows.forEach((line,j)=>line.forEach((v,i)=>label(String(v),i?W*(.45+.135*(i-1)):pad,head+rh*(j+.5),
        i?W*.13:W*.43-pad,Math.min(16*u,rh*.6),[white,white,mint,coral,muted][i],i?"center":"left",true)));
      if(!history.length)label("No saved plays",0,H*.6,W,16*u,muted);
      return;
    }
    const names=["MAX","300","200","100","50","MISS"];
    const rows=["ACC",...names,"RATIO",...(options.timing?["FAST","LATE"]:[])].filter(k=>!skip.has(k));
    const blocks=stacked?[summary,lanes]:[summary.concat(lanes)];
    const bh=(H-head)/blocks.length;
    blocks.forEach((cols,b)=>{
      const top=head+b*bh+4*u,row=(bh-8*u)/(rows.length+1),font=Math.min(row*.67,20*u);
      const left=pad+Math.min(W*.21,73*u),w=(W-left-pad)/cols.length;
      const y=j=>top+row*(j+.5);
      if(b)box(pad,top-4*u,W-2*pad,1,rule);
      label(s.exact&&status!=="DIRECT"?"DIRECT":"GRADE",pad,y(0),left-pad-3*u,font*.78,muted,"left");
      rows.forEach((k,j)=>{
        const g=names.indexOf(k);
        if(j%2&&!clear)box(pad*.6,y(j+1)-row*.48,W-pad*1.2,row*.96,"#ffffff0d",4*u);
        if(k==="FAST"||k==="MAX")box(pad,top+(j+1)*row,W-pad*2,1,rule);
        label(({ACC:"ACC %",RATIO:"MAX/300",FAST:"FAST",LATE:"LATE"})[k]||k,
          pad,y(j+1),left-pad-4*u,font*.84,grades[g]||muted,"left");
      });
      cols.forEach(({name,h,color,t,lane},i)=>{
        const x=left+i*w,flash=flashes[lane],bad=flash?.grade>=3&&options.flash;

        if(name==="ALL"&&lane<0&&!clear)box(x,top,w,bh-8*u,"#ffffff0d",6*u);
        if(lane>=0){
          const kw=Math.min(w*.94,Math.max(34,14+name.length*9)*u);
          const paintCap=erase=>{
            const lit=options.lights&&n===4&&(held.has(name)||(pressed&(1<<lane)));
            if(erase)ctx.clearRect(x,top,w,row);
            box(x+(w-kw)/2,top+row*.08,kw,row*.84,lit?color:color+"25",4*u,lit?1:backgroundAlpha);
            label(name,x+u,y(0),w-2*u,font*.94,lit?"#101827":color);
          };
          if(n===4)caps[lane]=paintCap;
          paintCap(false);
        }else label(name,x+u,y(0),w-2*u,font*.94,color);
        rows.forEach((k,j)=>{
          const g=names.indexOf(k);
          let v=g>=0?h[g]:k==="ACC"?(h===s.all&&sum(h)?format(s.acc):accuracy(h)):
            k==="RATIO"?(h[1]?(h[0]/h[1]).toFixed(2):h[0]?"∞":"–"):
            !s.byGrade?"–":k==="FAST"?t.fast:t.late;
          if(!usable&&(h!==s.all||k==="FAST"||k==="LATE"))v="–";
          if(bad&&flash.grade===g)box(x,y(j+1)-row*.48,w,row*.96,grades[g]+"66",3*u,1);
          label(v,x+2*u,y(j+1),w-4*u,font*(k==="ACC"?1.08:1),g>=0?(v?white:muted):color);
        });
      });
    });
  }
  addEventListener("keydown",e=>{
    const key=e.key.toUpperCase();
    if(!e.repeat&&connected&&options.lights&&current?.mania&&current.state===2&&model.lanes.length===4&&tokens(options.keys).includes(key)){held.add(key);repaintCaps();}
  });
  addEventListener("keyup",e=>{if(held.delete(e.key.toUpperCase()))repaintCaps();});
  addEventListener("blur",()=>{held.clear();repaintCaps();});
  new ResizeObserver(()=>{resize();redraw();}).observe(root);
  resize();

  async function loadMap(f,signal,attempt=0){
    const url=base+"/files/beatmap/file?map="+encodeURIComponent(f.id);
    try{
      const response=await fetch(url,{cache:"no-store",signal});
      if(!response.ok)throw Error("Map not ready");
      const notes=parse(await response.text(),f.keys,f.lazer);
      if(signal.aborted)return;
      if(!notes.length)throw Error("No mania objects");
      model.notes=notes;
      if(current)record(current,model);redraw();
    }catch(e){
      if(signal.aborted)return;
      draw();
      retry=setTimeout(()=>loadMap(f,signal,attempt+1),Math.min(15000,500*2**Math.min(5,attempt)));
    }
  }
  function packet(data){
    const f=frame(data),now=performance.now();
    if(!data.beatmap.checksum&&!data.directPath?.beatmapFile&&current&&[2,7].includes(f.state))return;
    connected=true;
    if(f.id!==mapId){
      controller?.abort();clearTimeout(retry);
      controller=new AbortController();mapId=f.id;
      entry=null;clearInput();lastPaint="";model=new Score([],f.keys);
      artUrl="";
      if(f.mania){
        const signal=controller.signal;
        loadMap(f,signal);
        fetch(base+"/files/beatmap/background?map="+encodeURIComponent(mapId),{signal,cache:"no-store"})
          .then(r=>r.ok?r.blob():null).then(blob=>{
            if(!blob||signal.aborted)return;
            const url=URL.createObjectURL(blob);
            signal.addEventListener("abort",()=>URL.revokeObjectURL(url),{once:true});
            artUrl=url;art.src=url;draw();
          }).catch(()=>{});
      }
    }
    if(current?.state===2&&(f.state!==2||f.t<current.t-250)){
      clearInput();lastPaint="";
    }
    current=f;
    model.update(f,now);
    if(f.mania&&f.lazer&&[2,7].includes(f.state)&&sum(model.all)&&!model.exact){
      requestLanes(model,f);
    }else{record(f,model);draw();}
  }
  let inflight=null,nextCheck=0;
  async function requestLanes(s,f){
    if(inflight||performance.now()<nextCheck){draw();return;}
    const round=s.round,all=s.all;
    const map=f.id.split(":")[0];
    if(!/^[a-f0-9]{32}$/i.test(map)){draw();return;}
    const valid=()=>s===model&&round===s.round&&all===s.all&&connected;
    const req=new AbortController();
    inflight=req;
    const slow=setTimeout(()=>{if(valid())draw();},70);
    const timeout=setTimeout(()=>req.abort(),500);
    try{
      const url="http://127.0.0.1:24057/v1/lanes?map="+map+"&keys="+f.keys+"&counts="+all.join(",");
      const res=await fetch(url,{signal:req.signal,cache:"no-store",credentials:"omit"});
      const data=res.status===200?await res.json():null;
      if(valid()&&data)s.accept(data);
    }catch{nextCheck=performance.now()+1200;}
    finally{
      clearTimeout(slow);clearTimeout(timeout);inflight=null;
      if(valid()){record(current,s);draw();}
    }
  }
  function connect(channel){
    const config=channel==="commands",fast=channel==="v2/precise";
    const socket=new WebSocket((ssl?"wss://":"ws://")+host+"/websocket/"+channel+"?l="+folder);
    socket.onopen=()=>{
      if(config)socket.send("getSettings:"+folder);
      if(fast)socket.send('applyFilters:'+folder+':["keys"]');
    };
    socket.onmessage=({data})=>{
      try{
        const msg=JSON.parse(data);
        if(fast)precise(msg.keys);
        else if(!config)packet(msg);
        else if(["getSettings","updateSettings"].includes(msg.command) && msg.message && !msg.message.error){
          for(const key of Object.keys(options))if(key in msg.message)options[key]=msg.message[key];
          if(!options.lights)clearInput();
          if(!options.saveHistory){history=[];entry=null;save();}
          redraw();
        }
      }catch(error){console.warn("ManiaHands",error);}
    };
    socket.onclose=()=>{
      if(fast){pressed=0;repaintCaps();}
      else if(!config){connected=false;clearInput();redraw();}
      setTimeout(()=>connect(channel),1500);
    };
  }
  fetch("http://127.0.0.1:24057/v1/status",{credentials:"omit"}).catch(()=>{});
  draw();connect("v2");connect("v2/precise");connect("commands");
})();
