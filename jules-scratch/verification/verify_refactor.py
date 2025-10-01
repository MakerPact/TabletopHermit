from playwright.sync_api import sync_playwright, expect
import os

def run_verification():
    """
    This script verifies the core functionality of the virtual tabletop after refactoring.
    It now includes more robust drag simulation and enhanced debugging.
    """
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # Add a listener to print all browser console messages.
        page.on("console", lambda msg: print(f"BROWSER LOG: {msg.text}"))

        # 1. Arrange: Go to the local server URL and wait for the app to be ready.
        with page.expect_console_message(lambda msg: "Welcome" in msg.text):
            page.goto("http://localhost:8080")

        expect(page.locator("#toolbar")).to_be_visible()

        # 2. Act: Upload an image asset.
        with page.expect_file_chooser() as fc_info:
            page.locator("#upload-tool").click()
        file_chooser = fc_info.value
        file_chooser.set_files(os.path.abspath("map.jpg"))

        asset_window = page.locator(".asset-window").first
        expect(asset_window).to_be_visible()

        # Get initial state directly from the DOM for accuracy.
        initial_width_js = page.evaluate("el => el.offsetWidth", asset_window.element_handle())
        print(f"Initial JS offsetWidth: {initial_width_js}")

        # 3. Act: Perform a more deliberate drag-and-drop on the resizer.
        resizer = asset_window.locator(".resizer")
        resizer_box = resizer.bounding_box()

        # Start the drag from the center of the handle.
        start_x = resizer_box['x'] + resizer_box['width'] / 2
        start_y = resizer_box['y'] + resizer_box['height'] / 2

        page.mouse.move(start_x, start_y)
        page.mouse.down()
        # A short wait can help ensure the mousedown event is processed.
        page.wait_for_timeout(100)
        # Move the mouse in steps to a new position.
        page.mouse.move(start_x + 150, start_y + 150, steps=15)
        page.wait_for_timeout(100)
        page.mouse.up()

        # Wait for the UI to update.
        page.wait_for_timeout(1000)

        # 4. Assert: Check that the window is now larger using direct DOM inspection.
        final_width_js = page.evaluate("el => el.offsetWidth", asset_window.element_handle())
        print(f"Final JS offsetWidth: {final_width_js}")

        assert final_width_js > initial_width_js, \
            f"JS offsetWidth did not increase. Initial: {initial_width_js}, Final: {final_width_js}"

        # 5. Act: Drag the header to move the window to a new position.
        header = asset_window.locator(".header")
        header_box = header.bounding_box()
        initial_pos = asset_window.bounding_box()

        page.mouse.move(header_box['x'] + header_box['width'] / 2, header_box['y'] + header_box['height'] / 2)
        page.mouse.down()
        page.wait_for_timeout(100)
        page.mouse.move(header_box['x'] + 200, header_box['y'] + 200, steps=15)
        page.wait_for_timeout(100)
        page.mouse.up()
        page.wait_for_timeout(1000)

        # Assert: Check that the window has moved.
        final_pos = asset_window.bounding_box()
        assert final_pos['x'] != initial_pos['x'] or final_pos['y'] != initial_pos['y'], "Window did not move after drag."

        # 6. Screenshot: Capture the final state for visual verification.
        page.screenshot(path="jules-scratch/verification/verification.png")

        browser.close()
        print("Verification script completed successfully.")

if __name__ == '__main__':
    run_verification()