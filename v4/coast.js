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
    water.addColorStop(0,G.night?'#0b2544':'#114664');
    water.addColorStop(0.62,G.night?'#071d38':'#093957');
    water.addColorStop(1,G.night?'#061a33':'#08324f');
    ctx.fillStyle=water;
    ctx.fillRect(-15,-15,W+30,H+30);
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
        // V3 ile aynı kıyı genişliği geçişi, daha az yüzey ayrıntısı.
        const narrow=Math.max(0,Math.min(1,0.46+1.6*fjordNoise(x/98+19,y/67)));
        const width=1-0.68*narrow*narrow*(3-2*narrow);
        let red,green,blue,alpha=255;
        if(d<0){
          const surf=Math.max(0,1+d/((18+5*broad)*width));
          red=28; green=160; blue=187;
          alpha=surf*surf*120*(d>bank?Math.min(1,tip/6):1);
        }else{
          const crest=d-(14+5*broad+2*fjordNoise(x/22,y/27))*width;
          if(crest<0){
            // Büyük buz düzlemleri, su hattında koyu bir kenar.
            const cut=fjordNoise(x/24-y/32,y/24);
            const plane=cut>0.22?16:cut< -0.32?-17:0;
            const light=plane+44*Math.exp(crest*0.26);
            const shade=n?1+0.42*Math.max(0,1-d/2):0.65+0.35*Math.min(1,d/1.7);
            red=(43+light)*shade;
            green=(137+light)*shade;
            blue=(180+light*0.8)*shade;
          }else{
            // Kar dokusunun ana genliği 15'ten 6'ya iner.
            const drift=194-6*broad+2.8*fjordNoise(x/24,y/36);
            const lip=26*Math.exp(-crest*0.62)-11*Math.exp(-Math.abs(crest-5)*0.32);
            red=drift+lip;green=drift+19+lip*0.8;blue=drift+33+lip*0.55;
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
      const w=8+hash(seed+j)*2-j*1.55,b=-2-j*5;
      ctx.fillStyle=G.night?'#102c4c':'#214956';
      poly([0,b-13,w,b-1,3,b,0,b+2,-4,b-1,-w,b]);
      ctx.fillStyle=G.night?'#6096c3':'#9bc3d9';
      poly([0,b-13,w,b-3,w*0.4,b-4,0,b-1,-w*0.4,b-4,-w,b-2]);
      ctx.fillStyle=G.night?'#a4d4f9':'#f8fdff';
      poly([0,b-13,w*0.42,b-6,-1,b-4,-w,b-2]);
    }
    ctx.restore();
  }

  function fjordLights(){
    ctx.save();ctx.globalAlpha=G.night?0.78:0.62;
    for(let i=1;i<vr.n;i++){
      const row=vr.gA+i, y=vr.y[i], left=row%46===0, d=left?1:-1;
      if(row%23){
        // Kaydırma sırasında ağaçlar aynı dünya koordinatlarında kalır.
        const zone=Math.floor(row/9);
        if(row===zone*9+Math.floor(hash(zone+0.71)*6)){
          for(const side of [-1,1]){
            const seed=zone*41+side*19.7;
            if(hash(seed)<0.51)continue;
            const beacon=Math.round(row/23);
            if(Math.abs(row-23*beacon)<5 && side===(beacon%2===0?1:-1))continue;
            const bank=(side>0?vr.L:vr.R)[i];
            const count=1+Math.floor(hash(seed+3)*3);
            for(let j=0;j<count;j++){
              const id=seed+j*101;
              const x=bank-side*(29+hash(id+6)*8+j*13);
              if(x<5||x>W-5)continue;
              snowFir(x,y+hash(id+10)*20-10,0.58+hash(id+14)*0.47,id,side);
            }
          }
        }
        continue;
      }
      const x=(left?vr.L:vr.R)[i]-d*27;
      if(x<7||x>W-7)continue;
      ctx.save();ctx.translate(x,y);
      ctx.fillStyle='#12365850';poly([-6,1,6,1,20,9,11,10]);
      ctx.fillStyle='#1d354b';poly([-7,2,-4,-15,4,-15,7,2]);
      ctx.fillStyle=G.night?'#6a88a5':'#f0eadb';poly([-5,0,-3,-14,3,-14,5,0]);
      ctx.fillStyle='#995a49';poly([-4,-6,-3.5,-10,3.5,-10,4,-6]);
      ctx.fillStyle='#17304966';poly([1,-14,3,-14,5,0,1,0]);
      ctx.fillStyle='#23394b';ctx.fillRect(-6,-16,12,2);ctx.fillRect(-3.8,-22,7.6,7);
      ctx.fillStyle='#945944';poly([-5,-22,0,-26,5,-22]);
      ctx.fillStyle='#ffdf91';ctx.fillRect(-2.5,-20.5,5,3.5);
      const flash=0.52+0.16*Math.cos(G.t*2+row);
      glow(0,-19,G.night?14:4,'255,162,58',flash);
      ctx.restore();
      if(G.night){
        glow(x+d*27,y,14,'255,158,65',flash*0.27);
        for(let j=0;j<10;j++){
          ctx.fillStyle='rgba(252,181,97,'+(0.5-j*0.045)*flash+')';
          ctx.fillRect(x+d*29+Math.sin(G.t*4+j)*2,y+j*1.7,3,0.65);
        }
      }
    }
    ctx.restore();
  }
  function fjordSnow(){
    ctx.save();ctx.fillStyle='#deefff52';
    for(let i=0;i<14;i++){
      const f=hash(i+19);
      ctx.fillRect((hash(i)*W+Math.sin(G.t+i)*4+G.t*5)%W,(f*H+P.wy*0.62+G.t*17)%H,1,0.6+f);
    }
    ctx.restore();
  }
