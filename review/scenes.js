import { loadPreview } from "./preview.js?v=3";

export function sceneViewer({ dialog, grid, preview, getPanel, getScale, select }) {
    let generation = 0;
    dialog.addEventListener("close", () => { generation++; grid.replaceChildren(); });
    document.querySelector("#close-scenes").addEventListener("click", () => dialog.close());

    return async () => {
        const current = ++generation;
        const panel = getPanel();
        const scale = getScale();
        const stops = [
            { label: "％表示", time: 700 * scale },
            { label: "枠の形成", time: 2100 * scale },
            { label: "各パーツの初期化", time: 3100 * scale },
            { label: "中央ゲートの形成", time: 4100 * scale },
            { label: "ゲートの開放", time: 4650 * scale },
            { label: "本文の表示", time: 5700 * scale },
        ];
        grid.replaceChildren();
        dialog.showModal();
        for (const stop of stops) {
            if (current !== generation) return;
            const card = document.createElement("article");
            card.className = "scene-card";
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = `${(stop.time / 1000).toFixed(2)}秒 / ${stop.label}`;
            const picture = document.createElement("div");
            picture.className = "scene-picture";
            picture.style.aspectRatio = `${preview.clientWidth} / ${preview.clientHeight}`;
            const frame = document.createElement("iframe");
            frame.title = stop.label;
            frame.tabIndex = -1;
            frame.style.width = preview.clientWidth + "px";
            frame.style.height = preview.clientHeight + "px";
            frame.style.visibility = "hidden";
            picture.append(frame);
            card.append(button, picture);
            grid.append(card);
            const resize = new ResizeObserver(() => {
                frame.style.transform = `scale(${picture.clientWidth / preview.clientWidth})`;
            });
            resize.observe(picture);
            dialog.addEventListener("close", () => resize.disconnect(), { once: true });
            button.addEventListener("click", () => { dialog.close(); select(stop.time); });
            try {
                const clock = await loadPreview(frame, panel);
                if (current !== generation) return;
                await clock.advance(stop.time);
                frame.style.visibility = "visible";
            } catch {
                picture.textContent = "この場面を読み込めませんでした。上のボタンで直接移動できます。";
            }
        }
    };
}
