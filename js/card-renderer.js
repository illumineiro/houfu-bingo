/* Common card data, canvas rendering,. */
const CARD_W=900, CARD_H=1080;
const GRID={x:(CARD_W-795)/2,y:232,w:795,gap:15};
const TITLE={x:(CARD_W-800)/2,y:54,w:800,h:164};
const PRESETS={
  newyear:{name:"お正月",bg:"#A52138",bg2:"#791327",cell:"#FFFFFF",ink:"#FFE5AD",cellInk:"#771B2D",line:"#E9BD71",done:"#FFE9AB",done2:"#E8B95D",mark:"#AB7733",accent:"#FFE0A0",ornament:"#D9AB60",motif:"plum",motifCenter:"#86182D",dark:true}
};
function center(n){return (n*n-1)/2}
function cellsize(n){return (GRID.w-GRID.gap*(n-1))/n}
// A space marks a user-selected line break in goal cells.
function goalRules(n){return n===3?{max:40,manualLines:5}:{max:24,manualLines:4}}
function goalDisplay(text){return String(text).trim().replace(/[ 　	]+/g,"\n")}
function goalError(text,n){
  const value=String(text).trim(),rules=goalRules(n);
  if(!value)return "テキストを入力してください。";
  if(value.length>rules.max)return rules.max+"文字以内で入力してください（スペースを含む）。";
  if(goalDisplay(value).split("\n").length>rules.manualLines)return "スペースによる改行は最大"+(rules.manualLines-1)+"箇所です。";
  return "";
}
function shuffleSlots(state){
  const slots=shuffle(Array.from({length:state.n**2},(_,i)=>i).filter(i=>i!==center(state.n)));
  if(state.items.length>=2&&state.items.every((x,i)=>x.slot===slots[i]))[slots[0],slots[1]]=[slots[1],slots[0]];
  return slots;
}
// December is the preparation period for next year's resolution cards.
// Store the chosen year at creation, rather than recomputing it on every draw.
function defaultYearForDate(date=new Date()){return date.getFullYear()+(date.getMonth()===11?1:0)}
function titleForYear(year){return year+"年抱負　BINGO"}
function defaultTitleForDate(date=new Date()){return titleForYear(defaultYearForDate(date))}
const DEFAULT_TITLE=defaultTitleForDate();
function isResolutionYear(year){return Number.isInteger(year)&&year>=1000&&year<=9999}
function yearFromState(raw,date=new Date()){
  if(isResolutionYear(raw?.resolutionYear))return raw.resolutionYear;
  // V15 and earlier stored the displayed title, but not a separate year.
  const old=typeof raw?.title==="string"?raw.title.normalize("NFKC").trim():"";
  const match=old.match(/^(\d{4})年\s*(?:の\s*)?抱負\s*BINGO$/i);
  if(match&&isResolutionYear(Number(match[1])))return Number(match[1]);
  return defaultYearForDate(date);
}
function fixedTitle(state){return titleForYear(yearFromState(state))}
function effectiveTitle(title){return String(title??"").trim()||DEFAULT_TITLE}
const CROP_MAX_ZOOM=5, IMAGE_DATA_LIMIT=1900000;
const clampCrop=(v,min,max)=>Math.max(min,Math.min(max,v));
function normalizeImageCrop(raw){
  if(!raw||![raw.zoom,raw.x,raw.y].every(Number.isFinite))return null;
  return {zoom:clampCrop(raw.zoom,1,CROP_MAX_ZOOM),x:clampCrop(raw.x,0,1),y:clampCrop(raw.y,0,1)};
}
// x and y are fractions of the available pan distance; the crop is always square.
function cropRect(w,h,crop){
  const {zoom,x,y}=normalizeImageCrop(crop)||{zoom:1,x:.5,y:.5};
  const side=Math.min(w,h)/zoom;
  return {x:(w-side)*x,y:(h-side)*y,side};
}
function validImageData(url){return typeof url==="string"&&url.length<IMAGE_DATA_LIMIT&&/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(url)}
function emptyState(date=new Date()){const resolutionYear=defaultYearForDate(date);return {version:1,n:5,resolutionYear,title:titleForYear(resolutionYear),preset:"newyear",items:[],image:"",imageCrop:null,updatedAt:0}}
function validState(raw,date=new Date()){
  if(!raw||typeof raw!=="object"||![3,5].includes(raw.n)||!Array.isArray(raw.items))throw Error("対応していないデータです。");
  const n=raw.n,used=new Set();
  let items=raw.items.map(x=>{
    if(!x||!Number.isInteger(x.slot)||x.slot<0||x.slot>=n*n||x.slot===center(n)||used.has(x.slot)||typeof x.text!=="string"||!x.text.trim())throw Error("マスのデータが不正です。");
    used.add(x.slot);return {slot:x.slot,text:x.text.trim().slice(0,180),done:!!x.done}
  });
  const image=validImageData(raw.image)?raw.image:"";
  const resolutionYear=yearFromState(raw,date);
  return {version:1,n,resolutionYear,title:titleForYear(resolutionYear),preset:Object.hasOwn(PRESETS,raw.preset)?raw.preset:"newyear",items,image,imageCrop:image?normalizeImageCrop(raw.imageCrop):null,updatedAt:Number.isFinite(raw.updatedAt)?raw.updatedAt:0};
}
function wins(state){
  const n=state.n,s=new Set([center(n),...state.items.filter(x=>x.done).map(x=>x.slot)]),lines=[];
  for(let i=0;i<n;i++){lines.push(Array.from({length:n},(_,j)=>i*n+j));lines.push(Array.from({length:n},(_,j)=>j*n+i))}
  lines.push(Array.from({length:n},(_,i)=>i*n+i),Array.from({length:n},(_,i)=>i*n+n-1-i));
  return lines.filter(line=>line.every(x=>s.has(x)));
}
function shuffle(arr){arr=[...arr];for(let i=arr.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr}
function available(state){return Array.from({length:state.n**2},(_,i)=>i).filter(i=>i!==center(state.n)&&!state.items.some(x=>x.slot===i))}
function rounded(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
// Both editions use Dela Gothic One for headings and Zen Maru Gothic
// for goal text and FREE. No network or font installation is needed.
const FONT='"Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic UI","Noto Sans JP","Noto Sans CJK JP","Hiragino Sans","Yu Gothic","Meiryo",sans-serif';
const LATIN_FONT=FONT;
const TITLE_FONT='"Dela Gothic One",'+FONT;
const CARD_FONTS_READY=typeof document!=="undefined"&&document.fonts?.load?
  Promise.all([document.fonts.load('500 28px "Zen Maru Gothic"','今年の抱負 BINGO FREE'),document.fonts.load('700 74px "Zen Maru Gothic"','今年の抱負 BINGO FREE'),document.fonts.load('400 74px "Dela Gothic One"',DEFAULT_TITLE)]).catch(()=>{}):Promise.resolve();
let wordSegmenter=null;
try{if(typeof Intl!=="undefined"&&typeof Intl.Segmenter==="function")wordSegmenter=new Intl.Segmenter("ja",{granularity:"word"})}catch{}
function greedyLines(ctx,text,width){
  const out=[];let line="";
  for(const ch of Array.from(text)){
    if(ch==="\n"){out.push(line);line="";continue}
    if(line&&ctx.measureText(line+ch).width>width){out.push(line);line=ch}else line+=ch;
  }
  out.push(line);return out
}
function splitLines(ctx,text,width){
  const out=[];
  for(const paragraph of text.split("\n")){
    const chars=Array.from(paragraph),n=chars.length;
    if(!n){out.push("");continue}
    if(ctx.measureText(paragraph).width<=width){out.push(paragraph);continue}
    // Find compact, reasonably balanced breaks. Avoid cutting a number/word
    // in the middle or starting a line with punctuation when there is a choice.
    const cost=Array(n+1).fill(Infinity),end=Array(n);cost[n]=0;
    const wordEnds=new Set();if(wordSegmenter){let count=0;for(const part of wordSegmenter.segment(paragraph)){count+=Array.from(part.segment).length;wordEnds.add(count)}}
    for(let i=n-1;i>=0;i--){
      let part="";
      for(let j=i;j<n;j++){
        part+=chars[j];const w=ctx.measureText(part).width;
        if(w>width&&j>i)break;
        const next=chars[j+1]||"",last=chars[j],internal=next&&/[A-Za-z0-9]/.test(last)&&/[A-Za-z0-9]/.test(next),badStart=next&&/[、。！？）」』】ぁぃぅぇぉっゃゅょァィゥェォッャュョー]/.test(next),badEnd=/[（「『【]/.test(last);
        const ragged=((width-Math.min(width,w))/width)**2;
        const insideWord=next&&wordEnds.size&&!wordEnds.has(j+1);
        const penalty=2+ragged+(internal?1.7:insideWord?0.8:0)+((badStart||badEnd)?0.9:0)+((j===i&&n>1)?0.65:0)+cost[j+1];
        if(penalty<cost[i]){cost[i]=penalty;end[i]=j+1}
      }
    }
    for(let i=0;i<n;){const j=end[i]||i+1;out.push(chars.slice(i,j).join(""));i=j}
  }
  return out;
}
function textBox(ctx,text,x,y,w,h,max,min,color,bold=true,preferManual=false){
  const weight=typeof bold==="number"?bold:bold?700:500;
  let size=max,lines,lh,truncated=false,fit=false;
  const segments=text.split("\n");
  // At a readable size, give the intended manual lines priority over
  // automatic wrapping; for short labels, prefer a single intact line.
  if(preferManual){
    const threshold=Math.max(min,Math.ceil(max*(segments.length>1?0.66:0.76)));
    for(;size>=threshold;size--){
      ctx.font=weight+" "+size+"px "+FONT;lh=size*1.23;
      if(segments.length*lh<=h&&segments.every(q=>ctx.measureText(q).width<=w)){lines=segments;fit=true;break}
    }
  }
  if(!fit){
    for(size=max;size>=min;size--){
      ctx.font=weight+" "+size+"px "+FONT;lh=size*1.23;lines=greedyLines(ctx,text,w);
      if(lines.length*lh<=h&&lines.every(q=>ctx.measureText(q).width<=w)){
        const balanced=splitLines(ctx,text,w);
        if(balanced.length*lh<=h&&balanced.every(q=>ctx.measureText(q).width<=w))lines=balanced;
        break
      }
    }
  }
  if(size<min){size=min;ctx.font=weight+" "+size+"px "+FONT;lh=size*1.23;lines=splitLines(ctx,text,w);const limit=Math.max(1,Math.floor(h/lh));if(lines.length>limit){truncated=true;lines=lines.slice(0,limit);let last=lines[limit-1];while(last&&ctx.measureText(last+"…").width>w)last=Array.from(last).slice(0,-1).join("");lines[limit-1]=last+"…"}}
  ctx.fillStyle=color;ctx.textAlign="center";ctx.textBaseline="middle";lines.forEach((l,i)=>ctx.fillText(l,x+w/2,y+h/2+(i-(lines.length-1)/2)*lh,w));
  return {size,lines,truncated};
}
let imageCache={url:"",img:null,promise:Promise.resolve(null)};
function loadCardImage(url){
  if(url===imageCache.url)return imageCache.promise;
  const entry={url,img:null,promise:null};imageCache=entry;
  entry.promise=url?new Promise(resolve=>{const img=new Image();img.onload=()=>{entry.img=img;resolve(img)};img.onerror=()=>resolve(null);img.src=url}):Promise.resolve(null);
  return entry.promise;
}
function sparkle(ctx,x,y,r,color,opacity=1){
  ctx.save();ctx.globalAlpha=opacity;ctx.fillStyle=color;ctx.beginPath();
  ctx.moveTo(x,y-r);ctx.quadraticCurveTo(x+r*.17,y-r*.17,x+r,y);
  ctx.quadraticCurveTo(x+r*.17,y+r*.17,x,y+r);ctx.quadraticCurveTo(x-r*.17,y+r*.17,x-r,y);
  ctx.quadraticCurveTo(x-r*.17,y-r*.17,x,y-r);ctx.closePath();ctx.fill();ctx.restore();
}
// Seasonal ornaments are vector paths contained in the title / outer margins;
// no image assets or network requests are needed.
function plum(ctx,x,y,r,color,centerColor,alpha=1){
  ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();
  for(let i=0;i<5;i++){
    const a=-Math.PI/2+i*Math.PI*2/5,cx=x+Math.cos(a)*r*.45,cy=y+Math.sin(a)*r*.45;
    ctx.moveTo(cx+r*.53,cy);ctx.arc(cx,cy,r*.53,0,Math.PI*2);
  }
  ctx.fill();
  ctx.fillStyle=centerColor;ctx.beginPath();ctx.arc(x,y,r*.18,0,Math.PI*2);ctx.fill();
  if(r>=10){
    ctx.strokeStyle=centerColor;ctx.lineWidth=Math.max(1,r*.055);ctx.lineCap="round";
    for(let i=0;i<5;i++){const a=-Math.PI/2+i*Math.PI*2/5;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r*.15,y+Math.sin(a)*r*.15);ctx.lineTo(x+Math.cos(a)*r*.40,y+Math.sin(a)*r*.40);ctx.stroke();}
  }
  ctx.restore();
}
function heart(ctx,x,y,r,color,alpha=1){
  ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();
  ctx.moveTo(x,y+r*.86);
  ctx.bezierCurveTo(x-r*.45,y+r*.47,x-r,y+r*.10,x-r,y-r*.38);
  ctx.bezierCurveTo(x-r,y-r*.91,x-r*.36,y-r*1.08,x,y-r*.43);
  ctx.bezierCurveTo(x+r*.36,y-r*1.08,x+r,y-r*.91,x+r,y-r*.38);
  ctx.bezierCurveTo(x+r,y+r*.10,x+r*.45,y+r*.47,x,y+r*.86);
  ctx.closePath();ctx.fill();ctx.restore();
}
function ribbon(ctx,x,y,r,color,strokeColor){
  ctx.save();ctx.translate(x,y);ctx.fillStyle=color;ctx.strokeStyle=strokeColor;ctx.lineWidth=Math.max(1,r*.09);
  for(const sign of [-1,1]){
    ctx.beginPath();ctx.moveTo(0,1);ctx.bezierCurveTo(sign*r*.45,-r*.85,sign*r*1.2,-r*.95,sign*r*1.12,-r*.07);
    ctx.bezierCurveTo(sign*r*1.13,r*.66,sign*r*.55,r*.40,0,1);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(sign*r*.16,r*.15);ctx.quadraticCurveTo(sign*r*.43,r*.58,sign*r*.70,r*1.04);ctx.lineTo(sign*r*.33,r*.82);
    ctx.lineTo(sign*r*.17,r*1.15);ctx.quadraticCurveTo(sign*r*.13,r*.68,0,r*.17);ctx.closePath();ctx.fill();ctx.stroke();
  }
  ctx.fillStyle=strokeColor;ctx.beginPath();ctx.ellipse(0,0,r*.26,r*.31,0,0,Math.PI*2);ctx.fill();ctx.restore();
}
function motif(ctx,x,y,r,p,small=false){
  if(p.motif==="plum")plum(ctx,x,y,r,small?p.ornament:p.accent,p.motifCenter||p.cell,small?.8:.91);
  else if(p.motif==="heart")heart(ctx,x,y,r,small?p.ornament:p.accent,small?.65:.82);
  else sparkle(ctx,x,y,r,small?p.ornament:p.accent,small?1:.95);
}
function drawSeasonalFrame(ctx,p){
  // Preserve the vertical layout while scaling decorations into the narrower side margins.
  const corners=[[37,36,1,1],[CARD_W-37,36,-1,1],[37,CARD_H-36,1,-1],[CARD_W-37,CARD_H-36,-1,-1]];
  if(p.motif==="plum"){
    for(const [x,y,dx,dy] of corners){
      plum(ctx,x,y,12,p.accent,p.motifCenter||p.cell,.96);
      plum(ctx,x+15*dx,y+8*dy,6,p.ornament,p.motifCenter||p.cell,.92);
      sparkle(ctx,x+25*dx,y-3*dy,3,p.accent,.9);
    }
  }else if(p.motif==="heart"){
    for(const [x,y,dx,dy] of corners){
      if(dy===1)ribbon(ctx,x,y,10,"#F0B6D0",p.accent);
      else heart(ctx,x,y,9,p.accent,.78);
      heart(ctx,x+16*dx,y+9*dy,4,p.ornament,.8);
    }
    for(const x of [35,CARD_W-35])for(const y of [280,480,680,880]){
      heart(ctx,x,y,5,p.ornament,.45);
      sparkle(ctx,x,y+23,3,p.ornament,.46);
    }
  }else for(const [x,y,dx,dy] of corners){
    sparkle(ctx,x,y,9,p.accent,.85);
    sparkle(ctx,x+17*dx,y+8*dy,4,p.ornament);
  }
}
function hairline(ctx,x1,y1,x2,y2,color,alpha=1){
  ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.lineCap="round";
  ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.restore();
}
function trackedLatin(ctx,text,x,y,size,gap,color){
  ctx.font='700 '+size+'px '+LATIN_FONT;ctx.textAlign="left";ctx.textBaseline="middle";
  ctx.fillStyle=color;const chars=Array.from(text),width=chars.reduce((a,c)=>a+ctx.measureText(c).width,0)+gap*Math.max(0,chars.length-1);
  let left=x-width/2;for(const c of chars){ctx.fillText(c,left,y);left+=ctx.measureText(c).width+gap}
}
// The first half/full-width space is the explicit title line break.
// A title stays at most two lines, with the same type size on each.
function titleLayout(ctx,title){
  const raw=effectiveTitle(title),parts=raw.split(/[ 　\t\r\n]+/).filter(Boolean);
  const fixed=parts.length>1?[parts[0],parts.slice(1).join(" ")]:null;
  function setFont(size){ctx.font="400 "+size+"px "+TITLE_FONT}
  function result(size,lines){
    setFont(size);const lineHeight=size*1.10;
    return {size,lines,widths:lines.map(l=>ctx.measureText(l).width),lineHeight,font:ctx.font};
  }
  if(fixed){
    // Start with a large type size, then shrink both lines by the same amount.
    for(let size=74;size>=9;size--){setFont(size);if(size*2.2<=TITLE.h&&fixed.every(q=>ctx.measureText(q).width<=TITLE.w))return result(size,fixed)}
    return result(9,fixed)
  }
  if(!raw)return result(74,[""]);
  // Short one-line titles can be even larger. Longer titles wrap to two lines.
  for(let size=92;size>=65;size--){setFont(size);if(ctx.measureText(raw).width<=TITLE.w)return result(size,[raw])}
  for(let size=74;size>=9;size--){
    setFont(size);const greedy=greedyLines(ctx,raw,TITLE.w);
    if(greedy.length<=2&&greedy.length*size*1.10<=TITLE.h){
      const balanced=splitLines(ctx,raw,TITLE.w);
      return result(size,balanced.length<=2?balanced:greedy)
    }
  }
  return result(9,[raw])
}
function drawHeading(ctx,state,p){
  const {size,lines,widths,lineHeight,font}=titleLayout(ctx,fixedTitle(state)),cx=TITLE.x+TITLE.w/2,cy=TITLE.y+TITLE.h/2;
  ctx.font=font;ctx.textAlign="center";ctx.textBaseline="middle";
  for(let i=0;i<lines.length;i++){
    ctx.fillStyle=i===0&&lines.length>1?p.ink:p.accent;
    const y=cy+(i-(lines.length-1)/2)*lineHeight;
    ctx.fillText(lines[i],cx,y,TITLE.w);
  }
  // Place decoration beside the bottom line, only when space is available.
  const index=lines.length-1,y=cy+index/2*lineHeight,w=widths[index];
  if(lines[index]){
    const left=cx-w/2-25,right=cx+w/2+25;
    if(left-TITLE.x>55){
      hairline(ctx,TITLE.x,y,left-16,y,p.ornament,.85);hairline(ctx,right+16,y,TITLE.x+TITLE.w,y,p.ornament,.85);
      motif(ctx,left,y,12,p);motif(ctx,right,y,12,p);
      motif(ctx,left-19,y-13,5,p,true);motif(ctx,right+19,y+13,5,p,true);
    }
  }
}
function goalTextLayout(n,s){const pad=n===3?14:9;return {x:pad,y:n===3?28:23,w:s-2*pad,h:s-(n===3?43:34),max:n===3?39:26,min:12}}
// Canvas equivalents of CSS gradients, alpha fills and inset shadows keep
// the live preview, OBS and PNG export pixel-consistent without image files.
function rgba(hex,alpha){
  const v=parseInt(hex.slice(1),16);
  return "rgba("+((v>>16)&255)+","+((v>>8)&255)+","+(v&255)+","+alpha+")";
}
function glow(ctx,x,y,r,color,alpha){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,rgba(color,alpha));g.addColorStop(1,rgba(color,0));
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function drawCardBackground(ctx,p){
  const base=ctx.createLinearGradient(80,0,CARD_W-80,CARD_H);
  base.addColorStop(0,p.bg);base.addColorStop(1,p.bg2);
  ctx.fillStyle=base;ctx.fillRect(0,0,CARD_W,CARD_H);
  if(p.motif==="plum"){
    // Tonal ichimatsu, aligned with the canvas instead of the individual cells.
    const size=60;
    ctx.save();ctx.fillStyle="rgba(255,209,150,.105)";
    for(let row=0;row*size<CARD_H;row++)for(let col=0;col*size<CARD_W;col++){
      if((row+col)%2===0)ctx.fillRect(col*size,row*size,size,size);
    }
    ctx.restore();
    return;
  }
  const [a,b,c]=p.glows;
  glow(ctx,140,90,570,a,p.dark?.52:.93);
  glow(ctx,860,420,500,b,p.dark?.68:.75);
  glow(ctx,30,900,510,c,p.dark?.51:.66);
  glow(ctx,660,1110,480,a,p.dark?.32:.65);
  // Soft bokeh is visible through the translucent cells and never uses random
  // values; the appearance stays stable across saves and animation frames.
  const spots=[[112,380,48],[320,545,63],[770,278,48],[660,720,78],[230,924,54],[820,965,49],[420,170,58],[102,747,24],[842,535,30]];
  for(const [x,y,r] of spots){
    const g=ctx.createRadialGradient(x-r*.18,y-r*.2,0,x,y,r);
    g.addColorStop(0,rgba("#FFFFFF",p.dark?.13:.35));
    g.addColorStop(.75,rgba("#FFFFFF",p.dark?.07:.19));
    g.addColorStop(1,rgba("#FFFFFF",0));
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
}
// Fill the real face of the FREE cell, clipping to its existing corner radius.
function drawFreeImage(ctx,image,crop,x,y,w,radius){
  const r=cropRect(image.width,image.height,crop);
  ctx.save();rounded(ctx,x,y,w,w,radius);ctx.clip();
  ctx.drawImage(image,r.x,r.y,r.side,r.side,x,y,w,w);ctx.restore();
}
function drawTraditionalCell(ctx,x,y,s,radius,p,done,mid,image=null,crop=null){
  rounded(ctx,x,y,s,s,radius);
  const fill=done?p.done:p.cell,fill2=done?p.done2:p.cell2;
  if(fill2){
    const g=ctx.createLinearGradient(x,y,x+s*.78,y+s);
    g.addColorStop(0,fill);g.addColorStop(1,fill2);ctx.fillStyle=g;
  }else ctx.fillStyle=fill;
  ctx.fill();
  if(image){drawFreeImage(ctx,image,crop,x,y,s,radius);rounded(ctx,x,y,s,s,radius)}
  ctx.strokeStyle=mid?p.accent:p.line;ctx.lineWidth=mid?2.6:1.8;ctx.stroke();
  ctx.save();ctx.globalAlpha=.6;ctx.strokeStyle=done?"#FFFFFF":"#F2DCC2";
  ctx.lineWidth=1.6;rounded(ctx,x+4,y+4,s-8,s-8,radius-4);ctx.stroke();ctx.restore();
}
function drawGlassCell(ctx,x,y,s,p,done,mid,image=null,crop=null){
  const dark=!!p.dark&&!!done,i=s*.020,w=s-2*i,r=w*.165,xx=x+i,yy=y+i;
  // Confine the entire bevel and shadow to this cell's animation region.
  ctx.save();ctx.beginPath();ctx.rect(x,y,s,s);ctx.clip();
  ctx.save();
  ctx.shadowColor=rgba(p.dark?"#141525":p.accent,p.dark?.47:.28);
  ctx.shadowBlur=s*.033;ctx.shadowOffsetY=s*.027;
  rounded(ctx,xx,yy,w,w,r);ctx.fillStyle=rgba(p.dark?"#1A2032":p.line,dark?.47:.17);ctx.fill();
  ctx.restore();
  ctx.save();rounded(ctx,xx,yy,w,w,r);ctx.clip();
  const g=ctx.createLinearGradient(xx,yy,xx+w*.65,yy+w);
  if(!done){
    // Every unachieved cell is white-based, even on the Night card.
    g.addColorStop(0,rgba("#FFFFFF",.97));
    g.addColorStop(.28,rgba("#FFFFFF",.91));
    g.addColorStop(.63,rgba("#FFFFFF",.90));
    g.addColorStop(1,rgba("#FFFFFF",.84));
  }else if(dark){
    g.addColorStop(0,rgba(p.mark,.28));
    g.addColorStop(.33,rgba(p.done,.68));
    g.addColorStop(.71,rgba(p.done,.78));
    g.addColorStop(1,rgba("#14192B",.52));
  }else{
    g.addColorStop(0,rgba(p.done,.83));
    g.addColorStop(.28,rgba(p.done,.88));
    g.addColorStop(.63,rgba(p.done,.77));
    g.addColorStop(1,rgba(p.mark,.24));
  }
  ctx.fillStyle=g;ctx.fillRect(xx,yy,w,w);
  // A wide soft light reflection on the upper left and a tinted lower edge.
  const shine=ctx.createLinearGradient(xx,yy,xx+w*.19,yy+w*.60);
  shine.addColorStop(0,rgba("#FFFFFF",dark?.29:done?.65:.46));
  shine.addColorStop(.28,rgba("#FFFFFF",dark?.11:done?.24:.17));
  shine.addColorStop(1,rgba("#FFFFFF",0));
  ctx.fillStyle=shine;ctx.fillRect(xx,yy,w,w);
  const bottom=ctx.createLinearGradient(xx,yy+w*.64,xx,yy+w);
  bottom.addColorStop(0,rgba(p.line,0));
  bottom.addColorStop(1,rgba(dark?"#101424":p.line,dark?.24:done?.12:.07));
  ctx.fillStyle=bottom;ctx.fillRect(xx,yy,w,w);
  ctx.restore();
  if(image)drawFreeImage(ctx,image,crop,xx,yy,w,r);
  // Beveled glass rim: specular top-left edge and shaded bottom-right edge.
  const rim=ctx.createLinearGradient(xx,yy,xx+w*.82,yy+w);
  rim.addColorStop(0,rgba("#FFFFFF",dark?.64:.98));
  rim.addColorStop(.37,rgba("#FFFFFF",dark?.20:.78));
  rim.addColorStop(.70,rgba(p.line,dark?.66:done?.77:.43));
  rim.addColorStop(1,rgba(dark?"#AAA9CC":p.line,dark?.53:done?.85:.56));
  rounded(ctx,xx,yy,w,w,r);ctx.lineWidth=Math.max(2,w*.022);ctx.strokeStyle=rim;ctx.stroke();
  if(mid){rounded(ctx,xx+2,yy+2,w-4,w-4,r-2);ctx.strokeStyle=rgba(p.accent,dark?.9:.52);ctx.lineWidth=2.2;ctx.stroke()}
  ctx.restore();
}
function drawCard(canvas,state,{selected=-1,imageOverride=undefined}={}){
  if(canvas.width!==CARD_W)canvas.width=CARD_W;if(canvas.height!==CARD_H)canvas.height=CARD_H;
  const ctx=canvas.getContext("2d"),p=PRESETS[state.preset]||PRESETS.newyear,n=state.n,s=cellsize(n),image=imageOverride!==undefined?imageOverride:(imageCache.url===state.image?imageCache.img:null),dark=!!p.dark;
  ctx.clearRect(0,0,CARD_W,CARD_H);
  drawCardBackground(ctx,p);
  // A delicate double frame and small corner ornaments make each preset feel
  // like a finished stationery card, while preserving the template grid.
  ctx.strokeStyle=p.ornament;ctx.lineWidth=2.25;rounded(ctx,16,16,CARD_W-32,CARD_H-32,30);ctx.stroke();
  ctx.save();ctx.globalAlpha=.45;ctx.lineWidth=1;rounded(ctx,23,23,CARD_W-46,CARD_H-46,23);ctx.stroke();ctx.restore();
  drawSeasonalFrame(ctx,p);
  drawHeading(ctx,state,p);
  const layout=goalTextLayout(n,s),radius=n===3?25:19,cellInk=p.cellInk||p.ink,cellAccent=p.cellInk||p.accent;
  // A light cell can have a different ink color from the (dark) card background.
  const cellMotifPalette=p.cellInk?{...p,accent:cellAccent,ornament:p.mark,motifCenter:p.cell}:p;
  for(let i=0;i<n*n;i++){
    const x=GRID.x+i%n*(s+GRID.gap),y=GRID.y+Math.floor(i/n)*(s+GRID.gap),item=state.items.find(a=>a.slot===i),mid=i===center(n),done=mid||item?.done;
    if(p.motif==="plum")drawTraditionalCell(ctx,x,y,s,radius,p,done,mid,mid?image:null,state.imageCrop);
    else drawGlassCell(ctx,x,y,s,p,done,mid,mid?image:null,state.imageCrop);
    // All presets share the achievement sparkle. Draw it underneath the goal
    // text, with theme-specific color and transparency for readability.
    if(done&&!mid){
      sparkle(ctx,x+s/2,y+s/2,s*.39,p.mark,.27);
    }
    if(mid){
      if(!image){
        const half=s/2,g=n===3?46:27;
        motif(ctx,x+half,y+half-g,n===3?17:12,cellMotifPalette);
        motif(ctx,x+half+g*.7,y+half-g*.83,n===3?6:4,cellMotifPalette,true);
        trackedLatin(ctx,"FREE",x+half,y+half+g*.35,n===3?53:32,n===3?3.5:2,cellAccent);
      }
    }else if(item){
      textBox(ctx,goalDisplay(item.text),x+layout.x,y+layout.y,layout.w,layout.h,layout.max,layout.min,(!done&&p.idleInk)||cellInk,n===5?700:500,true);
    }
    if(selected===i){
      const inset=p.motif==="plum"?4:s*.020+3;
      const selectionRadius=p.motif==="plum"?radius-4:(s-2*s*.020)*.165-3;
      ctx.lineWidth=5;ctx.strokeStyle=p.cellInk||p.accent;
      rounded(ctx,x+inset,y+inset,s-2*inset,s-2*inset,selectionRadius);ctx.stroke();
    }
  }
}
function drawAsync(canvas,s,opts={},isCurrent=()=>true){drawCard(canvas,s,opts);if(s.image&&!(imageCache.url===s.image&&imageCache.img))loadCardImage(s.image).then(()=>{if(isCurrent())drawCard(canvas,s,opts)})}
function cellAt(canvas,event,n){const r=canvas.getBoundingClientRect(),x=(event.clientX-r.left)*CARD_W/r.width-GRID.x,y=(event.clientY-r.top)*CARD_H/r.height-GRID.y,s=cellsize(n),c=Math.floor(x/(s+GRID.gap)),row=Math.floor(y/(s+GRID.gap));if(x<0||y<0||c>=n||row>=n||x-c*(s+GRID.gap)>s||y-row*(s+GRID.gap)>s)return -1;return row*n+c}

async function renderPng(snapshot){
  const [image]=await Promise.all([loadCardImage(snapshot.image),CARD_FONTS_READY]);
  const canvas=document.createElement("canvas");
  drawCard(canvas,snapshot,{imageOverride:image});
  return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("PNGを生成できませんでした。")),"image/png"));
}
