// SPEKTRIKAUSS, built the way the tund-3 clocks are built:
//   1. TIME gives us the hour, minute and second
//   2. this script writes them into CSS variables
//   3. style.css does all the drawing

const RINGS = 24; // one ring for every hour of the day

// The page starts with an empty bowl. Make the 24 rings and number them 0 to 23.
// Ring 0 (the hour 00) is in the middle, ring 23 (the hour 23) is on the outside.
function buildBowl() {
  const bowl = document.getElementById("bowl");

  for (let i = 0; i < RINGS; i += 1) {
    const ring = document.createElement("div");
    ring.className = "ring";
    ring.style.setProperty("--i", i); // the ring's own number, for the CSS to use
    bowl.append(ring);
  }
}

// Put the time into CSS variables on the whole page: --hour, --minute and --second.
function setVariables(t) {
  const root = document.documentElement;
  root.style.setProperty("--hour", t.hour);
  root.style.setProperty("--minute", t.minute);
  root.style.setProperty("--second", t.second);
}

function initPage() {
  buildBowl();
  setVariables(TIME.now());

  // every time the second changes, write the new time into the variables
  TIME.on("second", (t) => {
    setVariables(t);
  });
}

document.addEventListener("DOMContentLoaded", initPage);
