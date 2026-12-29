// Vinyl Spiral
// One spiral groove is redrawn from the live camera, or from a photo you choose.
// The line is thin where the picture is light and thick where it is dark.
// Press 's' or Save image to download the current frame as a picture.

p5.disableFriendlyErrors = true;

const SAMPLE_SIZE = 600;  // the picture is read from a square this big
const SAVE_SIZE = 2400;   // saved pictures are this many pixels wide
const STEP = 2;           // distance between points along the groove

let cam;
let photo;
let usePhoto = false;
let facingUser = true;
let sampler;              // small canvas the picture is read from
let samplePixels;
let settings = {};
let taken = false;        // true while a taken picture is held still

function setup() {
  let size = viewSize();
  createCanvas(size, size).parent("stage");

  sampler = document.createElement("canvas");
  sampler.width = sampler.height = SAMPLE_SIZE;

  openCamera();
  showFlipButton();
  frameRate(30);

  let photoInput = document.getElementById("photo-file");

  onClick("use-photo", function () {
    photoInput.click();
  });
  photoInput.addEventListener("change", function () {
    let file = photoInput.files && photoInput.files[0];
    if (file) {
      loadPhotoFile(file);
    }
    photoInput.value = "";
  });
  onClick("take-picture", function () {
    taken = !taken && captureReady();
  });
  onClick("use-camera", function () {
    usePhoto = false;
    taken = false;
  });
  onClick("flip-camera", flipCamera);
  onClick("save-image", savePicture);
}

function onClick(id, handler) {
  document.getElementById(id).addEventListener("click", handler);
}

// Phones have a front and a back camera. The button stays hidden on a computer.
function isPhone() {
  let ua = navigator.userAgent || "";
  if (/iPhone|iPod/i.test(ua) || (/Android/i.test(ua) && /Mobile/i.test(ua))) {
    return true;
  }
  return window.matchMedia("(max-width: 700px) and (pointer: coarse)").matches;
}

function showFlipButton() {
  document.getElementById("flip-camera").hidden = !isPhone();
}

function stopCamera() {
  if (!cam) {
    return;
  }
  let stream = cam.elt && cam.elt.srcObject;
  if (stream) {
    stream.getTracks().forEach(function (track) {
      track.stop();
    });
  }
  cam.remove();
  cam = null;
}

function openCamera() {
  stopCamera();
  if (!isPhone()) {
    cam = createCapture(VIDEO);
  } else {
    cam = createCapture({
      video: { facingMode: { exact: facingUser ? "user" : "environment" } },
      audio: false
    });
  }
  cam.hide();
}

function flipCamera() {
  facingUser = !facingUser;
  usePhoto = false;
  taken = false;
  openCamera();
}

// A photo from the album replaces the live camera until Use camera is pressed.
async function loadPhotoFile(file) {
  let url = URL.createObjectURL(file);
  try {
    photo = await loadImage(url);
    usePhoto = true;
    taken = false;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The record is round, so the drawing window is square.
function viewSize() {
  let narrow = windowWidth <= 700;
  let maxW = document.getElementById("stage").clientWidth || windowWidth - 32;
  let maxH = narrow ? windowHeight * 0.5 : windowHeight - 76;
  return Math.round(Math.min(maxW, Math.max(200, maxH)));
}

function windowResized() {
  showFlipButton();
  let size = viewSize();
  resizeCanvas(size, size);
}

function captureReady() {
  return cam && cam.elt && cam.elt.readyState >= 2 && cam.elt.videoWidth > 0;
}

// A taken picture or a chosen photo is finished, so the record plays.
function updateRecord() {
  let shutter = document.getElementById("take-picture");
  shutter.disabled = usePhoto || !(taken || captureReady());
  shutter.querySelector("span").textContent = taken ? "Retake" : "Take picture";
  document.getElementById("save-image").disabled = !pictureReady();
  drawingContext.canvas.classList.toggle("spinning", taken || (usePhoto && pictureReady()));
}

function pictureReady() {
  if (taken) {
    return true;
  }
  if (usePhoto) {
    return photo && photo.width > 0;
  }
  return captureReady();
}

function readControls() {
  for (let id of ["spacing", "weight", "contrast", "brightness", "rough"]) {
    let value = Number(document.getElementById(id).value);
    settings[id] = value;
    document.getElementById(id + "-val").textContent = value;
  }
  settings.invert = document.getElementById("invert").checked;
}

// Copy the middle square of the picture into the sampler.
function samplePicture() {
  let source = usePhoto ? photo.canvas : cam.elt;
  let w = usePhoto ? source.width : source.videoWidth;
  let h = usePhoto ? source.height : source.videoHeight;
  let side = Math.min(w, h);
  let ctx = sampler.getContext("2d", { willReadFrequently: true });

  ctx.save();
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  // The front camera is mirrored. The back camera and a chosen photo are not.
  if (!usePhoto && facingUser) {
    ctx.translate(SAMPLE_SIZE, 0);
    ctx.scale(-1, 1);
  }
  // A slight blur keeps tiny details from making the groove jittery.
  ctx.filter = "blur(2px)";
  ctx.drawImage(source, (w - side) / 2, (h - side) / 2, side, side,
    0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  ctx.restore();

  samplePixels = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
}

// 0 is white, 1 is black. u and v run from 0 to 1 across the picture.
function darknessAt(u, v) {
  let x = constrain(Math.floor(u * SAMPLE_SIZE), 0, SAMPLE_SIZE - 1);
  let y = constrain(Math.floor(v * SAMPLE_SIZE), 0, SAMPLE_SIZE - 1);
  let i = (x + y * SAMPLE_SIZE) * 4;
  let light = 0.299 * samplePixels[i] + 0.587 * samplePixels[i + 1] + 0.114 * samplePixels[i + 2];

  light = (light - 128) * settings.contrast + 128 + settings.brightness;
  return 1 - constrain(light / 255, 0, 1);
}

// Fixed pseudo-random number, so the rough edge does not flicker.
function jitter(n) {
  let x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x) - 0.5;
}

// Jitter that changes gradually along the groove, giving a wavy edge instead of fuzz.
function wobble(n) {
  let i = Math.floor(n);
  return lerp(jitter(i), jitter(i + 1), n - i);
}

// The spiral is one filled ribbon: down the outer edge, then back along the inner.
// Everything is measured on a 1000-unit record so the screen and saved file match.
function drawRecord(ctx, size) {
  let paper = settings.invert ? "#000" : "#fff";
  let ink = settings.invert ? "#fff" : "#000";
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, size, size);

  let pitch = settings.spacing;
  let radius = 470;
  let thin = Math.min(1.6, pitch * 0.2);
  let thick = pitch * settings.weight;
  let outer = [];
  let inner = [];

  let theta = 0;
  let r = pitch * 0.5;
  let n = 0;

  while (r < radius) {
    let cos_ = Math.cos(theta);
    let sin_ = Math.sin(theta);
    let dark = darknessAt(0.5 + r * cos_ / (radius * 2), 0.5 + r * sin_ / (radius * 2));
    // Inverted records draw white ink, so the light parts get the thick line.
    let amount = settings.invert ? 1 - dark : dark;
    let width = thin + (thick - thin) * amount;
    let rough = settings.rough * amount;
    let out = width / 2 + wobble(n / 4) * rough;
    let inn = width / 2 + wobble(n / 4 + 1000) * rough;

    outer.push((r + out) * cos_, (r + out) * sin_);
    inner.push((r - inn) * cos_, (r - inn) * sin_);

    let turn = STEP / Math.max(r, pitch);
    theta += turn;
    r += pitch * turn / TWO_PI;
    n++;
  }

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / 1000, size / 1000);
  ctx.beginPath();
  ctx.moveTo(outer[0], outer[1]);
  for (let i = 2; i < outer.length; i += 2) {
    ctx.lineTo(outer[i], outer[i + 1]);
  }
  for (let i = inner.length - 2; i >= 0; i -= 2) {
    ctx.lineTo(inner[i], inner[i + 1]);
  }
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.restore();
}

function draw() {
  readControls();
  updateRecord();

  if (!pictureReady()) {
    background(settings.invert ? 0 : 255);
    fill(settings.invert ? 255 : 0);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(16);
    text("Allow the camera, or choose a photo", width / 2, height / 2);
    return;
  }

  // A taken picture keeps the last frame read from the camera.
  if (!taken) {
    samplePicture();
  }
  drawRecord(drawingContext, width);
}

function keyPressed() {
  if (key == "s" || key == "S") {
    savePicture();
  }
}

function savePicture() {
  if (!pictureReady()) {
    return;
  }
  let out = document.createElement("canvas");
  out.width = out.height = SAVE_SIZE;
  drawRecord(out.getContext("2d"), SAVE_SIZE);
  out.toBlob(function (blob) {
    let link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "vinyl-spiral.png";
    link.click();
    setTimeout(function () {
      URL.revokeObjectURL(link.href);
    }, 1000);
  });
}
