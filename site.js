const citationDialog = document.getElementById("citation-dialog");
const citationToggle = document.getElementById("show-citation");
const citationEntry = document.getElementById("citation-entry");
const citationStatus = document.getElementById("citation-status");

citationToggle.hidden = false;
citationToggle.addEventListener("click", () => {
  citationStatus.textContent = "";
  citationDialog.showModal();
});
document.getElementById("copy-citation").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(citationEntry.textContent);
    citationStatus.textContent = "Copied to clipboard.";
  } catch {
    citationStatus.textContent = "Select the citation text to copy it.";
    citationEntry.focus();
  }
});

const tasks = {
  samedrawer: {
    name: "SameDrawer",
    type: "Spatial memory",
    description: "Close the open drawer, place an apple on a plate at another counter, then return and reopen the same drawer.",
    memory: "Which drawer was open before all four drawers looked closed.",
    chapters: [
      [0, "See which drawer is open"],
      [2, "Close the drawer"],
      [9.5, "Place the apple at the other counter"],
      [16.5, "Return and reopen the same drawer"],
    ],
  },
  takeitback: {
    name: "TakeItBack",
    type: "Spatial memory",
    description: "Move a cup to a tray, then bring it back to the spot it originally occupied.",
    memory: "The cup’s original location on the counter.",
    chapters: [
      [8, "Approach the cup at its original location"],
      [11, "Grasp the cup"],
      [16, "Set it on the tray"],
      [20, "Return it to its original location"],
    ],
  },
  cabinetsearch: {
    name: "CabinetSearch",
    type: "Spatial and checklist memory",
    description: "Look for a cola can in five cabinets. Close empty cabinets and return to the rug between inspections, without reopening a cabinet you have already checked.",
    memory: "Which cabinets have already been inspected.",
    chapters: [
      [0, "Start from the rug"],
      [9.5, "Inspect the first cabinet"],
      [14, "Return to the rug"],
      [52.5, "Find and push the can"],
    ],
  },
  veggie: {
    name: "Veggie",
    type: "Object memory",
    description: "Look at the vegetable shown on the fridge and place the matching vegetable in the pot.",
    memory: "The identity of the vegetable in the picture.",
    chapters: [
      [0, "See the picture on the fridge"],
      [8.5, "Approach the vegetables"],
      [13.5, "Grasp the pictured vegetable"],
      [27, "Place it in the pot"],
    ],
  },
  seasondish: {
    name: "SeasonDish",
    type: "Object memory and counting",
    description: "Use the pictured shaker and shake it over the bowl as many times as the card specifies.",
    memory: "Which shaker to use and how many shakes to make.",
    chapters: [
      [0, "See the shaker and number card"],
      [7.75, "Grasp the pictured shaker"],
      [14.5, "Shake over the bowl"],
      [17.25, "Turn the shaker upright"],
    ],
  },
  depthrecall: {
    name: "DepthRecall",
    type: "Sequential memory",
    description: "Take four condiments off a shelf and set them on designated pads. Leave the backmost one out and return the other three to their original positions.",
    memory: "Which condiment was furthest back and where each of the others stood.",
    chapters: [
      [2, "See the row on the shelf"],
      [9, "Place the first condiment on its pad"],
      [25.5, "Finish unloading the shelf"],
      [29, "Restore the three front condiments"],
    ],
  },
};

const panel = document.getElementById("task-panel");
const player = document.getElementById("demo-video");
const companion = document.getElementById("companion-video");
const demoVideos = document.getElementById("demo-videos");
const alternateCamera = document.getElementById("alternate-camera");
const primaryCamera = document.getElementById("primary-camera");
const episodeSelect = document.getElementById("episode-select");
const viewSelect = document.getElementById("view-select");
const chapters = document.getElementById("chapters");
const tabs = [...document.querySelectorAll("[data-task]")];
const chapterList = document.getElementById("chapter-list");
const mediaStatus = document.getElementById("media-status");
const recordings = window.MIKASA_MEDIA.tasks;
const cameraNames = {left: "Left head camera", right: "Right head camera"};
let taskId;

function formatTime(time) {
  const seconds = Math.floor(time);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function updateChapters() {
  const chapters = [...chapterList.children];
  const index = chapters.findLastIndex((button) => Number(button.dataset.time) <= player.currentTime);

  chapters.forEach((button, i) => {
    if (i === index && player.readyState >= HTMLMediaElement.HAVE_METADATA) {
      button.setAttribute("aria-current", "true");
    } else {
      button.removeAttribute("aria-current");
    }
  });
}

function makeChapter([time, label]) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.time = time;
  button.setAttribute("aria-label", "Play " + label + " at " + formatTime(time));

  const timestamp = document.createElement("span");
  timestamp.className = "chapter-time";
  timestamp.textContent = formatTime(time);
  const title = document.createElement("span");
  title.textContent = label;
  button.append(timestamp, title);

  button.addEventListener("click", () => {
    playFrom(time);
  });
  return button;
}

function showMediaError(video) {
  if (!video.getAttribute("src")) return;
  mediaStatus.hidden = false;
  mediaStatus.textContent = video === companion
    ? "The second camera could not be loaded. The main video is still available."
    : "This video could not be loaded. Try another episode or camera.";
}

function playFrom(time) {
  player.currentTime = time;
  syncCompanion(0);
  player.play().catch(() => {
    if (player.error) showMediaError(player);
  });
}

function syncCompanion(tolerance = 0.2) {
  if (alternateCamera.hidden || companion.readyState < HTMLMediaElement.HAVE_METADATA) return;
  const target = Math.min(player.currentTime, companion.duration);
  if (Math.abs(companion.currentTime - target) > tolerance) companion.currentTime = target;
}

function playCompanion() {
  if (alternateCamera.hidden || player.paused || !companion.paused) return;
  companion.playbackRate = player.playbackRate;
  syncCompanion(0);
  companion.play().catch(() => {
    if (companion.error) showMediaError(companion);
  });
}

function setVideo(video, view, label, time) {
  const src = "./" + view.video;
  if (video.getAttribute("src") !== src) {
    video.pause();
    video.poster = "./" + view.poster;
    video.src = src;
    video.load();
  }
  video.setAttribute("aria-label", label);
  if (Math.abs(video.currentTime - time) > 0.01) video.currentTime = time;
}

function showRecording(time = 0, autoplay = false) {
  const episode = recordings[taskId].find((item) => item.episode === Number(episodeSelect.value));
  const split = viewSelect.value === "split";
  const camera = split ? "left" : viewSelect.value;
  const task = tasks[taskId];
  mediaStatus.hidden = true;
  alternateCamera.hidden = !split;
  primaryCamera.hidden = !split;
  demoVideos.dataset.mode = split ? "split" : "single";

  if (split) {
    setVideo(companion, episode.views.right, task.name + ", right head camera", time);
  } else if (companion.hasAttribute("src")) {
    companion.pause();
    companion.removeAttribute("src");
    companion.load();
  }

  setVideo(player, episode.views[camera], task.name + ", " + cameraNames[camera], time);
  if (autoplay) {
    player.play().then(playCompanion).catch(() => {
      if (player.error) showMediaError(player);
    });
  }

  const showChapters = episode === recordings[taskId][0];
  chapters.hidden = !showChapters;
  chapterList.replaceChildren(...(showChapters ? task.chapters.map(makeChapter) : []));
  const viewName = split ? "Synchronized head cameras" : cameraNames[camera];
  document.getElementById("demo-caption").textContent =
    viewName + " · Dataset episode " + episode.episode + " · Seed " + episode.seed;
  updateChapters();
}

function showTask(tab, reset = false) {
  const id = tab.dataset.task;
  if (taskId === id && !reset) return;
  taskId = id;
  const task = tasks[taskId];
  player.pause();

  for (const candidate of tabs) {
    candidate.setAttribute("aria-selected", String(candidate === tab));
    candidate.tabIndex = candidate === tab ? 0 : -1;
  }

  panel.setAttribute("aria-labelledby", tab.id);
  document.getElementById("task-name").textContent = task.name;
  document.getElementById("task-type").textContent = task.type;
  document.getElementById("task-description").textContent = task.description;
  document.getElementById("task-memory").textContent = task.memory;

  const variants = recordings[taskId];
  episodeSelect.replaceChildren(...variants.map((item) => new Option("Episode " + item.episode, item.episode)));
  if (reset || viewSelect.value !== "split") viewSelect.value = variants[0].defaultCamera;
  showRecording();
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => showTask(tab));
  tab.addEventListener("keydown", (event) => {
    const destinations = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!(event.key in destinations)) return;
    event.preventDefault();
    const destination = tabs[destinations[event.key]];
    showTask(destination);
    destination.focus();
  });
});

episodeSelect.addEventListener("change", () => {
  player.pause();
  showRecording();
});
viewSelect.addEventListener("change", () => {
  showRecording(player.currentTime, !player.paused && !player.ended);
});

document.querySelectorAll("[data-story-time]").forEach((link) => {
  link.addEventListener("click", () => {
    showTask(tabs[0], true);
    playFrom(Number(link.dataset.storyTime));
  });
});

player.addEventListener("playing", playCompanion);
player.addEventListener("pause", () => companion.pause());
player.addEventListener("waiting", () => companion.pause());
player.addEventListener("ended", () => companion.pause());
player.addEventListener("timeupdate", () => {
  updateChapters();
  syncCompanion();
});
player.addEventListener("seeked", () => syncCompanion(0));
player.addEventListener("ratechange", () => {
  companion.playbackRate = player.playbackRate;
});
player.addEventListener("loadedmetadata", updateChapters);
companion.addEventListener("loadedmetadata", () => syncCompanion(0));
player.addEventListener("error", () => showMediaError(player));
companion.addEventListener("error", () => showMediaError(companion));
showTask(tabs[0]);
document.querySelector(".demo-controls").hidden = false;
