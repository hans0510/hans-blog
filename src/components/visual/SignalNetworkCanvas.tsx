"use client";

import { useEffect, useRef } from "react";

type SignalNode = {
  x: number;
  y: number;
  phase: number;
  radius: number;
  drift: number;
};

type SignalLink = {
  from: number;
  to: number;
  phase: number;
  speed: number;
};

type PointerState = {
  active: boolean;
  x: number;
  y: number;
};

function createRandom(seed: number) {
  let value = seed;

  return () => {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let next = Math.imul(value ^ (value >>> 15), 1 | value);
    next = (next + Math.imul(next ^ (next >>> 7), 61 | next)) ^ next;
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function getSignalCap(width: number) {
  if (width < 768) {
    return 36;
  }

  if (width < 1024) {
    return 72;
  }

  return 120;
}

function getSignalCount(width: number, height: number) {
  const mobile = width < 768;
  const minimum = mobile ? 24 : 42;
  const density = Math.floor((width * height) / (mobile ? 15_000 : 11_000));

  return Math.min(getSignalCap(width), Math.max(minimum, density));
}

function createNodes(count: number, width: number, height: number) {
  const random = createRandom(1306 + count + Math.round(width + height));
  const padding = Math.max(24, Math.min(width, height) * 0.08);

  return Array.from({ length: count }, () => ({
    x: padding + random() * Math.max(1, width - padding * 2),
    y: padding + random() * Math.max(1, height - padding * 2),
    phase: random() * Math.PI * 2,
    radius: 1.15 + random() * 1.85,
    drift: 4 + random() * 8,
  }));
}

function createLinks(nodes: SignalNode[], width: number, height: number) {
  const random = createRandom(721 + nodes.length);
  const maxDistance = Math.max(140, Math.min(width, height) * 0.34);
  const linkKeys = new Set<string>();
  const links: SignalLink[] = [];

  for (let index = 0; index < nodes.length; index += 1) {
    const nearest = nodes
      .map((node, candidate) => ({
        candidate,
        distance: Math.hypot(nodes[index].x - node.x, nodes[index].y - node.y),
      }))
      .filter(({ candidate }) => candidate !== index)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3);

    for (const { candidate, distance } of nearest) {
      if (distance > maxDistance && links.length > nodes.length) {
        continue;
      }

      const from = Math.min(index, candidate);
      const to = Math.max(index, candidate);
      const key = `${from}:${to}`;

      if (linkKeys.has(key)) {
        continue;
      }

      linkKeys.add(key);
      links.push({
        from,
        to,
        phase: random(),
        speed: 0.035 + random() * 0.055,
      });
    }
  }

  return links;
}

function nodePosition(
  node: SignalNode,
  time: number,
  pointer: PointerState,
  pointerEnabled: boolean,
) {
  let x = node.x + Math.sin(time * 0.00012 + node.phase) * node.drift;
  let y = node.y + Math.cos(time * 0.0001 + node.phase * 1.7) * node.drift;

  if (pointerEnabled && pointer.active) {
    const dx = pointer.x - x;
    const dy = pointer.y - y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const influence = Math.max(0, 1 - distance / 230) * 18;

    x += (dx / distance) * influence;
    y += (dy / distance) * influence;
  }

  return { x, y };
}

export function SignalNetworkCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const canvasElement: HTMLCanvasElement = canvas;
    const context = canvasElement.getContext("2d", { alpha: true });

    if (!context) {
      canvasElement.dataset.animationState = "unavailable";
      return;
    }

    const drawContext: CanvasRenderingContext2D = context;
    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const coarsePointerQuery = window.matchMedia("(pointer: coarse)");
    const pointer: PointerState = { active: false, x: 0, y: 0 };
    let nodes: SignalNode[] = [];
    let links: SignalLink[] = [];
    let width = 1;
    let height = 1;
    let dpr = 1;
    let isMobile = false;
    let reducedMotion = reducedMotionQuery.matches;
    let documentVisible = document.visibilityState === "visible";
    let inView = true;
    let frameId = 0;
    let frameCount = 0;

    function pointerEnabled() {
      return !isMobile && !coarsePointerQuery.matches && !reducedMotion;
    }

    function setCanvasMetadata(animationState: string) {
      canvasElement.dataset.animationState = animationState;
      canvasElement.dataset.pointerFollow = pointerEnabled()
        ? "desktop"
        : "disabled";
      canvasElement.dataset.signalCount = String(nodes.length);
      canvasElement.dataset.dpr = String(Number(dpr.toFixed(2)));
    }

    function drawNetwork(time: number) {
      drawContext.clearRect(0, 0, canvasElement.width, canvasElement.height);
      drawContext.save();
      drawContext.scale(dpr, dpr);
      drawContext.lineCap = "round";
      drawContext.lineJoin = "round";

      const positions = nodes.map((node) =>
        nodePosition(node, time, pointer, pointerEnabled()),
      );

      for (const link of links) {
        const from = positions[link.from];
        const to = positions[link.to];
        const midpointX = (from.x + to.x) / 2;
        const midpointY = (from.y + to.y) / 2;
        const pointerDistance = pointer.active
          ? Math.hypot(pointer.x - midpointX, pointer.y - midpointY)
          : 999;
        const pointerGlow = pointerEnabled()
          ? Math.max(0, 1 - pointerDistance / 260)
          : 0;

        drawContext.beginPath();
        drawContext.moveTo(from.x, from.y);
        drawContext.lineTo(to.x, to.y);
        drawContext.strokeStyle = `rgba(168, 179, 194, ${0.1 + pointerGlow * 0.18})`;
        drawContext.lineWidth = 1;
        drawContext.stroke();

        const progress = (time * link.speed * 0.001 + link.phase) % 1;
        const pulseX = from.x + (to.x - from.x) * progress;
        const pulseY = from.y + (to.y - from.y) * progress;
        const trailX = from.x + (to.x - from.x) * Math.max(0, progress - 0.08);
        const trailY = from.y + (to.y - from.y) * Math.max(0, progress - 0.08);

        const gradient = drawContext.createLinearGradient(
          trailX,
          trailY,
          pulseX,
          pulseY,
        );
        gradient.addColorStop(0, "rgba(46, 242, 181, 0)");
        gradient.addColorStop(1, `rgba(46, 242, 181, ${0.48 + pointerGlow * 0.2})`);

        drawContext.beginPath();
        drawContext.moveTo(trailX, trailY);
        drawContext.lineTo(pulseX, pulseY);
        drawContext.strokeStyle = gradient;
        drawContext.lineWidth = 1.5;
        drawContext.stroke();
      }

      for (const [index, node] of nodes.entries()) {
        const position = positions[index];
        const pulse = 0.6 + Math.sin(time * 0.001 + node.phase) * 0.4;
        const radius = node.radius + pulse * 0.65;

        drawContext.beginPath();
        drawContext.arc(position.x, position.y, radius + 4, 0, Math.PI * 2);
        drawContext.fillStyle = "rgba(46, 242, 181, 0.055)";
        drawContext.fill();

        drawContext.beginPath();
        drawContext.arc(position.x, position.y, radius, 0, Math.PI * 2);
        drawContext.fillStyle = "rgba(46, 242, 181, 0.44)";
        drawContext.fill();
      }

      drawContext.restore();
    }

    function canAnimate() {
      return !reducedMotion && documentVisible && inView;
    }

    function stopLoop(animationState: string) {
      if (frameId !== 0) {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
      }

      setCanvasMetadata(animationState);
      drawNetwork(0);
    }

    function drawFrame(time: number) {
      if (!canAnimate()) {
        stopLoop(reducedMotion ? "reduced-motion" : "paused");
        return;
      }

      frameCount += 1;
      canvasElement.dataset.frameCount = String(frameCount);
      setCanvasMetadata("active");
      drawNetwork(time);
      frameId = window.requestAnimationFrame(drawFrame);
    }

    function startLoop() {
      if (frameId !== 0) {
        return;
      }

      setCanvasMetadata("active");
      frameId = window.requestAnimationFrame(drawFrame);
    }

    function updateLoopState() {
      if (canAnimate()) {
        startLoop();
        return;
      }

      stopLoop(reducedMotion ? "reduced-motion" : "paused");
    }

    function syncSize() {
      const bounds = canvasElement.parentElement?.getBoundingClientRect();
      width = Math.max(1, Math.floor(bounds?.width ?? canvasElement.clientWidth));
      height = Math.max(
        1,
        Math.floor(bounds?.height ?? canvasElement.clientHeight),
      );
      isMobile = width < 768;
      dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1 : 1.5);

      canvasElement.width = Math.floor(width * dpr);
      canvasElement.height = Math.floor(height * dpr);
      canvasElement.style.width = `${width}px`;
      canvasElement.style.height = `${height}px`;

      const count = getSignalCount(width, height);
      nodes = createNodes(count, width, height);
      links = createLinks(nodes, width, height);
      frameCount = 0;
      canvasElement.dataset.frameCount = "0";
      setCanvasMetadata(reducedMotion ? "reduced-motion" : "active");
      drawNetwork(0);
      updateLoopState();
    }

    function handlePointerMove(event: PointerEvent) {
      if (!pointerEnabled()) {
        pointer.active = false;
        return;
      }

      const rect = canvasElement.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.active =
        pointer.x >= 0 &&
        pointer.y >= 0 &&
        pointer.x <= rect.width &&
        pointer.y <= rect.height;
    }

    function handlePointerLeave() {
      pointer.active = false;
    }

    function handleVisibilityChange() {
      documentVisible = document.visibilityState === "visible";
      updateLoopState();
    }

    function handleMotionChange(event: MediaQueryListEvent) {
      reducedMotion = event.matches;
      pointer.active = false;
      updateLoopState();
    }

    function handlePointerModeChange() {
      pointer.active = false;
      setCanvasMetadata(canAnimate() ? "active" : "paused");
    }

    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(canvasElement.parentElement ?? canvasElement);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        inView = entry?.isIntersecting ?? true;
        updateLoopState();
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(canvasElement);

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    reducedMotionQuery.addEventListener("change", handleMotionChange);
    coarsePointerQuery.addEventListener("change", handlePointerModeChange);

    syncSize();

    return () => {
      if (frameId !== 0) {
        window.cancelAnimationFrame(frameId);
      }

      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      reducedMotionQuery.removeEventListener("change", handleMotionChange);
      coarsePointerQuery.removeEventListener("change", handlePointerModeChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-signal-canvas="true"
      data-animation-state="initializing"
      data-pointer-follow="disabled"
      data-signal-count="0"
      data-dpr="1"
      data-frame-count="0"
      className="lab-signal-canvas"
      aria-hidden="true"
      tabIndex={-1}
    />
  );
}
