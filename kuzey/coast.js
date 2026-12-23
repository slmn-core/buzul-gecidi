  // Dünya satırlarına sabitlenen kıyılar. Dış çizgi çarpışma sınırını izler.
  function polarShape(color, pts, stroke, width=1) {
    ctx.fillStyle=color; poly(pts);
    if (stroke) {ctx.strokeStyle=stroke; ctx.lineWidth=width; ctx.stroke();}
  }
  function polarWater() {
    const night=G.night, depth=ctx.createLinearGradient(0,0,0,H);
    depth.addColorStop(0,night?'#071637':'#003253');
    depth.addColorStop(0.6,night?'#04244b':'#00466b');
    depth.addColorStop(1,night?'#04142f':'#002747');
    ctx.fillStyle=depth; ctx.fillRect(-15,-15,W+30,H+30);
    const drift=P.wy*0.68;
    for(let j=Math.floor(drift/76)-1;j<drift/76+10;j++){
      const x=hash(j+11)*W,y=drift-j*76+H;
      ctx.save();ctx.translate(x,y);ctx.rotate(hash(j+7)*2);
      polarShape('#43bcd322',[-16,1,-7,-7,10,-5,21,4,2,8]);
      polarShape('#57dae71a',[-16,1,-7,-7,10,-5,0,0]);ctx.restore();
    }
    if (!night) return;
    // Dalgalı kuzey ışığı yansımaları
    ctx.save(); ctx.globalCompositeOperation='lighter';
    for (const side of [-1,1]) {
      const step=G.lowFx?3:1;
      for (let y=0;y<H;y+=step) {
        const a=(y-drift)*0.022+side*3+G.t*0.4;
        const x=W/2+side*(83+40*Math.sin(a*0.6)+14*Math.cos(a*1.8))+Math.sin(y*2+G.t*3)*0.7;
        ctx.globalAlpha=Math.pow(Math.max(0,Math.cos(a)),2)*0.78;
        ctx.fillStyle='#0fb49a39';ctx.fillRect(x-15,y,30,step);
        ctx.fillStyle='#25ffe042';ctx.fillRect(x-6,y,12,step);
        ctx.fillStyle='#50ffd86b';ctx.fillRect(x-2,y,4,step);
        ctx.fillStyle='#7749fd32';ctx.fillRect(x+8,y,13,step);
      }
    }
    ctx.restore();
  }

  function polarBanks() {
    const n=G.night;
    ctx.save();ctx.lineJoin='round';
    for(const d of [-1,1]){
      const edge=d===1?vr.L:vr.R, wall=d===1?-22:W+22;
      const rim=[], cap=[];
      for(let i=0;i<vr.n;i++){
        const seed=vr.gA+i+d*77;
        rim.push(edge[i]-d*(11+hash(seed)*6+Math.cos(seed*0.43)*4));
        cap.push(rim[i]-d*(4+hash(seed+3)*5));
      }
      for(const [w,c] of [[19,'#10bde118'],[11,'#19ddeb2b'],[5,'#4cfff249'],[1.2,n?'#5bb0ee':'#efffff']]){
        sidePath(edge,w*d,wall,true);ctx.fillStyle=c;ctx.fill();
      }
      sidePath(edge,0,wall,true);ctx.fillStyle=n?'#103470':'#0270af';ctx.fill();
      ctx.strokeStyle='#081f47';ctx.lineWidth=1.4;ctx.stroke();
      for(let i=1;i<vr.n;i++){
        const y=vr.y[i], b=vr.y[i-1], x=edge[i], z=edge[i-1], u=rim[i], v=rim[i-1];
        const key=vr.gA+i+d*458, h=hash(key);
        // Bir faset birkaç arazi satırına yayılır.
        if ((vr.gA+i)%3===0 && i>=3){
          const bottom=vr.y[i-3], far=edge[i-3], back=rim[i-3];
          const mid=(y+bottom)*0.5, cut=u+(x-u)*(0.26+h*0.5);
          ctx.save();ctx.beginPath();ctx.moveTo(x,y);
          for(let j=i-1;j>=i-3;j--)ctx.lineTo(edge[j],vr.y[j]);
          for(let j=i-3;j<=i;j++)ctx.lineTo(rim[j],vr.y[j]);
          ctx.closePath();ctx.clip();
          const shine=ctx.createLinearGradient(u,y,far,bottom);
          shine.addColorStop(0,n?'#78bdff':'#a5fdff');
          shine.addColorStop(0.55,n?'#2360bf':'#22ceef');
          shine.addColorStop(1,n?'#102d6a':'#007fbe');
          ctx.fillStyle=shine;ctx.fillRect(0,y,W,bottom-y);
          polarShape(n?'#10346d':'#0860ab',[x,y,far+d*12,bottom,cut,mid]);
          polarShape(n?'#1958a3':'#139ed0',[cut,mid,far,bottom,back,bottom]);
          polarShape(n?'#458ee1':'#7eefff',[u,y,cut,mid,back,bottom]);
          if(h<0.53)polarShape('#061b5166',[x,y,cut,mid,u,y]);
          ctx.restore();
        }
        const foam=2+Math.sin(G.t*2+key)*1.3;
        if(h>0.36) polarShape(n?'#8edaff97':'#ebffffce',[x+d*foam,y,z+d*(foam+1),b,z+d*(foam+2),b-2]);
        if(h>0.85){
          const f=((G.t*0.27+h*9)%1);
          ctx.globalAlpha=Math.sin(f*Math.PI);
          ctx.fillStyle='#b8f8ff';ctx.beginPath();ctx.ellipse(x+d*(4+f*7),y+f*8,2.4,1.1,0.5,0,7);ctx.fill();
          ctx.globalAlpha=1;
        }
      }
      sidePath(rim,0,wall,true);ctx.fillStyle=n?'#579cef':'#d4efff';ctx.fill();
      ctx.strokeStyle=n?'#17418d':'#316fc2';ctx.lineWidth=1.1;ctx.stroke();
      sidePath(cap,0,wall,true);ctx.fillStyle=n?'#2362ad':'#f9fdff';ctx.fill();
      for(let i=0;i<vr.n;i++){
        const k=vr.gA+i;
        if(k%7!==0)continue;
        const xx=cap[i]-d*6, yy=vr.y[i];
        polarShape(n?'#174f99':'#ddeefe',[xx,yy,xx-d*26,yy-9,xx-d*53,yy+1,xx-d*22,yy-3]);
      }
      sidePath(cap,d*1,wall,false);ctx.strokeStyle=n?'#80caff':'#fff';ctx.lineWidth=2.4;ctx.stroke();
    }
    ctx.restore();
  }

  function polarTree(x,y,s) {
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    ctx.fillStyle='#0d34784a';ctx.beginPath();ctx.ellipse(4,0,11,3,0,0,7);ctx.fill();
    ctx.fillStyle='#382c37';ctx.fillRect(-2,-9,4,10);
    for(let i=0;i<3;i++){
      const w=11-i*2.4,b=-4-i*7;
      polarShape(G.night?'#082a50':'#116655',[0,b-15,w,b,w*0.3,b-1,0,b+2,-w*0.4,b,-w,b+1],'#092340',1.5);
      polarShape(G.night?'#61a8ff':'#d1edff',[0,b-16,w,b-3,w*0.4,b-4,0,b-1,-w*0.4,b-4,-w,b-3],'#123558',0.85);
      polarShape(G.night?'#abdfff':'white',[0,b-15,2,b-6,-w*0.4,b-5,-w+1,b-4]);
    }
    ctx.restore();
  }

  function polarLight(x,y) {
    ctx.fillStyle='#ff9a18';ctx.fillRect(x-2.5,y-3,5,6);
    glow(x,y,G.night?18:7,'255,143,24',0.95);
    ctx.fillStyle='#ffffb0';ctx.fillRect(x-1.6,y-2,3.2,4);
  }

  function polarStation(depot) {
    const ink='#091c39';
    polarShape('#394a68',[-22,0,-14,-8,17,-8,22,0,14,5,-14,5],ink,1.6);
    if(depot){
      for(const x of [-11,6]){
        const g=ctx.createLinearGradient(x-8,0,x+8,0);
        g.addColorStop(0,'#405474');g.addColorStop(0.45,'#dbe4ed');g.addColorStop(1,'#364968');
        ctx.fillStyle=g;ctx.fillRect(x-8,-27,16,26);ctx.strokeStyle=ink;ctx.strokeRect(x-8,-27,16,26);
        ctx.fillStyle='#b43b25';ctx.fillRect(x-8,-22,16,5);
        ctx.beginPath();ctx.ellipse(x,-27,8,3,0,0,7);ctx.fillStyle='#e9f8ff';ctx.fill();ctx.stroke();
      }
      ctx.fillStyle=ink;ctx.fillRect(-20,-13,26,16);
      ctx.fillStyle='#98bbde';ctx.fillRect(-20,-13,26,3);
      for(let x=-17;x<4;x+=6) polarLight(x,-5);
    }else{
      for(const w of [3,1.5]){
        ctx.lineWidth=w;ctx.strokeStyle=w===3?ink:'#ed6b1b';
        ctx.beginPath();ctx.moveTo(-11,0);ctx.lineTo(-5,-28);ctx.lineTo(9,-2);ctx.lineTo(-9,-2);ctx.lineTo(5,-28);ctx.lineTo(11,0);ctx.stroke();
      }
      ctx.fillStyle=ink;ctx.fillRect(-9,-31,18,4);ctx.fillRect(-6,-42,12,12);
      polarShape('#fa7422',[-8,-40,0,-47,8,-40],ink);
      polarLight(0,-35);
    }
    ctx.fillStyle=ink;ctx.fillRect(15,-14,3,14);polarLight(16,-14);
  }

  function polarLandmarks(){
    ctx.save();ctx.lineJoin='round';
    for(let i=1;i<vr.n-1;i++){
      const row=vr.gA+i,y=vr.y[i];
      for(const d of [1,-1]){
        const edge=d===1?vr.L:vr.R, x=edge[i], width=d===1?x:W-x;
        const h=hash(row+53*d);
        const site=row+(d===1?0:23);
        if(site%48===0 && width>45){
          ctx.save();ctx.translate(x-d*39,y);ctx.scale(d*0.87,0.87);
          polarStation((site%96===0)===(d===1));ctx.restore();
          if(G.night) {
            glow(x+d*2,y,19,'255,147,33',0.36);
            for(let j=0;j<10;j++){
              ctx.fillStyle='rgba(255,174,60,'+(0.85-j*0.08)+')';
              ctx.fillRect(x+d*5+Math.sin(G.t*5+j*2)*2-3,y+j*2,7-j*0.5,1.1);
            }
          }
        }else if(Math.abs(site%48-24)<18 && row%9===0 && width>34 && h>0.29){
          polarTree(x-d*(25+h*8),y,0.61+h*0.41);
          if(width>66) polarTree(x-d*48,y+9,0.64);
        }
      }
    }
    ctx.restore();
  }

  function polarSnow(){
    if(!G.night)return;
    ctx.save();ctx.fillStyle='#ddfaffaa';
    for(let j=0;j<54;j++){
      const s=0.5+hash(j)*1.15;
      ctx.fillRect(hash(j+91)*W+Math.sin(G.t+j)*6,(hash(j+40)*H+P.wy*0.34+G.t*23*s)%H,s,s);
    }
    ctx.restore();
  }

  function polarIsland(a,b) {
    const n=G.night;
    islandPath(a,b,0);
    ctx.strokeStyle=n?'#57b0ea':'#a6fcff';ctx.lineWidth=3;ctx.stroke();
    ctx.fillStyle=n?'#165096':'#039bc9';ctx.fill();ctx.clip();
    for(let j=a;j<=b;j++){
      const y=vr.y[j], h=hash(vr.gA+j);
      for(const d of [-1,1]){
        const x=d===1?vr.IL[j]:vr.IR[j];
        polarShape(n?'#3982cc':'#6bf4ff',[x,y,x+d*14,y-13*h,x+d*11,y+9]);
      }
    }
    islandPath(a,b,7);ctx.fillStyle=n?'#77bcff':'#d1f1ff';ctx.fill();
    islandPath(a,b,10);ctx.fillStyle=n?'#245da6':'#f8fcff';ctx.fill();
    for(let j=a;j<=b;j++){
      const k=vr.gA+j;
      if(vr.IR[j]-vr.IL[j]>39 && k%10===0)polarTree((vr.IL[j]+vr.IR[j])/2,vr.y[j],0.78);
    }
  }
