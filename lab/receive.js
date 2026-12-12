import { validate, storageKey } from "./model.js";

// Pin the source origin without listing the owner's private URL in this public repository.
const sourceHash = "29c42a528ed0ed72af3e53900a5b719cc6121b01f9c1cb3979ca3e1041cc0419";
export async function receive(context) {
  const { base, show, update, run } = context;
  const key = location.hash.slice("#receive=".length);
  const parent = window.opener;
  history.replaceState(null, "", location.pathname + "?space=class");
  const fallback = () =>
    show(
      `<h2>请打开刚下载的备份</h2><p>浏览器未连接两个页面。选择实验站导出的 JSON 文件，核对后导入。</p><button class="primary" data-act="legacy">导入或恢复备份 · JSON</button>`,
    );
  if (!parent || !/^[\da-f-]{36}$/.test(key)) {
    fallback();
    return;
  }
  show('<h2 id="waitingClass">正在接收实验站备份…</h2><p>若已下载 JSON，也可关闭本窗口后手动导入。</p>');
  const waiting = document.getElementById("waitingClass");
  const stop = () => {
    clearTimeout(timer);
    window.removeEventListener("message", read);
  };
  const timer = setTimeout(() => {
    stop();
    if (waiting.isConnected) fallback();
  }, 18000);
  async function read(event) {
    if (
      event.source !== parent ||
      event.data?.type !== "merit-data" ||
      event.data.key !== key ||
      !waiting.isConnected
    )
      return;
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(event.origin));
    if (Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("") !== sourceHash)
      return;
    stop();
    if (!waiting.isConnected) return;
    window.opener = null;
    await run(async () => {
      waiting.textContent = "正在核对备份";
      const next = validate(JSON.parse(event.data.file));
      if (next.demo || !next.exams.length) throw Error("没有可转入的真实考试。");
      if (base !== localStorage.getItem(storageKey)) throw Error("另一页刚保存了成绩，请刷新后导入备份。");
      if (base !== null) {
        const { restoreScreen } = await import("./foundation.js?v=2");
        if (waiting.isConnected) await restoreScreen(context, next);
        return;
      }
      await update(next, next.exams[0].id, "group", "已转入实验站成绩");
      const stored = JSON.parse(localStorage.getItem(storageKey));
      if (
        JSON.stringify(stored.exams) !== JSON.stringify(next.exams) ||
        JSON.stringify(stored.people) !== JSON.stringify(next.people)
      )
        throw Error("请核对当前数据，原站备份仍保留。");
      const sets = [...new Set(stored.exams.map((e) => e.set))].sort();
      show(
        '<h2>已转入我的班级</h2><p id="movedSets"></p><p>其他已打开的新站页面请刷新后使用。</p><button class="primary" data-act="close">查看成绩</button>',
      );
      document.querySelector("#movedSets").textContent =
        Object.keys(stored.people).length + " 份档案 · " + sets.join("、");
    });
  }
  window.addEventListener("message", read);
  // The request contains only a random handshake nonce. No records are sent here.
  parent.postMessage({ type: "merit-ready", key }, "*");
}
