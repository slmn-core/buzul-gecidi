  // Sabit tohumlu, kesintisiz yüzey dokusu. Harita kayarken yalnızca yeni
  // kıyı şeritleri hesaplanır. Geçit sınırı oyunun kendi satırından gelir.
  const fjordGrid = Float32Array.from({length:65536}, (_,i) => hash(i)*2-1);
  function fjordNoise(x,y) {
    const i=Math.floor(x), j=Math.floor(y);
    let a=x-i,b=y-j;
    a*=a*(3-2*a); b*=b*(3-2*b);
    const k=(i&255)+((j&255)<<8), l=((i+1)&255)+((j&255)<<8), g=fjordGrid;
    return (g[k]*(1-a)+g[l]*a)*(1-b)+(g[(k+256)&65535]*(1-a)+g[(l+256)&65535]*a)*b;
  }

  function fjordWater(){
    const water=ctx.createLinearGradient(0,0,0,H);
    water.addColorStop(0,G.night?'#0b2544':'#004d70');
    water.addColorStop(0.62,G.night?'#071d38':'#003c60');
    water.addColorStop(1,G.night?'#061a33':'#003451');
    ctx.fillStyle=water;
    ctx.fillRect(-15,-15,W+30,H+30);
    // Akıntılar kıyıların arasındaki eğriyi izler.
    ctx.save();
    ctx.lineCap='round';
    for(let j=0;j<13;j++){
      const lane=(j+0.5)/13, phase=hash(j+12)*6.28;
      ctx.beginPath();
      for(let i=0;i<vr.n;i++){
        const y=vr.y[i], z=(vr.gA+i)*ROW+G.t*12;
        const x=vr.L[i]+(vr.R[i]-vr.L[i])*(lane+0.048*Math.sin(z/68+phase)+0.018*Math.sin(z/27+phase));
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.strokeStyle=j%2?'#12a3b810':'#00294818';
      ctx.lineWidth=5+hash(j)*10;ctx.stroke();
      ctx.strokeStyle='#31d6e61a';ctx.lineWidth=0.85;ctx.stroke();
      if(j%3===1){
        ctx.lineDashOffset=vr.gA*ROW+G.t*22+j*56;
        ctx.setLineDash([2,5,1,7,5,131,1,2,2,192]);
        ctx.strokeStyle='#a4edff78';ctx.lineWidth=1.4;ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
    if(G.night){
      for(const x of [65,W-65]){
        ctx.save();
        ctx.translate(x,H/2+Math.sin(G.t*0.23+x)*145);
        ctx.scale(0.36,1);
        glow(0,0,210,'43,184,179',0.11);
        ctx.restore();
      }
    }
  }

  const fjordTiles=new Map();
  const fjordBand=64;
  function fjordTile(row) {
    const key=row+':'+G.night+':'+G.daily;
    if(fjordTiles.has(key))return fjordTiles.get(key);
    const tile=document.createElement('canvas');
    const scale=1.5, w=tile.width=W*scale,h=tile.height=fjordBand*scale;
    const c=tile.getContext('2d'), im=c.createImageData(w,h), data=im.data;
    const edge={}, next={}, n=G.night;
    for(let j=0;j<h;j++){
      const y=row*ROW-(j+0.5)/scale, r=Math.floor(y/ROW), t=y/ROW-r;
      rowAt(r,edge);rowAt(r+1,next);
      const left=edge.L+(next.L-edge.L)*t,right=edge.R+(next.R-edge.R)*t;
      const a=edge.IR>edge.IL,b=next.IR>next.IL;
      const mid=a?(edge.IL+edge.IR)/2:(next.IL+next.IR)/2;
      const il=(a?edge.IL:mid)*(1-t)+(b?next.IL:mid)*t;
      const ir=(a?edge.IR:mid)*(1-t)+(b?next.IR:mid)*t;
      const tip=a===b?Infinity:(a?1-t:t)*ROW;
      for(let i=0;i<w;i++){
        const x=(i+0.5)/scale;
        const bank=Math.max(left-x,x-right);
        let d=bank;
        if(a||b)d=Math.max(d,Math.min(x-il,ir-x,tip));
        if(d < -26)continue;
        const k=4*(j*w+i);
        const broad=fjordNoise(x/34,y/48);
        const narrow=Math.max(0,Math.min(1,0.5+1.4*fjordNoise(x/98+19,y/67)));
        const width=1-0.61*narrow*narrow*(3-2*narrow);
        let red,green,blue,alpha=255;
        if(d<0){
          const surf=Math.max(0,1+d/((21+5*broad)*width));
          red=0;green=196;blue=208;
          alpha=surf*surf*150*(d>bank?Math.min(1,tip/6):1);
        }else{
          const depth=(19+6*broad+3*fjordNoise(x/18,y/25))*width;
          const crest=d-depth;
          if(crest<0){
            const u=d/depth;
            const cut=fjordNoise((y+d*0.32)/16,x/42);
            const plane=Math.floor(3*cut+0.65*u)*10;
            const light=plane+16*broad+24*Math.exp(crest*0.32);
            const foam=width*Math.exp(-d*1.3)*78;
            red=7+62*u+light+foam*0.35;
            green=105+61*u+light+foam;
            blue=143+74*u+light+foam;
          }else{
            const swell=fjordNoise(x/19,y/17);
            const shadow=22*Math.exp(-crest/6)+16*broad+8*swell;
            const lip=29*Math.exp(-crest*0.85);
            red=215-shadow+lip;green=232-shadow*0.68+lip;blue=249-shadow*0.31+lip;
          }
        }
        data[k]=n?red*0.34:red; data[k+1]=n?green*0.57:green;
        data[k+2]=n?blue*0.79:blue; data[k+3]=alpha;
      }
    }
    c.putImageData(im,0,0);
    fjordTiles.set(key,tile);
    if(fjordTiles.size>20)fjordTiles.delete(fjordTiles.keys().next().value);
    return tile;
  }

  function fjordBanks(){
    const transform=ctx.getTransform();
    const snap=y=>(Math.round(y*transform.d+transform.f)-transform.f)/transform.d;
    const top=Math.ceil((P.wy+PSY+14)/fjordBand)*fjordBand;
    for(let y=top;sy(y)<H+14;y-=fjordBand){
      const yy=snap(sy(y));
      ctx.drawImage(fjordTile(y/ROW),0,yy,W,snap(sy(y)+fjordBand)-yy);
    }
  }

  function snowFir(x,y,size,seed,side){
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);
    const fallen=hash(seed+56)<0.22;
    const tilt=fallen ? -side*(1.22+hash(seed+7)*0.58) : (hash(seed+18)-0.5)*0.58;
    if(fallen){
      ctx.fillStyle='#24476848';ctx.beginPath();ctx.ellipse(-side*13,2,16,4,tilt+Math.PI/2,0,7);ctx.fill();
      ctx.rotate(tilt);ctx.scale(0.73,1);
      ctx.fillStyle='#513d33';ctx.fillRect(-2,-16,4,19);
      ctx.fillStyle='#ce9662';ctx.fillRect(-1.6,1,3.2,2);
      ctx.translate(0,-9);ctx.scale(1,0.73);
    }else{
      ctx.fillStyle='#193b6838';ctx.beginPath();ctx.ellipse(5,1,13,3,0.24,0,7);ctx.fill();
      ctx.rotate(tilt);ctx.scale(0.76+hash(seed+8)*0.43,1);
      ctx.fillStyle='#384452';ctx.fillRect(-1.4,-7,2.8,9);
    }
    for(let j=0;j<4;j++){
      const w=10+hash(seed+j)*2-j*2,b=-2-j*5.7;
      for(let k=0;k<3;k++){
        ctx.save();
        ctx.translate(0,b-k*1.95);ctx.scale(w*(1-k*0.09),1);
        ctx.fillStyle=G.night?['#0f3049','#366589','#86c7e8'][k]:['#104455','#699abf','#effaff'][k];
        ctx.beginPath();ctx.moveTo(0,-13);
        ctx.quadraticCurveTo(0.36,-6,0.96,-2);
        ctx.quadraticCurveTo(1.24,2,0.43,-0.35);
        ctx.quadraticCurveTo(0.06,4,-0.36,-0.4);
        ctx.quadraticCurveTo(-1.26,2,-0.95,-2);
        ctx.quadraticCurveTo(-0.3,-8,0,-13);ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle='#09355335';poly([0,b-15,w,b-3,2,b-4,0,b]);
    }
    ctx.restore();
  }

  function fjordTrees(){
    for(let i=vr.n-1;i>=0;i--){
      const row=vr.gA+i, zone=Math.floor(row/13);
      for(const side of [-1,1]){
        const seed=zone*41+side*19.7;
        if(row!==zone*13+Math.floor(hash(seed)*8)||hash(seed+13)<0.31)continue;
        const bank=(side>0?vr.L:vr.R)[i];
        const count=2+Math.floor(hash(seed+3)*3);
        for(let j=0;j<count;j++){
          const id=seed+j*101;
          const x=bank-side*(32+hash(id+6)*7+(j%3)*13);
          if(x<0||x>W)continue;
          snowFir(x,vr.y[i]+j*6-10,0.64+hash(id+14)*0.46,id,side);
        }
      }
    }
  }
  function fjordSnow(){
    ctx.save();ctx.fillStyle='#deefff52';
    for(let i=0;i<14;i++){
      const f=hash(i+19);
      ctx.fillRect((hash(i)*W+Math.sin(G.t+i)*4+G.t*5)%W,(f*H+P.wy*0.62+G.t*17)%H,1,0.6+f);
    }
    ctx.restore();
  }
