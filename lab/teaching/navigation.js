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

export const links = '<button type="button" data-learn="map-0-3-0"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15"/></svg>阅读教学</button>';
export function contextual(level, field) {
  if (!examLevels.includes(level) || !["R","U"].includes(field.skill)) return "";
  const id = targetFor(level,field.id);
  const label = id ? "本题教法与练习" : "阅读题型索引";
  return '<button class="light" data-learn="'+readingPath(id)+'">'+label+'</button>';
}

// Leave the score form mounted. Never put exam records or student IDs into the reading URL.
export function setupTeaching(workspace) {
  let savedScroll = 0, tag, reader, originControl, seq = 0;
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
    const active = location.hash.startsWith("#reading/");
    if (active && !reader) {
      try {
        const {attachReading} = await import("./reading.js");
        if (token !== seq) return;
        tag = document.createElement("div");
        tag.hidden = true;
        document.body.append(tag);
        reader = attachReading(tag.attachShadow({mode:"open"}), () => go(""));
      } catch (err) {
        tag?.remove();
        tag = null;
        console.error(err);
        alert("无法加载阅读材料，请刷新后重试。");
        go("");
        return;
      }
    }
    if (reader?.stage.open) reader.stage.close();
    if (tag) tag.hidden = !active;
    const wasActive = workspace.hidden;
    workspace.hidden = active;
    if (active) {
      reader.readurl();
      window.scrollTo(0,0);
    } else if (wasActive) {
      window.scrollTo(0,savedScroll);
      originControl?.focus({preventScroll:true});
    }
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-learn]");
    if (b) go("#reading/" + b.dataset.learn);
  });
  window.addEventListener("popstate",route);
  route();
}
