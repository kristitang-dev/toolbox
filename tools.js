// The home page. To add a tool, add one entry to "tools" at the bottom.

// Small isometric drawings. x runs right and down, y runs left and down, z is up.
const point = (x, y, z) => [(x - y) * 0.866, (x + y) * 0.5 - z];
const face = (points, color) =>
  `<polygon points="${points.map((p) => point(...p).join(",")).join(" ")}" fill="${color}"/>`;

function box(x, y, z, w, d, h, [top, left, right]) {
  const X = x + w, Y = y + d, Z = z + h;
  return face([[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], left) +
    face([[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], right) +
    face([[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], top);
}

const BLUE = ["#5b84d4", "#4a72c4", "#35589f"];
const RED = ["#e25a4e", "#cf4a41", "#a82e2e"];
const CREAM = ["#fff6df", "#f2e3bd", "#d9c592"];

// Circles lying flat on top of something, or on the front face of something.
function flat(x, y, z, circles) {
  return `<g transform="matrix(.866 .5 -.866 .5 ${point(x, y, z)})">${circles}</g>`;
}
function front(x, y, z, circles) {
  return `<g transform="matrix(.866 .5 0 1 ${point(x, y, z)})">${circles}</g>`;
}
const dot = (r, color, cx = 0, cy = 0) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;
const ring = (r) => `<circle r="${r}" fill="none" stroke="#6b6b75" stroke-width=".8"/>`;

const art = {
  camera: () =>
    box(0, 0, 0, 120, 46, 76, RED) +
    box(14, 10, 76, 32, 24, 14, RED) +
    box(84, 12, 76, 20, 20, 9, CREAM) +
    front(62, 46, 36, dot(29, "#f2f2f4") + `<g class="blink">${dot(23, "#1a1a1f") + dot(11, "#2b4c7e") + dot(4, "#fff", -6, -6)}</g>`) +
    front(15, 46, 62, dot(5, "#f2f2f4") +
      `<path class="flash" d="M0-22 4-5 22 0 4 5 0 22-4 5-22 0-4-5Z" fill="#f4c64e"/>`),

  record: () =>
    box(0, 0, 0, 124, 108, 20, CREAM) +
    flat(52, 54, 20, dot(47, "#1a1a1f") + ring(39) + ring(31) + ring(23) +
      `<g class="spin"><path d="M-35 0A35 35 0 0 1 0-35M35 0A35 35 0 0 1 0 35" fill="none" stroke="#c8c8ce" stroke-width="2"/>${dot(15, "#d63b3b") + dot(4, "#fff", 8)}</g>` +
      dot(2.5, "#fff")) +
    box(104, 14, 20, 12, 12, 14, RED) +
    `<polyline points="${[[110, 20, 34], [108, 62, 30], [84, 74, 25]].map((p) => point(...p).join(",")).join(" ")}" fill="none" stroke="#c8c8ce" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` +
    box(78, 70, 21, 12, 9, 6, RED)
};

// Each object hangs from a peg by a string tied to two of its corners.
// "peg" is a point on the drawing; "ties" are corners given as x, y, z.
function hanging(drawing, peg, ties) {
  const [left, right] = ties.map((t) => point(...t));
  return `<g class="swing" style="transform-origin:${peg[0]}px ${peg[1]}px">
      <path d="M${left} L${peg} L${right}" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
      ${drawing}
      ${[left, right].map(([x, y]) => dot(3, "#fff", x, y)).join("")}
    </g><circle class="peg" cx="${peg[0]}" cy="${peg[1]}" r="8" fill="#f4c64e"/>`;
}

const tools = [
  { name: "Halftone Camera", about: "Turns what it sees into dots", link: "halftone-camera/HalftoneCamera.html",
    art: art.camera, peg: [32, -132], ties: [[0, 46, 76], [120, 0, 76]], tags: ["camera", "photo"] },
  { name: "Vinyl Spiral", about: "Presses a picture into one groove", link: "vinyl-spiral/index.html",
    art: art.record, peg: [7, -96], ties: [[0, 108, 20], [124, 0, 20]], tags: ["camera", "photo"] }
];

const desk = document.getElementById("tools");
for (const tool of tools) {
  desk.insertAdjacentHTML("beforeend", `
    <a class="thing" href="${tool.link}" draggable="false">
      <svg aria-hidden="true">${hanging(tool.art(), tool.peg, tool.ties)}</svg>
      <span class="label">${tool.name}<small>${tool.about}</small></span>
    </a>`);
}

// Fit each drawing's frame to its shapes (the hidden flash is left out).
for (const svg of desk.querySelectorAll("svg")) {
  const flash = svg.querySelector(".flash");
  if (flash) flash.style.display = "none";
  const b = svg.getBBox();
  svg.setAttribute("viewBox", `${b.x - 4} ${b.y - 4} ${b.width + 8} ${b.height + 8}`);
  if (flash) flash.style.display = "";
}

// A tool clicks into the nearest hole when you let go. The holes are 28px apart,
// the same as the dots drawn in shared/app.css. A plain click still opens the tool.
const HOLE = 28;
const nearestHole = (v) => Math.round((v - HOLE / 2) / HOLE) * HOLE + HOLE / 2;
const things = [];

for (const item of desk.querySelectorAll(".thing")) {
  const peg = item.querySelector(".peg");
  let at = { x: 0, y: 0 };
  let start = null;
  let dragged = false;

  const move = () => (item.style.transform = `translate(${at.x}px, ${at.y}px)`);
  const swingTo = (degrees) => {
    const swing = item.querySelector(".swing");
    swing.style.transform = degrees ? `rotate(${degrees}deg)` : "";
  };

  // Put the middle of the peg exactly over a hole.
  const clickIn = () => {
    const p = peg.getBoundingClientRect();
    const board = desk.getBoundingClientRect();
    const x = p.left + p.width / 2 - board.left;
    const y = p.top + p.height / 2 - board.top;
    at = { x: at.x + nearestHole(x) - x, y: at.y + nearestHole(y) - y };
    move();
  };
  things.push(() => {
    item.classList.remove("snap");
    at = { x: 0, y: 0 };
    move();
    clickIn();
  });

  item.addEventListener("pointerdown", (e) => {
    item.classList.remove("snap", "dropped");
    const box = item.getBoundingClientRect();
    const edge = desk.getBoundingClientRect();
    start = {
      x: e.clientX, y: e.clientY, lastX: e.clientX, at,
      // how far it can move before leaving the board
      minX: at.x - box.left + edge.left, maxX: at.x + edge.right - box.right,
      minY: at.y - box.top + edge.top, maxY: at.y + edge.bottom - box.bottom
    };
    dragged = false;
    item.setPointerCapture(e.pointerId);
  });
  item.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!dragged && Math.hypot(dx, dy) < 6) return;
    dragged = true;
    item.classList.add("held");
    at = {
      x: Math.min(start.maxX, Math.max(start.minX, start.at.x + dx)),
      y: Math.min(start.maxY, Math.max(start.minY, start.at.y + dy))
    };
    move();
    swingTo(Math.max(-18, Math.min(18, (e.clientX - start.lastX) * 1.5)));
    start.lastX = e.clientX;
  });
  const release = () => {
    start = null;
    if (!item.classList.contains("held")) return;
    item.classList.replace("held", "dropped");
    swingTo(0);
    item.classList.add("snap");
    clickIn();
  };
  item.addEventListener("pointerup", release);
  item.addEventListener("pointercancel", release);
  item.addEventListener("click", (e) => {
    if (dragged) e.preventDefault();
  });
}

// Hang everything on a hole to begin with, and again if the window changes size.
const hangAll = () => things.forEach((hang) => hang());
document.fonts.ready.then(hangAll);
let width = window.innerWidth;
window.addEventListener("resize", () => {
  if (window.innerWidth !== width) {
    width = window.innerWidth;
    hangAll();
  }
});
