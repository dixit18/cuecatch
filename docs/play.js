const $ = (id) => document.getElementById(id),
  tap = $("tap"),
  sizes = [...document.querySelectorAll("#sizes button")],
  controls = [...sizes, $("tempo"), $("sound")];
let bars = 2,
  streak = 0,
  best = 0,
  ctx,
  round,
  frame,
  serial = 0;
try {
  best = Number(localStorage.getItem("cuecatch.best")) || 0;
} catch {}
function scores() {
  $("best").textContent = "Best streak · " + best;
  $("streak").textContent = streak + " in a row";
}
scores();
for (let i = -38; i <= 38; i++) {
  const b = document.createElement("i");
  b.style.height =
    12 + Math.abs(Math.sin(i * 0.31)) * 62 + Math.cos(i * 1.7) * 12 + "%";
  b.style.opacity = Math.abs(i / 38) ** 2 * 0.94 + 0.05;
  $("wave").append(b);
}
function label(status, title, hint) {
  $("status").textContent = status;
  $("cue").textContent = title;
  $("hint").textContent = hint;
}
function ready() {
  label("READY", bars + " bars", "4 beats in · " + bars * 4 + " beats of rest");
  tap.textContent = "Start count-in";
}
sizes.forEach(
  (b) =>
    (b.onclick = () => {
      bars = +b.textContent;
      sizes.forEach((v) => v.setAttribute("aria-pressed", v === b));
      ready();
    }),
);
$("tempo").oninput = () => {
  $("speed").textContent = $("tempo").value + " BPM";
  ready();
};
function end() {
  serial++;
  cancelAnimationFrame(frame);
  $("wave")
    .getAnimations()
    .forEach((a) => a.cancel());
  round?.bus?.disconnect();
  round = null;
  controls.forEach((b) => (b.disabled = false));
  $("stop").disabled = true;
  tap.disabled = false;
}
function cancel() {
  if (!$("stop").disabled) {
    end();
    ready();
  }
}
$("stop").onclick = cancel;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cancel();
});
window.addEventListener("pagehide", cancel);
function finish(delta) {
  end();
  const distance = Math.abs(delta),
    hit = distance <= 120;
  streak = hit ? streak + 1 : 0;
  best = Math.max(streak, best);
  try {
    localStorage.setItem("cuecatch.best", best);
  } catch {}
  scores();
  label(
    "RESULT",
    hit
      ? "On time!"
      : delta < 0
        ? "Early"
        : delta === Infinity
          ? "Missed"
          : "Late",
    delta === Infinity
      ? "Tap on the next one after the rest"
      : distance < 1
        ? "Right on the beat"
        : Math.round(distance) + " ms " + (delta < 0 ? "early" : "late"),
  );
  tap.textContent = "Play again";
}
function tick() {
  const r = round,
    now = performance.now(),
    beat = Math.floor((now - r.start) / r.step);
  if (now > r.target + r.step) return finish(Infinity);
  if (beat >= 0 && beat !== r.last) {
    r.last = beat;
    if (beat < 4)
      label("COUNT-IN", beat + 1, "Rest for " + bars + " bars after 4");
    else if (beat === 4)
      label("COUNTING", bars + " bars", "Tap the next one after the rest");
    $("wave")
      .getAnimations()
      .forEach((a) => a.cancel());
    $("wave").animate(
      [
        { opacity: 1, background: "#ff957932" },
        { opacity: 0.38, background: "transparent" },
      ],
      { duration: r.step * 0.92, fill: "forwards" },
    );
  }
  frame = requestAnimationFrame(tick);
}
async function start() {
  const id = ++serial;
  controls.forEach((b) => (b.disabled = true));
  $("stop").disabled = false;
  tap.disabled = true;
  let bus,
    start = performance.now() + 300;
  const step = 60000 / +$("tempo").value,
    beats = 4 + bars * 4;
  if ($("sound").checked) {
    try {
      ctx ??= new AudioContext();
      let timeout;
      try {
        await Promise.race([
          ctx.resume(),
          new Promise((_, reject) => {
            timeout = setTimeout(() => reject(new Error("Audio unavailable")), 1800);
          }),
        ]);
      } finally {
        clearTimeout(timeout);
      }
      if (id !== serial) return;
      bus = ctx.createGain();
      bus.connect(ctx.destination);
      const t = ctx.currentTime + 0.3;
      start = performance.now() + 300 + 1000 * (ctx.outputLatency || 0);
      for (let n = 0; n <= beats; n++) {
        const osc = ctx.createOscillator(),
          gain = ctx.createGain(),
          when = t + (n * step) / 1000;
        osc.frequency.value = n < 4 ? 1000 : 680;
        gain.gain.setValueAtTime(0.16, when);
        gain.gain.exponentialRampToValueAtTime(0.001, when + 0.065);
        osc.connect(gain).connect(bus);
        osc.start(when);
        osc.stop(when + 0.07);
      }
    } catch {
      bus?.disconnect();
      if (id !== serial) return;
      end();
      $("sound").checked = false;
      label("VISUAL MODE", "No audio", "Start again to use the visual pulse");
      return;
    }
  }
  round = { bus, start, step, target: start + beats * step, last: -1 };
  tap.disabled = false;
  tap.textContent = "Tap on one";
  tap.focus({ preventScroll: true });
  label("COUNT-IN", "Ready", "Watch for four beats");
  tick();
}
function play() {
  if (round) {
    if (performance.now() >= round.start + 4 * round.step)
      finish(performance.now() - round.target);
  } else if (!tap.disabled) {
    $("wave")
      .getAnimations()
      .forEach((a) => a.cancel());
    start();
  }
}
// Start on a completed click so swiping over the button doesn't start audio.
// For an active round, score at contact and ignore the following click.
let scoredOnContact = false;
tap.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  scoredOnContact = Boolean(round);
  if (scoredOnContact) play();
};
tap.onclick = (e) => {
  if (!e.detail || !scoredOnContact) play();
  scoredOnContact = false;
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") cancel();
  if (e.code === "Space" && (e.target === tap || e.target === document.body)) {
    e.preventDefault();
    if (!e.repeat) play();
  }
});
