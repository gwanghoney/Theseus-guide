"use strict";
const one = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const root = document.documentElement;
root.classList.add("js");

let dark = matchMedia("(prefers-color-scheme: dark)").matches;
try { dark = (localStorage.getItem("theseus-theme") || (dark ? "dark" : "light")) === "dark"; } catch (_) {}
root.classList.toggle("dark", dark);
one("#theme").onclick = () => {
  const now = root.classList.toggle("dark");
  try { localStorage.setItem("theseus-theme", now ? "dark" : "light"); } catch (_) {}
};
one("#print").onclick = () => window.print();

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
const chapters = all("main section");
const links = all("nav a");
let active, pending;
function locate() {
  pending = false;
  const last = window.scrollY + window.innerHeight >= root.scrollHeight - 5;
  const index = last ? chapters.length : chapters.filter(section => section.getBoundingClientRect().top < 120).length;
  if (active === links[index]) return;
  if (active) active.removeAttribute("aria-current");
  active = links[index];
  active.setAttribute("aria-current", "location");
}
window.addEventListener("scroll", () => {
  if (!pending) { pending = true; requestAnimationFrame(locate); }
}, {passive: true});
window.addEventListener("resize", locate);
locate();

all(".copy").forEach(button => {
  button.hidden = false;
  const code = button.closest(".snippet").querySelector("code");
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "복사됨";
    } catch (_) {
      const selected = window.getSelection();
      selected.selectAllChildren(code);
      button.textContent = "선택됨 · Ctrl+C";
    }
    setTimeout(() => { button.textContent = "복사"; }, 2600);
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
const entries = all("section h2,section h3,section p,section li,section tbody tr,section pre").map((el, i) => {
  const section = el.closest("section");
  const title = section.querySelector("h2").lastChild.textContent;
  if (!el.id) el.id = el.tagName === "H2" ? "" : section.id + "-item-" + i;
  const label = el.tagName === "TR" ? Array.from(el.cells, c => c.textContent).join(" · ") : el.textContent;
  const text = label.replace(/\s+/g, " ").trim();
  return {id: el.id || section.id, text, title, heading: el.tagName === "H2", key: text.toLowerCase()};
});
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
