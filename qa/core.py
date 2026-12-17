"""Run with Playwright Python, Chromium and ffmpeg against local Vite only."""

from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlparse
import base64, json, time, subprocess, os, zipfile, hashlib

engine = os.getenv("BROWSER", "chromium")
audio = os.getenv("NO_AUDIO") != "1"
out = Path("../evidence-" + engine + ("" if audio else "-silent"))
out.mkdir(exist_ok=True)
tone = out / "tom.wav"
subprocess.run(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:duration=3",
        str(tone),
    ],
    check=True,
)
base = "http://localhost:8080"
user = dict(
    id="qauser000000001", email="qa@example.test", name="QA", collectionName="users"
)
token = (
    "qa."
    + base64.b64encode(json.dumps(dict(exp=int(time.time()) + 3600)).encode()).decode()
    + ".qa"
)
project = dict(
    id="qaproject000001",
    owner=user["id"],
    title="Teste local",
    name="Teste local",
    config={},
    prompt_text="",
)


def route(r):
    req = r.request
    path = urlparse(req.url).path

    if "/api/" not in path:
        return r.continue_() if req.url.startswith(base + "/") else r.abort()
    data = dict(page=1, totalPages=1, items=[], totalItems=0, perPage=30)
    if "auth-" in path:
        data = dict(token=token, record=user)
    if project["id"] in path:
        data = project
    if "studio_takes" in path and req.method == "POST":
        data = dict(id="take", project=project["id"])
    r.fulfill(json=data, headers={"Access-Control-Allow-Origin": "*"})


def profile():
    c = b.new_context(viewport=dict(width=1600, height=1050), service_workers="block")
    c.route("**/*", route)
    p = c.new_page()
    p.set_default_timeout(15000)
    p.on("pageerror", lambda e: print("error", e))
    p.goto(base + "/entrar")
    p.locator("[type=email]").fill(user["email"])
    p.locator("[type=password]").fill("localtest")
    p.locator("button[type=submit]").click()
    p.wait_for_url("**/biblioteca")
    p.goto(base + "/apresentacoes")
    return p


def click(name):
    p.get_by_role("button", name=name, exact=True).first.click()


def shot(name, page=None):
    (page or p).wait_for_timeout(350)
    (page or p).screenshot(path=out / (name + ".png"))


def run():
    global p
    p = profile()
    click("Criar apresentação")
    p.get_by_label("Título da apresentação").fill("Ensaio de projeção")
    p.get_by_label("Título do slide").fill("Teste de revelação")
    p.get_by_label("Notas do professor").fill("NOTA PRIVADA QA")
    click("+ texto")
    p.get_by_label("Conteúdo", exact=True).fill("Segunda etapa")
    p.get_by_label("Etapa de revelação").fill("1")
    media = [("Importar imagem", "public/skip.png")]
    if audio:
        media.append(("Importar áudio", tone))
    for label, file in media:
        p.get_by_label(label, exact=True).set_input_files(file)
        click("+ " + Path(file).stem)
    with p.expect_download() as download:
        click("Exportar RVDeck")
    deck = out / "qa.rvdeck"
    download.value.save_as(deck)
    p.reload()
    click_doc = p.get_by_text("Ensaio de projeção", exact=True)
    click_doc.wait_for()
    p.context.close()
    p = profile()
    p.get_by_label("Importar apresentação", exact=True).set_input_files(deck)
    assert p.get_by_label("Notas do professor").input_value() == "NOTA PRIVADA QA"
    p.get_by_label("Título do slide").fill("Controle por teclado")
    with p.expect_download() as second:
        click("Exportar RVDeck")
    recovered = out / "reexport.rvdeck"
    second.value.save_as(recovered)
    for file in (deck, recovered):
        with zipfile.ZipFile(file) as archive:
            manifest = json.loads(archive.read("manifest.json"))
            assert len(manifest["assets"]) == len(media)
            for asset in manifest["assets"]:
                source = tone if asset["kind"] == "audio" else Path("public/skip.png")
                assert archive.read(asset["path"]) == source.read_bytes()
                assert (
                    asset["sha256"] == hashlib.sha256(source.read_bytes()).hexdigest()
                )
    shot("editor")
    click("Apresentar")
    click("Mostrar notas")
    with p.expect_popup() as popup:
        click("Abrir projeção")
    w = popup.value
    w.set_default_timeout(5000)
    assert "Segunda etapa" not in w.locator("body").inner_text()
    p.get_by_label("Área de apresentação").focus()
    p.keyboard.press("PageDown")
    w.get_by_text("Segunda etapa").first.wait_for()
    assert "NOTA PRIVADA QA" not in w.locator("body").inner_text()
    shot("projecao", w)
    assert "NOTA PRIVADA QA" in p.locator("body").inner_text()
    shot("presenter")
    w.close()
    p.get_by_role("button", name="Sair", exact=True).last.click()
    p.goto(base + "/estudio/" + project["id"])

    p.locator("#native-deck").select_option(label="Ensaio de projeção")
    click("Usar na gravação")
    p.get_by_text("Fonte local:", exact=False).first.wait_for()
    for name in ["Incluir câmera", "Incluir microfone"]:
        p.get_by_label(name).uncheck()
    click("Gravar")
    p.get_by_role("button", name="Pausar", exact=True).wait_for(timeout=20000)
    p.keyboard.press("PageDown")
    p.get_by_text("2 / 2", exact=True).first.wait_for()
    if audio:
        click("Reproduzir")
    p.wait_for_timeout(1800)
    shot("gravacao")
    click("Parar")
    p.wait_for_timeout(3500)
    shot("final")
    downloads = []
    p.on("download", lambda item: downloads.append(item))
    click("Baixar os dois arquivos")
    p.wait_for_timeout(1800)
    assert len(downloads) == 2
    for item in downloads:
        item.save_as(out / item.suggested_filename)
    sizes = set()
    for item in downloads:
        file = str(out / item.suggested_filename)
        streams = json.loads(
            subprocess.check_output(
                ["ffprobe", "-v", "error", "-show_streams", "-of", "json", file]
            )
        )["streams"]
        video = next(x for x in streams if x["codec_type"] == "video")
        sizes.add((video["width"], video["height"]))
        if not audio:
            continue
        samples = subprocess.check_output(
            ["ffmpeg", "-v", "error", "-i", file, "-map", "0:a", "-f", "s16le", "-"]
        )
        assert any(samples)
        print(file, video["width"], video["height"], len(samples), flush=True)
    assert sizes == {(1920, 1080), (1080, 1920)}
    print("PASS", engine, b.version)


with sync_playwright() as pw:
    b = (
        pw.firefox.launch()
        if engine == "firefox"
        else pw.chromium.launch(
            executable_path=os.getenv("CHROME", "/usr/bin/chromium"), headless=True
        )
    )
    try:
        run()
    except Exception:
        if "p" in globals():
            shot("falha")
            print(p.locator("body").inner_text()[:1250])
        raise
