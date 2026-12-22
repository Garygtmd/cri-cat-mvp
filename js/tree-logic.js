/**
 * 树页可单测的纯函数：照片缩图、捏合选图、散开摇杆、手势降频。
 */

export function fitPhotoSize(width, height, maxEdge) {
    const w = Math.max(1, width | 0);
    const h = Math.max(1, height | 0);
    const edge = Math.max(w, h);
    if (!maxEdge || edge <= maxEdge) return { width: w, height: h };
    const scale = maxEdge / edge;
    return {
        width: Math.max(1, Math.round(w * scale)),
        height: Math.max(1, Math.round(h * scale)),
    };
}

export function photoMaxEdge(isTouch) {
    return isTouch ? 512 : 1024;
}

/** 树上照片显示为当前尺寸的 75%。散开和捏合仍用原来的放大。 */
export function photoTreeScale(baseScale) {
    return baseScale * 0.75;
}

export function pickNearestToCenter(candidates) {
    if (!candidates || !candidates.length) return null;

    const facing = candidates.filter((item) => item.onScreen && item.facing);
    const pool = facing.length ? facing : candidates;

    let best = pool[0];
    let bestD = best.x * best.x + best.y * best.y;
    for (let i = 1; i < pool.length; i += 1) {
        const item = pool[i];
        const d = item.x * item.x + item.y * item.y;
        if (d < bestD) {
            best = item;
            bestD = d;
        }
    }
    return best;
}

/**
 * 散开摇杆的椭圆行程。
 * 左右可走得更开，上下行程更短，这样手不用抬到画面边缘也能进入快速翻转。
 */
export const SCATTER_STEER = {
    radiusX: 0.88,
    radiusY: 0.44,
    deadX: 0.18,
    deadY: 0.09,
};

export function scatterSteer(handX, handY, options = SCATTER_STEER) {
    const radiusX = options.radiusX ?? SCATTER_STEER.radiusX;
    const radiusY = options.radiusY ?? SCATTER_STEER.radiusY;
    const deadX = options.deadX ?? SCATTER_STEER.deadX;
    const deadY = options.deadY ?? SCATTER_STEER.deadY;

    const inner = ellipseMag(handX, handY, deadX, deadY);
    if (inner <= 1) return { x: 0, y: 0 };

    const nx = handX / Math.max(1e-6, radiusX);
    const ny = handY / Math.max(1e-6, radiusY);
    const outer = Math.hypot(nx, ny);
    const nlen = Math.max(1e-6, outer);

    let t = 1;
    if (outer < 1) {
        const innerAtOuter = inner / Math.max(outer, 1e-6);
        t = (inner - 1) / Math.max(1e-6, innerAtOuter - 1);
        t = Math.max(0, Math.min(1, t));
    }

    const speed = t * t;
    return {
        x: (nx / nlen) * speed,
        y: (ny / nlen) * speed,
    };
}

function ellipseMag(x, y, rx, ry) {
    return Math.hypot(x / Math.max(1e-6, rx), y / Math.max(1e-6, ry));
}

/** 把角度收到 (-π, π]，回正时走最短路径。 */
export function wrapPi(angle) {
    const twoPi = Math.PI * 2;
    let wrapped = (angle + Math.PI) % twoPi;
    if (wrapped < 0) wrapped += twoPi;
    return wrapped - Math.PI;
}

/**
 * 捏合照片停在当前镜头正前方，并按屏幕短边收进画面。
 * iPhone 13 竖屏宽度很窄，旧的固定放大倍数会超出左右。
 */
export function focusPhotoLayout({
    width,
    height,
    fovDeg,
    cameraX,
    cameraY,
    cameraZ,
    lookX,
    lookY,
    lookZ,
    frameLongEdge = 1.4,
    fill = 0.78,
    distance = 15,
}) {
    const aspect = Math.max(1e-6, width / Math.max(1, height));
    const visH = 2 * distance * Math.tan((fovDeg * Math.PI) / 360);
    const visW = visH * aspect;
    const maxWorld = Math.min(visW, visH) * fill;
    const scale = maxWorld / Math.max(1e-6, frameLongEdge);

    let fx = lookX - cameraX;
    let fy = lookY - cameraY;
    let fz = lookZ - cameraZ;
    const flen = Math.hypot(fx, fy, fz) || 1;
    fx /= flen;
    fy /= flen;
    fz /= flen;

    return {
        x: cameraX + fx * distance,
        y: cameraY + fy * distance,
        z: cameraZ + fz * distance,
        scale,
        distance,
    };
}

export function shouldDetectGesture(now, lastDetectAt, intervalMs) {
    return now - lastDetectAt >= intervalMs;
}
