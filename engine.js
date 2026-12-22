/**
 * محرّك نارو: العينان تتبعان المؤشر، والكاميرا تقترب من المؤشر أثناء حركته وتبتعد حين يتوقف.
 * الكاميرا تكبّر حول المؤشر نفسه، فالرابط الذي تحت المؤشر يبقى تحته مهما اقتربت الصورة.
 * JavaScript صرف بلا مكتبات؛ تعيد الدالة دالة إيقاف.
 */
const ZOOM_IN = 1.45;
const ZOOM_TOUCH = 1.22;
const HOLD_MS = 700; // مهلة السكون قبل أن تبتعد الكاميرا
const SLEEPY_MS = 9000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** تنعيم أُسّي لا يتأثر بعدد الإطارات في الثانية. */
const ease = (from, to, rate, dt) => to + (from - to) * Math.exp(-rate * dt);
export function startNaro(root) {
    const $ = (s) => Array.from(root.querySelectorAll(s));
    const [cam] = $("[data-cam]");
    const [owl] = $("[data-owl]");
    const [glow] = $("[data-glow]");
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
        // offset* لا يتأثر بتحويلات الكاميرا، فالقياس صحيح أثناء التكبير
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
    const origin = { x: w / 2, y: h / 2 };
    let zoom = 1;
    let zoomTo = 1;
    let lastMove = -Infinity;
    let present = false; // هل يوجد مؤشر أو إصبع الآن؟
    let nextWander = 0;
    let droop = 0;
    let blinkAt = performance.now() + 1800;
    let blinkStart = -1;
    let hop = 0;
    let hopV = 0;
    const point = (x, y, amount) => {
        // أول ظهور للمؤشر: لا نقفز بالكاميرا من منتصف الشاشة
        if (zoom < 1.01) {
            origin.x = x;
            origin.y = y;
        }
        target.x = x;
        target.y = y;
        present = true;
        lastMove = performance.now();
        zoomTo = calm.matches ? 1 : amount;
    };
    const onMove = (e) => {
        if (e.pointerType === "mouse" && Math.hypot(e.movementX, e.movementY) < 1)
            return;
        if (e.target.closest("details"))
            return;
        point(e.clientX, e.clientY, e.pointerType === "mouse" ? ZOOM_IN : ZOOM_TOUCH);
    };
    const onDown = (e) => {
        if (e.target.closest("details"))
            return;
        point(e.clientX, e.clientY, e.pointerType === "mouse" ? ZOOM_IN : ZOOM_TOUCH);
        if (!e.target.closest("a")) {
            blinkStart = performance.now();
            if (!calm.matches)
                hopV = -42;
        }
    };
    const onLeave = () => {
        present = false;
        zoomTo = 1;
        nextWander = performance.now() + 900;
    };
    const onUp = (e) => {
        if (e.pointerType !== "mouse") {
            zoomTo = 1;
            present = false;
            nextWander = performance.now() + 1600;
        }
    };
    // لمستخدمي لوحة المفاتيح: نارو ينظر إلى الرابط المختار والكاميرا تبقى ثابتة
    const onFocus = (e) => {
        const el = e.target;
        if (!el.matches(":focus-visible"))
            return;
        const r = el.getBoundingClientRect();
        target.x = r.left + r.width / 2;
        target.y = r.top + r.height / 2;
        zoomTo = 1;
        present = true;
        lastMove = performance.now();
    };
    let raf = 0;
    let prev = performance.now();
    const frame = (now) => {
        const dt = Math.min(0.05, (now - prev) / 1000);
        prev = now;
        const idle = now - lastMove;
        if (idle > HOLD_MS)
            zoomTo = 1;
        // بلا مؤشر (الجوال مثلا) ينظر نارو حوله من نفسه
        if (!present && now > nextWander) {
            target.x = w * (0.15 + Math.random() * 0.7);
            target.y = h * (0.12 + Math.random() * 0.8);
            nextWander = now + 1400 + Math.random() * 2200;
        }
        look.x = ease(look.x, target.x, 11, dt);
        look.y = ease(look.y, target.y, 11, dt);
        origin.x = ease(origin.x, target.x, 7, dt);
        origin.y = ease(origin.y, target.y, 7, dt);
        zoom = ease(zoom, zoomTo, zoomTo > zoom ? 2.4 : 1.9, dt);
        if (Math.abs(zoom - 1) < 0.0005 && zoomTo === 1)
            zoom = 1;
        cam.style.transform =
            zoom === 1 ? "none" : `translate(${origin.x * (1 - zoom)}px, ${origin.y * (1 - zoom)}px) scale(${zoom})`;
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
        glow.style.transform = `translate(${nx * -2 * still}%, ${ny * -2 * still}%)`;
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
        root.removeEventListener("pointermove", onMove);
        root.removeEventListener("pointerdown", onDown);
        root.removeEventListener("pointerup", onUp);
        root.removeEventListener("pointercancel", onUp);
        root.removeEventListener("pointerleave", onLeave);
        root.removeEventListener("focusin", onFocus);
    };
}
