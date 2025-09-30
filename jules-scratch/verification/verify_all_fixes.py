import os
from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    page = browser.new_page()

    file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'index.html'))
    page.goto(f'file://{file_path}')

    # 1. Draw a rectangle
    page.locator("#rect-tool").click()
    page.mouse.move(200, 200)
    page.mouse.down()
    page.mouse.move(300, 250)
    page.mouse.up()

    # 2. Add a text element
    page.locator("#text-tool").click()
    page.mouse.click(400, 300)
    page.keyboard.type("Hello World")
    page.keyboard.press("Enter")

    # 3. Zoom out
    page.mouse.wheel(0, 400) # Zoom out significantly
    page.wait_for_timeout(500)

    # 4. Select the text element
    page.locator("#select-tool").click()
    # Click where the text should be in screen space after zoom
    # This requires careful calculation, but a click near the original coords should work
    # because the hit detection now uses world coordinates.
    page.mouse.click(400, 300)
    page.wait_for_timeout(500)

    # 5. Drag the selected text element
    page.mouse.down()
    page.mouse.move(100, 100)
    page.mouse.up()
    page.wait_for_timeout(500)

    # 6. Take a screenshot
    page.screenshot(path="jules-scratch/verification/all_fixes_verification.png")

    browser.close()

with sync_playwright() as playwright:
    run(playwright)