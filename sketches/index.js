const modes = [...document.querySelectorAll(".mode")];
const finePointer = window.matchMedia("(pointer: fine)").matches;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let opening = false;

function destination(file, embed) {
  const params = new URLSearchParams(location.search);
  params.delete("embed");
  params.delete("rev");
  if (embed) params.set("rev", "3");
  const query = params.toString();
  return query ? file + "?" + query : file;
}

for (const mode of modes) {
  mode.querySelector("iframe").src = destination(mode.dataset.page, true);
}

const akenLink = document.getElementById("aken-link");
if (akenLink) akenLink.href = destination("aken.html", false);

function select(mode) {
  if (opening) return;
  for (const item of modes) {
    const on = item === mode;
    item.classList.toggle("is-active", on);
    if (on) item.setAttribute("aria-current", "true");
    else item.removeAttribute("aria-current");
  }
}

function openMode(mode) {
  if (opening) return;
  select(mode);
  const href = destination(mode.dataset.page, false);
  if (reduceMotion) {
    location.href = href;
    return;
  }
  opening = true;
  document.body.classList.add("is-opening");
  window.setTimeout(() => {
    location.href = href;
  }, 700);
}

for (const mode of modes) {
  if (finePointer) {
    mode.addEventListener("pointerenter", () => select(mode));
  }
  mode.addEventListener("focus", () => select(mode));
  mode.addEventListener("click", (event) => {
    event.preventDefault();
    if (!finePointer && !mode.classList.contains("is-active")) {
      select(mode);
      return;
    }
    openMode(mode);
  });
}

document.addEventListener("keydown", (event) => {
  if (opening) return;
  const current = modes.findIndex((mode) => mode.classList.contains("is-active"));
  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    event.preventDefault();
    const next = modes[(current + 1) % modes.length];
    select(next);
    next.focus();
  } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    event.preventDefault();
    const next = modes[(current + modes.length - 1) % modes.length];
    select(next);
    next.focus();
  } else if (event.key === "Enter") {
    event.preventDefault();
    openMode(modes[current]);
  }
});
