/* Responsive presentation only; move the original elements, never copies.
 * Before completion the sticky area contains preview + entry. At completion
 * it contains preview + save/share controls instead. Size selection precedes
 * the sticky area and scrolls normally, together with FREE image settings. */
(() => {
  "use strict";
  const dock=document.getElementById("mobileDock");
  const preview=document.getElementById("previewRegion");
  const entry=document.getElementById("entryRegion");
  const output=document.getElementById("outputRegion");
  const compose=document.getElementById("composePanel");
  const previewPanel=document.getElementById("previewPanel");
  const breakpoint=window.matchMedia("(max-width: 860px)");
  let frame=0,mobile=false;
  function updateViewport(){
    frame=0;
    if(!mobile)return;
    const viewport=window.visualViewport;
    const height=viewport?.height||window.innerHeight||600;
    const complete=entry.hidden;
    dock.classList.toggle("compact",height<460);
    // Reserve the space needed by the currently visible second element:
    // input controls during entry; save/share buttons and messages when done.
    const activePanel=complete?output:entry;
    const reserve=dock.classList.contains("compact")?32:62;
    const heightLimit=Math.max(44,Math.floor(Math.min(410,height*.46,height-activePanel.offsetHeight-reserve-32)));
    dock.style.setProperty("--mobile-preview-height",heightLimit+"px");
    dock.style.setProperty("--mobile-dock-top",Math.max(0,viewport?.offsetTop||0)+"px");
  }
  function schedule(){
    if(frame)return;
    frame=window.requestAnimationFrame(updateViewport);
  }
  function placeCompletionControls(){
    if(!mobile)return;
    if(entry.hidden){
      // Keep the hidden form in its dock, and move the single output region
      // below the canvas so it follows the completed card while scrolling.
      if(output.parentElement!==dock)dock.append(output);
      previewPanel.hidden=true;
      dock.classList.add("is-complete");
      dock.setAttribute("aria-label","完成したカードと画像の保存・共有");
    }else{
      if(output.parentElement!==previewPanel)previewPanel.append(output);
      previewPanel.hidden=false;
      dock.classList.remove("is-complete");
      dock.setAttribute("aria-label","カードプレビューと目標入力");
    }
    updateViewport();
    schedule();
  }
  function switchLayout(){
    const next=breakpoint.matches;
    if(next===mobile&&(!next||preview.parentElement===dock)){
      if(next)placeCompletionControls();else schedule();
      return;
    }
    const focused=document.activeElement;
    mobile=next;
    if(mobile){
      dock.hidden=false;
      dock.append(preview,entry);
      placeCompletionControls();
    }else{
      compose.append(entry);
      if(output.parentElement!==previewPanel)previewPanel.append(output);
      previewPanel.insertBefore(preview,output);
      previewPanel.hidden=false;
      dock.hidden=true;
      dock.classList.remove("compact","is-complete");
      dock.style.removeProperty("--mobile-preview-height");
      dock.style.removeProperty("--mobile-dock-top");
    }
    // Preserve keyboard focus if a responsive layout change moved its node.
    if(focused&&focused!==document.body&&(entry.contains(focused)||preview.contains(focused)||output.contains(focused))&&(!entry.hidden||!entry.contains(focused))){
      focused.focus({preventScroll:true});
    }
  }
  if(typeof breakpoint.addEventListener==="function")breakpoint.addEventListener("change",switchLayout);
  else breakpoint.addListener(switchLayout);
  window.addEventListener("houfu:completionchange",placeCompletionControls);
  window.addEventListener("resize",schedule,{passive:true});
  window.visualViewport?.addEventListener("resize",schedule,{passive:true});
  window.visualViewport?.addEventListener("scroll",schedule,{passive:true});
  if(typeof ResizeObserver==="function"){
    const observer=new ResizeObserver(schedule);
    observer.observe(entry);observer.observe(output);
  }
  switchLayout();
})();
