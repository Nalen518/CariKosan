"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// All motion is skipped for people who prefer reduced motion (WCAG 2.3.3).
const MOTION = "(prefers-reduced-motion: no-preference)";

type Props = { className?: string; children: React.ReactNode };

/** Types the example searches into the hero input's placeholder, one after another. */
function typeExamples(input: HTMLInputElement, prefix: string, examples: string[]) {
  const show = (text: string, n: number) =>
    (input.placeholder = prefix + text.slice(0, Math.round(n)));
  const tl = gsap.timeline({ repeat: -1, delay: 2.6 });
  examples.forEach((text, i) => {
    const next = examples[(i + 1) % examples.length];
    const del = { n: text.length };
    const add = { n: 0 };
    tl.to(del, {
      n: 0,
      duration: text.length * 0.018,
      ease: "none",
      onUpdate: () => show(text, del.n),
    })
      .to(add, {
        n: next.length,
        duration: next.length * 0.05,
        ease: "none",
        onUpdate: () => show(next, add.n),
      })
      .to({}, { duration: 2.2 });
  });
  return tl;
}

/**
 * Home hero. Targets [data-hero=…] inside; start states are in globals.css so nothing flashes,
 * and a 3 s CSS fallback shows everything if this script never runs.
 * examples[0] must be the placeholder the input is rendered with.
 */
export function HeroMotion({
  className,
  examples,
  prefix,
  children,
}: Props & { examples: string[]; prefix: string }) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const hero = ref.current;
      if (!hero) return;
      gsap.matchMedia().add(MOTION, () => {
        gsap
          .timeline({ defaults: { ease: "power3.out" } })
          .to('[data-hero="word"]', { y: 0, duration: 0.8, stagger: 0.07 })
          .to(
            '[data-hero="underline"]',
            { strokeDashoffset: 0, duration: 0.7, ease: "power2.inOut" },
            "-=0.3",
          )
          .fromTo(
            '[data-hero="copy"] > :not(h1)',
            { y: 24, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.6, stagger: 0.08 },
            "-=0.6",
          )
          .fromTo(
            '[data-hero="strip"]',
            { y: 24, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.5 },
            "-=0.3",
          )
          .fromTo(
            '[data-hero="strip"] > li',
            { scale: 0.85, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2)", stagger: 0.12 },
            "-=0.2",
          );

        // illustration: slow zoom, and it scrolls slower than the page (parallax)
        const image = '[data-hero="image"]';
        gsap.to(image, { scale: 1.08, duration: 14, ease: "sine.out" });
        gsap.to(image, {
          yPercent: 18,
          ease: "none",
          scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
        });

        // birds start just off the left edge and glide across, flapping
        gsap.utils.toArray<SVGElement>('[data-hero="bird"]').forEach((bird, i) => {
          gsap.to(bird, {
            x: hero.offsetWidth + 120,
            duration: 24 + i * 6,
            delay: 1 + i * 5,
            ease: "none",
            repeat: -1,
          });
          gsap.to(bird, { y: -14, duration: 2.4, ease: "sine.inOut", yoyo: true, repeat: -1 });
          gsap.to(bird.querySelector("path"), {
            scaleY: 0.35,
            transformOrigin: "50% 50%",
            duration: 0.3,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
          });
        });

        // placeholder typing stops for good once the visitor uses the box
        const input = hero.querySelector<HTMLInputElement>('input[name="q"]');
        if (!input) return;
        const original = input.placeholder;
        const typing = typeExamples(input, prefix, examples);
        const stop = () => {
          typing.kill();
          input.placeholder = original;
        };
        input.addEventListener("focus", stop, { once: true });
        return () => {
          input.removeEventListener("focus", stop);
          input.placeholder = original;
        };
      });
    },
    { scope: ref },
  );
  return (
    <section ref={ref} className={className}>
      {children}
    </section>
  );
}

/** Fades its direct children up when scrolled into view. Renders a div, so it can be the grid itself. */
export function Reveal({ className, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      gsap.matchMedia().add(MOTION, () => {
        // already on screen: leave it alone, hiding it now would flicker
        if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
        gsap.from(el.children, {
          y: 32,
          opacity: 0,
          duration: 0.6,
          ease: "power2.out",
          stagger: 0.08,
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        });
      });
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
