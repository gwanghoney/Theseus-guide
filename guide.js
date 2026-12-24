"use strict";
const one = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const root = document.documentElement;
root.classList.add("js");

let dark = matchMedia("(prefers-color-scheme: dark)").matches;
try { dark = (localStorage.getItem("theseus-theme") || (dark ? "dark" : "light")) === "dark"; } catch (_) {}
root.classList.toggle("dark", dark);
one("#theme").setAttribute("aria-pressed", String(dark));
one("#theme").onclick = () => {
  const now = root.classList.toggle("dark");
  one("#theme").setAttribute("aria-pressed", String(now));
  try { localStorage.setItem("theseus-theme", now ? "dark" : "light"); } catch (_) {}
};
one("#print").onclick = () => window.print();
let closedForPrint = [];
window.addEventListener("beforeprint", () => {
  closedForPrint = all("details:not([open])");
  closedForPrint.forEach(el => { el.open = true; });
  all("figure img").forEach(img => { img.loading = "eager"; });
});
window.addEventListener("afterprint", () => {
  closedForPrint.forEach(el => { el.open = false; });
});

const menu = one("#menu");
const side = one("#side");
function showMenu(open) {
  side.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.onclick = () => showMenu(!side.classList.contains("open"));
document.addEventListener("click", event => {
  if (event.target.closest("nav a") || !event.target.closest("#side, #menu")) showMenu(false);
});
const links = all("nav a");
const targets = links.map(link => document.getElementById(link.hash.slice(1)));
let active, pending;
function locate() {
  pending = false;
  const last = window.scrollY + window.innerHeight >= root.scrollHeight - 5;
  let index = last ? links.length - 1 : 0;
  while (index + 1 < targets.length && targets[index + 1].getBoundingClientRect().top < 120) index++;
  if (active === links[index]) return;
  if (active) active.removeAttribute("aria-current");
  active = links[index];
  active.setAttribute("aria-current", "location");
  if (active.offsetTop < side.scrollTop || active.offsetTop + active.offsetHeight > side.scrollTop + side.clientHeight) {
    side.scrollTop = active.offsetTop - side.clientHeight / 2;
  }
}
function scheduleLocate() {
  if (!pending) { pending = true; requestAnimationFrame(locate); }
}
window.addEventListener("scroll", scheduleLocate, {passive: true});
window.addEventListener("resize", locate);
document.addEventListener("toggle", scheduleLocate, true);
// Opening a deep-linked screenshot can move the bottom of the page without scrolling.
if (window.ResizeObserver) new ResizeObserver(scheduleLocate).observe(one("main"));
else document.addEventListener("load", scheduleLocate, true);
locate();

all(".copy, #quick-copy").forEach(button => {
  button.hidden = false;
  const label = button.textContent;
  const code = button.id === "quick-copy" ? one("#launch pre code") : button.closest(".snippet").querySelector("code");
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "복사됨";
    } catch (_) {
      code.scrollIntoView({block: "center"});
      const selected = window.getSelection();
      selected.selectAllChildren(code);
      button.textContent = "선택됨 · Ctrl+C";
    }
    setTimeout(() => { button.textContent = label; }, 2600);
  };
});

const viewer = one("#viewer");
const search = one("#search");
const input = one("#search input");
const matches = one("#matches");
all(".preview button").forEach(button => {
  button.onclick = () => {
    const name = button.dataset.image;
    const link = one(".preview a");
    link.href = name;
    link.setAttribute("aria-label", button.textContent + " 크게 보기");
    link.querySelector("img").src = name;
    link.querySelector("img").alt = one('figure a[href="' + name + '"] img').alt;
    all(".preview button").forEach(other => other.setAttribute("aria-pressed", String(button === other)));
  };
});
all(".zoom").forEach(link => {
  link.onclick = event => {
    if (!viewer.showModal || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const image = link.querySelector("img");
    one("#viewer img").src = one("#viewer a").href = image.src;
    one("#viewer img").alt = one("#viewer span").textContent = image.alt;
    viewer.showModal();
  };
});
all("dialog").forEach(dialog => {
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  dialog.onclick = event => {
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  };
});

// Search only this page. Each result points to its matching paragraph or row.
function paragraphId(topic, text) {
  // Keep links stable when unrelated paragraphs move or are inserted.
  let hash = 2166136261;
  for (let i = 0; i < text.length; ++i) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  const base = topic + "-p-" + (hash >>> 0).toString(36);
  let id = base;
  for (let n = 2; document.getElementById(id); ++n) id = base + "-" + n;
  return id;
}
const entries = all("section h2,section h3,section h4,section summary,section p,section li,section tbody tr,section pre").map(el => {
  const section = el.closest("section");
  const topic = el.closest("#start details, .step") || section;
  const title = topic.querySelector("h2,h3,summary").lastChild.textContent;
  const heading = el.tagName === "H2" || (el.parentElement === topic && el.matches("h3,summary"));
  const label = el.tagName === "TR" ? Array.from(el.cells, c => c.textContent).join(" · ") : el.textContent;
  const text = label.replace(/\s+/g, " ").trim();
  if (!el.id && !heading) el.id = paragraphId(topic.id || section.id, text);
  return {id: el.id || topic.id, text, title, heading, key: text.toLowerCase()};
});
// Open the matching instructions for links from the sidebar, search or another site.
function reveal() {
  const id = location.hash.slice(1);
  let target = document.getElementById(id) || document.getElementById(id.replace(/-item-\d+$/, ""));
  if (!target) return;
  if (target.dataset.topic) target = document.getElementById(target.dataset.topic);
  // Reveal the requested item, leaving optional commands inside a linked section collapsed.
  for (let el = target; el; el = el.parentElement) {
    if (el.tagName === "DETAILS") el.open = true;
  }
  target.scrollIntoView({block: "start"});
}
window.addEventListener("hashchange", reveal);
document.addEventListener("click", event => {
  const link = event.target.closest('a[href^="#"]');
  if (link && link.hash === location.hash && !event.ctrlKey && !event.metaKey) reveal();
});
reveal();
function results() {
  matches.replaceChildren();
  const query = input.value.trim().toLowerCase();
  const words = query.split(/\s+/);
  const hits = entries.filter(e => query ? words.every(w => e.key.includes(w)) : e.heading);
  for (const hit of hits) {
    const a = document.createElement("a");
    a.href = "#" + hit.id;
    const title = document.createElement("strong");
    title.textContent = hit.title;
    a.append(title);
    if (!hit.heading) {
      const start = Math.max(0, hit.key.indexOf(words[0]) - 38);
      a.append((start ? "… " : "") + hit.text.slice(start, start + 130) + (hit.text.length > start + 130 ? " …" : ""));
    }
    a.onclick = () => search.close();
    matches.append(a);
  }
  if (!hits.length) matches.append("일치하는 내용이 없습니다. 다른 단어로 검색하세요.");
  matches.scrollTop = 0;
}
function openSearch() {
  showMenu(false);
  if (typeof search.showModal !== "function") {
    all("main details").forEach(item => { item.open = true; });
    const find = one("#find");
    find.setAttribute("aria-label", "전체 펼침 · Ctrl+F로 검색");
    find.textContent = "Ctrl+F로 검색";
    return;
  }
  search.showModal();
  input.focus();
  input.select();
  results();
}
one("#find").onclick = openSearch;
input.oninput = results;
input.onkeydown = event => {
  if (event.isComposing) return;
  const first = matches.querySelector("a");
  if (event.key === "Enter" && first) { event.preventDefault(); first.click(); }
  if (event.key === "ArrowDown" && first) { event.preventDefault(); first.focus(); }
};
document.addEventListener("keydown", event => {
  if (event.key === "Escape") showMenu(false);
  if (search.open || viewer.open || event.isComposing) return;
  if (event.key === "/" || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")) {
    event.preventDefault();
    openSearch();
  }
});
