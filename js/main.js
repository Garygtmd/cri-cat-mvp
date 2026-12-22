/**
 * 入口：按顺序搭好场景，先跑起渲染循环，再去后台加载手势模型。
 */
import { CONFIG, STATE, applyQuality, treeControlsLocked } from './config.js?v=split2';
import { initScene, composer, controls, mainGroup, clock } from './scene.js?v=split2';
import { createTree, createDust, updateStar } from './tree.js?v=split2';
import { createSnow, updateSnow } from './snow.js?v=split2';
import { initPhotos, loadInitialPhotos, pickPhotoNearestCenter } from './photos.js?v=split2';
import { updateParticles } from './particle.js?v=pixel2';
import { initGestures } from './gestures.js?v=split2';
import { initUI, hideLoader, setStatus } from './ui.js?v=pixel2';
import { initDemo, isDemoMode, updateDemo } from './demo.js?v=split2';
import { scatterSteer } from './tree-logic.js?v=split2';

function boot() {
    const tier = applyQuality();
    console.info(
        `[tree] 画质档位：${tier}（装饰物 ${CONFIG.particles.count} / 金尘 ${CONFIG.particles.dustCount} / 雪花 ${CONFIG.particles.snowCount}）` +
        ' · 可用 ?quality=high|medium|low 强制指定'
    );

    // 要在 initUI 之前确定，否则首次引导会盖在演示画面上
    initDemo(pickPhotoNearestCenter);

    initScene();
    createTree();
    createDust();
    createSnow();
    initPhotos();
    initUI();

    // 关键：先让画面动起来再做别的。
    // 旧版本要 await 完 MediaPipe 才调 animate()，模型下载失败就是一片永久黑屏。
    animate();
    hideLoader();

    loadInitialPhotos();

    if (isDemoMode()) return;

    setStatus('正在加载手势模型…');
    initGestures().then((ok) => {
        if (ok) return;
        console.info('[tree] 手势不可用，可用鼠标拖拽旋转、滚轮缩放，T / S 切换形态');
    });
}

function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.1); // 切回标签页时 dt 会很大，钳一下防止粒子瞬移

    updateDemo(dt, pickPhotoNearestCenter);
    syncTreeControls();
    updateRotation(dt);

    // 必须在 updateParticles 之前刷新：FOCUS 模式要把世界坐标换算回 mainGroup
    // 的局部坐标，而 matrixWorld 默认要等到 render() 才更新 —— 那样用的就是上一帧
    // 的朝向，被选中的照片在树旋转时会跟着飘而不是钉在镜头前。
    mainGroup.updateMatrixWorld(true);

    updateParticles(dt, STATE.mode, STATE.focusTarget);
    updateSnow(dt);
    updateStar();

    controls.update();
    composer.render();
}

/** 猫在场时锁住拖拽和滚轮，离开后再交回圣诞树。 */
function syncTreeControls() {
    const locked = treeControlsLocked();
    controls.enableDamping = !locked;
    if (controls.enabled === !locked) return;
    controls.enabled = !locked;
    if (locked) STATE.userControllingCamera = false;
}

/** 手势散开时由手的位置驱动旋转，否则缓慢自转。 */
function updateRotation(dt) {
    if (!treeControlsLocked() && STATE.mode === 'SCATTER' && STATE.hand.detected) {
        // 张开手掌后按摇杆转：手停在边缘就继续转，回到中间停下，再拨可以接着翻。
        const steer = scatterSteer(STATE.hand.x, STATE.hand.y);
        STATE.rotation.y += steer.x * 1.8 * dt;
        STATE.rotation.x += steer.y * 0.7 * dt;
        STATE.rotation.x = Math.max(-0.45, Math.min(0.45, STATE.rotation.x));
    } else if (!STATE.userControllingCamera) {
        const spin = STATE.mode === 'TREE' ? 0.3 : 0.1;
        STATE.rotation.y += spin * dt;
        if (STATE.mode === 'TREE') {
            STATE.rotation.x += (0 - STATE.rotation.x) * 2.0 * dt;
        }
    }

    mainGroup.rotation.y = STATE.rotation.y;
    mainGroup.rotation.x = STATE.rotation.x;
}

boot();
