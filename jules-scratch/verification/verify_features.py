import os
from playwright.sync_api import sync_playwright, expect

def run_verification():
    """
    This script verifies the new features and includes robust synchronization
    to prevent race conditions.
    """
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # 1. Arrange: Go to the app and wait for it to be ready.
        with page.expect_console_message(lambda msg: "Welcome" in msg.text):
            page.goto("http://localhost:8080")
        expect(page.locator("#toolbar")).to_be_visible()

        # 2. Test Drawing Customization & Bug Fix
        # ---------------------------------------
        page.locator("#drawing-color").fill("#ff00ff")
        page.locator("#line-width").fill("20")
        page.locator("#circle-tool").click()

        drawing_canvas = page.locator("#drawing-canvas")
        canvas_box = drawing_canvas.bounding_box()

        initial_view_state = page.evaluate("window.state.view")

        page.mouse.move(canvas_box['x'] + 200, canvas_box['y'] + 200)
        page.mouse.down()
        page.mouse.move(canvas_box['x'] + 300, canvas_box['y'] + 300, steps=10)
        page.mouse.up()

        # Assert: Use wait_for_function to reliably wait for the state to update.
        page.wait_for_function("window.state.drawingActions.length > 0")

        final_view_state = page.evaluate("window.state.view")
        assert initial_view_state['x'] == final_view_state['x'], "View panned horizontally."
        assert initial_view_state['y'] == final_view_state['y'], "View panned vertically."

        last_action = page.evaluate("window.state.drawingActions.slice(-1)[0]")
        assert last_action['color'] == "#ff00ff", f"Color was {last_action['color']}"
        assert last_action['lineWidth'] == 20, f"Line width was {last_action['lineWidth']}"

        # 3. Test Layers Panel
        # --------------------
        layers_panel = page.locator("#layers-panel")
        expect(layers_panel).to_be_visible()
        layers_panel.locator(".panel-dragger").click()
        expect(layers_panel).to_have_class("collapsed")

        # 4. Regression Test: Asset Handling
        # ----------------------------------
        page.locator("#select-tool").click()
        with page.expect_file_chooser() as fc_info:
            page.locator("#upload-tool").click()
        fc_info.value.set_files(os.path.abspath("token.jpg"))

        asset_window = page.locator(".asset-window").first
        expect(asset_window).to_be_visible()

        header = asset_window.locator(".header")
        header_box = header.bounding_box()
        page.mouse.move(header_box['x'] + header_box['width'] / 2, header_box['y'] + header_box['height'] / 2)
        page.mouse.down()
        page.mouse.move(header_box['x'] + 100, header_box['y'] + 100, steps=5)
        page.mouse.up()

        # 5. Screenshot
        # -------------
        page.screenshot(path="jules-scratch/verification/verification.png")

        browser.close()
        print("Verification script completed successfully.")

if __name__ == '__main__':
    run_verification()