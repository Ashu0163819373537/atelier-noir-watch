(function () {
  "use strict";
  var FRAME_COUNT = 240;
  var FRAME_FOLDER = "./assets/frames/frames_24fps/";
  var canvas = document.getElementById("watchCanvas");
  var sequence = document.querySelector(".frame-sequence");
  var pin = document.querySelector(".sequence-pin");
  var numberReadout = document.getElementById("frameNumber");
  var progressFill = document.getElementById("progressFill");
  var chapterLabel = document.getElementById("chapterLabel");
  var chapterLine = document.getElementById("chapterLine");
  var menuToggle = document.getElementById("menuToggle");
  var siteHeader = document.querySelector(".site-header");
  var context = canvas && canvas.getContext("2d", { alpha: false, desynchronized: true });
  if (!canvas || !sequence || !context) return;

  var cache = new Map();
  var pending = new Map();
  var queue = new Map();
  var activeLoads = 0;
  var maxConcurrentLoads = 3;
  var cacheLimit = 12;
  var desiredFrame = -1;
  var renderQueued = false;
  var scrollQueued = false;
  var chapterIndex = -1;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var chapters = [
    { label: "01 / THE ORIGIN", line: "A small coin, holding a great deal of history." },
    { label: "02 / THE ASSEMBLY", line: "Every layer reveals another part of the story." },
    { label: "03 / THE HEIRLOOM", line: "A moment from 1947, made to move forward." }
  ];

  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
  function frameUrl(index) {
    return FRAME_FOLDER + "frame_" + String(index + 1).padStart(6, "0") + ".jpg";
  }
  function enqueue(index) {
    if (index < 0 || index >= FRAME_COUNT || cache.has(index) || pending.has(index)) return;
    queue.set(index, true);
  }
  function trimCache() {
    if (cache.size <= cacheLimit) return;
    var farthest = Array.from(cache.keys()).sort(function (a, b) {
      return Math.abs(b - desiredFrame) - Math.abs(a - desiredFrame);
    });
    while (cache.size > cacheLimit && farthest.length) cache.delete(farthest.shift());
  }
  function drawOne(image, alpha) {
    if (!image || alpha <= 0) return;
    var width = canvas.width;
    var height = canvas.height;
    var mobile = window.innerWidth <= 680;
    var maxWidth = width * (mobile ? 1.88 : 1.035);
    var maxHeight = height * (mobile ? .66 : .96);
    var scale = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
    var drawWidth = image.naturalWidth * scale;
    var drawHeight = image.naturalHeight * scale;
    var centerY = height * (mobile ? .54 : .5);
    context.globalAlpha = alpha;
    context.drawImage(image, (width - drawWidth) / 2, centerY - drawHeight / 2, drawWidth, drawHeight);
    context.globalAlpha = 1;
  }
  function drawFrames() {
    renderQueued = false;
    var image = cache.get(desiredFrame);
    if (!image && cache.size) {
      var nearest = Array.from(cache.keys()).sort(function (a, b) {
        return Math.abs(a - desiredFrame) - Math.abs(b - desiredFrame);
      })[0];
      image = cache.get(nearest);
    }
    if (image) drawOne(image, 1);
  }
  function requestRender() {
    if (renderQueued) return;
    renderQueued = true;
    window.requestAnimationFrame(drawFrames);
  }
  function pumpQueue() {
    while (activeLoads < maxConcurrentLoads && queue.size) {
      var nextIndex = Array.from(queue.keys()).sort(function (a, b) {
        return Math.abs(a - desiredFrame) - Math.abs(b - desiredFrame);
      })[0];
      queue.delete(nextIndex);
      if (cache.has(nextIndex) || pending.has(nextIndex)) continue;
      activeLoads += 1;
      var image = new Image();
      image.decoding = "async";
      image.loading = "eager";
      pending.set(nextIndex, image);
      image.onload = function (loadedIndex, loadedImage) {
        return function () {
          pending.delete(loadedIndex);
          activeLoads -= 1;
          cache.set(loadedIndex, loadedImage);
          trimCache();
          if (Math.abs(loadedIndex - desiredFrame) <= 2) requestRender();
          pumpQueue();
        };
      }(nextIndex, image);
      image.onerror = function (failedIndex) {
        return function () {
          pending.delete(failedIndex);
          activeLoads -= 1;
          pumpQueue();
        };
      }(nextIndex);
      image.src = frameUrl(nextIndex);
    }
  }
  function scheduleFrames(frameIndex) {
    var nextFrame = clamp(Math.round(frameIndex), 0, FRAME_COUNT - 1);
    if (nextFrame === desiredFrame) return;
    desiredFrame = nextFrame;
    Array.from(queue.keys()).forEach(function (queuedIndex) {
      if (Math.abs(queuedIndex - desiredFrame) > 12) queue.delete(queuedIndex);
    });
    enqueue(desiredFrame);
    for (var step = 1; step <= 8; step += 1) {
      enqueue(desiredFrame + step);
      if (step <= 3) enqueue(desiredFrame - step);
    }
    pumpQueue();
    if (cache.has(desiredFrame) || cache.has(desiredFrame - 1) || cache.has(desiredFrame + 1) || cache.has(desiredFrame - 2) || cache.has(desiredFrame + 2)) requestRender();
  }
  function updateChapter(progress) {
    var nextChapter = progress < .34 ? 0 : progress < .69 ? 1 : 2;
    if (nextChapter === chapterIndex) return;
    chapterIndex = nextChapter;
    chapterLabel.textContent = chapters[nextChapter].label;
    chapterLine.textContent = chapters[nextChapter].line;
  }
  function updateScroll() {
    scrollQueued = false;
    var travel = sequence.offsetHeight - window.innerHeight;
    var rect = sequence.getBoundingClientRect();
    var progress = reducedMotion || travel <= 0 ? 0 : clamp(-rect.top / travel, 0, 1);
    var exactFrame = progress * (FRAME_COUNT - 1);
    var nearestFrame = Math.round(exactFrame);
    scheduleFrames(nearestFrame);
    if (numberReadout && numberReadout.textContent !== String(nearestFrame + 1).padStart(3, "0")) numberReadout.textContent = String(nearestFrame + 1).padStart(3, "0");
    if (progressFill) progressFill.style.transform = "scaleX(" + progress + ")";
    pin.classList.toggle("is-scrubbing", progress > .085);
    updateChapter(progress);
  }
  function queueScrollUpdate() {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(updateScroll);
  }
  function resizeCanvas() {
    var ratio = Math.min(window.devicePixelRatio || 1, 1.25);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "medium";
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    context.fillStyle = "#090806";
    context.fillRect(0, 0, canvas.width, canvas.height);
    requestRender();
    queueScrollUpdate();
  }

  if (reducedMotion) sequence.classList.add("reduced-motion");
  if (menuToggle && siteHeader) {
    menuToggle.addEventListener("click", function () {
      var open = siteHeader.classList.toggle("nav-open");
      menuToggle.setAttribute("aria-expanded", String(open));
    });
    document.querySelectorAll(".site-links a").forEach(function (link) {
      link.addEventListener("click", function () {
        siteHeader.classList.remove("nav-open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }
  window.addEventListener("scroll", queueScrollUpdate, { passive: true });
  window.addEventListener("resize", resizeCanvas, { passive: true });
  resizeCanvas();
  scheduleFrames(0);
  updateScroll();
}());
