// Reproduce los clips solo mientras se ven, y nunca si el usuario pide menos movimiento.
(function () {
    "use strict";
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            var video = entry.target;
            if (entry.isIntersecting) {
                var playing = video.play();
                if (playing) playing.catch(function () { /* el navegador bloquea la reproducción automática */ });
            } else {
                video.pause();
            }
        });
    }, { threshold: 0.3 });
    document.querySelectorAll(".fa-clip").forEach(function (video) { observer.observe(video); });
})();
