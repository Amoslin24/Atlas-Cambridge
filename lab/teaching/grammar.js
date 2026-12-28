import content from './grammar-content.js';

const {list}=content;
const edges=[];
for (const node of list) {
  for (const id of node.p) edges.push([id,node.k,'建议先学']);
  if (node.more) edges.push([node.k,node.more,'后续迁移']);
  for (const id of node.r) if (node.k < id) edges.push([node.k,id,'对照学习']);
}
const atlas={...content,edges};

export function grammarView(hash) {
  const slug = hash.slice('#grammar/'.length);
  const route = /^path-(\d{1,2})$/.exec(slug);
  if (route && +route[1] >= 1 && +route[1] <= content.routes.length) return [2,null,+route[1]-1];
  const tab = ['','overview','paths','sources'].indexOf(slug);
  if (tab > 0) return [tab,null,-1];
  return [0,list.find(item=>item.id===slug)?.k || 'A12',-1];
}

export function attachGrammar(root,navigate) {
  root.innerHTML = `<link rel="stylesheet" href="${new URL('./grammar.css',import.meta.url)}"><header><div class="home"><button id="merit" type="button">← Merit</button><strong>语法图谱<span>Grammar Atlas</span></strong></div><nav id="nav" aria-label="语法图谱导航"></nav></header><main><aside id="side" class="hideMob"><section><input aria-label="搜索知识点" type="search" id="query" placeholder="搜索语法、例句或编号"><div class="search"><select id="lev" aria-label="阶段"></select><select id="sys" aria-label="语法系统"></select></div><select id="mechanism" aria-label="底层机制"></select><div class="row" style="margin-top:12px"><span id="count" aria-live="polite" class="muted"></span><button class="plain" id="mini">展开目录</button><button class="plain" id="reset">重置</button></div></section><div id="result"></div></aside><article id="page" tabindex="-1"></article></main>
`;
const $=x=>root.getElementById(x),{list,S,M,levels,refs,edges,principles,routes}=atlas,D=Object.fromEntries(list.map(o=>[o.k,o])),page=$('page'),side=$('side'),L=$('lev'),Y=$('sys'),Z=$('mechanism'),Q=$('query'),display=$('result');
const arr=(a,f)=>a.map(f).join(''),title=o=>o.id+'  /  '+S[o.s],link=i=>'<a class="ref" target="_blank" rel="noopener" href="'+refs[i][3]+'">'+refs[i][0]+' ↗</a>';
let picked='A12',mode=0,opened=-1,expanded=false,trail=false,restoring=false;
const navs=['知识图谱','全级总览','教学路径','分级与来源'];
[[L,levels,'全部阶段'],[Y,S,'八个系统'],[Z,M,'全部底层机制']].forEach(([el,options,t])=>el.innerHTML='<option value="">'+t+'</option>'+arr(options,(x,i)=>'<option value="'+i+'">'+x+'</option>'));
const clean=x=>x.toLowerCase().replace(/[’'.,?？。！!\s/：:…+\-]/g,'');
list.forEach(o=>o.search=clean([o.id,o.w,o.t,o.g,o.x,o.q,S[o.s],M[o.m],o.ref].join(' ')));
function indexList(focus=false){
let term=clean(Q.value),a=list.filter(o=>(L.value===''||+L.value===o.a)&&(Y.value===''||+Y.value===o.s)&&(Z.value===''||+Z.value===o.m)&&o.search.includes(term));
if(term)a.sort((a,b)=>score(b)-score(a));
function score(o){return clean(o.id)===term?9:clean(o.t).includes(term)?7:clean(o.w).includes(term)?5:clean(o.x).includes(term)?3:1}
$('count').textContent=a.length+' / '+list.length+' 个知识点';display.innerHTML=arr(a,o=>'<button class="'+(o.k===picked?'on':'')+'" data-go="'+o.k+'"><small>'+o.id+'</small><span>'+o.t+'</span></button>')||'<p class="hint">没有匹配项。请缩短关键词或重置筛选。</p>';
display.scrollTop=0;let hit=display.querySelector('.on');if(focus&&hit)display.scrollTop=hit.offsetTop-display.offsetTop-84;
}
function showList(on){side.classList.toggle('hideMob',!on);$('mini').textContent=on?'收起目录':'展开目录'}
function clearFilters(){Q.value=L.value=Y.value=Z.value=''}
function filter(a,s,m){clearFilters();L.value=a;Y.value=s;Z.value=m;showList(true);let o=list.find(o=>(a===''||+a===o.a)&&(s===''||+s===o.s)&&(m===''||+m===o.m));go(o.k,false);showList(true)}
Q.onfocus=()=>showList(true);Q.oninput=()=>{showList(true);indexList()};Q.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)display.querySelector('button')?.click()};
[L,Y,Z].forEach(el=>el.onchange=()=>{showList(true);indexList()});$('reset').onclick=()=>{clearFilters();showList(true);indexList()};$('mini').onclick=()=>{showList(side.classList.contains('hideMob'));indexList(true)};
function crumb(k,i=null){const o=D[k];return '<button class="branch" data-go="'+k+'" title="'+o.g+'"><small>'+(i===null?'':(i+1)+' · ')+title(o)+'</small><b>'+o.t+'</b>'+(i===null?'':'<i>'+o.x+'</i>')+'</button>'}
function allBefore(o,set=new Set){for(let k of o.p)if(!set.has(k)){allBefore(D[k],set);set.add(k)}return [...set]}
function go(k,collapse=true){if(!D[k])return;if(collapse&&!D[k].search.includes(clean(Q.value)))clearFilters();if(collapse&&[[L,D[k].a],[Y,D[k].s],[Z,D[k].m]].some(([el,v])=>el.value!==""&&+el.value!==v))clearFilters();if(collapse)showList(false);picked=k;expanded=trail=false;render(0);if(collapse)page.focus({preventScroll:true})}
function graph(o){
let n=o.n.length?o.n:o.more?[o.more]:[],root=o.k==='P01'?'能指认身边的人和物':'能分清自己与对方';
const col=(t,ar,empty,kind)=>'<div class="column '+kind+'"><h3>'+t+'</h3><div class="pile">'+(ar.length?arr(ar.slice(0,expanded?999:4),k=>crumb(k)):'<div class="branch done">'+empty+'</div>')+(ar.length>4?'<button class="exp" data-do="more">'+(expanded?'收起':'另有 '+(ar.length-4)+' 项，展开全部')+'</button>':'')+'</div></div>';
return '<div class="graph"><svg id="lines" aria-hidden="true"></svg>'+col('先查什么',o.p,root,'pre')+'<div class="column"><h3>当前目标</h3><div class="pile"><div class="branch core"><small>'+title(o)+'</small>'+o.t+'</div></div></div>'+col(o.more?'迁移到':n.length?'接下来学什么':'独立运用',n,o.q,'post')+'</div>'}
function draw(){
let svg=$('lines');if(!svg||!svg.clientWidth)return;let b=svg.getBoundingClientRect(),mid=root.querySelector('.core').getBoundingClientRect(),y=mid.top-b.top+mid.height/2;
let paths='<defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6" fill="var(--muted)"/></marker></defs>';
for(let el of root.querySelectorAll('.pre .branch,.post .branch')){let a=el.getBoundingClientRect(),f=el.closest('.pre'),x1=(f?a.right:mid.right)-b.left,x2=(f?mid.left:a.left)-b.left-2,v=a.top-b.top+a.height/2,y1=f?v:y,y2=f?y:v,half=(x2+x1)/2;paths+='<path fill="none" stroke="var(--muted)" stroke-width="1.35" marker-end="url(#arrow)" d="M'+x1+' '+y1+' C'+half+' '+y1+' '+half+' '+y2+' '+x2+' '+y2+'"/>'}svg.innerHTML=paths}
const ro=new ResizeObserver(draw);ro.observe(page);window.addEventListener('beforeprint',draw);window.addEventListener('afterprint',draw)
function content(o){let a=allBefore(o),related=routes.map((r,i)=>r.p.includes(o.k)?'<button class="outline" data-route="'+i+'">'+r.t+' ›</button>':'').join('');
return '<div class="row"><div class="tag"><small>'+o.id+'</small>'+levels[o.a]+'　'+S[o.s]+'</div><div class="back"><button data-do="back" '+(!history.state?.grammarFrom?'disabled':'')+'>← 上一页</button><button data-do="copy">复制链接</button><button data-do="print">打印本页</button></div></div><h1>'+o.t+'</h1><p class="logic">'+o.g+'</p><p lang="en" class="eg">'+o.x+'</p><div class="try"><b>换一个情境</b><span>'+o.q+'</span></div><div class="row relation"><h2>知识关系</h2>'+(a.length?'<button class="outline" data-do="trail">'+(trail?'收起完整前置':'追溯全部前置 · '+a.length)+'</button>':'')+'</div>'+graph(o)+(trail?'<div class="panel"><b>从基础到当前目标</b><p class="hint">已合并重复分支，每项基础都排在依赖它的知识点之前。可以跳过已掌握的内容。</p><div class="path">'+arr(a,(k,i)=>crumb(k,i))+'</div></div>':'')+'<h2>放在一起辨析</h2><div class="other">'+arr(o.r,k=>crumb(k))+'</div><p class="hint">点击任一知识点查看它的例句和连接。横向对照不规定先后。</p><div class="thin pair"><div><h3>'+M[o.m]+'</h3><p>'+principles[o.m]+'</p><button class="plain" data-m="'+o.m+'">查找使用同一机制的条目 ›</button></div><div><h3>分级依据</h3><p>'+(o.ref==='教学建议'?'本图建议在 '+levels[o.a]+' 集中练习该用法。':'手册涉及该用法 · '+o.ref+'，教学拆分为本图建议。')+'</p>'+link(o.ref==='教学建议'?4+o.s:1)+'</div></div>'+(related?'<h2>相关教学路径</h2><div class="other">'+related+'</div>':'')}
function overview(){let heat=(n,a,s,max)=>n?'<td><button data-cell="'+a+','+s+'" style="background:rgba(64,52,61,'+(.07+.8*n/max)+');color:'+(n/max>.57?'#fff':'#231d22')+'">'+n+'</button></td>':'<td>—</td>';
let mat=S.map((s,i)=>levels.map((l,j)=>list.filter(o=>o.a===j&&o.s===i).length)),mx=Math.max(...mat.flat());
return '<div class="nums">Pre-A1 至 C2　 /　'+list.length+' 个知识点　 /　'+edges.length+' 条关系</div><h1>八个系统怎样一起工作？</h1><p class="logic">按阶段与主系统查找知识点。点击数字进入对应目录。</p><div class="wide"><table><thead><tr><th>主系统</th>'+arr(levels,l=>'<th>'+l+'</th>')+'<th>总计</th></tr></thead><tbody>'+arr(mat,(row,i)=>'<tr><th>'+S[i]+'</th>'+arr(row,(n,j)=>heat(n,j,i,mx))+heat(row.reduce((a,b)=>a+b), '',i,110)+'</tr>')+'<tr><th>阶段总计</th>'+arr(levels,(l,j)=>heat(list.filter(o=>o.a===j).length,j,'',110))+heat(list.length,'','',600)+'</tr></tbody></table></div><p class="hint">每项只按主系统计一次。空白格表示该阶段没有单列新目标，已有结构仍可继续使用。</p><h2>一句话里的八个系统</h2><p class="eg">The letter that the twins wrote to Mia might never have been sent.</p><div class="cards">'+arr([['P07','还原两个事件，双胞胎写信，有人寄信。'],['D01','might 后接 have，完成结构选 been，被动结构选 sent。'],['D09','have been sent 把寄信定位在推测之前。'],['B15','might 让未寄出成为一种可能，不能断言一定没寄。'],['P14','the 表示读者能辨认谈的是哪一封信。'],['B37','that the twins wrote to Mia 限定 letter，that 作宾语，可省略。'],['F01','先分开主句和关系从句，twins 是 wrote 的主语。'],['C42','以信为话题，用被动让寄信人留在背景。']],([k,t],i)=>'<button data-go="'+k+'"><h3>'+S[i]+'　›</h3><p>'+t+'</p></button>')+'</div><h2>跨系统的前置关系</h2><p class="hint">行是基础，列是目标。点击数字查看具体连接。</p>'+cross()}
function cross(){let grid=S.map((s,i)=>S.map((t,j)=>edges.filter(([x,y,z])=>z==='建议先学'&&D[x].s===i&&D[y].s===j&&i!==j)));let names=['结构','动词','时间','情态','指称','修饰','分句','信息'];return '<div class="wide"><table><tr><th>基础 ↓　目标 →</th>'+arr(names,n=>'<th>'+n+'</th>')+'</tr>'+arr(grid,(row,i)=>'<tr><th>'+S[i]+'</th>'+arr(row,(es,j)=>es.length?'<td><button style="background:var(--lav)" data-cross="'+i+','+j+'">'+es.length+'</button></td>':'<td>—</td>')+'</tr>')+'</table></div><div id="bridges"></div>'}
function paths(){return '<div class="nums">15 条教学路径</div><h1>从学生的表现反查知识点</h1><p>每条路径选取一组相关条目，允许跨级和跳步。点开其中任一项可进入它的完整关系图。</p>'+arr(routes,(r,i)=>'<details class="detail" data-idx="'+i+'" '+(i===opened?'open':'')+'><summary><small>'+String(i+1).padStart(2,'0')+'</small>'+r.t+'</summary><p>'+r.b+'</p><div class="path">'+arr(r.p,(k,j)=>crumb(k,j))+'</div><div class="try"><b>独立产出</b><span>'+r.u+'</span></div>'+([4,5].includes(i)?'<div class="readLinks"><button class="outline" data-do="reading">阅读教学 · PET Part 4 ›</button></div>':'')+'</details>')}
function sources(){return '<h1>如何理解这些级别</h1><p class="logic">这张图按教学用途拆分现代通用英语的核心结构和高阶用法。阶段表示适合集中练习的目标。首次接触、能看懂和能独立使用可能相隔很久。</p><div class="panel"><p>'+list.filter(o=>o.ref!=='教学建议').length+' 个条目标注了剑桥少儿英语教师手册的考查范围。标注只说明手册列有相应结构或用法，不代表其中的分析和练习要求都出自手册。</p><p>其他分级、六个机制的归类、关系和路径属于教学设计。C2 侧重语境、精度和文体控制。图谱没有穷举所有方言、惯用搭配或 English Grammar Profile 细项。</p></div><h2>三种关系</h2>'+arr([['建议先学','从基础指向目标。回溯全部前置时只沿这种关系。'],['对照学习','两个方向都可查，统计只计一次。'],['后续迁移','将已经学过的结构用于另一个任务，不要求先修。']],([k,v])=>'<p class="detail"><b>'+k+'　'+edges.filter(x=>x[2]===k).length+' 条</b>　'+v+'</p>')+'<h2>六个底层机制</h2><div class="cards">'+arr(M,(t,i)=>'<button data-m="'+i+'"><h3>'+t+' ›</h3><p>'+principles[i]+'</p></button>')+'</div><h2>分级与语法参考</h2><p class="hint">图谱可离线使用。打开下列原始资料需要联网。</p><div class="cards">'+arr(refs,(r,i)=>'<div>'+link(i)+'<small>'+r[1]+'</small><p>'+r[2]+'</p></div>')+'</div>'}
function compare(o){
const back=edges.filter(([k,j,t])=>j===o.k&&t==='后续迁移').map(e=>e[0])
return content(o).replace('<div class="other">'+arr(o.r,k=>crumb(k))+'</div>','<div class="cards">'+arr(o.r,k=>'<button data-go="'+k+'"><h3>'+D[k].id+'　'+D[k].t+' ›</h3><p style="font:18px/1.45 Georgia,serif;color:var(--clay)">'+D[k].x+'</p><p>'+D[k].g+'</p></button>')+'</div>')+(back.length?'<h2>也可从这些任务迁移过来</h2><div class="other">'+arr(back,k=>crumb(k))+'</div>':'')
}
function render(v,keep=false){let y=page.scrollTop,h=window.scrollY;mode=v;if(!keep&&!restoring) remember();$('nav').innerHTML=arr(navs,(s,i)=>'<button aria-current="'+(mode===i?'page':'false')+'" class="'+(mode===i?'sel':'')+'" data-nav="'+i+'">'+s+'</button>');side.hidden=mode!==0;page.classList.toggle('full',!!v);if(!mode)indexList(true);
page.innerHTML=mode===0?compare(D[picked]):mode===1?overview():mode===2?paths():sources();page.scrollTop=keep?y:0;window.scrollTo(0,keep?h:0);requestAnimationFrame(draw)}
root.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;let v=b.dataset;
if(v.go){let route=b.closest('details');if(route)opened=+route.dataset.idx;go(v.go)}
if(v.nav!==undefined){if(v.nav==='2'&&opened<0)opened=0;render(+v.nav)}
if(v.cell!==undefined){let [a,s]=v.cell.split(',');filter(a,s,'')}
if(v.m!==undefined)filter('','',v.m)
if(v.route!==undefined){opened=+v.route;render(2);root.querySelector('details[open]')?.scrollIntoView({block:'start'})}
if(v.cross){let [a,s]=v.cross.split(',').map(Number);$('bridges').innerHTML='<h2>'+S[a]+' → '+S[s]+'</h2>'+arr(edges.filter(([x,y,z])=>z==='建议先学'&&D[x].s===a&&D[y].s===s),([x,y])=>'<div class="pair thin">'+crumb(x)+crumb(y)+'</div>');$('bridges').scrollIntoView({block:'start'})}
if(v.do==='print')window.print();if(v.do==='trail'){trail=!trail;render(0,true)}if(v.do==='more'){expanded=!expanded;render(0,true)}
if(v.do==='back' && history.state?.grammarFrom) history.back();
if(v.do==='copy') copyLink(b);
if(v.do==='reading') navigate('#reading/compare-4-1-0');
if(b.id==='merit') navigate('');
});

function slug(){
  if (mode===0) return D[picked].id;
  if (mode===2 && opened>=0) return 'path-'+(opened+1);
  return ['', 'overview', 'paths', 'sources'][mode];
}
function remember(){
  const hash='#grammar/'+slug();
  if(location.hash!==hash) history.pushState({grammarFrom:true},'',hash);
}
async function copyLink(button){
  const url=new URL(location.href);
  url.hash='grammar/'+slug();
  url.search='';
  try {
    await navigator.clipboard.writeText(url.href);
    button.textContent='已复制';
    setTimeout(()=>{button.textContent='复制链接'},1600);
  } catch {window.prompt('复制语法图谱链接',url.href)}
}
root.addEventListener('toggle',event=>{
  const item=event.target;
  if(mode!==2 || !item.isConnected || item.dataset.idx===undefined) return;
  if(item.open) opened=+item.dataset.idx;
  else if (opened===+item.dataset.idx) opened=-1;
  history.replaceState(history.state,'','#grammar/'+slug());
},true);
function readurl(){
  const [tab,k,i]=grammarView(location.hash);
  if(k) picked=k;
  opened=i;
  expanded=trail=false;
  restoring=true;
  if(k) {
    clearFilters();
    showList(false);
  }
  render(tab);
  restoring=false;
  if(i>=0) root.querySelector('details[open]')?.scrollIntoView({block:'start'});
  if(window.innerWidth>820) page.focus({preventScroll:true});
}
return {readurl};
}
