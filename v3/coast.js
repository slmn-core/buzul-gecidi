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
        im.data[i]=7+a;im.data[i+1]=57+1.6*a;im.data[i+2]=93+1.7*a;im.data[i+3]=255;
      }
      c.putImageData(im,0,0);
    }
    const off=P.wy*0.72+G.t*3;
    for(let j=Math.floor((off-H-48)/512);j<=Math.ceil(off/512);j++){
      ctx.drawImage(fjordSea,-20,off-j*512-32,400,512.5);
    }
    const haze=ctx.createLinearGradient(0,0,0,H);
    haze.addColorStop(0,G.night?'#071b35b0':'#7bcbe424');
    haze.addColorStop(1,G.night?'#02102bbb':'#001b3355');
    ctx.fillStyle=haze;ctx.fillRect(-12,-12,W+24,H+24);
    ctx.save();
    if(G.night){
      ctx.globalCompositeOperation='lighter';
      for(let k=0;k<3;k++){
        ctx.save();ctx.translate(64+120*k,((k*320+off)%960)-160);
        ctx.rotate(-0.4+Math.sin(G.t*0.25+k)*0.1);ctx.scale(0.32,1);
        glow(0,0,145,'24,150,143',0.43);glow(20,40,92,'56,89,165',0.16);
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
        const bank=Math.max(left-x,x-right);
        let d=bank;
        if(a||b)d=Math.max(d,Math.min(x-il,ir-x,tip));
        if(d < -26)continue;
        const k=4*(j*w+i);
        const broad=fjordNoise(x/34,y/48), rough=fjordNoise(x/8,y/11);
        const grain=fjordNoise(x*1.6,y*1.6);
        const fissure=fjordNoise(x/2+y/8,y/6);
        // Su çizgisi sabit kalır. Kar ve sığ su aynı yerde daralır.
        const narrow=Math.max(0, Math.min(1, 0.46+1.6*fjordNoise(x/98+19,y/67)));
        const width=1-0.68*narrow*narrow*(3-2*narrow);
        const z=d+rough*1.4+grain*0.28;
        let red,green,blue,alpha=255;
        if(z<0){
          const surf=Math.max(0,1+z/((20+7*broad+4*rough)*width));
          const froth=Math.max(0,1-Math.abs(z+1.6+rough)*0.76)*Math.max(0,grain*0.6+0.69);
          red=12+froth*195;green=174+froth*80;blue=191+froth*64;
          alpha=(surf*(120+rough*24)+froth*124)*(d>bank?Math.min(1,tip/6):1);
        }else{
          const crest=z-(14+5*broad+2.5*rough+fissure)*width;
          const stone=broad+0.41*rough+0.13*fissure+0.04*grain;
          const slab=fjordNoise((x+y*0.36)/6,y/21);
          if(crest<0){
            // Üç büyük ton düzlemi, aralarında ince buz damarları.
            const cut=fjordNoise(x/13-y/18,y/9)+0.35*slab;
            const plane=cut>0.25?29:cut< -0.31?-24:0;
            const face=plane+19*slab+7*fissure+3*grain;
            const shine=63*Math.exp(crest*0.28);
            const shade=z<1.1||crest> -0.85?0.56:1;
            red=(30+face+shine)*shade;
            green=(141+face+shine)*shade;
            blue=(188+face*0.72+shine)*shade;
          }else if(stone>0.64 && crest>4){
            const rock=83+16*slab+7*fissure+3*grain+(rough>0?17:-10);
            red=rock;green=rock+21;blue=rock+41;
          }else{
            const drift=214-15*broad+7*rough+2*fissure+2*grain;
            const lip=crest<2?38:crest<5?-24:0;
            const shade=Math.max(0,stone-0.25)*65;
            red=drift+lip-shade;green=drift+18+lip*0.7-shade;blue=drift+32+lip*0.35-shade;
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
    ctx.save();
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
      ctx.fillStyle='#d65626';poly([-4,-6,-3.5,-10,3.5,-10,4,-6]);
      ctx.fillStyle='#17304966';poly([1,-14,3,-14,5,0,1,0]);
      ctx.fillStyle='#23394b';ctx.fillRect(-6,-16,12,2);ctx.fillRect(-3.8,-22,7.6,7);
      ctx.fillStyle='#c85329';poly([-5,-22,0,-26,5,-22]);
      ctx.fillStyle='#ffdf91';ctx.fillRect(-2.5,-20.5,5,3.5);
      const flash=0.63+0.37*Math.cos(G.t*2+row);
      glow(0,-19,G.night?19:7,'255,162,58',flash);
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
    ctx.save();ctx.fillStyle='#deefffa0';
    for(let i=0;i<42;i++){
      const f=hash(i+19);
      ctx.fillRect((hash(i)*W+Math.sin(G.t+i)*4+G.t*5)%W,(f*H+P.wy*0.62+G.t*17)%H,1,0.6+f);
    }
    ctx.restore();
  }
