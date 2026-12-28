let sunTimer;

function showSun(data) {
    clearTimeout(sunTimer);
    const { timezone, current, daily } = data;
    const bg = document.getElementById("weather-bg");
    const dateLine = document.getElementById("date");
    let box = document.getElementById("sun-times");
    if (!box) {
        box = document.createElement("div");
        box.id = "sun-times";
        box.style.cssText = "display:flex;flex-wrap:wrap;gap:8px 24px;margin-top:16px;font-size:15px;font-variant-numeric:tabular-nums";
        document.getElementById("feels-like").after(box);
    }

    const clock = new Intl.DateTimeFormat("ru-RU", {
        timeZone: timezone, weekday: "long", day: "numeric", month: "long",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    });
    const parts = new Intl.DateTimeFormat("sv-SE", {
        timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    });

    function timestamp(value) {
        let t = Date.parse(value + "Z");
        for (let i = 0; i < 2; i++) {
            const local = parts.format(t).replace(" ", "T");
            t += Date.parse(value + "Z") - Date.parse(local + "Z");
        }
        return t;
    }

    const events = [];
    for (const kind of ["sunrise", "sunset"]) {
        for (const value of daily[kind] || []) {
            if (!value) continue;
            const time = timestamp(value);
            if (Number.isFinite(time)) events.push({ kind, time, value });
        }
    }
    events.sort((a, b) => a.time - b.time);
    const first = events[0];
    const minute = 60000;

    function update() {
        const now = Math.floor(Date.now() / minute) * minute;
        dateLine.textContent = clock.format(now);
        box.replaceChildren();
        for (const kind of ["sunrise", "sunset"]) {
            const next = events.find(e => e.kind === kind && e.time >= now);
            const item = document.createElement("div");
            const label = kind === "sunrise" ? "Восход" : "Закат";
            const title = document.createElement("strong");
            title.textContent = label + (next ? " · " + next.value.slice(11, 16) : "");
            const detail = document.createElement("div");
            if (next) {
                const remaining = (next.time - now) / minute;
                const h = Math.floor(remaining / 60);
                const m = remaining % 60;
                detail.textContent = remaining ? "через " + (h ? h + " ч " : "") + m + " мин" : "сейчас";
            } else {
                detail.textContent = "нет данных на неделю";
            }
            item.append(title);
            box.append(item);
        }

        const last = events.filter(e => e.time <= now).pop();
        const day = last ? last.kind === "sunrise" : first ? first.kind === "sunset" : Boolean(current.is_day);
        const phase = events.find(e => {
            const delta = (now - e.time) / minute;
            return e.kind === "sunrise" ? delta >= -60 && delta < 30 : delta >= -30 && delta < 60;
        });
        const clear = current.weather_code <= 2;
        const image = clear && phase
    ? phase.kind
    : !day
        ? "night"
        : condition(current.weather_code, 1)[0];
        const src = "images/" + image + ".png";
        if (bg.getAttribute("src") !== src) bg.src = src;
        bg.style.filter = "";
        sunTimer = setTimeout(update, minute - Date.now() % minute + 50);
    }
    update();
}
