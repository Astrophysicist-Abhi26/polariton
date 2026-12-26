"""Draws docs/avirup.svg: a cartoon young physicist, not a likeness. Bold ink lines, flat shading, a small star on his shoulder,
a Rydberg atom (one electron far out) circling above his finger, and laser-safety goggles that drop when he is tapped (class "cool"
on the svg) or now and then by themselves.  Run from the repository root: python tools/make_avatar.py"""
import math
import os
import re

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "avirup.svg")
INK = "#141033"
HAIR, HAIR2, SHINE = "#17121c", "#2c2334", "#63507a"
SKIN, SHADE, BLUSH = "#cf9366", "#b2774c", "#e8775c"
HOOD, HOOD2, HOOD3 = "#6a58e8", "#4a3bc0", "#9484ff"
CYAN, ROSE, GOLD, LIME = "#6fe3ff", "#ff7ac6", "#ffd166", "#8df28d"

STYLE = """
.who{transform-origin:220px 430px;animation:sway 6.4s ease-in-out infinite}@keyframes sway{0%,100%{transform:rotate(-1.1deg)}50%{transform:rotate(1.1deg)}}
.head{transform-origin:214px 300px;animation:nod 7.5s ease-in-out infinite}@keyframes nod{0%,100%{transform:rotate(-2.2deg)}45%,60%{transform:rotate(2.4deg)}}
.eye{transform-box:fill-box;transform-origin:center;animation:blink 5.4s infinite}@keyframes blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.08)}}
.brow{animation:brow 7.5s ease-in-out infinite}@keyframes brow{0%,38%,72%,100%{transform:none}46%,64%{transform:translateY(-6px)}}
.arm{transform-origin:352px 440px;animation:arm 3.8s ease-in-out infinite}@keyframes arm{50%{transform:translateY(-4px) rotate(-1.4deg)}}
.orbit{animation:orbit 3.2s linear infinite}@keyframes orbit{to{transform:rotate(360deg)}}
.halo{transform-box:fill-box;transform-origin:center;animation:halo 3.2s ease-in-out infinite}@keyframes halo{50%{transform:scale(1.09);opacity:.45}}
.star{transform-origin:84px 268px;animation:bob 5.2s ease-in-out infinite}@keyframes bob{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(7deg) translateY(-6px)}}
.seye{transform-box:fill-box;transform-origin:center;animation:blink 4.1s infinite}
.ray{stroke-dasharray:3 11;animation:ray 1.4s linear infinite}@keyframes ray{to{stroke-dashoffset:-28}}
.packet{stroke-dasharray:420;animation:travel 4.6s linear infinite}@keyframes travel{from{stroke-dashoffset:420}to{stroke-dashoffset:-420}}
.goggles{animation:goggles 15s ease-in-out infinite;transition:transform .35s cubic-bezier(.3,1.5,.5,1)}
@keyframes goggles{0%,64%,90%,100%{transform:translateY(0)}67%,87%{transform:translateY(80px)}}
.glint{animation:glint 15s linear infinite}@keyframes glint{0%,69%{transform:translateX(-90px)}76%,100%{transform:translateX(170px)}}
.cool .goggles{animation:none;transform:translateY(80px)}.cool .brow{animation:none;transform:translateY(-8px)}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
"""


def eye(cx, side):
    """side -1 is the eye on the left of the picture."""
    x = lambda v: f"{cx + side * v:.1f}"
    lid = f"M{x(-15)} 217C{x(-11)} 203 {x(9)} 201 {x(16)} 214"
    return (f'<g class="eye"><path d="{lid}C{x(13)} 229 {x(-10)} 231 {x(-15)} 217Z" fill="#fff"/>'
            f'<circle cx="{cx + 2}" cy="216" r="9.8" fill="#3a2114"/><circle cx="{cx + 2}" cy="218" r="6.2" fill="#6d4226"/><circle cx="{cx + 2}" cy="216" r="4.9" fill="#120b08"/>'
            f'<circle cx="{cx + 5.6}" cy="212" r="3.3" fill="#fff"/><circle cx="{cx - 1.8}" cy="220.6" r="1.5" fill="#fff"/>'
            f'<path d="{lid}" fill="none" stroke="{INK}" stroke-width="4.6" stroke-linecap="round"/></g>')


def packet(x0, y0, x1, y1, col, width=6, amp=17, cycles=7):
    """A photon: a wave under a Gaussian envelope, drawn from one point to another."""
    n, pts = 120, []
    dx, dy = x1 - x0, y1 - y0
    length = math.hypot(dx, dy)
    nx, ny = -dy / length, dx / length
    for k in range(n + 1):
        t = k / n
        a = amp * math.exp(-((t - 0.5) / 0.19) ** 2) * math.sin(2 * math.pi * cycles * t)
        pts.append(f"{x0 + dx * t + nx * a:.1f} {y0 + dy * t + ny * a:.1f}")
    d = "M" + "L".join(pts)
    return (f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round" opacity=".32"/>'
            f'<path class="packet" d="{d}" fill="none" stroke="{col}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>')


def star_points(cx, cy, r_out, r_in, n=5, turn=-math.pi / 2):
    return " ".join(f"{cx + (r_out if k % 2 == 0 else r_in) * math.cos(turn + k * math.pi / n):.1f},{cy + (r_out if k % 2 == 0 else r_in) * math.sin(turn + k * math.pi / n):.1f}" for k in range(2 * n))


def star():
    """A small cheerful star, sitting on his shoulder: the astronomy half."""
    rays = "".join(f'<path class="ray" d="M{84 + 48 * math.cos(a):.1f} {268 + 48 * math.sin(a):.1f}L{84 + 66 * math.cos(a):.1f} {268 + 66 * math.sin(a):.1f}" stroke="{GOLD}" stroke-width="4" stroke-linecap="round" fill="none"/>'
                   for a in (math.pi * 0.85, math.pi * 1.15, math.pi * 1.45, math.pi * 1.75))
    return (f'<g class="star">{rays}<polygon points="{star_points(84, 270, 44, 24)}" fill="{GOLD}" stroke="{INK}" stroke-width="5.4" stroke-linejoin="round"/>'
            f'<g class="seye"><ellipse cx="74" cy="268" rx="4.2" ry="5.6" fill="{INK}"/><circle cx="75.4" cy="265.6" r="1.6" fill="#fff"/></g>'
            f'<g class="seye"><ellipse cx="95" cy="268" rx="4.2" ry="5.6" fill="{INK}"/><circle cx="96.4" cy="265.6" r="1.6" fill="#fff"/></g>'
            f'<path d="M75 280C80 287 89 287 94 280" fill="none" stroke="{INK}" stroke-width="3.6" stroke-linecap="round"/>'
            f'<ellipse cx="66" cy="278" rx="5" ry="3.2" fill="{ROSE}" opacity=".65"/><ellipse cx="103" cy="278" rx="5" ry="3.2" fill="{ROSE}" opacity=".65"/></g>')


def atom(cx=345, cy=184):
    """A Rydberg atom: a small core, inner orbits, and one electron a long way out, with its blockade halo."""
    return (f'<g transform="translate({cx} {cy})"><circle class="halo" r="58" fill="{ROSE}" opacity=".16"/><circle class="halo" r="58" fill="none" stroke="{ROSE}" stroke-width="3" stroke-dasharray="7 9"/>'
            f'<g fill="none" stroke="#fff5e6" stroke-width="3" opacity=".85"><ellipse rx="22" ry="9" transform="rotate(28)"/><ellipse rx="22" ry="9" transform="rotate(-42)"/></g>'
            f'<circle r="10.5" fill="{CYAN}" stroke="{INK}" stroke-width="4"/><circle cx="-3" cy="-3.4" r="2.6" fill="#fff"/>'
            f'<g class="orbit"><circle r="44" fill="none" stroke="{CYAN}" stroke-width="3.4" opacity=".75"/><circle cx="44" cy="0" r="9" fill="{GOLD}" stroke="{INK}" stroke-width="4"/></g></g>')


def avatar():
    dots = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff5e6" opacity=".6"/>' for x, y, r in
                   ((74, 128, 3), (120, 74, 2.4), (330, 70, 3), (386, 250, 2.6), (58, 204, 2.2), (292, 52, 2), (156, 56, 2.6), (52, 300, 1.8), (398, 180, 1.8)))
    bg = ('<circle cx="220" cy="226" r="190" fill="#221d52"/><g clip-path="url(#av-disc)"><circle cx="220" cy="196" r="190" fill="url(#av-glow)"/>'
          + packet(20, 176, 210, 40, CYAN, 6, 18) + packet(236, 44, 430, 196, ROSE, 6, 16) + packet(24, 388, 176, 300, LIME, 5, 13, 6) + packet(292, 316, 424, 392, GOLD, 5, 13, 6) + dots + "</g>"
          f'<circle cx="220" cy="226" r="190" fill="none" stroke="{INK}" stroke-width="7"/><circle cx="220" cy="226" r="190" fill="none" stroke="url(#av-rim)" stroke-width="3.4"/>')
    hood_back = f'<path d="M118 322C104 270 142 246 214 246C288 246 326 270 312 322Z" fill="{HOOD2}" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>'
    body = (f'<path d="M184 268H246V318C246 336 184 336 184 318Z" fill="{SHADE}" stroke="{INK}" stroke-width="5"/>'
            f'<path d="M52 446C54 372 84 336 140 318L176 304C186 328 246 328 256 304L292 318C350 336 380 372 384 446Z" fill="{HOOD}" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>'
            f'<path d="M176 304C186 328 246 328 256 304L268 309C262 348 170 348 163 309Z" fill="{HOOD3}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M190 336C188 358 190 372 187 390M242 336C244 356 241 370 245 384" fill="none" stroke="#fff5e6" stroke-width="5" stroke-linecap="round"/><circle cx="187" cy="393" r="5" fill="#fff5e6" stroke="{INK}" stroke-width="3"/><circle cx="245" cy="387" r="5" fill="#fff5e6" stroke="{INK}" stroke-width="3"/>'
            f'<path d="M96 446C100 412 104 392 112 374M334 446C332 412 326 392 318 374" fill="none" stroke="{HOOD2}" stroke-width="6" stroke-linecap="round"/>'
            # a ket badge: |r>, the Rydberg state
            f'<g transform="translate(282 386)"><circle r="23" fill="#fff5e6" stroke="{INK}" stroke-width="4"/><path d="M-12 -11V11M4 -11L13 0L4 11" fill="none" stroke="{INK}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="M-6 7V-4C-4 -7 0 -8 3 -5" fill="none" stroke="{ROSE}" stroke-width="3.8" stroke-linecap="round"/></g>')
    face = (f'<path d="M136 214C124 208 120 226 126 238C130 248 138 250 144 246M288 214C300 208 304 226 298 238C294 248 286 250 280 246" fill="{SKIN}" stroke="{INK}" stroke-width="5" stroke-linecap="round"/>'
            f'<path d="M140 176C134 238 142 270 176 292C198 306 230 306 252 292C284 270 292 238 286 176C280 124 148 122 140 176Z" fill="{SKIN}" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>'
            f'<path d="M150 252C160 274 176 290 196 296C222 302 250 294 264 274C246 288 208 292 184 280C168 272 158 264 150 252Z" fill="{SHADE}" opacity=".55"/>'
            f'<ellipse cx="164" cy="246" rx="13" ry="7.5" fill="{BLUSH}" opacity=".42"/><ellipse cx="264" cy="246" rx="13" ry="7.5" fill="{BLUSH}" opacity=".42"/>'
            + eye(184, -1) + eye(244, 1) +
            f'<g class="brow"><path d="M163 193C173 186 190 185 202 190" fill="none" stroke="{HAIR}" stroke-width="8.4" stroke-linecap="round"/></g><path d="M228 189C240 184 256 185 266 192" fill="none" stroke="{HAIR}" stroke-width="8.4" stroke-linecap="round"/>'
            f'<path d="M215 214C213 226 206 236 209 242C213 247 220 246 224 243" fill="none" stroke="{INK}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="M186 259C200 275 232 276 246 257" fill="none" stroke="{INK}" stroke-width="5" stroke-linecap="round"/><path d="M194 265C208 273 226 273 238 263C232 276 202 278 194 265Z" fill="#fff" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>')
    hair = (f'<path d="M138 208C122 176 124 132 154 112C160 94 194 82 220 90C242 76 284 90 292 118C310 140 306 178 290 208C290 188 287 172 279 160C268 156 262 148 260 138C236 154 188 152 160 142C160 154 150 162 146 168C141 180 139 194 138 208Z" fill="{HAIR}" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>'
            f'<path d="M168 112C182 100 204 98 220 104M236 98C254 94 272 102 280 116" fill="none" stroke="{SHINE}" stroke-width="6" stroke-linecap="round"/>'
            f'<path d="M176 130C196 138 222 136 240 122M250 132C264 132 276 140 282 152" fill="none" stroke="{HAIR2}" stroke-width="6" stroke-linecap="round"/>')
    lens = "M150 112C150 102 158 98 170 98H206C212 98 215 104 219 104C223 104 226 98 232 98H262C274 98 282 102 282 112V134C282 146 274 151 262 151H238C228 151 226 140 217 140C208 140 206 151 196 151H170C158 151 150 146 150 134Z"
    goggles = (f'<g class="goggles"><path d="M150 122C142 122 136 128 131 136M282 122C290 122 296 128 301 136" fill="none" stroke="{INK}" stroke-width="13" stroke-linecap="round"/><path d="M150 122C142 122 136 128 131 136M282 122C290 122 296 128 301 136" fill="none" stroke="{GOLD}" stroke-width="6" stroke-linecap="round"/>'
               f'<path d="{lens}" fill="url(#av-lens)" stroke="{INK}" stroke-width="13" stroke-linejoin="round"/><path d="{lens}" fill="none" stroke="{GOLD}" stroke-width="5.6" stroke-linejoin="round"/>'
               f'<g clip-path="url(#av-lenses)"><path class="glint" d="M172 92L152 158H170L190 92ZM198 92L178 158H185L205 92Z" fill="#fff" opacity=".7"/></g></g>')
    arm = (f'<g class="arm"><path d="M322 446C322 400 330 366 342 338L386 348C390 382 392 412 388 446Z" fill="{HOOD}" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/><path d="M370 374C374 402 376 422 374 446H388C392 410 390 382 386 348L372 346Z" fill="{HOOD2}"/>'
           f'<path d="M337 342C352 332 378 336 391 348L387 364C374 352 350 350 335 359Z" fill="{HOOD3}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>'
           # a hand with one finger up, thumb across the folded ones
           f'<path d="M344 340C336 326 332 308 336 294L334 252C333 237 354 235 355 250L358 278C364 270 376 272 378 282C386 280 393 286 392 296C398 298 401 304 399 312C396 326 390 338 384 344C372 338 358 336 344 340Z" fill="{SKIN}" stroke="{INK}" stroke-width="5.4" stroke-linejoin="round"/>'
           f'<path d="M359 280V298M378 284V300M392 298L388 310" fill="none" stroke="{INK}" stroke-width="3.6" stroke-linecap="round"/><path d="M337 300C334 312 342 322 356 320C368 322 376 316 375 308C373 301 364 301 356 304C348 306 342 304 337 300Z" fill="{SKIN}" stroke="{INK}" stroke-width="4.4" stroke-linejoin="round"/>'
           f'<path d="M339 247C339 240 349 239 350 246L350 251L339 252Z" fill="#f0c4a0"/>{atom()}</g>')
    style = re.sub(r"(^|[}\n])\.(?!cool)", r"\1.avi .", STYLE).replace(".cool ", ".avi.cool ").replace("{*{", "{.avi *{")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" class="avi" viewBox="0 0 440 440" role="img" aria-labelledby="st sd"><title id="st">Avirup</title>'
            f'<desc id="sd">Cartoon of a young physicist with short dark hair and laser goggles, in a violet hoodie, with a small star on his shoulder and a Rydberg atom above his finger.</desc>'
            f'<style>{style}</style><defs><clipPath id="av-disc"><circle cx="220" cy="226" r="190"/></clipPath><clipPath id="av-body"><path d="M0 0H440V226H410A190 190 0 0 1 30 226H0Z"/></clipPath><clipPath id="av-lenses"><path d="{lens}"/></clipPath>'
            f'<radialGradient id="av-glow" cx="50%" cy="48%"><stop offset="0" stop-color="{ROSE}" stop-opacity=".45"/><stop offset=".55" stop-color="{CYAN}" stop-opacity=".2"/><stop offset="1" stop-color="{CYAN}" stop-opacity="0"/></radialGradient>'
            f'<linearGradient id="av-lens" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{LIME}" stop-opacity=".86"/><stop offset=".55" stop-color="#2c9a6c" stop-opacity=".76"/><stop offset="1" stop-color="{CYAN}" stop-opacity=".72"/></linearGradient>'
            f'<linearGradient id="av-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{CYAN}"/><stop offset=".5" stop-color="{ROSE}"/><stop offset="1" stop-color="{GOLD}"/></linearGradient></defs>'
            f'{bg}<g clip-path="url(#av-body)"><g class="who">{hood_back}{body}<g class="head">{face}{hair}{goggles}</g>{star()}</g>{arm}</g></svg>')


if __name__ == "__main__":
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(avatar())
