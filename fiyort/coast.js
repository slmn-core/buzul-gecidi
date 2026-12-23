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

  let fjordSea;
  function fjordWater(){
    if(!fjordSea){
      fjordSea=document.createElement('canvas');
      fjordSea.width=512;fjordSea.height=512;
      const c=fjordSea.getContext('2d'), im=c.createImageData(512,512);
      for(let y=0;y<512;y++)for(let x=0;x<512;x++){
        const i=(y*512+x)*4;
        const yy=256-Math.abs(256-y);
        const p=fjordNoise(x/48,yy/96);
        const u=x+9*p, v=yy+6*p;
        const a=5*p+3*fjordNoise(u/11,v/30)+2*fjordNoise(u/4,v/9)+1.8*fjordNoise(u/5,v);
        im.data[i]=11+a;im.data[i+1]=54+2*a;im.data[i+2]=73+2*a;im.data[i+3]=255;
      }
      c.putImageData(im,0,0);
    }
    const off=P.wy*0.72+G.t*3;
    for(let j=Math.floor((off-H-48)/512);j<=Math.floor(off/512);j++){
      ctx.drawImage(fjordSea,-20,off-j*512-32,400,512.5);
    }
    const haze=ctx.createLinearGradient(0,0,0,H);
    haze.addColorStop(0,G.night?'#071b35b0':'#aed8dc2e');
    haze.addColorStop(1,G.night?'#02102bbb':'#001b3355');
    ctx.fillStyle=haze;ctx.fillRect(-12,-12,W+24,H+24);
    ctx.save();
    if(G.night){
      ctx.globalCompositeOperation='lighter';
      for(let k=0;k<3;k++){
        ctx.save();ctx.translate(64+120*k,((k*320+off)%960)-160);
        ctx.rotate(-0.4+Math.sin(G.t*0.25+k)*0.1);ctx.scale(0.32,1);
        glow(0,0,145,'24,150,143',0.28);glow(20,40,92,'56,89,165',0.16);
        ctx.restore();
      }
    }
    for(let j=0;j<95;j++){
      const x=hash(j+53)*W,y=(hash(j+9)*H+off*1.3)%H;
      ctx.fillStyle='rgba(178,227,233,'+(0.05+0.045*Math.sin(j*2.7+G.t*2))+')';
      ctx.fillRect(x,y,1+hash(j)*5,0.6);
    }
    ctx.restore();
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
        let d=Math.max(left-x,x-right);
        if(a||b)d=Math.max(d,Math.min(x-il,ir-x,tip));
        if(d < -26)continue;
        const k=4*(j*w+i);
        const broad=fjordNoise(x/34,y/48), rough=fjordNoise(x/8,y/11);
        const grain=fjordNoise(x*1.6,y*1.6);
        const fissure=fjordNoise(x/2+y/8,y/6);
        const z=d+rough*1.7+grain*0.7;
        let red,green,blue,alpha=255;
        if(z<0){
          const surf=Math.max(0,1+z/(14+8*broad+4*rough));
          const froth=Math.max(0,1-Math.abs(z+1.6+rough)*0.76)*Math.max(0,grain+0.52);
          red=34+froth*171;green=130+froth*96;blue=148+froth*83;
          alpha=(surf*(95+rough*30)+froth*124)*Math.min(1,tip/6);
        }else{
          const crest=z-10-6*broad-3*rough-1.5*fissure;
          const stone=broad+0.45*rough+0.15*fissure+0.1*grain;
          const slab=fjordNoise((x+y*0.36)/5,y/19);
          if(crest<0){
            const f=0.48*z+24*slab+22*fissure+7*grain+14*rough;
            const light=45*Math.exp(crest*0.32);
            red=53+f+light;green=112+f+light;blue=132+f+light;
          }else if(stone>0.52){
            const rock=65+29*rough+25*slab+16*fissure+12*grain;
            red=rock;green=rock+16;blue=rock+27;
          }else{
            const drift=201-21*broad+10*rough+3*fissure+3*grain;
            const lip=38*Math.exp(-crest/3);
            const shade=Math.max(0,stone-0.25)*94;
            red=drift+lip-shade;green=drift+15+lip-shade;blue=drift+25+lip-shade;
          }
        }
        data[k]=n?red*0.32:red; data[k+1]=n?green*0.46:green;
        data[k+2]=n?blue*0.63:blue; data[k+3]=alpha;
      }
    }
    c.putImageData(im,0,0);
    fjordTiles.set(key,tile);
    if(fjordTiles.size>20)fjordTiles.delete(fjordTiles.keys().next().value);
    return tile;
  }

  function fjordBanks(){
    const top=Math.ceil((P.wy+PSY+14)/fjordBand)*fjordBand;
    for(let y=top;sy(y)<H+14;y-=fjordBand){
      const yy=sy(y);
      ctx.drawImage(fjordTile(y/ROW),0,yy,W,fjordBand+0.35);
    }
  }

  function fjordLights(){
    ctx.save();
    for(let i=1;i<vr.n;i++){
      const row=vr.gA+i;
      if(row%23)continue;
      const left=row%46===0, d=left?1:-1;
      const x=(left?vr.L:vr.R)[i]-d*16,y=vr.y[i];
      if(x<6||x>W-6)continue;
      ctx.fillStyle='#0e2b464d';
      poly([x-3,y,x+3,y,x+13,y+7,x+11,y+8]);
      ctx.fillStyle='#304052';ctx.fillRect(x-3,y-2,6,3);
      ctx.fillStyle='#586977';ctx.fillRect(x-1.3,y-13,2.6,12);
      ctx.fillStyle='#c87337';ctx.fillRect(x-1.3,y-10,2.6,3);
      ctx.fillStyle='#182632';ctx.fillRect(x-2.4,y-14,4.8,3);
      const flash=0.67+0.33*Math.cos(G.t*2+row);
      glow(x,y-14,G.night?16:5,'255,158,65',flash);
      ctx.fillStyle='#ffe2a6';ctx.fillRect(x-1.4,y-15,2.8,2);
      if(G.night){
        glow(x+d*17,y,14,'255,158,65',flash*0.27);
        for(let j=0;j<10;j++){
          ctx.fillStyle='rgba(252,181,97,'+(0.5-j*0.045)*flash+')';
          ctx.fillRect(x+d*19+Math.sin(G.t*4+j)*2,y+j*1.7,3,0.65);
        }
      }
    }
    ctx.restore();
  }
  function fjordSnow(){
    ctx.save();ctx.fillStyle='#deefffa0';
    for(let i=0;i<42;i++){
      const f=hash(i+19);
      ctx.fillRect((hash(i)*W+Math.sin(G.t+i)*4+G.t*5)%W,(f*H+P.wy*0.62+G.t*17)%H,1,0.6+f);
    }
    ctx.restore();
  }
