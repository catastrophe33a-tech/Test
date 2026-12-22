// Smooth scrolling (Lenis), driven by GSAP's ticker so both share one loop.
// Lenis turns smoothing off by itself for users who prefer reduced motion.
if (window.gsap && window.Lenis) {
  const lenis = new Lenis({ anchors: true, allowNestedScroll: true });

  gsap.ticker.add(time => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  window.lenis = lenis;
}
