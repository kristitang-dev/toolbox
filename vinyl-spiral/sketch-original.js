let r = 0, theta = 0, rStep = 0.2;
let inkAlpha = 45, targetAlpha = 140;
let done = false;
let seed = 1042;

const BASE_DOT = 3;
const GAUSS_SD = 5;
const MAX_TURNS = 4;    
const RED_CHANCE = 0.01;   
const DRIFT_SD = 10;

function setup() {
  createCanvas(400, 400);
  background(255);
  randomSeed(seed);
}

function draw() {
  if (done) return;

  let cx = width / 2;
  let cy = height / 2;
  let px = cx + r * cos(theta);
  let py = cy + r * sin(theta);

  inkAlpha = lerp(inkAlpha, targetAlpha, 0.02);

  let dotSize = BASE_DOT;
  if (theta > TWO_PI * 0.25) {
    let delta = randomGaussian(0, GAUSS_SD);
    dotSize = max(0, BASE_DOT + delta * 1.3);
  }

  let isRed = random() < RED_CHANCE;

  if (dotSize > 0.2) {
    let stampAlpha = constrain(
      inkAlpha + max(0, dotSize - BASE_DOT) * 9,
      25,
      240
    );

    if (isRed) {
      let rx = px + randomGaussian(0, DRIFT_SD);
      let ry = py + randomGaussian(0, DRIFT_SD);

      noStroke();
      fill(220, 35, 45, stampAlpha);
      circle(rx, ry, dotSize);

      let arm = max(5, dotSize * 1.35);
      let crossShiftX = randomGaussian(0, DRIFT_SD * 0.5);
      let crossShiftY = randomGaussian(0, DRIFT_SD * 0.5);
      push();
      stroke(220, 35, 45, min(255, stampAlpha + 35));
      strokeWeight(1);
      line(rx + crossShiftX - arm, ry + crossShiftY, rx + crossShiftX + arm, ry + crossShiftY);
      line(rx + crossShiftX, ry + crossShiftY - arm, rx + crossShiftX, ry + crossShiftY + arm);
      pop();
    } else {
      noStroke();
      fill(0, stampAlpha);
      circle(px, py, dotSize);
    }
  }

  theta += 0.03;
  r += rStep;

//stop when hitting the edge
  let hitEdge = px < 0 || px > width || py < 0 || py > height;
  if (theta >= TWO_PI * MAX_TURNS || hitEdge) {
    done = true;
    noLoop();
  }
}