import os
from playwright.sync_api import sync_playwright

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    page = browser.new_page()

    file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'index.html'))
    page.goto(f'file://{file_path}')

    # 1. Select the text tool
    page.locator("#text-tool").click()

    # 2. Click on the canvas to create the input field
    page.mouse.click(400, 300)

    # 3. Type text and press Enter
    page.keyboard.type("This is a test")
    page.keyboard.press("Enter")

    # 4. Wait for any redraw/update logic to complete
    page.wait_for_timeout(500)

    # 5. Take a screenshot to see if the text was rendered
    page.screenshot(path="jules-scratch/verification/text_creation_verification.png")

    browser.close()

with sync_playwright() as playwright:
    run(playwright)