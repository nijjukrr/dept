import { useEffect, useRef } from 'react';

export default function Hero360({ theme }) {
  const videoRef = useRef(null);
  const variant = theme === 'dark' ? 'dark' : 'light';

  useEffect(() => {
    const video = videoRef.current;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let drag = null;
    let startupTimer;
    let retried = false;

    function cancelRetry() {
      clearTimeout(startupTimer);
      startupTimer = undefined;
    }

    function syncPlayback() {
      if (document.hidden || !visible || motion.matches || drag) {
        cancelRetry();
        video.pause();
      } else {
        // Browsers may interrupt play when the tab hides or the theme changes.
        video.play().catch(() => {});
        if (!retried && !startupTimer && video.currentTime === 0) {
          startupTimer = setTimeout(() => {
            if (video.currentTime !== 0 || document.hidden || !visible || motion.matches || drag) return;
            retried = true;
            video.load();
            syncPlayback();
          }, 8000);
        }
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    });
    observer.observe(video);
    video.addEventListener('timeupdate', onProgress);
    function onProgress() { if (video.currentTime > 0) cancelRetry(); }
    document.addEventListener('visibilitychange', syncPlayback);
    motion.addEventListener('change', syncPlayback);

    function start(event) {
      if (event.button !== 0 || !event.isPrimary || !Number.isFinite(video.duration)) return;
      video.setPointerCapture(event.pointerId);
      drag = { x: event.clientX, time: video.currentTime, width: video.clientWidth };
      syncPlayback();
    }

    function scrub(event) {
      if (!drag || !video.hasPointerCapture(event.pointerId)) return;
      const time = drag.time + (event.clientX - drag.x) * video.duration / drag.width;
      video.currentTime = ((time % video.duration) + video.duration) % video.duration;
    }

    function release() {
      drag = null;
      syncPlayback();
    }

    video.addEventListener('pointerdown', start);
    video.addEventListener('pointermove', scrub);
    video.addEventListener('lostpointercapture', release);
    return () => {
      cancelRetry();
      video.removeEventListener('timeupdate', onProgress);
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
      motion.removeEventListener('change', syncPlayback);
      video.removeEventListener('pointerdown', start);
      video.removeEventListener('pointermove', scrub);
      video.removeEventListener('lostpointercapture', release);
      video.pause();
    };
  }, [variant]);

  return (
    <div className="hero-360-container">
      <video
        key={variant}
        ref={videoRef}
        className="hero-360-canvas"
        poster={`/hero-frames/${variant}/frame-000.webp`}
        src={`/hero-frames/${variant}-loop.mp4`}
        muted loop playsInline preload="auto"
        aria-label="Rotating Inceptron cube"
        disablePictureInPicture
        draggable={false}
      />
    </div>
  );
}
