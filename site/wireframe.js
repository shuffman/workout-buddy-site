/* Animated wireframe figure — the same one the app draws.
 *
 * This is a direct port of WorkoutBuddy/StickFigure/StickFigureView.swift and
 * Pose.swift: identical segment lengths, identical world-space angle
 * convention (0 = straight down, 90 = toward the figure's front, 180 = up),
 * identical smoothstep easing between keyframes.
 *
 * The pose data below is a hand-copied SNAPSHOT of three exercises from
 * ExerciseLibrary.swift. It is not generated, because parsing Swift for three
 * stable, foundational moves would be more machinery than it's worth. If those
 * exercises are ever re-authored, re-copy the keyframes — see README.
 */
(function () {
  "use strict";

  // Segment lengths in unit space — must match StickFigureShapeView.
  var G = {
    torsoLen: 0.28, neckLen: 0.045, headRadius: 0.055,
    upperArmLen: 0.14, foreArmLen: 0.13,
    thighLen: 0.22, shinLen: 0.20, footLen: 0.07,
    floorY: 0.92,
    depthSplay: 0.35, shoulderHalf: 0.05, hipHalf: 0.032
  };

  function L(u, l) { return { upper: u, lower: l }; }

  // hip, torso, head, armF, armB, legF, legB, footF, footB — defaults resolved
  // here rather than at draw time, exactly as Pose.init does.
  function P(hx, hy, torso, head, armF, armB, legF, legB, footF, footB) {
    return {
      hip: { x: hx, y: hy }, torso: torso,
      head: head === null ? torso : head,
      armF: armF, armB: armB === null ? armF : armB,
      legF: legF, legB: legB === null ? legF : legB,
      footF: footF === null ? legF.lower + 90 : footF,
      footB: footB === null ? (legB === null ? legF : legB).lower + 90 : footB
    };
  }

  var EXERCISES = [
    {
      name: "Jumping Jacks", category: "Cardio", cycle: 0.9, facesFront: true,
      keyframes: [
        { t: 0,   pose: P(0.50, 0.498, 180, null, L(15, 10), L(-15, -10), L(6, 3), L(-6, -3), null, null) },
        { t: 0.5, pose: P(0.50, 0.510, 180, null, L(160, 172), L(-160, -172), L(25, 25), L(-25, -25), null, null) }
      ]
    },
    {
      name: "Squats", category: "Legs", cycle: 2.2, facesFront: false,
      keyframes: [
        { t: 0,    pose: P(0.50, 0.500, 180, null, L(8, 8),   null, L(0, 0),    null, 90, 90) },
        { t: 0.25, pose: P(0.47, 0.556, 165, 174,  L(50, 48), null, L(37, -20), null, 90, 90) },
        { t: 0.5,  pose: P(0.44, 0.710, 150, 168,  L(95, 92), null, L(75, -40), null, 90, 90) },
        { t: 0.75, pose: P(0.47, 0.556, 165, 174,  L(50, 48), null, L(37, -20), null, 90, 90) }
      ]
    },
    {
      name: "Push-Ups", category: "Push", cycle: 2.0, facesFront: false,
      keyframes: [
        { t: 0,     pose: P(0.470, 0.750, 111, 95, L(0, 0),    null, L(-69, -69), null, 74, 74) },
        { t: 0.242, pose: P(0.456, 0.789, 104, 90, L(-39, 45), null, L(-74, -74), null, 75, 75) },
        { t: 0.5,   pose: P(0.440, 0.832,  97, 85, L(-55, 71), null, L(-80, -80), null, 77, 77) },
        { t: 0.758, pose: P(0.456, 0.789, 104, 90, L(-39, 45), null, L(-74, -74), null, 75, 75) }
      ]
    }
  ];

  // ── Interpolation (PoseAnimator) ──────────────────────────────────────
  function ease(u) { return u * u * (3 - 2 * u); }
  function lerpN(a, b, t) { return a + (b - a) * t; }
  function lerpLimb(a, b, t) {
    return L(lerpN(a.upper, b.upper, t), lerpN(a.lower, b.lower, t));
  }

  function poseAt(phase, keyframes) {
    if (keyframes.length === 1) return keyframes[0].pose;
    var p = phase - Math.floor(phase);
    for (var i = 0; i < keyframes.length; i++) {
      var cur = keyframes[i];
      var isLast = i === keyframes.length - 1;
      var next = isLast ? keyframes[0] : keyframes[i + 1];
      var nextT = isLast ? 1 : next.t;
      if (p >= cur.t && p < nextT) {
        var span = nextT - cur.t;
        var u = span > 0 ? (p - cur.t) / span : 0;
        return lerpPose(cur.pose, next.pose, ease(u));
      }
    }
    return keyframes[0].pose;
  }

  function lerpPose(a, b, t) {
    return {
      hip: { x: lerpN(a.hip.x, b.hip.x, t), y: lerpN(a.hip.y, b.hip.y, t) },
      torso: lerpN(a.torso, b.torso, t),
      head: lerpN(a.head, b.head, t),
      armF: lerpLimb(a.armF, b.armF, t),
      armB: lerpLimb(a.armB, b.armB, t),
      legF: lerpLimb(a.legF, b.legF, t),
      legB: lerpLimb(a.legB, b.legB, t),
      footF: lerpN(a.footF, b.footF, t),
      footB: lerpN(a.footB, b.footB, t)
    };
  }

  // ── Geometry (StickFigureShapeView) ───────────────────────────────────
  var S = 100; // unit space -> viewBox units

  function build(pose, projected) {
    function dir(deg, side) {
      var r = deg * Math.PI / 180;
      if (projected) {
        // abs(): depth splays outward on the limb's own side whether the
        // segment points ahead of or behind the figure.
        return { dx: Math.abs(Math.sin(r)) * side * G.depthSplay, dy: Math.cos(r) };
      }
      return { dx: Math.sin(r), dy: Math.cos(r) };
    }
    function ext(from, deg, len, side) {
      var d = dir(deg, side || 0);
      return { x: from.x + d.dx * len, y: from.y + d.dy * len };
    }
    function off(p, half, side) {
      return projected ? { x: p.x + half * side, y: p.y } : p;
    }
    function limbPts(origin, limb, upLen, loLen, foot, side) {
      var mid = ext(origin, limb.upper, upLen, side);
      var end = ext(mid, limb.lower, loLen, side);
      var pts = [origin, mid, end];
      if (foot !== null && foot !== undefined) {
        pts.push(ext(end, foot, G.footLen, side));
      }
      return pts;
    }

    // Projected view drops the authored plane's x travel, so keep centred.
    var hip = projected ? { x: 0.5, y: pose.hip.y } : pose.hip;
    var shoulder = ext(hip, pose.torso, G.torsoLen, 0);
    var neckTop = ext(shoulder, pose.head, G.neckLen, 0);
    var headC = ext(neckTop, pose.head, G.headRadius, 0);

    return {
      armB: limbPts(off(shoulder, G.shoulderHalf, -1), pose.armB, G.upperArmLen, G.foreArmLen, null, -1),
      legB: limbPts(off(hip, G.hipHalf, -1), pose.legB, G.thighLen, G.shinLen, pose.footB, -1),
      torso: [hip, shoulder, neckTop],
      head: headC,
      legF: limbPts(off(hip, G.hipHalf, 1), pose.legF, G.thighLen, G.shinLen, pose.footF, 1),
      armF: limbPts(off(shoulder, G.shoulderHalf, 1), pose.armF, G.upperArmLen, G.foreArmLen, null, 1)
    };
  }

  function d(points) {
    return points.map(function (p, i) {
      return (i ? "L" : "M") + (p.x * S).toFixed(2) + " " + (p.y * S).toFixed(2);
    }).join(" ");
  }

  // ── Mount ─────────────────────────────────────────────────────────────
  function mount(host) {
    var NS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(NS, "svg");
    // Taller than the unit square: overhead reaches (jumping jacks) put the
    // hands at y ≈ -0.04, which a plain 0..100 box clips.
    svg.setAttribute("viewBox", "-2 -10 104 106");
    svg.setAttribute("class", "wf-svg");
    svg.setAttribute("role", "img");

    function path(cls) {
      var p = document.createElementNS(NS, "path");
      p.setAttribute("class", cls);
      svg.appendChild(p);
      return p;
    }

    var floor = document.createElementNS(NS, "path");
    floor.setAttribute("class", "wf-floor");
    floor.setAttribute("d", "M6 " + (G.floorY * S) + " L94 " + (G.floorY * S));
    svg.appendChild(floor);

    var back = [path("wf-back"), path("wf-back")];
    var torso = path("wf-line");
    var head = document.createElementNS(NS, "circle");
    head.setAttribute("class", "wf-line");
    head.setAttribute("r", G.headRadius * S);
    svg.appendChild(head);
    var front = [path("wf-line"), path("wf-line")];

    var caption = document.createElement("p");
    caption.className = "wf-caption";

    host.appendChild(svg);
    host.appendChild(caption);

    var idx = 0, shown = "";
    function render(pose, ex) {
      var g = build(pose, ex.facesFront);
      back[0].setAttribute("d", d(g.armB));
      back[1].setAttribute("d", d(g.legB));
      torso.setAttribute("d", d(g.torso));
      head.setAttribute("cx", (g.head.x * S).toFixed(2));
      head.setAttribute("cy", (g.head.y * S).toFixed(2));
      front[0].setAttribute("d", d(g.legF));
      front[1].setAttribute("d", d(g.armF));
      // In the projected (front-on) view both limbs face the viewer equally,
      // so the far side isn't faded.
      svg.classList.toggle("wf-projected", !!ex.facesFront);
      if (shown !== ex.name) {
        shown = ex.name;
        caption.innerHTML = '<span class="wf-name">' + ex.name +
                            '</span><span class="wf-cat">' + ex.category + "</span>";
        svg.setAttribute("aria-label",
          "Wireframe demonstration of " + ex.name + ", a " +
          ex.category.toLowerCase() + " exercise");
      }
    }

    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) {
      // Hold one representative pose rather than animating.
      var ex = EXERCISES[0];
      render(poseAt(0.5, ex.keyframes), ex);
      return;
    }

    var CYCLES_PER_EXERCISE = 3;
    var start = null;
    (function frame(now) {
      if (start === null) start = now;
      var ex = EXERCISES[idx];
      var elapsed = (now - start) / 1000;
      var phase = elapsed / ex.cycle;
      if (phase >= CYCLES_PER_EXERCISE) {
        idx = (idx + 1) % EXERCISES.length;
        start = now;
        phase = 0;
        ex = EXERCISES[idx];
      }
      render(poseAt(phase, ex.keyframes), ex);
      requestAnimationFrame(frame);
    })(performance.now());
  }

  function init() {
    var host = document.querySelector("[data-wireframe]");
    if (host) mount(host);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
