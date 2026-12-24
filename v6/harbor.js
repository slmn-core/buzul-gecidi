  const harborAtlas = new Image();
  harborAtlas.src = 'harbor.webp';
  let harborWaiting = false, patrol;
  function harborStart() {
    const whirl = ents.find(e => e.type === 'whirl');
    if (!whirl) return;
    P.wy = G.checkpoint = whirl.wy - 163;
    G.banner.t = 10;
    const at = y => P.wy + PSY - y;
    const coast = y => terrain(at(y), {});
    const sample = (type,y,x) => {
      const [hw,hh] = SIZE[type];
      const e = {type,x,wy:at(y),hw,hh,hp:type==='turret'?2:1,vol:1,hard:1,rate:2.3,cd:1.8,ang:0,ph:0,flash:0,vx:0,sub:0};
      ents.push(e);
      return e;
    };
    for(let i=ents.length-1;i>=0;i--) if(ents[i]!==whirl && sy(ents[i].wy)>-40) ents.splice(i,1);
    for(let i=coinsL.length-1;i>=0;i--) if(sy(coinsL[i].wy)>-25) coinsL.splice(i,1);
    const s=sec(3);
    s.vents=s.vents.filter(v=>sy(v.y)<-40);
    s.vents.push({x:coast(225).R-39,y:at(225),hw:18,hl:34});
    const lane=coast(106);
    patrol=sample('boat',106,(lane.L+lane.R)/2);
    Object.assign(patrol,{vx:38,minX:lane.L+30,maxX:lane.R-30});
    sample('turret',192,coast(192).L+4);
    sample('mine',410,coast(410).R-35);
    sample('mine',145,lane.R-35);
    for (let i=-1;i<=1;i++) coinsL.push({x:whirl.x-81+Math.abs(i)*5,wy:whirl.wy+i*24,v:1,ph:i+2});
    harborWaiting=true;
    function release(){
      harborWaiting=false;
      window.removeEventListener('pointerdown',release,true);
      window.removeEventListener('keydown',release,true);
    }
    window.addEventListener('pointerdown',release,true);
    window.addEventListener('keydown',release,true);
  }
  function harborIdle(dt){
    patrol.x+=patrol.vx*dt;
    if(patrol.x>patrol.maxX || patrol.x<patrol.minX) patrol.vx*=-1;
  }
  function harborHint(){
    ctx.save();
    ctx.fillStyle='rgba(1,17,32,.87)';
    ctx.beginPath();ctx.roundRect(100,441,160,29,14);ctx.fill();
    ctx.strokeStyle='#74d5ec99';ctx.lineWidth=1;ctx.stroke();
    text('V6  ·  UÇMAK İÇİN DOKUN',180,460,13,'#e3f9ff','center',700);
    ctx.restore();
  }
  function harborReflection(x,y,w,h,rgb){
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(let j=0;j<10;j++){
      const f=j/10;
      ctx.fillStyle='rgba('+rgb+','+((1-f)*(.14+.4*G.night))+')';
      const l=w*(.2+.8*hash(j+8));
      ctx.fillRect(x-l/2+Math.sin(j*5+G.t*4)*w*.25,y+f*h,l,.8);
    }
    ctx.restore();
  }
  function drawDock(v){
    const x=v.x,y=sy(v.y)+Math.sin(G.t*2+v.x)*.8;
    ctx.save();ctx.translate(x,y);
    glow(0,3,41,'0,12,24',.84);
    for(const a of [-17,17])harborReflection(a,14,10,25,'255,164,37');
    ctx.drawImage(harborAtlas,327,374,284,225,-29,-24,58,46);
    for(const [a,b] of [[-17,-17],[23,-5],[9,-10]]){
      glow(a,b,10,'255,157,35',.14+.55*G.night);
    }
    for(let j=0;j<6;j++){
      const f=(G.t*.54+j/6)%1;
      glow(5+f*12+Math.sin(f*8)*1.5,-22-f*24,3+f*7,'201,231,251',.45*(1-f));
    }
    ctx.restore();
  }
  function drawHarbor(e,x,y){
    if(!harborAtlas.naturalWidth || !['mine','boat','turret'].includes(e.type))return false;
    const t=G.t, night=G.night;
    ctx.save();ctx.translate(x,y);
    if(e.type==='boat'){
      ctx.scale(e.vx<0?-1:1,1);
      ctx.translate(0,Math.sin(t*3+e.ph)*.75);
      for(const side of [-1,1]){
        for(let j=0;j<26;j++){
          const f=(j/26+t*.83)%1;
          const u=12-f*54,v=side*(4+f*6+hash(j)*3);
          ctx.fillStyle='rgba(165,231,255,'+(.65*(1-f))+')';
          ctx.fillRect(u,v,1+hash(j+42)*4,1);
        }
      }
      harborReflection(4,7,8,13,'255,178,77');
      ctx.drawImage(harborAtlas,20,67,297,161,-21,-16,42,23);
      glow(3,-2,8,'255,171,32',.22+.46*night);
    }else if(e.type==='mine'){
      const pulse=.5+.5*Math.sin(t*5+e.ph);
      ctx.translate(0,Math.sin(t*2+e.ph)*1.1);
      ctx.strokeStyle='#81dfff66';ctx.lineWidth=.75;ctx.beginPath();ctx.ellipse(0,5,13+pulse,4,0,0,7);ctx.stroke();
      harborReflection(0,8,6,10,'225,33,15');
      ctx.drawImage(harborAtlas,368,90,199,159,-12,-10,24,19);
      glow(0,-5,6+5*pulse,'255,33,9',(.3+.68*pulse)*(.6+.4*night));
    }else{
      const dir=x<W/2?1:-1;
      ctx.scale(dir,1);
      ctx.drawImage(harborAtlas,67,323,185,280,-18,-40,36,54);
      ctx.translate(9,-24);
      ctx.rotate(e.aiming?Math.atan2(-Math.sin(e.ang),dir*Math.cos(e.ang)):.35+.5*Math.sin(t*1.3));
      const beam=ctx.createLinearGradient(0,0,99,0);
      beam.addColorStop(0,e.aimLocked?'#ff785bbf':'#ffdf95bb');beam.addColorStop(1,'#ffdfa000');
      ctx.globalAlpha=.23+.77*night;
      ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(0,-1);ctx.lineTo(99,-18);ctx.lineTo(99,18);ctx.lineTo(0,1);ctx.fill();
      glow(0,0,12,'255,196,66',.94);
      if(e.muzzleT>0)glow(0,0,18,'255,120,35',.92);
    }
    ctx.restore();
    if(e.flash>0)glow(x,y,21,'255,205,126',.72);
    return true;
  }
