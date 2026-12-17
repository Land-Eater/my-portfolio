import { loadPreview, enableDragging } from "./preview.js?v=3";
import { sceneViewer } from "./scenes.js?v=3";

const $ = selector => document.querySelector(selector);
const preview = $("#preview");
const panel = $("#panel");
const speed = $("#speed");
const timeline = $("#timeline");
const status = $("#review-status");
const params = new URLSearchParams(location.search);
const duration = Number(timeline.max);
const frameLength = 1000 / 60;
let clock;
let time = 0;
let playing = false;
let seeking = false;
let ticking = false;
let lastFrame;
let revision = 0;
let jobs = Promise.resolve();

if ([...panel.options].some(option => option.value === params.get("panel"))) panel.value = params.get("panel");
if ([...speed.options].some(option => option.value === params.get("speed"))) speed.value = params.get("speed");

function update() {
    $("#time").textContent = (time / 1000).toFixed(2) + "秒";
    $("#phase").textContent = clock?.state().phase ?? "準備中";
    if (!seeking) timeline.value = String(time);
    timeline.setAttribute("aria-valuetext", `起動後 ${(time / 1000).toFixed(2)}秒`);
    $("#toggle").textContent = playing ? "一時停止" : "再生";
    $("#show-controls").textContent = `操作パネルを表示 / ${(time / 1000).toFixed(2)}秒`;
    $("#normal-page").href = `index.html#${panel.value}`;
}

function remember() {
    const url = new URL(location.href);
    url.searchParams.set("panel", panel.value);
    url.searchParams.set("t", String(Math.round(time)));
    url.searchParams.set("speed", speed.value);
    const work = preview.contentDocument?.querySelector(".project-record:not([hidden])")?.id;
    if (work) url.searchParams.set("work", work);
    history.replaceState(null, "", url);
}

function setPlaying(value) {
    if (!clock || seeking) return;
    playing = value;
    lastFrame = undefined;
    update();
    if (!playing) remember();
}

function fail(error) {
    playing = false;
    seeking = false;
    status.textContent = error.message || "プレビューを読み込めませんでした。最初から再生してお試しください。";
    $("#restart").disabled = false;
    update();
}

function seek(target, autoplay = false, reload = false) {
    const current = ++revision;
    playing = false;
    seeking = true;
    for (const selector of ["#copy", "#scenes", "#toggle"]) $(selector).disabled = true;
    target = Math.max(0, Math.min(duration, target));
    status.textContent = "指定した時刻へ移動しています…";
    update();
    jobs = jobs.catch(() => {}).then(async () => {
        if (current !== revision) return;
        if (!clock || reload || target < clock.time - 0.01) {
            clock = await loadPreview(preview, panel.value);
        }
        if (current !== revision) return;
        await clock.advance(target);
        if (current !== revision) return;
        time = clock.time;
        seeking = false;
        for (const control of document.querySelectorAll("button:disabled, #timeline")) control.disabled = false;
        status.textContent = "気になる瞬間で止めて、ブラウザコメントを付けられます。";
        playing = autoplay;
        lastFrame = undefined;
        update();
        remember();
    }).catch(fail);
    return jobs;
}

function tick(stamp) {
    requestAnimationFrame(tick);
    if (!playing || seeking || ticking || !clock) { lastFrame = stamp; return; }
    const delta = Math.min(120, stamp - (lastFrame ?? stamp));
    lastFrame = stamp;
    ticking = true;
    const current = revision;
    jobs = jobs.catch(() => {}).then(async () => {
        if (current !== revision || seeking || !playing) return;
        await clock.advance(Math.min(duration, clock.time + delta * Number(speed.value)));
        time = clock.time;
        if (time >= duration) {
            playing = false;
            remember();
        }
        update();
    }).catch(fail).finally(() => { ticking = false; });
}

$("#toggle").addEventListener("click", () => {
    if (!playing && time >= duration) seek(0, true);
    else setPlaying(!playing);
});
$("#restart").addEventListener("click", () => seek(0, true, true));
$("#after-percent").addEventListener("click", () => seek(1800 * (clock?.state().scale ?? 2) + frameLength * 2, true));
$("#back-frame").addEventListener("click", () => seek(time - frameLength));
$("#next-frame").addEventListener("click", () => seek(time + frameLength));
timeline.addEventListener("input", () => seek(Number(timeline.value)));
panel.addEventListener("change", () => seek(0, false, true));
speed.addEventListener("change", () => { lastFrame = undefined; remember(); });

$("#copy").addEventListener("click", async () => {
    setPlaying(false);
    const url = new URL(location.href);
    const note = `${panel.selectedOptions[0].text} / 起動後 ${(time / 1000).toFixed(2)}秒 / ${clock.state().phase}\n${url}\n変更したいこと：`;
    try {
        await navigator.clipboard.writeText(note);
        status.textContent = "時刻・画面・同じ位置を開くURLをコピーしました。";
    } catch {
        status.textContent = `コピーできませんでした。${panel.value} / 起動後 ${(time / 1000).toFixed(2)}秒 と指定できます。`;
    }
});

const showScenes = sceneViewer({
    dialog: $("#scene-dialog"), grid: $("#scene-grid"), preview,
    getPanel: () => panel.value,
    getScale: () => clock?.state().scale ?? 2,
    select: target => seek(target),
});
$("#scenes").addEventListener("click", () => { setPlaying(false); showScenes(); });

$("#hide-controls").addEventListener("click", () => {
    $(".review-panel").hidden = true;
    $("#show-controls").hidden = false;
    $("#show-controls").focus();
});
$("#show-controls").addEventListener("click", () => {
    $(".review-panel").hidden = false;
    $("#show-controls").hidden = true;
    $("#hide-controls").focus();
});
enableDragging($(".drag-handle"), $(".review-panel"));

document.addEventListener("keydown", event => {
    if (event.target.closest("input, select, textarea, button, a") || !clock) return;
    if (event.code === "Space") { event.preventDefault(); setPlaying(!playing); }
    if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        seek(time + (event.key === "ArrowRight" ? 1 : -1) * (event.shiftKey ? 1000 : 100));
    }
});
document.addEventListener("visibilitychange", () => { if (document.hidden) setPlaying(false); });
requestAnimationFrame(tick);
seek(Math.max(0, Number(params.get("t")) || 0));
