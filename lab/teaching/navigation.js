const examLevels = ["KET","PET","FCE"];
export function targetFor(level,id) {
  const idx=examLevels.indexOf(level);
  const valid= [/^R[1-5]$/, /^R[1-6]$/, /^(R[1567]|U[234])$/];
  if(idx<0||!valid[idx].test(id)) return "";
  return level+"-"+id;
}
export function readingPath(target) {
  const [level,id]=target.split("-");
  if(!targetFor(level,id))return "exam-0-0-0";
  const j=examLevels.indexOf(level);
  const skill=[[0,2,1,7,8],[0,2,5,4,7,8],[7,8,9,3,5,4,2]][j][Number(id[1])-1];
  return "compare-"+skill+"-"+j+"-0";
}

export const links = '<button type="button" data-learn="map-0-3-0"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15"/></svg>阅读教学</button>' +
  '<button type="button" data-grammar="A1-12"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M7 12h5m5-7h-5v14h5"/><circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/></svg>语法图谱</button>';
export function contextual(level, field) {
  if (!examLevels.includes(level) || !["R","U"].includes(field.skill)) return "";
  const id = targetFor(level,field.id);
  const label = id ? "本题教法与练习" : "阅读题型索引";
  return '<button class="light" data-learn="'+readingPath(id)+'">'+label+'</button>';
}

// Both teaching views leave the score editor mounted. URLs contain only lesson identifiers.
export function setupTeaching(workspace) {
  let savedScroll = 0, originControl, seq = 0;
  const views = new Map();
  function go(hash) {
    if (!workspace.hidden) {
      savedScroll = window.scrollY;
      originControl = document.activeElement;
    }
    history.pushState(null, "", location.pathname + location.search + hash);
    route();
  }
  async function route() {
    const token = ++seq;
    const active = location.hash.startsWith('#reading/') ? 'reading'
      : location.hash.startsWith('#grammar/') ? 'grammar' : '';
    if (active && !views.has(active)) {
      let tag;
      try {
        const grammar = active === 'grammar';
        const mod = grammar ? await import('./grammar.js?v=1') : await import('./reading.js?v=grammar1');
        if (token !== seq) return;
        tag = document.createElement('div');
        tag.hidden = true;
        tag.lang = 'zh-CN';
        tag.setAttribute('translate','no');
        document.body.append(tag);
        const shadow = tag.attachShadow({mode:'open'});
        const view = grammar ? mod.attachGrammar(shadow,go)
          : mod.attachReading(shadow,() => go(''), id => go('#grammar/'+id));
        views.set(active,{tag,view});
      } catch (error) {
        tag?.remove();
        if (token !== seq) return;
        console.error(error);
        alert('无法加载'+(active==='grammar'?'语法图谱':'阅读材料')+'，请刷新后重试。');
        history.replaceState(null,'',location.pathname+location.search);
        return route();
      }
    }
    for(const [name,{tag,view}] of views){
      if(view.stage?.open) view.stage.close();
      tag.hidden = active !== name;
    }
    const wasActive = workspace.hidden;
    workspace.hidden = Boolean(active);
    if (active) {
      window.scrollTo(0,0);
      views.get(active).view.readurl();
    } else if (wasActive) {
      window.scrollTo(0,savedScroll);
      originControl?.focus({preventScroll:true});
    }
  }
  workspace.addEventListener('click', e => {
    const b=e.target.closest('[data-learn],[data-grammar]');
    if (b) go(b.hasAttribute('data-grammar') ? '#grammar/'+b.dataset.grammar : '#reading/'+b.dataset.learn);
  });
  window.addEventListener('popstate',route);
  route();
}
