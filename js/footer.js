// window.addEventListener("load", () => {
// const contactRow = document.querySelector(".contact-row");

// 기존에 써놓은 내용(전화번호, 이메일)을 가져옴.
// const originalContent = contactRow.innerHTML;

// 내용이 끊기지 않도록 3번 정도 반복해서 붙여줌.
// contactRow.innerHTML = originalContent + originalContent + originalContent;

// 마우스를 올렸을 때 멈추게 하고 싶다
// contactRow.addEventListener("mouseenter", () => {
// contactRow.style.animationPlayState = "paused";
// });
// contactRow.addEventListener("mouseleave", () => {
// contactRow.style.animationPlayState = "running";
// });
// });

(() => {
  function initFooter() {
    const footer = document.querySelector(".kg-signature");
    if (!footer) return;

    const stage = footer.querySelector(".kg-signature__stage");
    const panel = footer.querySelector(".kg-signature__panel");
    const title = footer.querySelector(".kg-signature__title");
    const letters = footer.querySelector(".kg-signature__letters");
    const name = footer.querySelector(".kg-signature__white");
    const baseline = footer.querySelector(".kg-signature__baseline");
    const backdrop = footer.querySelector(".kg-signature__backdrop");
    const glass = footer.querySelector(".kg-signature__glass");

    const scene = backdrop.getContext("2d", { willReadFrequently: true });
    const display = glass.getContext("2d");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const followsPointer = window.matchMedia(
      "(any-hover: hover) and (prefers-reduced-motion: no-preference)",
    );

    const mask = document.createElement("canvas");
    const softMask = document.createElement("canvas");
    const lens = document.createElement("canvas");
    const maskContext = mask.getContext("2d", { willReadFrequently: true });
    const softContext = softMask.getContext("2d", { willReadFrequently: true });
    const lensContext = lens.getContext("2d");

    let frame = 0;
    let layoutChanged = true;
    let lightChanged = false;
    let pointer = null;
    let density = 1;

    function paintBackdrop(width, height) {
      const dark = scene.createLinearGradient(0, 0, width, height);
      dark.addColorStop(0, "#272321");
      dark.addColorStop(1, "#171515");
      scene.fillStyle = dark;
      scene.fillRect(0, 0, width, height);

      const glow = scene.createRadialGradient(
        width * 0.8,
        height * 0.55,
        0,
        width * 0.8,
        height * 0.55,
        width * 0.44,
      );
      glow.addColorStop(0, "rgb(255 106 0 / 25%)");
      glow.addColorStop(1, "transparent");
      scene.fillStyle = glow;
      scene.fillRect(0, 0, width, height);

      const line = scene.createLinearGradient(0, 0, width, 0);
      line.addColorStop(0.22, "transparent");
      line.addColorStop(0.7, "rgb(255 157 98 / 57%)");
      line.addColorStop(1, "rgb(255 106 0 / 6%)");
      scene.strokeStyle = line;
      scene.lineWidth = Math.max(1, width * 0.0015);

      for (const offset of [0, height * 0.028, height * 0.065]) {
        scene.beginPath();
        scene.moveTo(0, height * 0.87 + offset);
        scene.bezierCurveTo(
          width * 0.4,
          height * 0.91 + offset,
          width * 0.54,
          height * 0.13 + offset,
          width,
          height * 0.43 + offset,
        );
        scene.stroke();
      }
    }

    function sampleLens(width, height, originX, originY, fontSize) {
      const sceneWidth = backdrop.width;
      const sceneHeight = backdrop.height;
      const background = scene.getImageData(0, 0, sceneWidth, sceneHeight).data;
      const shape = maskContext.getImageData(0, 0, width, height).data;
      const softness = Math.max(2, Math.round(fontSize * density * 0.022));

      if ("filter" in softContext) softContext.filter = `blur(${softness}px)`;
      softContext.drawImage(mask, 0, 0);

      const soft = softContext.getImageData(0, 0, width, height).data;
      const output = lensContext.createImageData(width, height);
      const bend = Math.min(36, fontSize * 0.19) * density;

      const alphaAt = (x, y) => {
        if (x < 0 || x >= width || y < 0 || y >= height) return 0;
        return soft[(y * width + x) * 4 + 3];
      };

      // 글자 가장자리의 방향에 따라 뒤 배경을 읽는 좌표를 바꿉니다.
      for (let y = 0; y < height; y++) {
        const wave = Math.sin((y / height) * Math.PI * 2) * 3 * density;

        for (let x = 0; x < width; x++) {
          const pixel = (y * width + x) * 4;
          const alpha = shape[pixel + 3];
          if (!alpha) continue;

          const nx =
            (alphaAt(x + softness, y) - alphaAt(x - softness, y)) / 255;
          const ny =
            (alphaAt(x, y + softness) - alphaAt(x, y - softness)) / 255;
          const sx = Math.max(
            0,
            Math.min(
              sceneWidth - 1,
              Math.round(originX + x + nx * bend + wave),
            ),
          );
          const sy = Math.max(
            0,
            Math.min(sceneHeight - 1, Math.round(originY + y + ny * bend)),
          );
          const sample = (sy * sceneWidth + sx) * 4;
          const rim = Math.min(1, Math.hypot(nx, ny));
          const tint = 0.32 + rim * 0.2;
          const shine = rim * (26 + 18 * Math.max(0, ny));

          output.data[pixel] =
            background[sample] * (1 - tint) + 255 * tint + shine;
          output.data[pixel + 1] =
            background[sample + 1] * (1 - tint) + 106 * tint + shine;
          output.data[pixel + 2] =
            background[sample + 2] * (1 - tint) + 24 * tint + shine;
          output.data[pixel + 3] = alpha;
        }
      }

      lensContext.putImageData(output, 0, 0);
    }

    function buildGlass() {
      if (!scene || !display || !maskContext || !softContext || !lensContext)
        return;

      const panelBox = panel.getBoundingClientRect();
      const textBox = letters.getBoundingClientRect();
      if (
        !panelBox.width ||
        !panelBox.height ||
        !textBox.width ||
        !textBox.height
      )
        return;

      density = Math.min(
        window.devicePixelRatio || 1,
        1.5,
        Math.sqrt(1500000 / (panelBox.width * panelBox.height)),
      );

      backdrop.width = Math.ceil(panelBox.width * density);
      backdrop.height = Math.ceil(panelBox.height * density);
      paintBackdrop(backdrop.width, backdrop.height);

      const width = Math.ceil(textBox.width * density);
      const height = Math.ceil(textBox.height * density);

      for (const canvas of [mask, softMask, lens, glass]) {
        canvas.width = width;
        canvas.height = height;
      }

      const font = window.getComputedStyle(name);
      const nameBox = name.getBoundingClientRect();

      maskContext.scale(density, density);
      maskContext.font = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
      if ("letterSpacing" in maskContext)
        maskContext.letterSpacing = font.letterSpacing;

      maskContext.fillText(
        name.textContent.trim(),
        nameBox.left - textBox.left,
        baseline.getBoundingClientRect().top - textBox.top,
        nameBox.width,
      );

      sampleLens(
        width,
        height,
        (textBox.left - panelBox.left) * density,
        (textBox.top - panelBox.top) * density,
        parseFloat(font.fontSize),
      );

      letters.classList.add("is-glass-ready");
      lightChanged = true;
    }

    function paintGlass() {
      if (!letters.classList.contains("is-glass-ready")) return;

      display.clearRect(0, 0, glass.width, glass.height);
      display.drawImage(lens, 0, 0);
      if (!pointer) return;

      const x = pointer.x * density;
      const y = pointer.y * density;
      const glint = display.createRadialGradient(
        x,
        y,
        0,
        x,
        y,
        glass.height * 0.67,
      );

      glint.addColorStop(0, "rgb(255 226 190 / 70%)");
      glint.addColorStop(0.4, "rgb(255 167 102 / 24%)");
      glint.addColorStop(1, "transparent");

      display.globalCompositeOperation = "source-atop";
      display.fillStyle = glint;
      display.fillRect(0, 0, glass.width, glass.height);
      display.globalCompositeOperation = "source-over";
    }

    function update() {
      frame = 0;

      if (layoutChanged) {
        layoutChanged = false;
        const available = title.clientWidth - 1;
        const measured = letters.getBoundingClientRect().width;

        if (
          available > 0 &&
          measured > 0 &&
          Math.abs(available - measured) >= 1
        ) {
          const size = parseFloat(window.getComputedStyle(title).fontSize);
          title.style.setProperty(
            "--kg-name-size",
            `${(size * available) / measured}px`,
          );
        }

        buildGlass();
      }

      if (!reducedMotion.matches) {
        // 패널 하단을 화면 하단에 맞춰 이름의 화면상 위치를 고정합니다.
        const { bottom, height } = stage.getBoundingClientRect();
        const hidden = Math.min(
          height,
          Math.max(0, bottom - window.innerHeight),
        );
        stage.style.setProperty("--kg-panel-y", `${-hidden}px`);
      }

      if (lightChanged) {
        lightChanged = false;
        paintGlass();
      }
    }

    function queueUpdate() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    function queueLayout() {
      layoutChanged = true;
      queueUpdate();
    }

    window.addEventListener("scroll", queueUpdate, { passive: true });
    window.addEventListener("resize", queueLayout);
    reducedMotion.addEventListener?.("change", queueUpdate);
    document.fonts?.ready.then(queueLayout);

    if ("ResizeObserver" in window) {
      new ResizeObserver(queueLayout).observe(stage);
    }

    letters.addEventListener("pointermove", (event) => {
      if (!followsPointer.matches || event.pointerType === "touch") return;

      const box = letters.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      lightChanged = true;
      queueUpdate();
    });

    letters.addEventListener("pointerleave", () => {
      pointer = null;
      lightChanged = true;
      queueUpdate();
    });

    update();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initFooter, { once: true });
  } else {
    initFooter();
  }
})();
