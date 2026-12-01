const CONFIG = {
  totalShots: 3,
  twibbonSrc: "twibbon.png",
  canvasWidth: 1180,
  canvasHeight: 1770,
  slots: [
    { x: 49, y: 162, w: 508, h: 362, radius: 20 },
    { x: 629, y: 162, w: 507, h: 362, radius: 20 },
    { x: 49, y: 582, w: 508, h: 360, radius: 20 },
    { x: 629, y: 582, w: 507, h: 360, radius: 20 },
    { x: 49, y: 1002, w: 508, h: 363, radius: 20 },
    { x: 629, y: 1002, w: 507, h: 363, radius: 20 }
  ],
  minScale: 1,
  maxScale: 3,
  scaleStep: 0.15,
  panStep: 18
};

let currentShot = 0;
let photos = [null, null, null];

let photoTransforms = [
  { scale: 1, x: 0, y: 0 },
  { scale: 1, x: 0, y: 0 },
  { scale: 1, x: 0, y: 0 }
];

let tempPhoto = null;
let twibbonImg = null;
let cameraStream = null;

const screens = {
  start: document.getElementById("screen-start"),
  shot: document.getElementById("screen-shot"),
  review: document.getElementById("screen-review"),
  final: document.getElementById("screen-final")
};

const shotLabel = document.getElementById("shotLabel");
const shotHearts = document.getElementById("shotHearts");
const cameraVideo = document.getElementById("cameraVideo");
const previewImg = document.getElementById("previewImg");
const previewPlaceholder = document.getElementById("previewPlaceholder");
const camMsg = document.getElementById("camMsg");
const btnCapture = document.getElementById("btnCapture");
const fileInput = document.getElementById("fileInput");
const reviewLabel = document.getElementById("reviewLabel");
const reviewImg = document.getElementById("reviewImg");
const reviewWrap = document.getElementById("reviewWrap");
const resultCanvas = document.getElementById("resultCanvas");
const overlay = document.getElementById("overlay");

function showScreen(name) {
  Object.values(screens).forEach(s => {
    if (s) s.classList.remove("active");
  });

  if (screens[name]) {
    screens[name].classList.add("active");
  }
}

function getCurrentTransform() {
  return photoTransforms[currentShot];
}

function resetPhotoTransform() {
  photoTransforms[currentShot] = {
    scale: 1,
    x: 0,
    y: 0
  };

  applyPreviewTransform();
  updateConsoleButtons();
}

function getPanLimits(t) {
  if (!t || t.scale <= 1.001) {
    return {
      minX: 0,
      maxX: 0,
      minY: 0,
      maxY: 0
    };
  }

  const w = reviewWrap ? reviewWrap.clientWidth : 320;
  const h = reviewWrap ? reviewWrap.clientHeight : 320;

  const maxX = ((t.scale - 1) * w) / 2;
  const maxY = ((t.scale - 1) * h) / 2;

  return {
    minX: -maxX,
    maxX: maxX,
    minY: -maxY,
    maxY: maxY
  };
}

function clampTransform(t) {
  const lim = getPanLimits(t);

  t.x = Math.max(
    lim.minX,
    Math.min(lim.maxX, t.x)
  );

  t.y = Math.max(
    lim.minY,
    Math.min(lim.maxY, t.y)
  );

  if (t.scale <= 1.001) {
    t.scale = 1;
    t.x = 0;
    t.y = 0;
  }
}

function applyPreviewTransform() {
  const t = getCurrentTransform();

  if (reviewImg) {
    reviewImg.style.transform =
      `translate(${t.x}px, ${t.y}px) scale(${t.scale})`;

    reviewImg.style.transformOrigin = "center center";
  }
}

function updateConsoleButtons() {
  const t = getCurrentTransform();

  if (!t) return;

  const lim = getPanLimits(t);
  const canPan = t.scale > 1.001;

  const map = {
    btnZoomIn:
      t.scale >= CONFIG.maxScale - 0.001,

    btnZoomOut:
      t.scale <= CONFIG.minScale + 0.001,

    btnPanUp:
      !canPan || t.y >= lim.maxY - 0.5,

    btnPanDown:
      !canPan || t.y <= lim.minY + 0.5,

    btnPanLeft:
      !canPan || t.x >= lim.maxX - 0.5,

    btnPanRight:
      !canPan || t.x <= lim.minX + 0.5
  };

  Object.entries(map).forEach(([id, disabled]) => {
    const el = document.getElementById(id);

    if (el) {
      el.disabled = disabled;
    }
  });
}

function changePhoto(action) {
  const t = getCurrentTransform();

  if (!t) return;

  if (action === "zoom-in") {
    t.scale = Math.min(
      CONFIG.maxScale,
      +(t.scale + CONFIG.scaleStep).toFixed(2)
    );
  }

  if (action === "zoom-out") {
    t.scale = Math.max(
      CONFIG.minScale,
      +(t.scale - CONFIG.scaleStep).toFixed(2)
    );
  }

  if (action === "up") {
    t.y += CONFIG.panStep;
  }

  if (action === "down") {
    t.y -= CONFIG.panStep;
  }

  if (action === "left") {
    t.x += CONFIG.panStep;
  }

  if (action === "right") {
    t.x -= CONFIG.panStep;
  }

  clampTransform(t);
  applyPreviewTransform();
  updateConsoleButtons();
}

function installReviewControls() {
  if (document.getElementById("consoleControls")) {
    updateConsoleButtons();
    return;
  }

  const panel = document.querySelector("#screen-review .panel");

  if (!panel) return;

  const controls = document.createElement("div");

  controls.className = "console-controls";
  controls.id = "consoleControls";

  controls.innerHTML = `
    <div class="zoom-control">

      <button
        type="button"
        class="zoom-button"
        id="btnZoomIn"
        data-photo-action="zoom-in"
        aria-label="Zoom In">
        +
      </button>

      <button
        type="button"
        class="zoom-button"
        id="btnZoomOut"
        data-photo-action="zoom-out"
        aria-label="Zoom Out">
        −
      </button>

      <div class="control-label">
        ZOOM
      </div>

    </div>

    <div class="dpad-control">

      <div class="dpad">

        <button
          type="button"
          class="dpad-btn dpad-up"
          id="btnPanUp"
          data-photo-action="up"
          aria-label="Geser Atas">
          ▲
        </button>

        <button
          type="button"
          class="dpad-btn dpad-left"
          id="btnPanLeft"
          data-photo-action="left"
          aria-label="Geser Kiri">
          ◀
        </button>

        <div class="dpad-center"></div>

        <button
          type="button"
          class="dpad-btn dpad-right"
          id="btnPanRight"
          data-photo-action="right"
          aria-label="Geser Kanan">
          ▶
        </button>

        <button
          type="button"
          class="dpad-btn dpad-down"
          id="btnPanDown"
          data-photo-action="down"
          aria-label="Geser Bawah">
          ▼
        </button>

      </div>

      <div class="control-label">
        MOVE
      </div>

    </div>
  `;

  const btnRow = panel.querySelector(".btn-row");

  if (btnRow) {
    btnRow.after(controls);
  } else {
    panel.appendChild(controls);
  }

  updateConsoleButtons();
}


document.addEventListener("click", e => {
  const btn = e.target.closest("[data-photo-action]");

  if (!btn) return;

  if (!screens.review?.classList.contains("active")) {
    return;
  }

  e.preventDefault();
  e.stopPropagation();

  changePhoto(btn.dataset.photoAction);
});

function updateShotUI() {
  const n = currentShot + 1;

  if (shotLabel) {
    shotLabel.textContent = `SHOT ${n}/3`;
  }

  if (shotHearts) {
    const hearts = ["♥", "♥", "♥"];

    for (let i = 0; i < currentShot; i++) {
      hearts[i] = "♡";
    }

    shotHearts.textContent = hearts.join(" ");
  }

  if (previewImg) {
    previewImg.style.display = "none";
    previewImg.src = "";
  }

  if (reviewImg) {
    reviewImg.style.transform = "";
  }

  if (cameraVideo) {
    cameraVideo.style.display = "none";
  }

  if (previewPlaceholder) {
    previewPlaceholder.style.display = "flex";
    previewPlaceholder.textContent = "MENYIAPKAN KAMERA...";
  }

  if (btnCapture) {
    btnCapture.style.display = "none";
  }

  if (fileInput) {
    fileInput.value = "";
  }

  const controls = document.getElementById("consoleControls");

  if (controls) {
    controls.remove();
  }
}


function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => {
      track.stop();
    });

    cameraStream = null;
  }

  if (cameraVideo) {
    cameraVideo.srcObject = null;
    cameraVideo.style.display = "none";
  }
}

async function startCamera() {
  stopCamera();

  if (previewPlaceholder) {
    previewPlaceholder.style.display = "flex";
    previewPlaceholder.textContent = "MENYIAPKAN KAMERA...";
  }

  if (camMsg) {
    camMsg.textContent = "Izinkan akses kamera...";
  }

  try {
    cameraStream =
      await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: {
            ideal: 720
          },
          height: {
            ideal: 720
          }
        },
        audio: false
      });

    cameraVideo.srcObject = cameraStream;

    cameraVideo.style.display = "block";

    previewPlaceholder.style.display = "none";

    btnCapture.style.display = "inline-flex";

    camMsg.textContent =
      "Posisikan wajah lalu klik AMBIL FOTO";

  } catch (err) {
    console.warn(err);

    if (previewPlaceholder) {
      previewPlaceholder.style.display = "flex";
      previewPlaceholder.textContent =
        "KAMERA TIDAK TERSEDIA";
    }

    if (camMsg) {
      camMsg.textContent =
        "Kamera tidak bisa diakses — upload foto saja ya.";
    }

    if (btnCapture) {
      btnCapture.style.display = "none";
    }
  }
}

function loadTwibbon() {
  return new Promise(resolve => {
    const img = new Image();

    img.onload = () => {
      twibbonImg = img;
      resolve(img);
    };

    img.onerror = () => {
      twibbonImg = null;
      resolve(null);
    };

    img.src = CONFIG.twibbonSrc;
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();

    img.onload = () => {
      resolve(img);
    };

    img.onerror = reject;

    img.src = src;
  });
}

function roundedRect(ctx, x, y, w, h, r) {
  r = Math.min(
    r,
    w / 2,
    h / 2
  );

  ctx.beginPath();

  ctx.moveTo(x + r, y);

  ctx.lineTo(
    x + w - r,
    y
  );

  ctx.quadraticCurveTo(
    x + w,
    y,
    x + w,
    y + r
  );

  ctx.lineTo(
    x + w,
    y + h - r
  );

  ctx.quadraticCurveTo(
    x + w,
    y + h,
    x + w - r,
    y + h
  );

  ctx.lineTo(
    x + r,
    y + h
  );

  ctx.quadraticCurveTo(
    x,
    y + h,
    x,
    y + h - r
  );

  ctx.lineTo(
    x,
    y + r
  );

  ctx.quadraticCurveTo(
    x,
    y,
    x + r,
    y
  );

  ctx.closePath();
}

function drawCover(ctx, img, slot, transform) {
  const sw =
    img.naturalWidth ||
    img.width;

  const sh =
    img.naturalHeight ||
    img.height;

  const userScale =
    transform?.scale || 1;

  const baseScale =
    Math.max(
      slot.w / sw,
      slot.h / sh
    );

  const scale =
    baseScale * userScale;

  const dw =
    sw * scale;

  const dh =
    sh * scale;

  const maxX =
    Math.max(
      0,
      (dw - slot.w) / 2
    );

  const maxY =
    Math.max(
      0,
      (dh - slot.h) / 2
    );

  const wrapW =
    reviewWrap
      ? reviewWrap.clientWidth
      : 320;

  const ratio =
    slot.w / wrapW;

  let moveX =
    (transform?.x || 0) * ratio;

  let moveY =
    (transform?.y || 0) * ratio;

  if (userScale <= 1.001) {
    moveX = 0;
    moveY = 0;
  }

  moveX =
    Math.max(
      -maxX,
      Math.min(maxX, moveX)
    );

  moveY =
    Math.max(
      -maxY,
      Math.min(maxY, moveY)
    );

  const ox =
    (slot.w - dw) / 2 + moveX;

  const oy =
    (slot.h - dh) / 2 + moveY;

  ctx.save();

  roundedRect(
    ctx,
    slot.x,
    slot.y,
    slot.w,
    slot.h,
    slot.radius || 20
  );

  ctx.clip();

  ctx.drawImage(
    img,
    0,
    0,
    sw,
    sh,
    slot.x + ox,
    slot.y + oy,
    dw,
    dh
  );

  ctx.restore();
}


function drawTwibbon(ctx) {
  if (!twibbonImg) return;

  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;

  const c =
    document.createElement("canvas");

  c.width = W;
  c.height = H;

  const t =
    c.getContext(
      "2d",
      {
        willReadFrequently: true
      }
    );

  t.drawImage(
    twibbonImg,
    0,
    0,
    W,
    H
  );

  const imageData =
    t.getImageData(
      0,
      0,
      W,
      H
    );

  const pixels =
    imageData.data;

  CONFIG.slots.forEach(slot => {
    const x1 =
      Math.max(
        0,
        Math.floor(slot.x)
      );

    const y1 =
      Math.max(
        0,
        Math.floor(slot.y)
      );

    const x2 =
      Math.min(
        W,
        Math.ceil(
          slot.x + slot.w
        )
      );

    const y2 =
      Math.min(
        H,
        Math.ceil(
          slot.y + slot.h
        )
      );

    for (
      let y = y1;
      y < y2;
      y++
    ) {
      for (
        let x = x1;
        x < x2;
        x++
      ) {
        const i =
          (y * W + x) * 4;

        if (
          pixels[i] <= 12 &&
          pixels[i + 1] <= 12 &&
          pixels[i + 2] <= 20
        ) {
          pixels[i + 3] = 0;
        }
      }
    }
  });

  t.putImageData(
    imageData,
    0,
    0
  );

  ctx.drawImage(
    c,
    0,
    0
  );
}


document
  .getElementById("btnStart")
  ?.addEventListener(
    "click",
    async () => {

      currentShot = 0;

      photos = [
        null,
        null,
        null
      ];

      photoTransforms = [
        {
          scale: 1,
          x: 0,
          y: 0
        },
        {
          scale: 1,
          x: 0,
          y: 0
        },
        {
          scale: 1,
          x: 0,
          y: 0
        }
      ];

      tempPhoto = null;

      await loadTwibbon();

      updateShotUI();

      showScreen("shot");

      startCamera();
    }
  );

btnCapture?.addEventListener(
  "click",
  () => {

    if (!cameraStream) return;

    const canvas =
      document.createElement("canvas");

    canvas.width =
      cameraVideo.videoWidth || 720;

    canvas.height =
      cameraVideo.videoHeight || 720;

    const ctx =
      canvas.getContext("2d");

    ctx.translate(
      canvas.width,
      0
    );

    ctx.scale(
      -1,
      1
    );

    ctx.drawImage(
      cameraVideo,
      0,
      0
    );

    tempPhoto =
      canvas.toDataURL(
        "image/jpeg",
        0.92
      );

    stopCamera();

    if (previewImg) {
      previewImg.src = tempPhoto;
      previewImg.style.display = "block";
    }

    if (btnCapture) {
      btnCapture.style.display = "none";
    }

    setTimeout(
      () => {

        if (reviewLabel) {
          reviewLabel.textContent =
            `REVIEW SHOT ${currentShot + 1}`;
        }

        if (reviewImg) {
          reviewImg.src = tempPhoto;
        }

        resetPhotoTransform();

        showScreen("review");

        installReviewControls();

        applyPreviewTransform();

      },
      300
    );
  }
);

fileInput?.addEventListener(
  "change",
  e => {

    const file =
      e.target.files[0];

    if (!file) return;

    if (
      file.size >
      10 * 1024 * 1024
    ) {
      alert(
        "Maksimal 10 MB."
      );

      fileInput.value = "";

      return;
    }

    if (
      !file.type.startsWith("image/")
    ) {
      alert(
        "Harus gambar."
      );

      fileInput.value = "";

      return;
    }

    stopCamera();

    resetPhotoTransform();

    const reader =
      new FileReader();

    reader.onload = ev => {

      tempPhoto =
        ev.target.result;

      if (previewImg) {
        previewImg.src =
          tempPhoto;

        previewImg.style.display =
          "block";
      }

      if (previewPlaceholder) {
        previewPlaceholder.style.display =
          "none";
      }

      if (btnCapture) {
        btnCapture.style.display =
          "none";
      }

      setTimeout(
        () => {

          if (reviewLabel) {
            reviewLabel.textContent =
              `REVIEW SHOT ${currentShot + 1}`;
          }

          if (reviewImg) {
            reviewImg.src =
              tempPhoto;
          }

          showScreen("review");

          installReviewControls();

          applyPreviewTransform();

        },
        250
      );
    };

    reader.readAsDataURL(file);
  }
);


document
  .getElementById("btnUlangi")
  ?.addEventListener(
    "click",
    () => {

      tempPhoto = null;

      resetPhotoTransform();

      const controls =
        document.getElementById(
          "consoleControls"
        );

      if (controls) {
        controls.remove();
      }

      updateShotUI();

      showScreen("shot");

      startCamera();
    }
  );



document
  .getElementById("btnSimpan")
  ?.addEventListener(
    "click",
    () => {

      photos[currentShot] =
        tempPhoto;

      tempPhoto = null;

      currentShot++;

      if (
        currentShot >=
        CONFIG.totalShots
      ) {

        stopCamera();

        overlay?.classList.add(
          "show"
        );

        setTimeout(
          async () => {

            try {
              await composeWithTwibbon();
            } catch (e) {
              console.error(e);

              alert(
                "Gagal membuat Twibbon."
              );
            }

            overlay?.classList.remove(
              "show"
            );

            showScreen("final");

          },
          400
        );

      } else {

        updateShotUI();

        showScreen("shot");

        startCamera();
      }
    }
  );



async function composeWithTwibbon() {

  const W =
    CONFIG.canvasWidth;

  const H =
    CONFIG.canvasHeight;

  resultCanvas.width = W;
  resultCanvas.height = H;

  const ctx =
    resultCanvas.getContext("2d");

  ctx.fillStyle =
    "#0a0118";
  ctx.fillRect(
    0,
    0,
    W,
    H
  );

  for (
    let i = 0;
    i < 3;
    i++
  ) {

    if (!photos[i]) {
      continue;
    }

    try {

      const img =
        await loadImage(
          photos[i]
        );

      const left =
        CONFIG.slots[i * 2];

      const right =
        CONFIG.slots[i * 2 + 1];

      const transform =
        photoTransforms[i];

      if (left) {
        drawCover(
          ctx,
          img,
          left,
          transform
        );
      }

      if (right) {
        drawCover(
          ctx,
          img,
          right,
          transform
        );
      }

    } catch (e) {
      console.error(e);
    }
  }

  drawTwibbon(ctx);
}

document
  .getElementById("btnFotoLagi")
  ?.addEventListener(
    "click",
    () => {

      stopCamera();

      currentShot = 0;

      photos = [
        null,
        null,
        null
      ];

      photoTransforms = [
        {
          scale: 1,
          x: 0,
          y: 0
        },
        {
          scale: 1,
          x: 0,
          y: 0
        },
        {
          scale: 1,
          x: 0,
          y: 0
        }
      ];

      tempPhoto = null;

      const controls =
        document.getElementById(
          "consoleControls"
        );

      if (controls) {
        controls.remove();
      }

      updateShotUI();

      showScreen("start");
    }
  );

document
  .getElementById("btnUnduh")
  ?.addEventListener(
    "click",
    () => {

      if (
        !resultCanvas?.width
      ) {
        alert(
          "Hasil belum tersedia."
        );

        return;
      }

      const a =
        document.createElement("a");

      a.download =
        "Interstellar-Odyssey-Twibbon.png";

      a.href =
        resultCanvas.toDataURL(
          "image/png"
        );

      a.click();
    }
  );


window.addEventListener(
  "beforeunload",
  () => {
    stopCamera();
  }
);


showScreen("start");
