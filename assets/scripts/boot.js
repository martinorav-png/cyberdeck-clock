function initBoot() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const boot = document.getElementById("boot");
  if (reduced) return;

  const typed = document.getElementById("boot-text");
  const lines = [
    "ROBCO INDUSTRIES UNIFIED OPERATING SYSTEM",
    "COPYRIGHT 2077 ROBCO INDUSTRIES",
    "",
    "INITIALIZING CHRONOMETER...",
    "LOADING SYSTEM TIME...",
    "SYNCHRONIZING CLOCK...",
    "",
    "> SYSTEM READY",
  ];
  const typeThese = new Set([0, lines.length - 1]);
  const shown = lines.map(function () {
    return "";
  });
  let line = 0;
  let char = 0;

  function paint() {
    const ready = [];
    for (let i = 0; i <= line && i < lines.length; i += 1) {
      ready.push(i === line ? shown[i] : lines[i]);
    }
    typed.textContent = ready.join("\n");
  }

  function step() {
    if (line >= lines.length) {
      window.setTimeout(function () {
        boot.classList.add("boot--done");
      }, 450);
      return;
    }

    const text = lines[line];
    if (!typeThese.has(line)) {
      shown[line] = text;
      paint();
      line += 1;
      char = 0;
      window.setTimeout(step, 150);
      return;
    }

    if (char < text.length) {
      char += 1;
      shown[line] = text.slice(0, char);
      paint();
      window.setTimeout(step, 20);
      return;
    }

    line += 1;
    char = 0;
    window.setTimeout(step, 120);
  }

  step();
}

document.addEventListener("DOMContentLoaded", initBoot);
