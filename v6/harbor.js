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
    s.vents.push({x:coast(225).R-39,y:at(225),hw:11,hl:36});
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
  function drawHarbor(e,x,y){
    if(!harborAtlas.naturalWidth || !['mine','boat'].includes(e.type))return false;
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
    }
    ctx.restore();
    if(e.flash>0)glow(x,y,21,'255,205,126',.72);
    return true;
  }
