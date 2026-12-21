/**
 * 本地示例音乐。打开页面就尝试播放并循环。
 * 浏览器拦住时，第一次点击、触摸或按键（包括「开始」）再开始播放。
 * 现有按钮用来暂停和再播放。
 * 不碰照片、旋转、手势和猫。
 */
const audio = document.getElementById('sample-music');
const btn = document.getElementById('sample-music-btn');

function setPlaying(playing) {
    if (!btn) return;
    btn.textContent = playing ? 'Pause' : 'Play';
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute('aria-label', playing ? '暂停示例音乐' : '播放示例音乐');
}

function isMusicButtonEvent(event) {
    if (!btn || !event || !event.target) return false;
    const target = event.target;
    return target === btn || (target instanceof Node && btn.contains(target));
}

if (audio && btn) {
    audio.loop = true;
    audio.autoplay = true;
    setPlaying(false);

    let unlockArmed = false;
    const unlockEvents = ['pointerdown', 'click', 'touchstart', 'keydown'];

    function disarmUnlock() {
        if (!unlockArmed) return;
        unlockArmed = false;
        for (const type of unlockEvents) {
            document.removeEventListener(type, onUnlock, true);
        }
    }

    function armUnlock() {
        if (unlockArmed) return;
        unlockArmed = true;
        for (const type of unlockEvents) {
            document.addEventListener(type, onUnlock, { capture: true, passive: true });
        }
    }

    function startFromGesture() {
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise.then(() => {
                setPlaying(true);
                disarmUnlock();
            }).catch((err) => {
                console.error('[scene] 示例音乐没能开始播放', err);
                setPlaying(false);
            });
            return;
        }
        if (!audio.paused) {
            setPlaying(true);
            disarmUnlock();
        }
    }

    function onUnlock(event) {
        if (!audio.paused) {
            disarmUnlock();
            return;
        }
        // 播放按钮自己处理开始和暂停，避免捕获阶段先播、按钮再把它停掉
        if (isMusicButtonEvent(event)) return;
        startFromGesture();
    }

    btn.addEventListener('click', () => {
        if (audio.paused) {
            startFromGesture();
            return;
        }
        audio.pause();
        setPlaying(false);
        disarmUnlock();
    });

    audio.addEventListener('pause', () => setPlaying(false));
    audio.addEventListener('play', () => {
        setPlaying(true);
        disarmUnlock();
    });

    const bootPlay = audio.play();
    if (bootPlay && typeof bootPlay.then === 'function') {
        bootPlay.then(() => {
            setPlaying(true);
            disarmUnlock();
        }).catch(() => {
            setPlaying(false);
            armUnlock();
        });
    } else if (audio.paused) {
        setPlaying(false);
        armUnlock();
    } else {
        setPlaying(true);
    }
}
