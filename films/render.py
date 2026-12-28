"""Draws the project films in film.html frame by frame into public/work: one wide, one tall for phones.

    pip install playwright && python3 films/render.py            all of them
    python3 films/render.py radar                                 just one

Needs ffmpeg and Chrome. To only watch one, open film.html#radar through a local server.
"""
import base64, functools, http.server, os, subprocess, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'work'
FPS, LOOP = 30, 10
STILLS = {'alibi': 8.6, 'radar': 1.0, 'night-navigator': 8.4}  # these have no screenshot, so a frame stands in
NAMES = sys.argv[1:] or ['prove-it', 'alibi', 'basera', 'radar', 'night-navigator']


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--no-sandbox'])
    pg = b.new_page()
    pg.goto(f'http://127.0.0.1:{srv.server_port}/films/film.html')
    pg.wait_for_function('window.ready')
    grab = lambda n, t, w, h, q=0.93: base64.b64decode(pg.evaluate(f"(paint('{n}',{t},{w},{h}), c.toDataURL('image/jpeg',{q}).split(',')[1])"))
    for n in NAMES:
        for tail, w, h in [('', 1600, 900), ('-tall', 720, 1280)]:
            ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(OUT / f'{n}{tail}.mp4')], stdin=subprocess.PIPE)
            for i in range(FPS * LOOP):
                ff.stdin.write(grab(n, i / FPS, w, h))
            ff.stdin.close()
            ff.wait()
        if n in STILLS:
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', '-', str(OUT / f'{n}.webp')], input=grab(n, STILLS[n], 1280, 800, 0.98), check=True)
        print(n, flush=True)
    b.close()
