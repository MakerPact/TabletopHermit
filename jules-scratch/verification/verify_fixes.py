from playwright.sync_api import sync_playwright, expect
import time

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # 1. Navigate to the application
        page.goto("http://localhost:8000")

        # 2. Wait for the application to initialize
        page.wait_for_function("window.state && window.state.layers.length > 0")
        print("Application loaded.")

        # 3. Add a new layer
        page.click("#add-layer-btn")
        print("New layer added.")
        expect(page.locator(".layer-item")).to_have_count(2)
        print("Layer count verified.")

        # 4. Upload an image to verify asset handling
        with page.expect_file_chooser() as fc_info:
            page.click("#upload-tool")
        file_chooser = fc_info.value
        file_chooser.set_files("token.jpg")
        print("Image uploaded.")

        # 5. Wait for the asset window to appear and for the image to load
        asset_window_locator = page.locator(".asset-window")
        expect(asset_window_locator).to_be_visible()
        print("Asset window is visible.")

        image_locator = asset_window_locator.locator("img")
        image_locator.evaluate("img => img.complete")
        print("Image inside asset window has loaded.")

        # 6. Draw a rectangle
        page.click("#rect-tool")
        page.mouse.move(500, 500)
        page.mouse.down()
        page.mouse.move(600, 600)
        page.mouse.up()
        print("Rectangle drawn.")

        # 7. Take a screenshot
        page.screenshot(path="jules-scratch/verification/verification.png")
        print("Screenshot taken.")

    except Exception as e:
        print(f"An error occurred: {e}")
        page.screenshot(path="jules-scratch/verification/error.png")
    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)