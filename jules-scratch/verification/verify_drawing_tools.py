import os
from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    page = browser.new_page()

    # Get the absolute path to the index.html file
    file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'index.html'))

    page.goto(f'file://{file_path}')

    # Wait for the toolbar to be visible
    expect(page.locator("#toolbar")).to_be_visible()

    # Take a screenshot showing the initial state with the toolbar
    page.screenshot(path="jules-scratch/verification/drawing_tools_verification.png")

    browser.close()

with sync_playwright() as playwright:
    run(playwright)