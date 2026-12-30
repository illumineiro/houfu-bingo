"use strict";
const $=id=>document.getElementById(id);
const canvas=$("card"),newGoal=$("newGoal"),editGoal=$("editGoal");
const sizeInputs=[...document.querySelectorAll('input[name="cardSize"]')];
const buttons={save:$("saveImage"),share:$("shareImage"),shareSave:$("shareSave")};
let state=createWebState(),currentImage=null,editSlot=null,shuffling=false,shuffleTimer=null;
let revision=0,exportTimer=null,exportBlob=null,exportFile=null,exportRevision=-1,fontsReady=false,handledRevision=0,warningAttached=false;
let cropSession=null,cropDrag=null,imageGeneration=0,shareBusy=false;
let photoSession=null;
const photoDialog=$("photoDialog"),photoImage=$("photoImage");
const addButton=$("addGoal"),chooseImageButton=$("chooseImage"),cropDialog=$("cropDialog"),cropPreview=$("cropPreview"),cropZoom=$("cropZoom");

// The small grid illustration is decorative; the radio input provides the label.
for(let i=0;i<25;i++)document.querySelector(".size-grid.grid5").append(document.createElement("i"));

function message(id,text){
  const node=$(id);node.textContent=text;node.hidden=!text;
}
function inputError(input,id,text){
  input.setAttribute("aria-invalid",String(!!text));
  message(id,text);
}
function goalMeta(input,countId){
  const max=goalRules(state.n).max;
  input.maxLength=max;
  $(countId).textContent=input.value.length+" / "+max;
}
function setOutputStatus(text){message("outputStatus",text);}
function renderList(){
  const list=$("goalList");
  list.replaceChildren();
  $("emptyList").hidden=state.items.length!==0;
  state.items.forEach((item,i)=>{
    const li=document.createElement("li"),no=document.createElement("span"),text=document.createElement("span"),actions=document.createElement("div"),edit=document.createElement("button"),del=document.createElement("button");
    no.className="goal-no";no.textContent=String(i+1);
    text.className="goal-text";text.textContent=item.text.replace(/[ 　]+/g," ");
    actions.className="goal-controls";
    edit.className="goal-edit";edit.type="button";edit.textContent="編集";edit.setAttribute("aria-label",item.text+" を編集");
    del.className="goal-delete";del.type="button";del.textContent="×";del.setAttribute("aria-label",item.text+" を削除");
    edit.addEventListener("click",()=>openEdit(item.slot));
    del.addEventListener("click",()=>removeGoal(item.slot));
    actions.append(edit,del);li.append(no,text,actions);list.append(li);
  });
}
function renderUi(){
  const max=state.n*state.n-1,count=state.items.length,complete=count>=max;
  sizeInputs.forEach(el=>{el.checked=Number(el.value)===state.n;el.disabled=shuffling});
  const entryRegion=$("entryRegion"),wasComplete=entryRegion.hidden;
  if(complete&&!wasComplete&&document.activeElement===newGoal)newGoal.blur();
  entryRegion.hidden=complete;
  newGoal.disabled=shuffling||complete;addButton.disabled=shuffling||complete;
  newGoal.placeholder="例：旅行に行く";
  goalMeta(newGoal,"charCount");
  $("goalHint").textContent="スペースで改行（"+(goalRules(state.n).manualLines-1)+"箇所まで）";
  $("goalCount").textContent=count;$("goalMax").textContent=max;
  $("goalTally").setAttribute("aria-label","入力済みの目標 "+count+" / "+max);
  if(wasComplete!==complete)window.dispatchEvent(new Event("houfu:completionchange"));
  $("shuffle").disabled=shuffling||count<2;
  $("reset").disabled=shuffling||(!count&&!currentImage&&!newGoal.value);
  $("imageLabel").textContent=currentImage?"FREE画像を変更":"FREE画像を選択";
  $("imageActions").hidden=!currentImage;
  canvas.setAttribute("aria-label",state.resolutionYear+"年抱負BINGO、"+state.n+"×"+state.n+"、"+count+"項目。登録済みの目標は一覧からも編集できます。");
  renderList();
}
function currentExport(){
  return exportRevision===revision&&exportBlob!==null&&!shuffling;
}
function nativeImageShareAvailable(file=exportFile){
  if(!file||typeof navigator.share!=="function"||typeof navigator.canShare!=="function")return false;
  try{return navigator.canShare({files:[file]});}catch{return false;}
}
// The handset save flow is intentionally separate from desktop downloads.
function mobileSavePlatform(){
  const ua=navigator.userAgent||"";
  if(/iPhone|iPad|iPod/i.test(ua)||((/Macintosh/i.test(ua)||navigator.platform==="MacIntel")&&navigator.maxTouchPoints>1))return "ios";
  if(/Android/i.test(ua))return "android";
  if(navigator.userAgentData?.mobile||(typeof matchMedia==="function"&&matchMedia("(max-width: 860px) and (pointer: coarse)").matches))return "mobile";
  return "";
}
function updateExportControls(){
  const ready=currentExport(),native=ready&&nativeImageShareAvailable();
  buttons.save.disabled=!ready;buttons.share.disabled=!ready||shareBusy;buttons.shareSave.disabled=!ready;
  $("manualX").hidden=!native;$("manualX").disabled=shareBusy;
  $("shareLabel").textContent=ready?(native?"カードをシェア":"Xで投稿する"):"カードをシェア";
  $("outputNote").textContent=!ready?"画像を準備しています…":mobileSavePlatform()?"画像保存は長押し・共有メニューから":native?"共有先からXなどのアプリを選べます":"画像を保存して、Xの投稿画面から添付できます";
}
function beforeLeave(event){
  if(!warningAttached)return;
  event.preventDefault();event.returnValue="";
}
function updateLeaveWarning(){
  const hasContent=state.items.length>0||currentImage!==null||newGoal.value.trim()!=="";
  const needsWarning=hasContent&&(handledRevision!==revision||newGoal.value.trim()!=="");
  if(needsWarning&&!warningAttached){window.addEventListener("beforeunload",beforeLeave);warningAttached=true}
  else if(!needsWarning&&warningAttached){window.removeEventListener("beforeunload",beforeLeave);warningAttached=false}
}
function paintAndPrepare(){
  // The PNG is taken from the same canvas displayed to the user. Precompute it
  // before the share button is pressed, retaining the browser's user activation.
  const job=++revision;
  clearTimeout(exportTimer);exportBlob=null;exportFile=null;exportRevision=-1;
  drawCard(canvas,state,{imageOverride:currentImage});
  updateExportControls();updateLeaveWarning();
  if(!fontsReady)return;
  exportTimer=setTimeout(()=>{
    try{
      canvas.toBlob(blob=>{
        if(job!==revision)return;
        if(!blob){setOutputStatus("画像の準備に失敗しました。ページを再読み込みせず、もう一度目標を編集してください。");updateExportControls();return;}
        exportBlob=blob;
        try{exportFile=new File([blob],cardFilename(state),{type:"image/png"});}catch{exportFile=null;}
        exportRevision=job;updateExportControls();
      },"image/png");
    }catch{setOutputStatus("画像の準備に失敗しました。");updateExportControls();}
  },75);
}
function commit(){
  message("sizeError","");renderUi();setOutputStatus("");paintAndPrepare();
}
function removeGoal(slot){
  if(shuffling)return;
  const item=state.items.find(x=>x.slot===slot);
  if(!item)return;
  if(!window.confirm("「"+item.text+"」を削除しますか？"))return;
  state={...state,items:state.items.filter(x=>x.slot!==slot)};
  commit();
}
$("goalForm").addEventListener("submit",event=>{
  event.preventDefault();
  if(shuffling)return;
  try{
    const item=newGoalItem(state,newGoal.value);
    state={...state,items:[...state.items,item]};
    newGoal.value="";inputError(newGoal,"goalError","");commit();
    if(!newGoal.disabled)newGoal.focus();
  }catch(error){inputError(newGoal,"goalError",error.message);newGoal.focus();}
});
newGoal.addEventListener("input",()=>{
  goalMeta(newGoal,"charCount");inputError(newGoal,"goalError","");
  $("reset").disabled=shuffling||(!state.items.length&&!currentImage&&!newGoal.value);
  updateLeaveWarning();
});
for(const el of sizeInputs)el.addEventListener("change",()=>{
  if(!el.checked||shuffling)return;
  const n=Number(el.value);
  if(n===state.n)return;
  message("sizeError","");
  if(state.items.length>n*n-1&&!window.confirm("3×3に変更すると、先に登録した8個の目標だけが残ります。9個目以降を削除して変更しますか？")){
    sizeInputs.forEach(r=>r.checked=Number(r.value)===state.n);return;
  }
  try{
    state=resizeWebState(state,n);
    inputError(newGoal,"goalError","");commit();
  }catch(error){
    sizeInputs.forEach(r=>r.checked=Number(r.value)===state.n);
    message("sizeError",error.message);
  }
});
$("shuffle").addEventListener("click",()=>{
  if(shuffling||state.items.length<2)return;
  shuffling=true;state=shuffledWebState(state);
  $("shuffleMask").hidden=false;
  commit();
  const reduced=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  shuffleTimer=setTimeout(()=>{
    shuffling=false;$("shuffleMask").hidden=true;
    renderUi();updateExportControls();
  },reduced?30:620);
});
$("reset").addEventListener("click",()=>{
  if(shuffling)return;
  if(!window.confirm("入力した目標とFREE画像をすべてリセットしますか？"))return;
  const size=state.n;
  imageGeneration++;currentImage=null;cropSession=null;newGoal.value="";
  state={...createWebState(),n:size};
  inputError(newGoal,"goalError","");message("imageError","");
  commit();newGoal.focus();
});
function openEdit(slot){
  if(shuffling)return;
  const item=state.items.find(x=>x.slot===slot);
  if(!item)return;
  editSlot=slot;editGoal.value=item.text;goalMeta(editGoal,"editCount");inputError(editGoal,"editError","");
  $("editDialog").showModal();editGoal.focus();editGoal.select();
}
function closeEdit(){
  editSlot=null;
  if($("editDialog").open)$("editDialog").close();
}
$("editForm").addEventListener("submit",event=>{
  event.preventDefault();
  if(editSlot===null)return;
  try{
    const text=updatedGoalText(state,editGoal.value),slot=editSlot;
    state={...state,items:state.items.map(item=>item.slot===slot?{...item,text}:item)};
    closeEdit();commit();
  }catch(error){inputError(editGoal,"editError",error.message);editGoal.focus();}
});
editGoal.addEventListener("input",()=>{goalMeta(editGoal,"editCount");inputError(editGoal,"editError","")});
$("editCancel").addEventListener("click",closeEdit);
$("editDialog").addEventListener("cancel",event=>{event.preventDefault();closeEdit()});
canvas.addEventListener("click",event=>{
  if(shuffling)return;
  const slot=cellAt(canvas,event,state.n);
  if(slot<0)return;
  if(slot===center(state.n)){if(currentImage)openCrop(currentImage,state.imageCrop);else $("imageFile").click();return;}
  if(state.items.some(item=>item.slot===slot))openEdit(slot);
  else if(!newGoal.disabled){if(!newGoal.closest?.(".mobile-dock"))newGoal.scrollIntoView({block:"center",behavior:"smooth"});newGoal.focus({preventScroll:true});}
});

// All selected images remain in memory. Decode the local file, downscale it
// once to bound memory use, and reuse the same source for later crop edits.
function decodeImage(url){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>resolve(img);img.onerror=()=>reject(new Error("画像を読み込めませんでした。"));
    img.src=url;
  });
}
function prepareCropImage(img){
  const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
  if(!w||!h)throw new Error("画像のサイズが不正です。");
  const source=document.createElement("canvas"),scale=Math.min(1,2048/Math.max(w,h));
  source.width=Math.max(1,Math.round(w*scale));source.height=Math.max(1,Math.round(h*scale));
  source.getContext("2d").drawImage(img,0,0,source.width,source.height);
  return source;
}
const freshCrop=()=>({zoom:1,x:.5,y:.5});
function openCrop(source,crop=null){
  cropSession={source,crop:normalizeImageCrop(crop)||freshCrop()};cropDrag=null;
  renderCrop();
  if(!cropDialog.open)cropDialog.showModal();
  cropPreview.focus({preventScroll:true});
}
function closeCrop(){
  imageGeneration++;cropDrag=null;cropSession=null;
  if(cropDialog.open)cropDialog.close();
}
function renderCrop(){
  if(!cropSession)return;
  const {source,crop}=cropSession,ctx=cropPreview.getContext("2d"),r=cropRect(source.width,source.height,crop);
  ctx.clearRect(0,0,cropPreview.width,cropPreview.height);
  ctx.drawImage(source,r.x,r.y,r.side,r.side,0,0,cropPreview.width,cropPreview.height);
  cropZoom.value=String(crop.zoom);$("cropZoomValue").textContent=Math.round(crop.zoom*100)+"%";
}
function changeCropZoom(raw){
  if(!cropSession)return;
  const zoom=clampCrop(Number(raw),1,CROP_MAX_ZOOM),{source,crop}=cropSession,w=source.width,h=source.height;
  const before=cropRect(w,h,crop),side=Math.min(w,h)/zoom;
  cropSession.crop={zoom,x:w-side>0?clampCrop((before.x+before.side/2-side/2)/(w-side),0,1):.5,y:h-side>0?clampCrop((before.y+before.side/2-side/2)/(h-side),0,1):.5};
  renderCrop();
}
function panCrop(dx,dy){
  if(!cropSession)return;
  const {source,crop}=cropSession,w=source.width,h=source.height,r=cropRect(w,h,crop),rect=cropPreview.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  if(w>r.side)crop.x=clampCrop(crop.x-dx*r.side/rect.width/(w-r.side),0,1);
  if(h>r.side)crop.y=clampCrop(crop.y-dy*r.side/rect.height/(h-r.side),0,1);
  renderCrop();
}
chooseImageButton.addEventListener("click",()=>{$("imageFile").click()});
$("imageFile").addEventListener("change",async event=>{
  const input=event.target,file=input.files?.[0];input.value="";
  if(!file)return;
  const generation=++imageGeneration;
  message("imageError","");
  if((file.type&&!["image/png","image/jpeg","image/webp"].includes(file.type))||(!file.type&&!/\.(png|jpe?g|webp)$/i.test(file.name||""))||file.size>20*1024*1024){
    message("imageError","PNG・JPEG・WebP形式の画像（20MB以内）を選択してください。");return;
  }
  const url=URL.createObjectURL(file);
  try{
    const img=await decodeImage(url);
    if(generation!==imageGeneration)return;
    const source=prepareCropImage(img);openCrop(source);
  }catch(error){if(generation===imageGeneration)message("imageError",error.message||"画像を読み込めませんでした。");}
  finally{URL.revokeObjectURL(url);}
});
$("editCrop").addEventListener("click",()=>{if(currentImage)openCrop(currentImage,state.imageCrop)});
$("removeImage").addEventListener("click",()=>{
  if(!currentImage)return;
  imageGeneration++;currentImage=null;state={...state,image:"",imageCrop:null};message("imageError","");commit();
});
cropZoom.addEventListener("input",()=>changeCropZoom(cropZoom.value));
cropPreview.addEventListener("pointerdown",event=>{
  if(!cropSession||event.button!==0||cropDrag)return;
  cropDrag={id:event.pointerId,x:event.clientX,y:event.clientY};
  cropPreview.setPointerCapture(event.pointerId);event.preventDefault();cropPreview.focus({preventScroll:true});
});
cropPreview.addEventListener("pointermove",event=>{
  if(!cropDrag||cropDrag.id!==event.pointerId)return;
  const dx=event.clientX-cropDrag.x,dy=event.clientY-cropDrag.y;
  cropDrag.x=event.clientX;cropDrag.y=event.clientY;panCrop(dx,dy);
});
for(const name of ["pointerup","pointercancel","lostpointercapture"])cropPreview.addEventListener(name,event=>{if(cropDrag?.id===event.pointerId)cropDrag=null});
cropPreview.addEventListener("keydown",event=>{
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
  if(!d)return;
  event.preventDefault();const step=event.shiftKey?30:8;panCrop(d[0]*step,d[1]*step);
});
$("cropReset").addEventListener("click",()=>{if(cropSession){cropSession.crop=freshCrop();renderCrop()}});
$("cropCancel").addEventListener("click",closeCrop);
cropDialog.addEventListener("cancel",event=>{event.preventDefault();closeCrop()});
$("cropConfirm").addEventListener("click",()=>{
  if(!cropSession)return;
  currentImage=cropSession.source;
  state={...state,image:"local",imageCrop:normalizeImageCrop(cropSession.crop)};
  closeCrop();message("imageError","");commit();
});

// PC: download the existing PNG. Phones/tablets: display an actual HTML image
// so the browser's own long-press menu can offer its photo-saving action.
// Websites cannot choose the user's photo-library destination themselves.
function downloadPng(blob,filename){
  const url=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=url;link.download=filename;
  document.body.append(link);link.click();link.remove();
  // Keep the object URL alive long enough for slower mobile download dialogs.
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function markExportHandled(job){
  if(job===revision){handledRevision=job;updateLeaveWarning();}
}
function downloadImage(inShareDialog=false){
  if(!currentExport())return;
  downloadPng(exportBlob,cardFilename(state));markExportHandled(revision);
  if(inShareDialog)message("shareStatus","画像の保存を開始しました。保存後、Xの投稿画面を開いて添付してください。");
  else setOutputStatus("PNG画像の保存を開始しました。");
}
function releasePhotoPreview(){
  if(!photoSession)return;
  const {url}=photoSession;
  photoSession=null;
  photoImage.removeAttribute("src");
  // The browser may still be saving after the dialog closes.
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function openPhotoSave(inShareDialog=false){
  if(!currentExport()||photoDialog.open)return;
  releasePhotoPreview();
  const platform=mobileSavePlatform(),url=URL.createObjectURL(exportBlob);
  photoSession={url,blob:exportBlob,file:exportFile,filename:cardFilename(state),job:revision,inShareDialog,busy:false};
  const canShare=nativeImageShareAvailable(photoSession.file);
  photoImage.src=url;
  $("photoInstructions").textContent=platform==="ios"?"画像を長押しして「写真に保存」または「画像を保存」を選んでください。":platform==="android"?"画像を長押しして「画像を保存」または「画像をダウンロード」を選んでください。":"画像を長押しして保存してください。";
  $("photoHint").textContent=platform==="ios"?(canShare?"長押しで保存できない場合は、共有メニューから「画像を保存」をお試しください。":"保存メニューが出ない場合は、Safariでページを開いてお試しください。"):platform==="android"?"ギャラリーに見つからない場合は、Googleフォトの「コレクション」→「このデバイス上」からダウンロードフォルダをご確認ください。":"保存先は端末・ブラウザによって異なります。";
  $("photoShare").hidden=!canShare;$("photoShare").disabled=false;
  $("photoDownload").disabled=false;
  message("photoStatus","");
  photoDialog.showModal();
}
function saveImage(inShareDialog=false){
  if(!currentExport())return;
  if(mobileSavePlatform())openPhotoSave(inShareDialog);
  else downloadImage(inShareDialog);
}
$("photoShare").addEventListener("click",async()=>{
  const session=photoSession;
  if(!session||session.busy||!nativeImageShareAvailable(session.file))return;
  session.busy=true;$("photoShare").disabled=true;$("photoDownload").disabled=true;
  message("photoStatus","");
  try{
    // Image only, with no text or URL, to expose image-saving actions.
    // Call inside the click handler; do not prepare the PNG asynchronously here.
    await navigator.share({files:[session.file]});
    if(photoSession===session)message("photoStatus","写真アプリや保存先で画像が保存されたことをご確認ください。");
    // The native share API cannot confirm that the user saved to Photos.
  }catch(error){
    if(photoSession===session&&error?.name!=="AbortError")message("photoStatus","共有メニューを開けませんでした。画像の長押し、またはファイル保存をお試しください。");
  }finally{
    session.busy=false;
    if(photoSession===session){$("photoShare").disabled=false;$("photoDownload").disabled=false;}
  }
});
$("photoDownload").addEventListener("click",()=>{
  const session=photoSession;
  if(!session||session.busy)return;
  downloadPng(session.blob,session.filename);markExportHandled(session.job);
  message("photoStatus","ファイルとしてのダウンロードを開始しました。");
  if(session.inShareDialog)message("shareStatus","画像のダウンロード後、Xの投稿画面を開いて添付してください。");
});
$("photoClose").addEventListener("click",()=>photoDialog.close());
photoDialog.addEventListener("close",()=>{if(!photoDialog.open)releasePhotoPreview()});
photoDialog.addEventListener("cancel",event=>{event.preventDefault();photoDialog.close()});
// The existing SNS action still uses native file sharing when supported, or
// a manual save-and-post flow otherwise.
function openShareFallback(){
  $("openX").href=xPostUrl(state,location.href);
  message("shareStatus","");
  if(!$("shareDialog").open)$("shareDialog").showModal();
}
buttons.save.addEventListener("click",()=>saveImage());
buttons.shareSave.addEventListener("click",()=>saveImage(true));
$("manualX").addEventListener("click",()=>{if(currentExport()&&!shareBusy)openShareFallback()});
buttons.share.addEventListener("click",async()=>{
  if(!currentExport()||shareBusy)return;
  if(!nativeImageShareAvailable()){openShareFallback();return;}
  const job=revision,files=[exportFile],full={files,text:shareText(state,location.href)};
  let payload={files};
  try{if(navigator.canShare(full))payload=full;}catch{}
  shareBusy=true;buttons.share.disabled=true;
  try{
    // No asynchronous PNG render before this call: Safari and other browsers
    // require a direct user gesture for the native share sheet.
    await navigator.share(payload);
    if(job===revision){handledRevision=job;updateLeaveWarning();setOutputStatus("共有画面へ画像を送信しました。投稿の完了は共有先でご確認ください。");}
  }catch(error){
    if(error?.name!=="AbortError")openShareFallback();
  }finally{shareBusy=false;updateExportControls();}
});
$("shareClose").addEventListener("click",()=>$("shareDialog").close());
$("shareDialog").addEventListener("cancel",event=>{event.preventDefault();$("shareDialog").close()});
renderUi();paintAndPrepare();
CARD_FONTS_READY.then(()=>{
  fontsReady=true;
  paintAndPrepare();
});
