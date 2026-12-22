"use strict";
(() => {
  const {Score,parse,frame,percent,format,sum}=ManiaHands;
  const root=document.querySelector("main"),art=document.querySelector("img");
  const ctx=document.querySelector("canvas").getContext("2d");
  ctx.scale(2,2);
  const host=location.protocol==="tosu:"||!location.host?"127.0.0.1:24050":location.host;
  const ssl=location.protocol==="https:";
  const base=(ssl?"https://":"http://")+host;
  const folder=encodeURIComponent(window.COUNTER_PATH||decodeURIComponent(location.pathname.split("/")[1])||"ManiaHands");
  const options={keys:"A S L ;",art:true,opacity:100,onlyPlay:false,maniaOnly:true,pauses:true};
  const mint="#67f4d0",coral="#ffb48d",white="#f5f8ff",muted="#acb8cc",rule="#d7e6ff28";
  const colors=["#99eeff","#66ccff","#b2d844","#88b300","#ffcc22","#ed1121"];
  let model=new Score(),current,connected=false,loading=false,ready=false;
  let artUrl="",mapId="",pending=[],retry,controller;
  function box(x,y,w,h,color,r=0){
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  }
  function label(s,x,y,width,size,color,align="center",weight=700){
    ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="alphabetic";
    ctx.font=weight+" "+size+"px 'Segoe UI', sans-serif";
    ctx.fillText(String(s),x+(align==="center"?width/2:align==="right"?width:0),y,width);
  }
  function draw(){
    const s=model,f=current;
    root.hidden=!!f && ((options.maniaOnly&&!f.mania)||(options.onlyPlay&&![2,7].includes(f.state)));
    root.style.opacity=Math.max(40,Math.min(100,Number(options.opacity)||100))/100;
    art.hidden=!options.art||!artUrl;
    if(root.hidden)return;
    ctx.clearRect(0,0,680,338);
    box(0,0,680,60,"#07102068");box(0,59,680,1,rule);
    const status=!connected?"OFFLINE":loading?"LOADING":s.status;
    const signal=connected&&status!=="PAUSED"?mint:coral;
    box(18,16,8,8,signal,4);label(status,33,25,100,13,signal,"left");
    if(options.pauses){
      box(19,36,3,10,muted,1);box(25,36,3,10,muted,1);
      label(s.pauses+"   ·   "+s.seconds.toFixed(1)+"s",34,46,96,13,muted,"left");
    }
    label(connected?f?.title||"Waiting for osu!":"Waiting for tosu",134,25,412,18,white);
    label(f?.diff||"",134,46,412,13,muted,"center",600);
    label(s.combo+"×",548,25,112,21,white,"right");
    label(s.mods||"COMBO",548,46,112,13,muted,"right");
    box(88,66,76,264,"#ffffff10",9);box(332,69,1,258,rule);
    box(14,123,652,1,rule);box(14,297,652,1,rule);
    for(const [name,y] of [["GRADE",85],["ACC %",115],["MAX/300",320]])label(name,18,y,66,13,muted,"left");
    ["MAX","300","200","100","50","MISS"].forEach((name,i)=>{
      const y=126+i*28;
      if(i%2===0)box(10,y,660,28,"#ffffff0c",6);
      box(18,y+7,4,14,colors[i],2);
      label(name,30,y+20,55,15,colors[i],"left");
    });
    function column(x,w,name,h,color,lane=false){
      if(lane){
        const k=Math.min(w-4,Math.max(34,14+name.length*9));
        box(x+(w-k)/2,68,k,23,color+"23",6);
        label(name,x+(w-k)/2+2,85,k-4,15,color);
      }else label(name,x,85,w,15,color);
      const acc=h===s.all?s.acc:percent(h);
      label(sum(h)?format(acc,w>=63?2:1):"–",x+1,115,w-2,w>=63?19:w>=45?15:12,color);
      h.forEach((v,i)=>label(v,x+1,146+i*28,w-2,w<46?14:17,v?white:"#96a6bb"));
      label(h[1]?(h[0]/h[1]).toFixed(2):h[0]?"∞":"–",x+1,320,w-2,w<46?13:16,color);
    }
    column(86,80,"ALL",s.all,white);
    column(166,80,"LEFT",s.hand(true),mint);
    column(246,80,"RIGHT",s.hand(false),coral);
    const n=s.lanes.length,w=328/n,keys=String(options.keys).trim().split(/\s+/);
    s.lanes.forEach((h,i)=>column(338+i*w,w,n===4&&keys.length===4?keys[i]:String(i+1),h,
      i<Math.floor(n/2)?mint:i>=Math.ceil(n/2)?coral:white,true));
  }

  async function loadMap(f,signal,attempt=0){
    const url=base+"/files/beatmap/file?map="+encodeURIComponent(f.id);
    try{
      const response=await fetch(url,{cache:"no-store",signal});
      if(!response.ok)throw Error("Map not ready");
      const notes=parse(await response.text(),f.keys,f.lazer);
      if(signal.aborted)return;
      if(!notes.length)throw Error("No mania objects");
      model=new Score(notes,f.keys);
      for(const [packet,time] of pending)model.update(packet,time);
      pending=[];ready=true;loading=false;draw();
    }catch(e){
      if(signal.aborted)return;
      loading=false;draw();
      if(attempt<5)retry=setTimeout(()=>loadMap(f,signal,attempt+1),Math.min(5000,500*(attempt+1)));
    }
  }
  function packet(data){
    const f=frame(data),now=performance.now();
    if(!data.beatmap.checksum&&!data.directPath?.beatmapFile&&current&&[2,7].includes(f.state))return;
    connected=true;
    if(f.id!==mapId){
      controller?.abort();clearTimeout(retry);
      controller=new AbortController();mapId=f.id;
      pending=[];model=new Score([],f.keys);ready=!f.mania;loading=f.mania;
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
    current=f;
    if(!ready && pending.length<120)pending.push([f,now]);
    model.update(f,now);draw();
  }
  function connect(channel){
    const config=channel==="commands";
    const socket=new WebSocket((ssl?"wss://":"ws://")+host+"/websocket/"+channel+"?l="+folder);
    socket.onopen=()=>{if(config)socket.send("getSettings:"+folder);};
    socket.onmessage=({data})=>{
      try{
        const msg=JSON.parse(data);
        if(!config)packet(msg);
        else if(msg.command==="getSettings" && msg.message && !msg.message.error){
          for(const key of Object.keys(options))if(key in msg.message)options[key]=msg.message[key];
          draw();
        }
      }catch(error){console.warn("ManiaHands",error);}
    };
    socket.onclose=()=>{if(!config){connected=false;draw();}setTimeout(()=>connect(channel),1500);};
  }
  draw();connect("v2");connect("commands");
})();
