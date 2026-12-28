(() => {
    const card = document.querySelector(".weather-main");
    const picture = document.getElementById("weather-bg");
    const description = document.getElementById("description");

    if (!card || !picture || !description || card.querySelector(".weather-effects")) return;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    canvas.className = "weather-effects";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1;";

    picture.after(canvas);

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const random = (min, max) => min + Math.random() * (max - min);

    let width, height, mode, intensity, particles;
    let visible = false;
    let frame = 0;
    let last = 0;

    function createParticle(initial) {
        const depth = Math.random();
        const rain = mode === "rain";
        const snow = mode === "snow";

        return {
            x: random(-30, width + 30),
            y: initial ? random(-20, height) : random(-40, -12),

            speed: rain
                ? (360 + 370 * depth) * Math.sqrt(intensity)
                : snow
                ? 25 + 65 * depth
                : 25 + 17 * depth,

            size: rain
                ? (7 + depth * 14) * Math.sqrt(intensity)
                : snow
                ? 0.7 + depth * 2.5
                : 3.2 + depth * 3.3,

            opacity: rain
                ? 0.14 + depth * 0.36
                : snow
                ? 0.35 + depth * 0.6
                : 0.41 + depth * 0.55,

            phase: random(0, Math.PI * 2),
            rotation: random(-1.6, 1.6)
        };
    }

    function drawPetal(p) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.phase * 0.7 + p.rotation);

        ctx.scale(
            p.size,
            p.size * (0.25 + 0.75 * Math.abs(Math.cos(p.phase)))
        );

        ctx.beginPath();
        ctx.moveTo(-1, 0);
        ctx.bezierCurveTo(-0.2, -0.8, 1.3, -0.85, 0.76, 0);
        ctx.bezierCurveTo(1.3, 0.65, 0.1, 0.86, -1, 0);

        ctx.fillStyle = "#ffdae7";
        ctx.fill();

        ctx.strokeStyle = "#ce8ba6";
        ctx.lineWidth = 0.07;
        ctx.stroke();

        ctx.restore();
    }

    function drawSnow(p) {
        ctx.fillStyle = "#f4f6ff";

        if (p.size > 2.5) {
            ctx.beginPath();
            ctx.globalAlpha = p.opacity * 0.15;
            ctx.arc(p.x, p.y, p.size * 1.7, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.globalAlpha = p.opacity;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }

    function animate(time) {
        frame = requestAnimationFrame(animate);

        if (time - last < 1000 / 48) return;

        const dt = Math.min((time - last) / 1000, 0.06);
        last = time;

        ctx.clearRect(0, 0, width, height);

        const breeze = Math.sin(time / 3300) * 12;

        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];

            p.y += p.speed * dt;
            p.phase += dt * (1.3 + p.rotation * 0.36);

            ctx.globalAlpha = p.opacity;

            if (mode === "rain") {
                p.x -= p.speed * 0.16 * dt;

                ctx.strokeStyle = "#d4e5ff";
                ctx.lineWidth = p.size / 21 + 0.35;

                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(
                    p.x + p.size * 0.16,
                    p.y - p.size
                );
                ctx.stroke();

            } else if (mode === "snow") {
                p.x += (
                    breeze + 8 + Math.sin(p.phase) * 18
                ) * dt;

                drawSnow(p);

            } else {
                p.x += (
                    breeze + 20 + Math.cos(p.phase) * 36
                ) * dt;

                drawPetal(p);
            }

            if (p.x < -32) {
                p.x = width + 12;
            }

            if (p.x > width + 32) {
                p.x = -12;
            }

            if (p.y > height + 32) {
                particles[i] = createParticle(false);
            }
        }
    }

    function refresh() {
        cancelAnimationFrame(frame);

        width = card.clientWidth;
        height = card.clientHeight;

        ctx.clearRect(0, 0, width, height);

        const file = picture.getAttribute("src")
            ?.split("/")
            .pop()
            ?.split(/[?#]/)[0];

        const weather = description.textContent.trim();

        const snowy = /снег/i.test(weather);

        const dark = [
            "night.png",
            "night-cloudy.png",
            "night-snow.png"
        ].includes(file);

        const rainy = [
            "Морось",
            "Дождь",
            "Ливень",
            "Гроза"
        ].includes(weather);

        const cloudy = [
            "Пасмурно",
            "Облачно",
            "Туман"
        ].includes(weather);

        if (snowy && dark) {
            picture.style.content = 'url("images/night-snow.png")';

        } else if (dark && (rainy || cloudy)) {
            picture.style.content = 'url("images/night-cloudy.png")';

        } else {
            picture.style.content = "";
        }

        canvas.style.setProperty(
            "mask-image",
            snowy
                ? "none"
                : "linear-gradient(90deg, #0005, #000 65%)",
            "important"
        );

        if (!width || !height || !visible || document.hidden || motion.matches) {
            return;
        }

        if (snowy) {
            mode = "snow";

        } else if (rainy) {
            mode = "rain";

        } else if (
            ["sunny.png", "sunrise.png", "sunset.png"].includes(file)
            && ["Ясно", "Малооблачно"].includes(weather)
        ) {
            mode = "petals";

        } else {
            return;
        }

        intensity = weather === "Морось"
            ? 0.45
            : ["Гроза", "Ливень"].includes(weather)
            ? 1.5
            : 1;

        const ratio = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = width * ratio;
        canvas.height = height * ratio;

        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

        const area = width * height;

        const count = mode === "rain"
            ? Math.min(290, area / 2200 * intensity)
            : mode === "snow"
            ? Math.min(530, area / 1030)
            : Math.min(11, area / 42000);

        particles = Array.from(
            {length: Math.ceil(count)},
            () => createParticle(true)
        );

        last = performance.now();

        frame = requestAnimationFrame(animate);
    }

    const observer = new MutationObserver(refresh);

    observer.observe(picture, {
        attributes: true,
        attributeFilter: ["src"]
    });

    observer.observe(description, {
        childList: true,
        characterData: true,
        subtree: true
    });

    new ResizeObserver(refresh).observe(card);

    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        refresh();
    }).observe(card);

    motion.addEventListener("change", refresh);

    document.addEventListener("visibilitychange", refresh);
})();