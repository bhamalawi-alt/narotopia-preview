/**
 * محرّك نارو: العينان تتبعان المؤشر، والجسم يميل قليلا نحوه، ويرمش وينعس حين يطول السكون.
 * وفيه أيضا زر النهار والليل: في الليل تضيء العينان وتنير نظرته ما يقابلها.
 * JavaScript صرف بلا مكتبات؛ تعيد الدالة دالة إيقاف.
 */
const SLEEPY_MS = 9000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** تنعيم أُسّي لا يتأثر بعدد الإطارات في الثانية. */
const ease = (from, to, rate, dt) => to + (from - to) * Math.exp(-rate * dt);
export function startNaro(root) {
    const $ = (s) => Array.from(root.querySelectorAll(s));
    const [owl] = $("[data-owl]");
    const [light] = $("[data-light]");
    const halos = $("[data-halo]");
    const [themeButton] = $("[data-theme-toggle]");
    const [nightImg] = $("[data-night-src]");
    const html = document.documentElement;
    const irises = $("[data-iris]");
    const shines = $("[data-shine]");
    const lids = $("[data-lid]");
    const eyeEls = $("[data-eye]");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 1;
    let h = 1;
    let eyes = [];
    const measure = () => {
        w = root.clientWidth;
        h = root.clientHeight;
        // offset* لا يتأثر بميل الجسم وتنفسه، فالقياس ثابت
        const left = owl.offsetLeft - owl.offsetWidth / 2;
        eyes = eyeEls.map((e) => ({
            x: left + e.offsetLeft + e.offsetWidth / 2,
            y: owl.offsetTop + e.offsetTop + e.offsetHeight / 2,
            w: e.offsetWidth,
        }));
    };
    measure();
    const target = { x: w / 2, y: h * 0.75 };
    const look = { ...target };
    let lastMove = -Infinity;
    let present = false; // هل يوجد مؤشر أو إصبع الآن؟
    let nextWander = 0;
    let droop = 0;
    let blinkAt = performance.now() + 1800;
    let blinkStart = -1;
    let hop = 0;
    let hopV = 0;
    const point = (x, y) => {
        target.x = x;
        target.y = y;
        present = true;
        lastMove = performance.now();
    };
    const onMove = (e) => {
        if (e.pointerType === "mouse" && Math.hypot(e.movementX, e.movementY) < 1)
            return;
        if (e.target.closest("details"))
            return;
        point(e.clientX, e.clientY);
    };
    const onDown = (e) => {
        if (e.target.closest("details"))
            return;
        point(e.clientX, e.clientY);
        if (!e.target.closest("a, button")) {
            blinkStart = performance.now();
            if (!calm.matches)
                hopV = -42;
        }
    };
    const onLeave = () => {
        present = false;
        nextWander = performance.now() + 900;
    };
    const onUp = (e) => {
        if (e.pointerType !== "mouse") {
            present = false;
            nextWander = performance.now() + 1600;
        }
    };
    // لمستخدمي لوحة المفاتيح: نارو ينظر إلى الرابط المختار
    const onFocus = (e) => {
        const el = e.target;
        if (!el.matches(":focus-visible"))
            return;
        const r = el.getBoundingClientRect();
        target.x = r.left + r.width / 2;
        target.y = r.top + r.height / 2;
        present = true;
        lastMove = performance.now();
    };
    const loadNight = () => {
        if (nightImg.src)
            return;
        nightImg.srcset = nightImg.dataset.nightSrcset ?? "";
        nightImg.src = nightImg.dataset.nightSrc ?? "";
    };
    const showTheme = () => {
        const night = html.dataset.theme === "night";
        if (night)
            loadNight();
        themeButton.setAttribute("aria-pressed", String(night));
    };
    const onTheme = async () => {
        const next = html.dataset.theme === "night" ? "day" : "night";
        if (next === "night") {
            loadNight();
            // ننتظر الصورة حتى يكون التحوّل ناعما، دون أن نعلّق الزر إن تأخرت الشبكة
            await Promise.race([nightImg.decode().catch(() => { }), new Promise((r) => setTimeout(r, 1500))]);
        }
        html.dataset.theme = next;
        try {
            localStorage.setItem("naru-theme", next);
        }
        catch { }
        showTheme();
    };
    showTheme();
    themeButton.addEventListener("click", onTheme);
    themeButton.addEventListener("pointerenter", loadNight);
    let raf = 0;
    let prev = performance.now();
    const frame = (now) => {
        const dt = Math.min(0.05, (now - prev) / 1000);
        prev = now;
        const idle = now - lastMove;
        // بلا مؤشر (الجوال مثلا) ينظر نارو حوله من نفسه
        if (!present && now > nextWander) {
            target.x = w * (0.15 + Math.random() * 0.7);
            target.y = h * (0.12 + Math.random() * 0.8);
            nextWander = now + 1400 + Math.random() * 2200;
        }
        look.x = ease(look.x, target.x, 11, dt);
        look.y = ease(look.y, target.y, 11, dt);
        // الجسم يميل قليلا نحو المؤشر ويتنفس
        const nx = clamp((look.x / w) * 2 - 1, -1, 1);
        const ny = clamp((look.y / h) * 2 - 1, -1, 1);
        const still = calm.matches ? 0 : 1;
        hopV += (-hop * 170 - hopV * 13) * dt;
        hop += hopV * dt;
        const breath = Math.sin(now / 1100) * 0.004 * still;
        owl.style.transform =
            `translate(calc(-50% + ${nx * 0.9 * still}%), ${ny * 0.5 * still + hop}%) ` +
                `rotate(${nx * 1.1 * still}deg) scale(${1 - breath * 0.5}, ${1 + breath})`;
        light.style.transform = `translate(calc(${look.x}px - 50%), calc(${look.y}px - 50%))`;
        eyes.forEach((e, i) => {
            const dx = look.x - e.x;
            const dy = look.y - e.y;
            const d = Math.hypot(dx, dy) || 1;
            const reach = Math.tanh(d / (e.w * 1.9));
            const ox = (dx / d) * reach * e.w * 0.19;
            const oy = (dy / d) * reach * e.w * 0.15;
            // القزحية تنضغط قليلا عند الأطراف كأنها على كرة
            const sq = 1 - 0.07 * reach * Math.abs(dx / d);
            irises[i].style.transform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px)) scaleX(${sq})`;
            shines[i].style.transform = `translate(${ox * 0.55}px, ${oy * 0.55}px)`;
        });
        // الرمش، والنعاس حين يطول السكون
        if (blinkStart < 0 && now > blinkAt)
            blinkStart = now;
        let blink = 0;
        if (blinkStart >= 0) {
            const t = (now - blinkStart) / 210;
            if (t >= 1) {
                blinkStart = -1;
                blinkAt = now + (Math.random() < 0.2 ? 130 : 2200 + Math.random() * 3600);
            }
            else
                blink = Math.sin(Math.PI * t) ** 0.7;
        }
        droop = ease(droop, idle > SLEEPY_MS && present ? 0.34 : 0, idle < 400 ? 14 : 1.2, dt);
        const lid = Math.max(blink, droop);
        // الجفن صورة العين المغلقة، تنكشف من الأعلى إلى الأسفل بحافة مقوّسة
        // حين يغمض عينيه يخفت ضوؤهما
        const shine = String(1 - clamp(lid, 0, 1) * 0.9);
        light.style.setProperty("--open", shine);
        for (const g of halos)
            g.style.setProperty("--open", shine);
        for (const l of lids) {
            l.style.visibility = lid > 0.02 ? "visible" : "hidden";
            l.style.clipPath = `ellipse(95% 100% at 50% ${12 + lid * 112 - 100}%)`;
        }
        raf = requestAnimationFrame(frame);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    ro.observe(owl);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("focusin", onFocus);
    raf = requestAnimationFrame(frame);
    return () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        themeButton.removeEventListener("click", onTheme);
        themeButton.removeEventListener("pointerenter", loadNight);
        root.removeEventListener("pointermove", onMove);
        root.removeEventListener("pointerdown", onDown);
        root.removeEventListener("pointerup", onUp);
        root.removeEventListener("pointercancel", onUp);
        root.removeEventListener("pointerleave", onLeave);
        root.removeEventListener("focusin", onFocus);
    };
}
