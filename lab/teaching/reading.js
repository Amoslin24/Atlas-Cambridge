import library from './reading-content.js'
export function attachReading(root,exit,openGrammar){
  root.innerHTML=`<link rel="stylesheet" href="${new URL('./reading.css',import.meta.url)}">`+"<header><div class=\"brand\"><button class=\"back\" data-exit aria-label=\"返回 Merit\">← Merit</button><svg width=\"38\" height=\"36\" viewBox=\"0 0 40 36\" fill=\"none\" stroke=\"#ecbb72\" stroke-width=\"2\"><path d=\"M2 8v20q10-1 18 5 8-6 18-5V8M20 30Q14 24 6 24V4Q15 4 20 10Q25 4 34 4V24Q26 24 20 30V10\"/></svg><span>阅读教学<small>Cambridge Reading</small></span></div><nav><button data-view=\"compare\">能力对比</button><button data-view=\"map\">进阶总表</button><button data-view=\"exam\">题型索引</button><button data-view=\"guide\">教学指南</button></nav><button id=\"print\" aria-label=\"打印本页\"><svg width=\"19\" height=\"19\" viewBox=\"0 0 24 24\" stroke=\"currentColor\" stroke-width=\"1.6\" fill=\"none\"><path d=\"M6 9V3H18V9M6 17H3V9H21V17H18M6 14H18V22H6Z\"/></svg><span>打印</span></button></header>\n<main id=\"app\"></main><dialog id=\"stage\"></dialog>"
const {data,parts,levels,cefr,times,refs}=library, $=s=>root.querySelector(s), app=$('#app'), stage=$('#stage')
let i=0,t=0,l=0,page='compare',m=0
const num=j=>String(j+1).padStart(2,'0'), split=s=>s.replace(/   (?=[A-D]  )/g,' / ').split(' / ').map(p=>'<p class="en">'+p+'</p>').join('')
const names=['示范例题','怎么教','怎么练','独立检测']
function lv(j,p=''){return '<div class="lv">'+levels[j]+'<span>'+cefr[j]+'</span><small>'+p+'</small></div>'}
function head(j){let a=data[i].levels[j];return '<div class="pad">'+lv(j,(i===9&&j<2?'预备练习':'Part '+a[1].replaceAll(',',' · ')))+'<h2>'+a[0]+'</h2></div>'}
function exercise(a,x){return x===0?split(a[4])+'<div class="ask">'+split(a[5])+'</div>':split(a[9])}
function key(a,x){return '<div class="answer" hidden><strong>'+ (x===0?a[6]:a[10])+'</strong>'+(x===0?a[7]:a[11])+'</div>'}
function card(a,j){
let b=t===1?'<div class="part">教师示范</div>'+a[2]+'<div class="quote">'+a[3]+'</div><div class="part bottom">观察学生能否做到</div>'+a[11]:t===2?'<div class="part">同伴练习</div>'+a[8]+'<div class="part bottom">练习所用例题</div>'+exercise(a,0)+key(a,0):exercise(a,t)+key(a,t)
return '<article class="l'+j+(j===l?' selected':'')+'" '+(l!==j&&l!==3?'hidden':'')+'>'+head(j)+'<div class="pad text">'+b+'</div><div class="tools">'+(t===1?'<button class="action" data-tab="0">回看例题</button>':'<button class="action" data-reveal>查看解析</button>')+'<button class="outline" data-show="'+j+'">课堂投屏 ⤢</button></div></article>'
}
function compare(){
let d=data[i],pick=data.map((a,j)=>'<option value="'+j+'" '+(j===i?'selected':'')+'>'+num(j)+'　'+a.name+'　'+a.en+'</option>').join('')
return '<div class="layout"><aside><div class="row">阅读能力<span>10 项</span></div>'+data.map((a,j)=>'<button data-id="'+j+'" class="'+(j===i?'on':'')+'"><i>'+num(j)+'</i><span>'+a.name+'<small>'+a.en+'</small></span></button>').join('')+'</aside><section><div class="mob"><select aria-label="选择阅读能力" id="pick">'+pick+'</select></div><div class="top"><h1>'+d.name+'<em>'+d.en+'</em></h1><div class="arrows"><button aria-label="上一项" data-id="'+((i+9)%10)+'">←</button><button aria-label="下一项" data-id="'+((i+1)%10)+'">→</button></div></div><p class="lead">'+d.q+'</p><p class="desc">'+d.progress+'</p><div class="bar"><div class="seg">'+names.map((a,j)=>'<button data-tab="'+j+'" class="'+(t===j?'on':'')+'">'+a+'</button>').join('')+'</div>'+(t===1?'':'<button class="outline" data-all>展开全部解析</button>')+'</div><div class="mobilelv">'+[...levels,'全部'].map((a,j)=>'<button data-level="'+j+'" class="'+(j===l?'on':'')+'">'+a+'</button>').join('')+'</div><div class="grid">'+d.levels.map(card).join('')+'</div><p class="note">原创短题用于分步训练。Part 标注能力可迁移的题型，例题长度与选项数经过精简。</p></section></div>'}
function exams(){return '<div class="intro"><h1>题型索引</h1><p class="lead">选一个 Part，直接查看相关能力的三级例题。</p><p class="desc">FCE 的 Part 1、5、6、7 计入阅读，Part 2、3、4 计入语言运用。</p></div><div class="grid">'+parts.map((list,j)=>'<article class="exam l'+j+'"><div class="pad">'+lv(j)+'<div class="sub">'+times[j]+'</div></div>'+list.map(([name,n,id,desc],k)=>'<button data-go="'+id+'" data-l="'+j+'"><div class="row"><b>Part '+(k+1)+'　'+name+'</b><small>'+n+' 题</small></div><p class="sub">'+desc+'</p><small>'+data[id].name+' →</small></button>').join('')+'</article>').join('')+'</div>'}
function guide(){return '<section class="guide"><h1>怎样用一组题教会一项能力</h1><p class="lead">先让每个人独立试一次。答对以后，听听学生能否说清证据。</p><h2>8 分钟课堂练习</h2>'+[['0–2 分钟','在「示范例题」打开课堂投屏。每人写答案并划出依据，先不展示解析。'],['2–4 分钟','观察分歧。看不懂词块就换成简单英语，找错关系就追问前后证据。若全班已有把握，直接进入新题。'],['4–6 分钟','使用「怎么练」中的同伴任务。两人交换判断，指出哪个词会使答案改变。'],['6–8 分钟','投屏「独立检测」，撤去提示。每人交一条答案和一条依据。如学生需要帮助，先记录卡点，提示后再试。'],['下次课','用新文本检查同一能力。只记录仍需提示的人和卡住的位置。']].map(([a,b])=>'<div class="row"><b>'+a+'</b><span>'+b+'</span></div>').join('')+'<h2>学生自查 READ</h2><p>Read for meaning　读懂大意<br>Examine the question　明确要找什么<br>Analyse the evidence　分析依据<br>Double-check　回读核对</p><p>匹配题可以先读问题。填空题要读完整句，并检查语法与搭配。READ 是课堂记忆法。</p><h2>资料与适用范围</h2><p>本手册为独立教学设计。考试结构依据 Cambridge English 官方资料，能力分组、教学步骤和短题为原创课堂材料。短题表现不能换算为考试分数。</p>'+refs.map(([a,url,c])=>'<a href="'+url+'" target="_blank" rel="noopener">'+a+' ↗</a><span class="desc">'+c+'</span>').join('')+'</section>'}
function matrix(){return '<div class="intro"><h1>阅读能力进阶总表</h1><p class="lead">横看同一能力如何加深，纵看每一级的教学重点。选择一行查看教法。</p></div><div class="matrix"><div class="mrow mhead"><b>阅读能力</b>'+levels.map((a,j)=>'<b class="l'+j+(j===l?' selected':'')+'">'+a+'　'+cefr[j]+'</b>').join('')+'</div>'+data.map((a,j)=>'<button class="mrow" data-matrix="'+j+'"><b>'+num(j)+'　'+a.name+'</b>'+a.levels.map((z,k)=>'<span class="l'+k+'"><small>'+levels[k]+'</small>'+z[0]+'</span>').join('')+'</button>').join('')+'</div>'}
function draw(){
root.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.view===page))
app.innerHTML=page==='compare'?compare():page==='exam'?exams():page==='map'?matrix():guide()
if (page==='compare' && (i===4 || i===8) && openGrammar) {
  const links = document.createElement('div');
  links.className = 'row';
  links.style.cssText = 'flex-wrap:wrap;gap:10px;margin:14px 0';
  const options = i===4
    ? [['path-5','语法图谱 · 前文指代'],['path-6','语法图谱 · 逻辑关系']]
    : [['overview','语法图谱 · 全级总览'],['path-11','语法图谱 · 拆解长句']];
  for (const [id, label] of options) {
    const button = document.createElement('button');
    button.className = 'outline';
    button.textContent = label;
    button.onclick = () => openGrammar(id);
    links.append(button);
  }
  app.querySelector('.desc').after(links);
}
}
function goto(p,j=i,k=l,x=t){page=p;i=j;l=k;t=x;let hash='reading/'+[p,i,l,t].join('-');if(location.hash.slice(1)!==hash)history.pushState(history.state,'','#'+hash);draw()}
function readurl(){let [p,a,b,c]=location.hash.slice('#reading/'.length).split('-');page=['compare','exam','guide','map'].includes(p)?p:'compare';i=/^[0-9]$/.test(a)?+a:0;l=/^[0-3]$/.test(b)?+b:0;t=/^[0-3]$/.test(c)?+c:0;draw()}
function show(j,x){m=j;let a=data[i].levels[j];stage.className='l'+j;stage.innerHTML='<div class="row">'+lv(j)+'<button data-close class="outline">关闭 ×</button></div>'+exercise(a,x)+key(a,x)+'<div class="row bottom"><button class="action" data-reveal>查看解析</button><button class="outline" data-switch="'+(x===0?3:0)+'">'+(x===0?'独立检测 →':'← 示范例题')+'</button></div>';if(!stage.open)stage.showModal();stage.scrollTop=0}
function reveal(b,v){let box=b.closest('article,dialog').querySelector('.answer');box.hidden=!v;b.textContent=v?'收起解析':'查看解析';b.setAttribute('aria-expanded',v)}
function sync(){let a=$('[data-all]');if(a)a.textContent=$('main .answer[hidden]')?'展开全部解析':'收起全部解析'}
root.addEventListener('click',e=>{
let b=e.target.closest('button');if(!b)return;let d=b.dataset
if('exit'in d)exit()
else if('view'in d)goto(d.view)
else if('id'in d)goto('compare',+d.id)
else if('tab'in d)goto('compare',i,l,+d.tab)
else if('level'in d)goto('compare',i,+d.level)
else if('matrix'in d){goto('compare',+d.matrix,3,1);window.scrollTo(0,0)}
else if('go'in d){goto('compare',+d.go,+d.l,0);window.scrollTo(0,0)}
else if('reveal'in d){reveal(b,b.closest('article,dialog').querySelector('.answer').hidden);sync()}
else if('all'in d){let v=!!$('main .answer[hidden]');root.querySelectorAll('main [data-reveal]').forEach(z=>reveal(z,v));sync()}
else if('show'in d)show(+d.show,t===3?3:0)
else if('switch'in d)show(m,+d.switch)
else if('close'in d)stage.close()
else if(b.id==='print')window.print()
})
app.onchange=e=>{if(e.target.id==='pick')goto('compare',+e.target.value)}
return {readurl,stage}

}
