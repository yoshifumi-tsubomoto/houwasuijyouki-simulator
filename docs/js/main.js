import { TABLE, TMIN, TMAX, WMAX, r1, sat, dewPoint } from './data.js';

// ---- 状態 ----
const st={T:25, W:12.8, dew:false, hum:true, drop:true};
const derived=()=>{ const S=sat(st.T), V=r1(Math.min(st.W,S)), L=r1(Math.max(0,st.W-S));
  return {S,V,L,H:S>0?r1(V/S*100):0}; };

// ---- グラフ ----
const NS="http://www.w3.org/2000/svg";
const el=(tag,attrs={},parent)=>{const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(parent)parent.appendChild(e);return e;};
const G={l:64,r:24,t:18,b:58,w:720,h:470};
const PW=G.w-G.l-G.r, PH=G.h-G.t-G.b;
const xs=T=>G.l+(T-TMIN)/(TMAX-TMIN)*PW, ys=g=>G.t+(1-g/WMAX)*PH;
const graph=document.getElementById('graph');
(function drawStatic(){
  const g=el('g',{},graph);
  for(let gv=0;gv<=WMAX;gv+=5){ el('line',{x1:G.l,x2:G.l+PW,y1:ys(gv),y2:ys(gv),stroke:'var(--grid)'},g);
    const t=el('text',{x:G.l-8,y:ys(gv)+5,'text-anchor':'end','font-size':14,fill:'var(--muted)'},g);t.textContent=gv; }
  for(let T=TMIN;T<=TMAX;T+=5){ el('line',{x1:xs(T),x2:xs(T),y1:G.t,y2:G.t+PH,stroke:'var(--grid)'},g);
    const t=el('text',{x:xs(T),y:G.t+PH+22,'text-anchor':'middle','font-size':14,fill:'var(--muted)'},g);t.textContent=T; }
  el('line',{x1:G.l,x2:G.l+PW,y1:G.t+PH,y2:G.t+PH,stroke:'var(--fg)','stroke-width':1.5},g);
  el('line',{x1:G.l,x2:G.l,y1:G.t,y2:G.t+PH,stroke:'var(--fg)','stroke-width':1.5},g);
  let t=el('text',{x:G.l+PW,y:G.h-8,'text-anchor':'end','font-size':14,fill:'var(--fg)'},g);t.textContent='気温〔℃〕';
  t=el('text',{x:16,y:G.t+PH/2,'text-anchor':'middle','font-size':14,fill:'var(--fg)',transform:`rotate(-90 16 ${G.t+PH/2})`},g);t.textContent='水蒸気の質量〔g/m³〕';
})();
// 1m³の空気のモデルは、グラフ左上の空いている場所に重ねる
const cube=el('svg',{x:G.l+10,y:G.t+4,width:236,height:228,viewBox:'0 0 300 290'},graph);
const gBar=el('g',{},graph), gCurve=el('g',{},graph), gHum=el('g',{},graph), gDew=el('g',{},graph), gTop=el('g',{},graph);
(function drawCurve(){
  let d=''; for(let T=TMIN;T<=TMAX+1e-9;T+=0.1){ d+=(d?'L':'M')+xs(T).toFixed(1)+','+ys(sat(Math.min(T,TMAX))).toFixed(1); }
  el('path',{d,fill:'none',stroke:'var(--curve)','stroke-width':3.5,'stroke-linecap':'round'},gCurve);
  const t=el('text',{x:xs(31.5),y:ys(sat(31.5))-14,'text-anchor':'end','font-size':14,fill:'var(--curve)','font-weight':700},gCurve);t.textContent='飽和水蒸気量';
})();
const BW=30;
const room=el('rect',{fill:'var(--room)','fill-opacity':.45,stroke:'var(--room)','stroke-dasharray':'4 3'},gBar);
const vap=el('rect',{fill:'var(--vapor)',stroke:'var(--vapor-edge)'},gBar);
const drop=el('rect',{fill:'var(--drop)',stroke:'var(--drop-edge)'},gBar);
const satDot=el('circle',{r:6,fill:'var(--accent)',stroke:'var(--panel)','stroke-width':2},gTop);
// つまみ：棒の上端（空気中の水の総量）を示す太い青線
const handle=el('g',{},gTop);
el('line',{x1:-BW/2,x2:BW/2,y1:0,y2:0,stroke:'var(--vapor-edge)','stroke-width':6,'stroke-linecap':'butt'},handle);
const tLabel=el('text',{'text-anchor':'middle','font-size':15,'font-weight':700,fill:'var(--fg)'},gTop);
// 結露した水（水滴）の量：棒の濃い青の部分の横に出す
const gDrop=el('g',{},graph);
const dropLine=el('line',{stroke:'var(--drop)','stroke-width':1.5},gDrop);
const dropLabel=el('text',{'font-size':14,'font-weight':700,fill:'var(--drop)'},gDrop);
const hLabel=el('text',{'text-anchor':'middle','font-size':14,'font-weight':700,fill:'var(--fg)'},gTop);
const hit=el('rect',{fill:'transparent',style:'cursor:grab'},gTop);

function drawGraph(){
  const {S,V,L,H}=derived(), x=xs(st.T)-BW/2;
  const setR=(r,g0,g1)=>{r.setAttribute('x',x);r.setAttribute('width',BW);r.setAttribute('y',ys(g1));r.setAttribute('height',Math.max(0,ys(g0)-ys(g1)));};
  setR(vap,0,V); setR(drop,S,S+L); setR(room,V,S); room.style.display=V<S?'':'none'; drop.style.display=L>0?'':'none';
  satDot.setAttribute('cx',xs(st.T)); satDot.setAttribute('cy',ys(S));
  handle.setAttribute('transform',`translate(${xs(st.T)},${ys(st.W)})`);
  // 湿度：分子(水蒸気量)と分母(飽和水蒸気量)がグラフのどこかを括弧で示す
  gHum.replaceChildren(); hLabel.style.display=st.hum?'':'none';
  if(st.hum){
    const dir=st.T>29?-1:1, base=xs(st.T)+dir*(BW/2);
    const brk=(off,g,color,label,ly)=>{const bx=base+dir*off, y0=ys(0), y1=ys(g);
      el('path',{d:`M${bx-dir*5},${y0} H${bx} V${y1} H${bx-dir*5}`,fill:'none',stroke:color,'stroke-width':2.5},gHum);
      el('line',{x1:bx,x2:bx+dir*10,y1:y1,y2:ly-5,stroke:color,'stroke-width':1.5},gHum);
      const t=el('text',{x:bx+dir*13,y:ly,'text-anchor':dir>0?'start':'end','font-size':14,'font-weight':700,fill:color},gHum);t.textContent=label;};
    let yS=ys(S)+5, yV=ys(V)+5; if(yV-yS<18) yV=yS+18;
    brk(26,S,'var(--curve)',`分母 ${S.toFixed(1)}g`,yS);
    brk(12,V,'var(--vapor-edge)',`分子 ${V.toFixed(1)}g`,yV);
  }
  tLabel.setAttribute('x',xs(st.T)); tLabel.setAttribute('y',G.t+PH+44); tLabel.textContent=fmtT(st.T)+'℃';
  // 結露の量（水滴があるときだけ）。ふだんは棒の左、左はしに近いときは右に出す
  gDrop.style.display=(L>0&&st.drop)?'':'none';
  if(L>0&&st.drop){
    const left=st.T>-5, d=left?-1:1, bx=xs(st.T)+d*(BW/2), ym=(ys(S)+ys(S+L))/2;
    let ly=ym+5; if(!left&&st.hum) ly=Math.min(ly,ys(S)-14);
    dropLine.setAttribute('x1',bx); dropLine.setAttribute('x2',bx+d*10);
    dropLine.setAttribute('y1',ym); dropLine.setAttribute('y2',ly-5);
    dropLabel.setAttribute('x',bx+d*13); dropLabel.setAttribute('y',ly);
    dropLabel.setAttribute('text-anchor',left?'end':'start');
    dropLabel.textContent=`結露 ${L.toFixed(1)}g`;
  }
  hLabel.setAttribute('x',xs(st.T));
  hLabel.setAttribute('y',Math.min(G.t+PH-8,ys(V/2)+5)); hLabel.textContent=H+'%';
  hit.setAttribute('x',x-24); hit.setAttribute('width',BW+48);
  hit.setAttribute('y',Math.min(ys(Math.max(st.W,S)),ys(4))-20); hit.setAttribute('height',G.t+PH-Math.min(ys(Math.max(st.W,S)),ys(4))+20);
  // 露点
  gDew.replaceChildren();
  const dp=dewPoint(st.W);
  if(st.dew&&dp!==null){
    const y=ys(st.W);
    el('line',{x1:xs(st.T),x2:xs(dp),y1:y,y2:y,stroke:'var(--accent)','stroke-width':2,'stroke-dasharray':'6 4'},gDew);
    el('line',{x1:xs(dp),x2:xs(dp),y1:y,y2:G.t+PH,stroke:'var(--accent)','stroke-width':2,'stroke-dasharray':'6 4'},gDew);
    el('circle',{cx:xs(dp),cy:y,r:7,fill:'var(--accent)'},gDew);
    const t=el('text',{x:xs(dp)+6,y:G.t+PH-8,'text-anchor':'start','font-size':14,'font-weight':700,fill:'var(--accent)'},gDew);t.textContent='露点 '+dp+'℃';
  }
}
const fmtT=T=>T.toFixed(1);

// ---- 立方体モデル ----
const P=(x,y,z)=>[40+x*180+z*70, 270-y*180-z*60];
function rng(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
const airSlots=(()=>{const R=rng(7),a=[];
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<3;k++)
    a.push({x:.1+(i+.15+R()*.7)/4*.82,y:.22+(j+.15+R()*.7)/4*.72,z:.1+(k+.15+R()*.7)/3*.8});
  for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a;})();
const dropSlots=(()=>{const a=[];for(let L=0;L<3;L++)for(let k=3;k>=0;k--)for(let i=0;i<6;i++)
  a.push({x:.09+i*.164+(L%2)*.04,y:.05+L*.08,z:.12+k*.25});return a;})();
function drawCube(){
  const {S,V,L}=derived();
  const nV=Math.round(V), nAll=Math.round(S), nRoom=Math.max(0,nAll-nV), nL=Math.round(L);
  cube.replaceChildren();
  const defs=el('defs',{},cube);
  const grad=(id,c1,c2)=>{const g=el('radialGradient',{id,cx:'35%',cy:'30%',r:'70%'},defs);
    el('stop',{offset:'0%','stop-color':c1},g);el('stop',{offset:'100%','stop-color':c2},g);};
  grad('gv','#e8f7ff','var(--vapor)'); grad('gd','#6f9ee8','var(--drop)');
  const edge=(a,b,dash)=>{const [x1,y1]=P(...a),[x2,y2]=P(...b);el('line',{x1,y1,x2,y2,stroke:'var(--muted)','stroke-width':1.5,'stroke-dasharray':dash?'4 4':null},cube);};
  // 奥の辺（破線）
  edge([0,0,0],[0,0,1],1);edge([0,0,1],[1,0,1],1);edge([0,0,1],[0,1,1],1);
  const balls=[];
  airSlots.slice(0,nV+nRoom).forEach((p,i)=>balls.push({...p,kind:i<nV?'v':'r'}));
  dropSlots.slice(0,nL).forEach(p=>balls.push({...p,kind:'d'}));
  balls.sort((a,b)=>b.z-a.z||a.y-b.y);
  for(const b of balls){const [cx,cy]=P(b.x,b.y,b.z), r=9.5*(1-.22*b.z);
    if(b.kind==='r') el('circle',{cx,cy,r,fill:'var(--panel)','fill-opacity':.35,stroke:'var(--muted)','stroke-width':1.3},cube);
    else if(b.kind==='v') el('circle',{cx,cy,r,fill:'url(#gv)',stroke:'var(--vapor-edge)','stroke-width':1.2},cube);
    else el('circle',{cx,cy,r,fill:'url(#gd)',stroke:'var(--drop-edge)','stroke-width':1.2},cube);}
  // 手前の辺
  [[[0,0,0],[1,0,0]],[[1,0,0],[1,1,0]],[[1,1,0],[0,1,0]],[[0,1,0],[0,0,0]],[[1,0,0],[1,0,1]],[[1,1,0],[1,1,1]],
   [[0,1,0],[0,1,1]],[[0,1,1],[1,1,1]],[[1,1,1],[1,0,1]]].forEach(([a,b])=>edge(a,b));
  const t=el('text',{x:150,y:288,'text-anchor':'middle','font-size':13,fill:'var(--muted)'},cube);
  [['○ ',nRoom+'個　','var(--muted)'],['● ','水蒸気 '+nV+'個　','var(--vapor-edge)'],['● ','水滴 '+nL+'個','var(--drop)']]
    .forEach(([m,txt,c])=>{el('tspan',{fill:c},t).textContent=m; el('tspan',{},t).textContent=txt;});
}

// ---- 表示更新 ----
const $=id=>document.getElementById(id);
function render(){
  const {S,V,L,H}=derived();
  $('vT').textContent=fmtT(st.T); $('vS').textContent=S.toFixed(1); $('vV').textContent=V.toFixed(1); $('vL').textContent=L.toFixed(1);
  const dp=dewPoint(st.W); $('dewLab').hidden=$('dewVal').hidden=!st.dew; $('vD').textContent=dp===null?'―':dp.toFixed(1);
  $('fN').textContent=V.toFixed(1); $('fD').textContent=S.toFixed(1); $('fH').textContent=H.toFixed(1);
  $('meter').style.width=Math.min(100,H)+'%'; $('humPanel').hidden=!st.hum;
  drawGraph(); drawCube();
}
const snapT=T=>{T=Math.max(TMIN,Math.min(TMAX,T));return r1(T);};
const snapW=W=>r1(Math.max(0,Math.min(WMAX,W)));

// ---- ドラッグ（動き始めの向きで「気温」か「水の量」かを固定）----
let drag=null;
hit.addEventListener('pointerdown',e=>{hit.setPointerCapture(e.pointerId);hit.style.cursor='grabbing';
  const m=graph.getScreenCTM(); drag={x:e.clientX,y:e.clientY,T:st.T,W:st.W,sx:m.a,sy:m.d,lock:null};});
hit.addEventListener('pointermove',e=>{ if(!drag)return;
  const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
  if(!drag.lock){ if(Math.hypot(dx,dy)<8)return; drag.lock=Math.abs(dx)>Math.abs(dy)?'x':'y'; }
  if(drag.lock==='x') st.T=snapT(drag.T+dx/drag.sx/PW*(TMAX-TMIN));
  else st.W=snapW(drag.W-dy/drag.sy/PH*WMAX);
  render();});
const end=()=>{drag=null;hit.style.cursor='grab';};
hit.addEventListener('pointerup',end); hit.addEventListener('pointercancel',end);

// ---- ボタン ----
document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{st.T=snapT(st.T+(+b.dataset.t));render();});
document.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{st.W=snapW(st.W+(+b.dataset.w));render();});
$('hum').onchange=e=>{st.hum=e.target.checked;render();};
$('drop').onchange=e=>{st.drop=e.target.checked;render();};
$('dew').onchange=e=>{st.dew=e.target.checked;render();};
$('preset').onclick=()=>{st.T=25;st.W=12.8;render();};
render();
