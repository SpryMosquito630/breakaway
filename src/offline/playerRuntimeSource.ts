// Plain JavaScript embedded verbatim: never stringify a compiled function.
export const playerRuntimeSource = String.raw`"use strict";
function playerRuntime(content) {
    const el = (id) => document.getElementById(id);
    const weekSelect = el("week");
    const stageSelect = el("stage");
    const duration = el("duration");
    let drillIndex = 0;
    let running = false;
    let elapsed = 0;
    let started = 0;
    let interval;
    let seconds = 60;
    const text = (id, value) => {
        el(id).textContent = value;
    };
    const format = (n) => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
    const spent = () => elapsed + (running ? (performance.now() - started) / 1000 : 0);
    function pause(status = "Paused") {
        if (running)
            elapsed = spent();
        running = false;
        clearInterval(interval);
        interval = undefined;
        duration.disabled = false;
        text("start", "Resume timer");
        text("timer-status", status);
    }
    function update() {
        const remaining = Math.max(0, Math.ceil(seconds - spent()));
        text("clock", format(remaining));
        if (remaining === 0 && running) {
            pause("Interval complete");
            text("start", "Restart timer");
        }
    }
    function reset() {
        pause("Ready");
        elapsed = 0;
        const value = Number(duration.value);
        seconds = Number.isInteger(value) && value >= 10 && value <= 3600 ? value : 60;
        duration.value = String(seconds);
        text("start", "Start timer");
        update();
    }
    el("start").onclick = () => {
        if (running) {
            pause();
            update();
            return;
        }
        if (spent() >= seconds)
            reset();
        const value = Number(duration.value);
        if (!Number.isInteger(value) || value < 10 || value > 3600) {
            text("timer-status", "Choose a whole number from 10 to 3,600 seconds.");
            return;
        }
        seconds = value;
        started = performance.now();
        running = true;
        duration.disabled = true;
        text("start", "Pause timer");
        text("timer-status", "Running");
        interval = setInterval(update, 100);
        update();
    };
    el("reset").onclick = reset;
    duration.onchange = reset;
    document.addEventListener("visibilitychange", () => {
        if (document.hidden && running) {
            pause("Paused while this file is in the background");
            update();
        }
    });
    window.addEventListener("pagehide", () => {
        if (running)
            pause();
        document.querySelectorAll("video").forEach((v) => v.pause());
    });
    function renderStage() {
        const week = content.program.weeks[Number(weekSelect.value)];
        const drill = content.drills.find((item) => item.id === week.ids[drillIndex]);
        const stage = drill.variants?.[Number(stageSelect.value)];
        text("target", stage ? "Aim for: " + stage.target : "Written guide");
        text("cue", stage?.cue ?? drill.cue);
        el("steps").replaceChildren(...(stage?.steps ?? drill.steps).map((step) => {
            const li = document.createElement("li");
            li.textContent = step;
            return li;
        }));
        text("tip", stage?.tip ?? drill.tip);
        reset();
    }
    function renderDrill() {
        document.querySelectorAll("video").forEach((v) => v.pause());
        const week = content.program.weeks[Number(weekSelect.value)];
        const drill = content.drills.find((item) => item.id === week.ids[drillIndex]);
        text("position", String(drillIndex + 1) + " / " + week.ids.length);
        el("previous").disabled = drillIndex === 0;
        el("next").disabled = drillIndex === week.ids.length - 1;
        text("name", drill.name);
        text("requirements", "Ball · " + (drill.gear.length ? drill.gear.join(", ") + " · " : "") + drill.space);
        const photo = el("photo");
        photo.src = drill.photo.file;
        photo.alt = drill.photo.attribution.description;
        text("photo-description", drill.photo.attribution.description);
        el("video-container").replaceChildren();
        if (drill.video) {
            const video = document.createElement("video");
            video.controls = true;
            video.preload = "none";
            video.playsInline = true;
            video.src = drill.video.file;
            if (drill.video.poster)
                video.poster = drill.video.poster;
            video.onerror = () => {
                const note = document.createElement("p");
                note.textContent =
                    "This browser could not play the local video. Follow the written guide or try a browser that supports MP4.";
                video.replaceWith(note);
            };
            el("video-container").append(video);
            const note = document.createElement("p");
            note.textContent =
                drill.video.attribution.limit ?? drill.video.attribution.description;
            el("video-container").append(note);
        }
        else {
            const note = document.createElement("p");
            note.textContent = "No video example included. Use the guide and photo.";
            el("video-container").append(note);
        }
        stageSelect.replaceChildren(...(drill.variants?.length
            ? drill.variants.map((stage, i) => new Option(stage.label, String(i)))
            : [new Option("Written guide", "0")]));
        stageSelect.disabled = !drill.variants?.length;
        text("watch", drill.watch ? "Watch for: " + drill.watch : "");
        text("mistake", drill.mistake ? "If it slips: " + drill.mistake : "");
        renderStage();
    }
    function renderWeek() {
        drillIndex = 0;
        const week = content.program.weeks[Number(weekSelect.value)];
        text("goal", week.goal);
        text("rule", week.rule);
        renderDrill();
    }
    text("program", "Breakaway · " + content.program.name);
    text("description", content.program.description);
    weekSelect.replaceChildren(...content.program.weeks.map((week, i) => new Option("Week " + (i + 1) + ": " + week.title, String(i))));
    weekSelect.onchange = renderWeek;
    stageSelect.onchange = renderStage;
    el("previous").onclick = () => {
        if (drillIndex > 0) {
            drillIndex--;
            renderDrill();
        }
    };
    el("next").onclick = () => {
        if (drillIndex < content.program.weeks[Number(weekSelect.value)].ids.length - 1) {
            drillIndex++;
            renderDrill();
        }
    };
    text("credits", content.drills
        .map((drill) => drill.name +
        "\nPhoto: " +
        JSON.stringify(drill.photo.attribution, null, 2) +
        (drill.video
            ? "\nVideo: " + JSON.stringify(drill.video.attribution, null, 2)
            : "\nNo video included"))
        .join("\n\n"));
    renderWeek();
}

playerRuntime(content);
`;
