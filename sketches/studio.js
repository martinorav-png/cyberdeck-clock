const PAGES = ["varv.html", "aken.html", "kauss.html"];

function hueOf(degrees) {
  return ((degrees % 360) + 360) % 360;
}

function fitCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function studio(draw) {
  if (new URLSearchParams(location.search).has("rev")) {
    document.body.classList.add("embed");
  }

  const back = document.querySelector(".back");
  if (back) {
    const params = new URLSearchParams(location.search);
    params.delete("rev");
    params.delete("embed");
    const query = params.toString();
    back.href = query ? "index.html?" + query : "index.html";
  }

  const readout = document.getElementById("readout");

  function frame(time) {
    const t = time || TIME.now();
    if (readout) {
      readout.textContent = pad(t.hour) + ":" + pad(t.minute) + ":" + pad(t.second);
    }
    draw(t);
  }

  frame(TIME.now());
  TIME.on("second", frame);

  const speedButton = document.getElementById("scrub-speed");
  if (speedButton && TIME.setSpeed) {
    let fast = TIME.getSpeed() === 5;
    function showSpeed() {
      speedButton.textContent = fast ? "5x" : "1x";
      speedButton.setAttribute("aria-pressed", fast ? "true" : "false");
    }
    showSpeed();
    speedButton.addEventListener("click", () => {
      fast = !fast;
      if (fast) {
        const scrub = document.getElementById("scrub");
        if (scrub) {
          const t = TIME.now();
          const at = Number(scrub.value);
          if (at !== t.hour * 60 + t.minute) TIME.seekMinutes(at);
        }
      }
      TIME.setSpeed(fast ? 5 : 1);
      showSpeed();
      const sync = document.getElementById("scrub-sync");
      if (fast && sync) sync.click();
    });
  }
  window.addEventListener("resize", () => frame(TIME.now()));

  document.addEventListener("keydown", (event) => {
    if (event.target.closest("input, textarea, button")) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const name = location.pathname.split("/").pop();
    const index = PAGES.indexOf(name);
    if (index < 0) return;
    const next =
      event.key === "ArrowRight" ? (index + 1) % PAGES.length : (index + PAGES.length - 1) % PAGES.length;
    location.href = PAGES[next] + location.search;
  });
}
