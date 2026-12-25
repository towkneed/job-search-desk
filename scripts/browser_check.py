"""Exercise a fresh, in-memory demo. Capture only the isolated test session."""
from pathlib import Path
from subprocess import Popen, PIPE
import selectors
import shutil

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "screenshots/output"
URL = "http://127.0.0.1:4317"


def exercise(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 940})
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(URL)
    expect(page.get_by_text("Juniper Relay", exact=True).first).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.keyboard.press("Tab")
    assert page.evaluate("document.activeElement.matches(':focus-visible')")
    if width < 1081:
        expect(page.get_by_role("button", name="Menu", exact=True)).to_be_focused()
        page.keyboard.press("Enter")
        expect(page.get_by_text("Demo desk")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.get_by_role("button", name="Menu", exact=True)).to_be_focused()
    else:
        expect(page.get_by_text("Demo desk")).to_be_visible()
    page.screenshot(path=OUTPUT / f"overview-{width}.png")
    add = page.get_by_role("button", name="Add job", exact=True)
    for _ in range(25):
        if add.evaluate("button => button === document.activeElement"):
            break
        page.keyboard.press("Tab")
    expect(add).to_be_focused()
    page.keyboard.press("Enter")
    dialog = page.get_by_role("dialog")
    expect(dialog).to_be_visible()
    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden()
    expect(add).to_be_focused()
    page.reload()
    expect(page.get_by_text("Juniper Relay", exact=True).first).to_be_visible()
    if width == 1440:
        page.locator("aside button").filter(has_text="Lessons learned").click()
        panel = page.locator("details").filter(has_text="Blue Finch Labs").first
        panel.locator("summary").click()
        panel.get_by_role("button", name="Open interview").click()
        dialog.get_by_label("Practice before the next interview").fill("Explain monthly cost first.")
        dialog.get_by_role("button", name="Save changes").click()
        expect(dialog).to_be_hidden()
        expect(page.get_by_text("Feedback reminders · 0")).to_be_visible()
        page.screenshot(path=OUTPUT / "lessons.png")
        page.locator("aside button").filter(has_text="Documents").click()
        page.locator("button.job").filter(has_text="Juniper Relay").click()
        expect(dialog.get_by_text("Local documents", exact=True)).to_be_visible()
        page.screenshot(path=OUTPUT / "documents.png")
    assert not errors, errors
    page.close()


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with Popen(["node", "--import", "tsx", "server/start.ts", "--demo"],
               cwd=ROOT / "web", stdout=PIPE, text=True) as demo:
        try:
            with selectors.DefaultSelector() as ready:
                ready.register(demo.stdout, selectors.EVENT_READ)
                if not ready.select(timeout=15) or demo.stdout.readline().strip() != "Fictional demo · " + URL:
                    raise RuntimeError("Stop other desks before running this check.")
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=shutil.which("google-chrome"))
                for width in (390, 768, 1440):
                    exercise(browser, width)
                browser.close()
        finally:
            demo.terminate()
            demo.wait(timeout=10)


if __name__ == "__main__":
    main()
