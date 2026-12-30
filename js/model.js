/* Runtime-only card state. No storage, API calls, or account data. */
function createWebState(date=new Date()){
  return {...emptyState(date),n:3};
}
function newGoalItem(state,raw,random=Math.random){
  const text=String(raw).trim(),error=goalError(text,state.n);
  if(error)throw new Error(error);
  const slots=available(state);
  if(!slots.length)throw new Error("すべてのマスが入力済みです。");
  return {slot:slots[Math.floor(random()*slots.length)],text,done:false};
}
function updatedGoalText(state,raw){
  const text=String(raw).trim(),error=goalError(text,state.n);
  if(error)throw new Error(error);
  return text;
}
function resizeWebState(state,n){
  if(n!==3&&n!==5)throw new Error("マス数が不正です。");
  const remaining=state.items.slice(0,n*n-1);
  // A 3x3 goal may be too long for a 5x5 cell. Do not silently truncate it.
  const invalid=remaining.find(item=>goalError(item.text,n));
  if(invalid)throw new Error("「"+invalid.text+"」が変更後のマスに収まりません。目標を短くしてから変更してください。");
  const slots=shuffle(Array.from({length:n*n},(_,i)=>i).filter(i=>i!==center(n)));
  return {...state,n,items:remaining.map((item,i)=>({...item,slot:slots[i],done:false}))};
}
function shuffledWebState(state){
  if(state.items.length<2)return state;
  const slots=shuffleSlots(state);
  return {...state,items:state.items.map((item,i)=>({...item,slot:slots[i]}))};
}
function publicPageUrl(href){
  try{const u=new URL(href);if(!["http:","https:"].includes(u.protocol))return "";u.search="";u.hash="";return u.href;}catch{return "";}
}
function shareText(state,href){
  const url=publicPageUrl(href);
  return state.resolutionYear+"年の抱負をビンゴカードにしてみました！\n#抱負ビンゴ #"+state.resolutionYear+"年の抱負"+(url?"\n"+url:"");
}
function xPostUrl(state,href){
  const u=new URL("https://x.com/intent/tweet");
  u.searchParams.set("text",shareText(state,href));
  return u.href;
}
function cardFilename(state){return "houfu-bingo-"+state.resolutionYear+"-"+state.n+"x"+state.n+".png";}
