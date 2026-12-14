import { prefersReducedMotion } from './dom.js';

const colors = ['#ffbf18', '#ff7161', '#4c9ef7', '#2dc79d', '#9a72f6'];

// Launch from the feedback or medal. Keep the particles in the lesson so
// scrolling moves the burst too and the next question removes it immediately.
export function celebrate(target, confetti = false) {
  if (prefersReducedMotion()) return;
  const burst = document.createElement('span');
  burst.className = 'celebration';
  burst.setAttribute('aria-hidden', 'true');
  target.append(burst);
  const particles = confetti ? 64 : 9;
  const animations = [];
  for (let i = 0; i < particles; i++) {
    const piece = document.createElement('i');
    piece.style.background = colors[i % colors.length];
    piece.className = confetti && i % 5 ? 'paper' : 'sparkle';
    burst.append(piece);
    const side = i % 2 ? -1 : 1;
    const width = confetti ? Math.min(350, innerWidth * .42) : 72;
    const dx = side * width * (.2 + Math.random() * .85);
    const height = (confetti ? 170 : 75) * (.32 + Math.random() * .68);
    const fall = confetti ? 380 : 25;
    const spin = side * (confetti ? 550 : 120);
    // A parabolic arc with air resistance and a flutter around the long axis.
    const frames = Array.from({ length: 21 }, (_, index) => {
      const t = index / 20;
      const x = dx * t * (2 - t);
      const y = fall * t * t - 4 * height * t * (1 - t);
      const flip = confetti ? 840 * t : 0;
      return {
        opacity: Math.min(1, (1 - t) * 3),
        transform: `translate(${x}px, ${y}px) rotate(${spin * t}deg) rotateY(${flip}deg)`,
      };
    });
    const run = piece.animate(frames, {
      delay: (confetti ? 150 : 0) + Math.random() * 90,
      duration: (confetti ? 1450 : 590) * (.8 + Math.random() * .4),
      fill: 'backwards',
    });
    run.onfinish = () => piece.remove();
    animations.push(run.finished);
  }
  Promise.allSettled(animations).then(() => burst.remove());
}

// Text changes immediately, even if the learner moves on before the animation ends.
export function revealText(element, direction = 0) {
  if (prefersReducedMotion()) return;
  for (const run of element.getAnimations()) {
    if (run.id === 'reveal-text') run.cancel();
  }
  const from = direction
    ? `translateX(${direction * 32}px) rotate(${direction * 1.2}deg)`
    : 'perspective(400px) translateY(6px) rotateX(-44deg)';
  element.animate([
    { transform: from, opacity: .15 },
    { transform: 'none', opacity: 1 },
  ], { id: 'reveal-text', duration: 260, easing: 'cubic-bezier(.2,.8,.25,1)' });
}
