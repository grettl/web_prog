"use strict";

const byId = id => document.getElementById(id);
const modal = byId("city-modal");
const input = byId("city-input");
const list = byId("suggestions");
const key = "mizuki.locations";

let cities = [];
let active = 0;
let requestNumber = 0;
let searchNumber = 0;
let timer;
let chosen = null;

function message(id, text = "") {
    byId(id).textContent = text;
    byId(id).hidden = !text;
}

function saveCities() {
    try {
        localStorage.setItem(key, JSON.stringify({ cities, active }));
    } catch {
        message("error", "Не удалось сохранить города.");
    }
}

async function getJSON(url) {
    const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
        throw new Error("HTTP " + response.status);
    }

    return response.json();
}

function drawCities() {
    const nav = byId("cities");
    nav.replaceChildren();

    cities.forEach((city, i) => {
        const container = document.createElement("div");
        container.className = "city-item";

        if (i === active) {
            container.classList.add("active");
        }

        const button = document.createElement("button");

        const sameName = cities.some(
            other => other !== city && other.name === city.name
        );

        button.textContent = sameName ? city.label : city.name;
        button.title = city.label || city.name;
        button.setAttribute("aria-pressed", i === active);
        button.onclick = () => selectCity(i);

        container.append(button);

        if (city.id !== "geo" && cities.length > 1) {
            const remove = document.createElement("button");

            remove.className = "remove-city";
            remove.textContent = "×";
            remove.title = "Удалить город";
            remove.setAttribute("aria-label", "Удалить " + city.name);

            remove.onclick = () => removeCity(i);

            container.append(remove);
        }

        nav.append(container);
    });
}

function removeCity(i) {
    const selectedCity = cities[active];

    cities.splice(i, 1);

    if (cities.includes(selectedCity)) {
        active = cities.indexOf(selectedCity);
        drawCities();
        saveCities();
    } else {
        selectCity(0);
    }
}

function selectCity(i) {
    active = i;
    drawCities();
    loadWeather();
    saveCities();
}

function addCity(city) {
    const index = cities.findIndex(item => item.id === city.id);

    if (index !== -1) {
        message("city-error", "Этот город уже добавлен.");
        return;
    }

    cities.push(city);

    if (modal.open) {
        modal.close();
    }

    selectCity(cities.length - 1);
}

function openForm() {
    input.value = "";
    chosen = null;
    list.replaceChildren();
    list.hidden = true;

    message("city-error");

    byId("geo-message").hidden = cities.length > 0;

    modal.showModal();
    input.focus();
}

async function search(submit) {
    const number = ++searchNumber;
    const query = input.value.trim();

    if (query.length < 2) {
        message("city-error", "Введите хотя бы две буквы.");
        return;
    }

    message("city-error");

    list.hidden = false;
    list.textContent = "Ищем город…";

    try {
        const url = "https://geocoding-api.open-meteo.com/v1/search?count=20&language=ru&name=";

        const data = await getJSON(url + encodeURIComponent(query));

        if (number !== searchNumber) {
            return;
        }

        const results = (data.results || [])
            .filter(item => /^PPL(A[1-5]?|C|G)?$/.test(item.feature_code))
            .map(item => ({
                id: item.id,
                name: item.name,
                label: [...new Set(
                    [item.name, item.admin1, item.country].filter(Boolean)
                )].join(", "),
                latitude: item.latitude,
                longitude: item.longitude
            }));

        list.replaceChildren();

        if (!results.length) {
            list.hidden = true;
            message("city-error", "Город не найден. Проверьте название.");
            return;
        }

        if (submit) {
            const exact = results.filter(city =>
                city.name.localeCompare(query, "ru", {
                    sensitivity: "base"
                }) === 0
            );

            if (exact.length === 1) {
                addCity(exact[0]);
                return;
            }

            message("city-error", "Выберите город из списка.");
        }

        for (const city of results) {
            const row = document.createElement("li");
            const button = document.createElement("button");

            button.type = "button";
            button.textContent = city.label;

            button.onclick = () => {
                chosen = city;
                input.value = city.label;
                list.hidden = true;
                message("city-error");

                byId("city-form")
                    .querySelector('[type="submit"]')
                    .focus();
            };

            row.append(button);
            list.append(row);
        }
    } catch {
        if (number !== searchNumber) {
            return;
        }

        list.hidden = true;

        message("city-error", "Не удалось загрузить список городов.");
    }
}

input.oninput = () => {
    clearTimeout(timer);
    searchNumber++;
    chosen = null;

    message("city-error");

    list.hidden = true;

    if (input.value.trim().length >= 2) {
        timer = setTimeout(() => search(false), 350);
    }
};

byId("city-form").onsubmit = event => {
    event.preventDefault();
    clearTimeout(timer);

    if (chosen && input.value === chosen.label) {
        addCity(chosen);
    } else {
        search(true);
    }
};

byId("add-city-btn").onclick = openForm;

byId("close-modal").onclick = () => {
    modal.close();
};

modal.onclose = () => {
    searchNumber++;
    clearTimeout(timer);

    if (!cities.length) {
        message("error", "Добавьте город для получения прогноза.");
    }
};

function condition(code, day = 1) {
    if (code >= 95) {
        return ["rain", "Гроза", "⛈️"];
    }

    if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
        return ["snow", "Снег", "❄️"];
    }

    if (code >= 80) {
        return ["rain", "Ливень", "🌧️"];
    }

    if (code >= 61) {
        return ["rain", "Дождь", "🌧️"];
    }

    if (code >= 51) {
        return ["rain", "Морось", "🌦️"];
    }

    if (code >= 45) {
        return ["fog", "Туман", "🌫️"];
    }

    if (code === 3) {
        return ["cloudy", "Пасмурно", "☁️"];
    }

    if (code === 2) {
        return [
            day ? "cloudy" : "night",
            "Переменная облачность",
            day ? "⛅" : "☁️"
        ];
    }

    return [
        day ? "sunny" : "night",
        code === 1 ? "Малооблачно" : "Ясно",
        day ? "☀️" : "🌙"
    ];
}

function degrees(value) {
    const n = Math.round(value);

    return (n > 0 ? "+" : "") + n + "°";
}

function part(tag, text) {
    const node = document.createElement(tag);

    node.textContent = text;

    return node;
}

function renderWeather(city, { current, hourly, daily }) {
    const date = new Date(current.time.slice(0, 10) + "T12:00");

    const [image, description] = condition(
        current.weather_code,
        current.is_day
    );

    const start = hourly.time.indexOf(
        current.time.slice(0, 13) + ":00"
    );

    if (start < 0 || daily.time.length < 3) {
        throw new Error("Неполный прогноз");
    }

    byId("weather-bg").src = "images/" + image + ".png";

    byId("city-name").textContent = city.name;

    byId("date").textContent = date.toLocaleDateString("ru", {
        weekday: "long",
        day: "numeric",
        month: "long"
    }) + " · " + current.time.slice(11, 16);

    byId("temperature").textContent = degrees(
        current.temperature_2m
    );

    byId("description").textContent = description;

    byId("feels-like").textContent =
        "Ощущается как " + degrees(current.apparent_temperature);

    byId("humidity").textContent =
        current.relative_humidity_2m + "%";

    byId("wind").textContent =
        current.wind_speed_10m + " м/с";

    byId("pressure").textContent =
        Math.round(current.surface_pressure * 0.75006) + " мм рт. ст.";

    byId("precipitation").textContent =
        (hourly.precipitation_probability[start] ?? "—") + "%";

    const hours = byId("hourly-list");

    hours.replaceChildren();

    for (let i = start; i < Math.min(start + 24, hourly.time.length); i++) {
        const card = document.createElement("div");

        const [, title, icon] = condition(
            hourly.weather_code[i],
            hourly.is_day[i]
        );

        card.title = title;

        card.append(
            part("p", hourly.time[i].slice(11)),
            weatherIcon(hourly.weather_code[i], hourly.is_day[i]),
            part("strong", degrees(hourly.temperature_2m[i]))
        );

        hours.append(card);
    }

    const days = byId("daily-list");

    days.replaceChildren();

    daily.time.forEach((time, i) => {
        const row = document.createElement("div");

        const [, title, icon] = condition(daily.weather_code[i]);

        const label = new Date(time + "T12:00").toLocaleDateString("ru", {
            weekday: "short",
            day: "numeric",
            month: "short"
        });

        const range =
            degrees(daily.temperature_2m_min[i]) +
            " … " +
            degrees(daily.temperature_2m_max[i]);

        row.append(
            part("span", i === 0 ? "Сегодня" : i === 1 ? "Завтра" : label),
            weatherIcon(daily.weather_code[i]),
part("span", title),
            part("strong", range)
        );

        days.append(row);
    });
}

async function loadWeather() {
    const city = cities[active];

    if (!city) {
        openForm();
        return;
    }

    const number = ++requestNumber;

    byId("weather-content").hidden = true;
    byId("refresh-btn").disabled = true;

    message("error");
    message("loading", "Загружаем прогноз…");

    const params = new URLSearchParams({
        latitude: city.latitude,
        longitude: city.longitude,
        current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,surface_pressure,wind_speed_10m",
        hourly: "temperature_2m,weather_code,precipitation_probability,is_day",
        daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset",
        wind_speed_unit: "ms",
        timezone: "auto",
        forecast_days: 7
    });

    try {
        const data = await getJSON(
            "https://api.open-meteo.com/v1/forecast?" + params
        );

        if (number !== requestNumber) {
            return;
        }

        renderWeather(city, data);
        showSun(data);

        byId("weather-content").hidden = false;

    } catch {
        if (number === requestNumber) {
            message("error", "Не удалось получить прогноз. Нажмите «Обновить».");
        }
    } finally {
        if (number === requestNumber) {
            message("loading");
            byId("refresh-btn").disabled = false;
        }
    }
}

byId("refresh-btn").onclick = loadWeather;

async function getCityName(latitude, longitude) {
    try {
        const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=ru`;

        const data = await getJSON(url);

        return data.city || data.locality || data.principalSubdivision || "Моё местоположение";
    } catch {
        return "Моё местоположение";
    }
}


function start() {
    byId("weather-content").hidden = true;

    try {
        const saved = JSON.parse(localStorage.getItem(key));

        if (
            Array.isArray(saved?.cities) &&
            saved.cities.length &&
            saved.cities.every(city =>
                city?.name &&
                Number.isFinite(city.latitude) &&
                Number.isFinite(city.longitude)
            )
        ) {
            cities = saved.cities;
            active = cities[saved.active] ? saved.active : 0;
        }
    } catch {
        cities = [];
    }

    if (cities.length) {
    selectCity(active);

    const geo = cities.find(city => city.id === "geo");

    if (geo && geo.name === "Текущее местоположение" && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(async position => {
            geo.latitude = position.coords.latitude;
            geo.longitude = position.coords.longitude;

            geo.name = await getCityName(geo.latitude, geo.longitude);
            geo.label = geo.name;

            saveCities();
            drawCities();

            if (cities[active].id === "geo") {
                loadWeather();
            }
        });
    }

    return;
}

    if (!navigator.geolocation) {
        openForm();
        return;
    }

    message("loading", "Определяем местоположение…");

    byId("refresh-btn").disabled = true;
    byId("add-city-btn").disabled = true;

    async function finish(position) {
        message("loading");

        byId("refresh-btn").disabled = false;
        byId("add-city-btn").disabled = false;

        if (!position) {
            openForm();
            return;
        }

        const latitude = position.coords.latitude;
const longitude = position.coords.longitude;

const cityName = await getCityName(latitude, longitude);

addCity({
    id: "geo",
    name: cityName,
    label: cityName,
    latitude: latitude,
    longitude: longitude
});
    }

    navigator.geolocation.getCurrentPosition(
        finish,
        () => finish(),
        { timeout: 10000 }
    );
}

function weatherIcon(code, day = 1) {
    let path = "";

    const cloud = `
        <path d="M5 18h14a4 4 0 0 0 0-8
        7 7 0 0 0-13.5-1A4.5 4.5 0 0 0 5 18Z"/>
    `;

    if (code >= 95) {
        path = `
            <path d="M7 15H5a4 4 0 0 1 0-8
            7 7 0 0 1 13 1 4 4 0 0 1 1 8h-2"/>
            <path d="M13 11l-4 6h5l-3 5"/>
        `;
    } else if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
        path = `
            <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/>
            <path d="M9 5l3 3 3-3M9 19l3-3 3 3"/>
            <path d="M4 10l4-1-1-4M17 19l-1-4 4-1"/>
            <path d="M4 14l4 1-1 4M17 5l-1 4 4 1"/>
        `;
    } else if (code >= 51) {
        path = `
            <path d="M5 15h14a4 4 0 0 0 0-8
            7 7 0 0 0-13.5-1A4.5 4.5 0 0 0 5 15Z"/>
            <path d="M8 18l-1 3M13 18l-1 3M18 18l-1 3"/>
        `;
    } else if (code >= 45) {
        path = `
            <path d="M4 6h14M2 10h20M6 14h15M3 18h14"/>
        `;
    } else if (code >= 2) {
        path = cloud;
    } else if (!day) {
        path = `
            <path d="M20.9 13.35A9 9 0 0 1
            10.65 3.1a9 9 0 1 0 10.25 10.25Z"/>
        `;
    } else {
        path = `
            <circle cx="12" cy="12" r="4"/>
            <path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>
            <path d="M4.93 4.93l1.42 1.42
            M17.65 17.65l1.42 1.42
            M4.93 19.07l1.42-1.42
            M17.65 6.35l1.42-1.42"/>
        `;
    }

    const icon = document.createElement("span");
    icon.className = "weather-icon";

    icon.innerHTML = `
        <svg viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.5"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">
            ${path}
        </svg>
    `;

    return icon;
}
start();