(() => {
    const folder = new URL(".", document.currentScript.src);
    const logo = document.querySelector("header .logo");
    if (!logo || document.querySelector(".mz-arch")) return;

    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = new URL("header.css", folder).href;
    document.head.append(style);

    const image = new Image();
    image.onload = () => {
        function panel(view, className, content) {
            const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            svg.setAttribute("viewBox", view);
            svg.setAttribute("class", className);
            svg.setAttribute("aria-hidden", "true");
            svg.innerHTML = content;
            return svg;
        }

        function star(x, y, scale, delay) {
            return `<g transform="translate(${x} ${y}) scale(${scale})">
                <path class="mz-spark" style="animation-delay:${delay}s"
                    fill="#fffafa" d="M0 -21 Q1 -2 16 0 Q1 1 0 21 Q-1 1 -16 0 Q-1 -2 0 -21"/>
                </g>`;
        }

        const art = '<image class="mz-art" width="2172" height="724" />';
        const mark = panel("34 0 612 240", "mz-mark",
            art + star(132,120,.95,0) + star(157,99,.48,-2) +
            star(156,152,.56,-1) + star(427,72,.72,-3) + star(584,72,.72,-.8));

            if (window.matchMedia("(max-width: 680px)").matches) {
    mark.insertAdjacentHTML("afterbegin", `
        <defs>
            <filter id="clean-logo" color-interpolation-filters="sRGB">
                <feColorMatrix type="matrix" values="
                    1 0 0 0 0
                    0 1 0 0 0
                    0 0 1 0 0
                    1 2 0 0 -0.5
                "/>
            </filter>
        </defs>
    `);

    mark.style.filter = "url(#clean-logo)";
    mark.style.mixBlendMode = "normal";
    mark.querySelector(".mz-art").style.setProperty("filter", "none", "important");
}

        const arch = panel("685 0 804 240", "mz-arch", `
            <defs>
                <clipPath id="mz-top"><path d="M685 0h804v190H685z"/></clipPath>
                <clipPath id="mz-jewel"><path d="M1069 189h36v47h-36z"/></clipPath>
            </defs>
            <g clip-path="url(#mz-top)">${art}</g>
            <g class="mz-swing"><g clip-path="url(#mz-jewel)">${art}</g></g>
            ${star(1088,30,1.3,0)}
            ${star(837,100,.88,-1.9)}
            ${star(1340,98,.86,-3.3)}
            <circle class="mz-halo" cx="1088" cy="135" r="26" fill="#fff1df"/>
        `);

        for (const svg of [mark, arch]) {
            for (const part of svg.querySelectorAll("image")) part.setAttribute("href", image.src);
        }

        logo.setAttribute("role", "img");
        logo.setAttribute("aria-label", "Mizuki");
        logo.replaceChildren(mark);
        logo.after(arch);
        logo.parentElement.classList.add("mz-header");

        const card = document.querySelector(".weather-main");
        if (!card) return;
        const corner = `
            <g stroke="currentColor" fill="none" stroke-width="1.1">
                <path d="M1 92V26Q1 1 26 1H115M2 85Q6 42 39 30T112 1"/>
                <path d="M1 65Q7 38 25 36C7 43 2 14 19 8C40 1 42 26 27 30C13 34 10 16 22 15C30 14 31 22 26 23"/>
                <path d="M36 28Q33 14 48 10C65 6 57 25 47 20Q42 16 49 14M54 23Q68 17 75 4Q64 5 54 23"/>
                <path d="M2 64Q5 43 14 46Q21 50 12 55Q7 55 10 50"/>
                <path d="M26 3L30 10L26 15L22 10Z M37 27L42 28L37 34L34 30Z" fill="#b9a2d4"/>
            </g>`;
        card.append(panel("0 0 116 94", "mz-edge", corner),
            panel("0 0 116 94", "mz-edge mz-right", corner));
    };
    image.src = new URL("sky.png", folder).href;
})();
