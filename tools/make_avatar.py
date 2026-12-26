"""Draws docs/avirup.svg: a friendly cartoon of Avirup giving a talk, in the clothes he wore for it: navy blazer, green collar, cream
sweater with a navy stripe, conference lanyard. A small star on his shoulder stands for his PhD, the Rydberg atom above his finger for
his quantum work. Laser goggles drop when he is tapped (class "cool" on the svg).  Run from the repository root: python tools/make_avatar.py"""
import math
import os
import re

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "avirup.svg")
INK = "#141033"
HAIR, HAIR2, SHINE = "#15121a", "#2b2533", "#5b5168"
SKIN, SHADE, BLUSH = "#c48a5e", "#a56d45", "#dd7355"
NAVY, NAVY2, NAVY3 = "#2c3a72", "#1e2956", "#43549a"
CREAM, CREAM2, GREEN, GREEN2, TAPE = "#f1ead9", "#d9cfb8", "#4d6a55", "#374f40", "#f7f5ff"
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
.goggles{opacity:0;transform:translateY(-34px);transition:transform .38s cubic-bezier(.3,1.5,.5,1),opacity .16s}
.glint{transform:translateX(-90px)}.cool .glint{transition:transform .8s .3s;transform:translateX(170px)}
.badge{transform-origin:208px 372px;animation:badge 6.4s ease-in-out infinite}@keyframes badge{0%,100%{transform:rotate(2.4deg)}50%{transform:rotate(-2.4deg)}}
.cool .goggles{opacity:1;transform:translateY(80px)}.cool .brow{animation:none;transform:translateY(-8px)}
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
    body = (f'<path d="M180 262H250V330C250 346 180 346 180 330Z" fill="{SHADE}" stroke="{INK}" stroke-width="5"/>'
            # cream sweater with its stripe
            f'<path d="M150 446C148 398 152 352 170 316C188 344 242 344 260 316C278 352 282 398 280 446Z" fill="{CREAM}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M152 372C190 381 240 381 278 372L279 389C240 398 190 398 151 389Z" fill="{NAVY2}"/><path d="M149 432C190 441 240 441 281 432V450H149Z" fill="{CREAM2}"/>'
            # shirt collar
            f'<path d="M178 292C160 300 152 314 150 330L184 352L212 334C196 328 184 312 178 292Z" fill="{GREEN}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M252 292C270 300 278 314 280 330L246 352L216 334C234 328 246 312 252 292Z" fill="{GREEN}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/><path d="M160 324L184 341M270 324L246 341" stroke="{GREEN2}" stroke-width="4" stroke-linecap="round"/>'
            # blazer
            f'<path d="M52 446C52 384 78 344 128 324L162 308C150 352 156 404 178 446Z" fill="{NAVY}" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>'
            f'<path d="M378 446C378 384 352 344 302 324L268 308C280 352 274 404 252 446Z" fill="{NAVY}" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>'
            f'<path d="M162 308L134 322C126 346 128 362 134 376L148 374L144 390C152 412 164 430 178 446C158 404 150 352 162 308Z" fill="{NAVY3}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M268 308L296 322C304 346 302 362 296 376L282 374L286 390C278 412 266 430 252 446C272 404 280 352 268 308Z" fill="{NAVY3}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M92 446C94 416 98 396 108 376M338 446C336 416 332 396 322 376" fill="none" stroke="{NAVY2}" stroke-width="6" stroke-linecap="round"/>'
            # lanyard, badge: a star and the Rydberg state |r>
            f'<path d="M160 318C166 344 188 366 204 380M270 318C264 344 228 366 212 380" fill="none" stroke="{INK}" stroke-width="13" stroke-linecap="round"/><path d="M160 318C166 344 188 366 204 380M270 318C264 344 228 366 212 380" fill="none" stroke="{TAPE}" stroke-width="7" stroke-linecap="round"/>'
            f'<path d="M167 332l5 7M179 350l6 7M263 332l-5 7M249 350l-6 7" stroke="{NAVY3}" stroke-width="3" stroke-linecap="round"/>'
            f'<g class="badge"><rect x="180" y="376" width="56" height="58" rx="7" fill="#221d52" stroke="{INK}" stroke-width="5"/><rect x="180" y="422" width="56" height="12" rx="4" fill="{ROSE}"/><path d="M200 382h16" stroke="{TAPE}" stroke-width="4" stroke-linecap="round"/>'
            f'<polygon points="{star_points(195, 404, 9.5, 4.6)}" fill="{GOLD}"/><path d="M209 395v18M217 412v-9c1-4 5-5 7-2M229 395l5 9l-5 9" transform="translate(-3 0)" fill="none" stroke="{CYAN}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></g>')
    jaw = "M143 176C138 214 140 244 152 266C162 284 182 304 214 306C246 304 268 284 278 266C290 244 292 214 287 176C282 124 148 124 143 176Z"
    face = (f'<path d="M140 206C126 200 121 218 127 233C131 245 140 249 147 243M290 206C304 200 309 218 303 233C299 245 290 249 283 243" fill="{SKIN}" stroke="{INK}" stroke-width="5" stroke-linecap="round"/><path d="M133 216c4 3 6 9 6 15M297 216c-4 3-6 9-6 15" fill="none" stroke="{SHADE}" stroke-width="3.4" stroke-linecap="round"/>'
            f'<path d="{jaw}" fill="{SKIN}"/>'
            # short beard along the jaw: a soft shadow, a darker chin, and a scatter of stubble
            f'<g clip-path="url(#av-face)"><path d="M136 222C146 236 150 252 160 262C172 262 184 250 214 250C244 250 256 262 268 262C278 252 284 236 294 222V312H136Z" fill="#5d4336" opacity=".42"/>'
            f'<path d="M190 286C200 280 230 280 240 286C236 302 194 302 190 286Z" fill="#3a2a25" opacity=".55"/>'
            + "".join(f'<circle cx="{x}" cy="{y}" r="1.3" fill="#2a1c1a" opacity=".6"/>' for x, y in ((154, 250), (161, 262), (170, 273), (181, 283), (166, 256), (176, 266), (187, 276), (276, 250), (269, 262), (260, 273), (249, 283), (264, 256), (254, 266), (243, 276), (150, 238), (280, 238), (200, 293), (214, 296), (229, 293)))
            + f'</g><path d="{jaw}" fill="none" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>'
            f'<ellipse cx="165" cy="240" rx="12" ry="6.5" fill="{BLUSH}" opacity=".34"/><ellipse cx="265" cy="240" rx="12" ry="6.5" fill="{BLUSH}" opacity=".34"/>'
            + eye(185, -1) + eye(245, 1) +
            f'<g class="brow"><path d="M162 194C172 184 192 183 205 191C192 190 176 191 164 198Z" fill="{HAIR}" stroke="{HAIR}" stroke-width="5" stroke-linejoin="round"/></g><path d="M268 194C258 184 238 183 225 191C238 190 254 191 266 198Z" fill="{HAIR}" stroke="{HAIR}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M213 212C212 224 203 233 206 240C210 246 219 246 225 241" fill="none" stroke="{INK}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>'
            # moustache, then the smile
            f'<path d="M185 260C192 250 206 249 214 253C222 249 238 250 245 260C236 257 224 257 214 259C205 257 194 257 185 260Z" fill="#241a1c"/>'
            f'<path d="M190 268C202 281 228 281 240 267" fill="none" stroke="{INK}" stroke-width="4.8" stroke-linecap="round"/><path d="M195 271C206 278 225 278 236 270C231 285 201 286 195 271Z" fill="#fff" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>')
    # short at the sides, full on top and swept across from a parting on the left of the picture
    hair = (f'<path d="M140 212C134 194 132 172 140 152C138 116 172 88 214 88C262 84 298 112 294 156C300 176 296 196 290 212C286 200 285 188 283 176C281 168 278 162 273 157C262 163 246 161 236 154C214 160 186 156 168 145C162 152 154 156 150 164C146 178 145 196 140 212Z" fill="{HAIR}" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>'
            f'<path d="M162 142C158 110 186 82 226 84C262 82 292 98 296 128C300 148 288 160 273 157C262 164 244 160 234 153C212 160 184 156 162 142Z" fill="{HAIR}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>'
            f'<path d="M176 126C188 104 216 96 246 99M192 136C208 118 238 112 268 118M218 142C234 132 256 130 278 138" fill="none" stroke="{SHINE}" stroke-width="5" stroke-linecap="round" opacity=".8"/>'
            f'<path d="M147 172l-3 26M284 172l3 26" stroke="{HAIR2}" stroke-width="6" stroke-linecap="round"/>')
    lens = "M150 112C150 102 158 98 170 98H206C212 98 215 104 219 104C223 104 226 98 232 98H262C274 98 282 102 282 112V134C282 146 274 151 262 151H238C228 151 226 140 217 140C208 140 206 151 196 151H170C158 151 150 146 150 134Z"
    goggles = (f'<g class="goggles"><path d="M150 122C142 122 136 128 131 136M282 122C290 122 296 128 301 136" fill="none" stroke="{INK}" stroke-width="13" stroke-linecap="round"/><path d="M150 122C142 122 136 128 131 136M282 122C290 122 296 128 301 136" fill="none" stroke="{GOLD}" stroke-width="6" stroke-linecap="round"/>'
               f'<path d="{lens}" fill="url(#av-lens)" stroke="{INK}" stroke-width="13" stroke-linejoin="round"/><path d="{lens}" fill="none" stroke="{GOLD}" stroke-width="5.6" stroke-linejoin="round"/>'
               f'<g clip-path="url(#av-lenses)"><path class="glint" d="M172 92L152 158H170L190 92ZM198 92L178 158H185L205 92Z" fill="#fff" opacity=".7"/></g></g>')
    arm = (f'<g class="arm"><path d="M322 446C322 400 330 366 342 338L386 348C390 382 392 412 388 446Z" fill="{NAVY}" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/><path d="M370 374C374 402 376 422 374 446H388C392 410 390 382 386 348L372 346Z" fill="{NAVY2}"/>'
           f'<path d="M337 342C352 332 378 336 391 348L387 364C374 352 350 350 335 359Z" fill="{GREEN}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>'
           # a hand with one finger up, thumb across the folded ones
           f'<path d="M344 340C336 326 332 308 336 294L334 252C333 237 354 235 355 250L358 278C364 270 376 272 378 282C386 280 393 286 392 296C398 298 401 304 399 312C396 326 390 338 384 344C372 338 358 336 344 340Z" fill="{SKIN}" stroke="{INK}" stroke-width="5.4" stroke-linejoin="round"/>'
           f'<path d="M359 280V298M378 284V300M392 298L388 310" fill="none" stroke="{INK}" stroke-width="3.6" stroke-linecap="round"/><path d="M337 300C334 312 342 322 356 320C368 322 376 316 375 308C373 301 364 301 356 304C348 306 342 304 337 300Z" fill="{SKIN}" stroke="{INK}" stroke-width="4.4" stroke-linejoin="round"/>'
           f'<path d="M339 247C339 240 349 239 350 246L350 251L339 252Z" fill="#f0c4a0"/>{atom()}</g>')
    style = re.sub(r"(^|[}\n])\.(?!cool)", r"\1.avi .", STYLE).replace(".cool ", ".avi.cool ").replace("{*{", "{.avi *{")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" class="avi" viewBox="0 0 440 440" role="img" aria-labelledby="st sd"><title id="st">Avirup</title>'
            f'<desc id="sd">Cartoon of a young physicist with swept black hair and a short beard, in a navy blazer and cream sweater with a conference badge, a small star on his shoulder and a Rydberg atom above his finger.</desc>'
            f'<style>{style}</style><defs><clipPath id="av-disc"><circle cx="220" cy="226" r="190"/></clipPath><clipPath id="av-body"><path d="M0 0H440V226H410A190 190 0 0 1 30 226H0Z"/></clipPath><clipPath id="av-face"><path d="{jaw}"/></clipPath><clipPath id="av-lenses"><path d="{lens}"/></clipPath>'
            f'<radialGradient id="av-glow" cx="50%" cy="48%"><stop offset="0" stop-color="{ROSE}" stop-opacity=".45"/><stop offset=".55" stop-color="{CYAN}" stop-opacity=".2"/><stop offset="1" stop-color="{CYAN}" stop-opacity="0"/></radialGradient>'
            f'<linearGradient id="av-lens" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{LIME}" stop-opacity=".86"/><stop offset=".55" stop-color="#2c9a6c" stop-opacity=".76"/><stop offset="1" stop-color="{CYAN}" stop-opacity=".72"/></linearGradient>'
            f'<linearGradient id="av-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{CYAN}"/><stop offset=".5" stop-color="{ROSE}"/><stop offset="1" stop-color="{GOLD}"/></linearGradient></defs>'
            f'{bg}<g clip-path="url(#av-body)"><g class="who">{body}<g class="head">{face}{hair}{goggles}</g>{star()}</g>{arm}</g></svg>')


if __name__ == "__main__":
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(avatar())
