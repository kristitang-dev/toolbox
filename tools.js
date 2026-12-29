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
    front(62, 46, 36, dot(29, "#f2f2f4") + dot(23, "#1a1a1f") + dot(11, "#2b4c7e") + dot(4, "#fff", -6, -6)) +
    front(15, 46, 62, dot(5, "#f2f2f4")),

  record: () =>
    box(0, 0, 0, 124, 108, 20, CREAM) +
    flat(52, 54, 20, dot(47, "#1a1a1f") + ring(39) + ring(31) + ring(23) + dot(15, "#d63b3b") + dot(2.5, "#fff")) +
    box(104, 14, 20, 12, 12, 14, RED) +
    `<polyline points="${[[110, 20, 34], [108, 62, 30], [84, 74, 25]].map((p) => point(...p).join(",")).join(" ")}" fill="none" stroke="#c8c8ce" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` +
    box(78, 70, 21, 12, 9, 6, RED)
};

const tools = [
  { name: "Halftone Camera", about: "Turns what it sees into dots", link: "halftone-camera/HalftoneCamera.html",
    art: art.camera, tags: ["camera", "photo"] },
  { name: "Vinyl Spiral", about: "Presses a picture into one groove", link: "vinyl-spiral/index.html",
    art: art.record, tags: ["camera", "photo"] }
];

const board = document.getElementById("tools");
tools.forEach((tool, i) => {
  board.insertAdjacentHTML("beforeend", `
    <a class="hang" href="${tool.link}" draggable="false" style="--tilt:${i % 2 ? 2 : -3}deg">
      <svg aria-hidden="true">${tool.art()}</svg>
      <span class="tag"><strong>${tool.name}</strong><small>${tool.tags.join(" + ")}</small></span>
    </a>`);
});
board.insertAdjacentHTML("beforeend", `
  <div class="hang soon" style="--tilt:3deg"><span>?</span><span class="tag"><small>more soon</small></span></div>`);

// Fit each drawing's frame to its shapes.
for (const svg of board.querySelectorAll("svg")) {
  const b = svg.getBBox();
  svg.setAttribute("viewBox", `${b.x - 4} ${b.y - 4} ${b.width + 8} ${b.height + 8}`);
}

// Pull a tool and let go to make it spring back. A plain click still opens it.
for (const item of board.querySelectorAll(".hang")) {
  let start = null;
  let dragged = false;

  item.addEventListener("pointerdown", (e) => {
    start = { x: e.clientX, y: e.clientY };
    dragged = false;
    item.setPointerCapture(e.pointerId);
  });
  item.addEventListener("pointermove", (e) => {
    if (!start) return;
    const x = e.clientX - start.x;
    const y = e.clientY - start.y;
    if (!dragged && Math.hypot(x, y) < 6) return;
    dragged = true;
    item.classList.remove("let-go");
    item.classList.add("held");
    item.style.transform = `translate(${x}px, ${y}px) rotate(${Math.max(-25, Math.min(25, -x / 8))}deg)`;
  });
  const release = () => {
    start = null;
    if (!item.classList.contains("held")) return;
    item.classList.replace("held", "let-go");
    item.style.transform = "";
  };
  item.addEventListener("pointerup", release);
  item.addEventListener("pointercancel", release);
  item.addEventListener("click", (e) => {
    if (dragged) e.preventDefault();
  });
}
