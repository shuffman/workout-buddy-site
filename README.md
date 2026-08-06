# workout-buddy-site

The public web pages for **Workout Buddy** — deliberately a separate repo from
the iOS app, so editing a paragraph of copy doesn't touch the app's build.

## Pages

| Path | File | Used for |
|---|---|---|
| `/` | `site/index.html` | Landing page |
| `/release-notes` | `site/release-notes.html` | Version history — **generated**, don't hand-edit |
| `/privacy` | `site/privacy.html` | **App Store "Privacy Policy URL"** (required) |
| `/support` | `site/support.html` | **App Store "Support URL"** (required) |

Both required URLs are checked by App Review, so they must stay reachable.

## Release notes are generated — don't hand-edit

`site/release-notes.html` is built from `CHANGELOG.md` in the **app** repo
(`~/Projects/workout-buddy`), which is the source of truth. **Re-run after every
release**, in the same commit that bumps the version:

```sh
python3 scripts/gen_release_notes.py            # reads ../workout-buddy/CHANGELOG.md
```

Workout Buddy has no pre-1.0 history, so `COLLAPSE_BELOW` is `None` and every
version is shown. The script is otherwise identical to the one in
[`garage-buddy-site`](https://github.com/shuffman/garage-buddy-site), which
documents the markdown subset it handles.

## Serving

Static files in `site/`, published to **GitHub Pages** by
`.github/workflows/pages.yml` on every push to `main`. TLS is GitHub's
(Let's Encrypt), issued automatically for the custom domain.

The custom domain (`workout-buddy.me`) lives in the **repo's Pages setting**,
not in the repo contents:

```sh
gh api -X PUT repos/shuffman/workout-buddy-site/pages -f cname=workout-buddy.me
```

`site/CNAME` is kept as documentation and is **inert for Actions-based
deploys** — verified 2026-08-05: three successful deploys with the file present
left the Pages `cname` setting at `null` until it was set explicitly via the
API. (The file *is* honoured by the legacy branch build, which is where the
"just commit a CNAME" advice comes from.)

**Set the domain AFTER DNS points at GitHub.** Setting it first makes validation
fail, and GitHub then never requests a certificate — `https_certificate` stays
absent and HTTPS serves the wrong cert. Re-`PUT`ting the same value doesn't help;
clear it and set it again:

```sh
echo '{"cname":null}' | gh api -X PUT repos/shuffman/workout-buddy-site/pages --input -
gh api -X PUT repos/shuffman/workout-buddy-site/pages -f cname=workout-buddy.me
gh api -X PUT repos/shuffman/workout-buddy-site/pages -F https_enforced=true   # once approved
```

### Switching off the legacy build

This repo previously used the legacy branch build. Setting `build_type=workflow`
once was **not** enough — the Jekyll builder still ran on the next push and
served a default-theme page generated from `README.md`, 404ing every real page.
Re-asserting `build_type=workflow` and re-running the workflow fixed it. If the
site ever reverts to a themed README, that's the cause.

Clean URLs work without configuration: Pages resolves `/privacy` to
`privacy.html` on its own. The old `…/privacy.html` URLs still answer too, so
anything already pointing at them keeps working.

**Pages cannot set HTTP headers** — no CSP, no `X-Frame-Options`. If those are
ever required, Cloudflare Workers (`_headers` file) is the migration path.

## The wireframe hero

`site/wireframe.js` runs **the app's own figure on the web**. It's a direct port
of `WorkoutBuddy/StickFigure/StickFigureView.swift` and `Pose.swift`: the same
segment lengths, the same world-space angle convention (0 = straight down,
90 = toward the figure's front, 180 = up), the same smoothstep easing between
keyframes, the same faded far-side limbs and front-on projection.

It cycles Jumping Jacks → Squats → Push-Ups, three loops each.

**The pose data is a hand-copied snapshot**, not generated. Parsing Swift for
three stable, foundational moves would be more machinery than it's worth — but
it does mean the copies can drift. If those exercises are ever re-authored,
re-copy their `Keyframe` arrays from `ExerciseLibrary.swift` into the
`EXERCISES` array, along with `standing` / `plankTop` if the base poses moved.

One deliberate difference from the app: the SVG viewBox is taller than the unit
square (`-2 -10 104 106`), because overhead reaches put the hands at
`y ≈ -0.04` and a plain `0..100` box clips them.

Reduced-motion users get a single held pose instead of the animation.

## Screenshots — the biggest remaining gap

There are currently **no photographic images on this site** — the wireframe is
drawn, not captured. Real app screenshots would still add a lot.

`.shots` styles are already in `style.css`. Export to `site/shots/` and add:

```html
<ul class="shots">
  <li><img src="/shots/player.png" alt="The workout player mid-exercise, showing the timer">
      <p class="shot-label">The player</p></li>
</ul>
```

Worth exporting: **the player mid-workout** (timer, figure, controls — the
screen you actually look at), **the home screen** (duration and intensity
pickers), and **history**. One simulator device for all, 2x or 3x, alt text
required.

## Styling

`site/style.css` is shared, byte-for-byte, with
[`odhllc-site`](https://github.com/shuffman/odhllc-site) and
[`garage-buddy-site`](https://github.com/shuffman/garage-buddy-site), except for
the `--accent` custom property, which is orange here and blue there. Three
copies of one small file is deliberate — a shared package for ~90 lines of CSS
would cost more than it saves. If a fourth site shows up, revisit.

## Domain

`workout-buddy.me` — **registered at DreamHost, DNS at Cloudflare**
(`rene.ns.cloudflare.com` / `susan.ns.cloudflare.com`). Apex `A`/`AAAA` records
point at GitHub's Pages anycast addresses; `www` is a `CNAME` to
`shuffman.github.io`.

DNS moved off DreamHost 2026-08-04 — their DNS API can't create zones for newly
registered domains, and the panel step was the bottleneck. See
[`odhllc-site`](https://github.com/shuffman/odhllc-site)'s README for the full
reasoning.

**All records must stay DNS-only (grey cloud)** — a proxied record breaks
GitHub's HTTP-01 challenge and the certificate never issues.

## Related

- [`workout-buddy`](https://github.com/shuffman/workout-buddy) — the iOS app
- [`odhllc-site`](https://github.com/shuffman/odhllc-site) — odhllc.com
