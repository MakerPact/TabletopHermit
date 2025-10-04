import re
from playwright.sync_api import sync_playwright, expect

def run_verification(playwright):
    """
    Verifies that the character sheet element resize action correctly
    terminates on mouseup by attaching the listener to the window in the
    capture phase, fixing the 'sticky mouse' bug.
    """
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    # Add a listener for all console messages to help with debugging.
    page.on("console", lambda msg: print(f"PAGE LOG: {msg.text}"))

    try:
        # 1. Arrange: Go to the app and prepare the environment.
        page.goto("http://localhost:8000")
        expect(page.locator("#toolbar")).to_be_visible()

        # Collapse visible right-side panels that might obstruct the view.
        page.locator("#grid-controls .panel-dragger").click(force=True)
        page.locator("#dice-roller-panel .panel-dragger").click(force=True)
        page.locator("#card-decks-panel .panel-dragger").click(force=True)

        # 2. Act: Open the character sheet, upload a sheet, and add an element.
        page.locator("#char-sheet-tool").click()
        expect(page.locator("#character-sheet-panel")).to_be_visible()

        page.locator("#char-sheet-upload").set_input_files("map.jpg")
        sheet_container = page.locator(".character-sheet .content")
        expect(sheet_container).to_be_visible()

        page.locator("#char-sheet-mode").select_option("edit")
        page.locator("#add-text-btn").click()

        new_element = page.locator(".cs-element").last
        resize_handle = new_element.locator(".resize-handle")
        expect(resize_handle).to_be_visible()

        initial_box = new_element.bounding_box()
        print(f"Initial element size: {initial_box['width']}x{initial_box['height']}")

        # 3. Simulate the resize drag-and-drop
        handle_box = resize_handle.bounding_box()
        page.mouse.move(handle_box['x'] + handle_box['width'] / 2, handle_box['y'] + handle_box['height'] / 2)
        page.mouse.down()
        page.mouse.move(handle_box['x'] + 100, handle_box['y'] + 50)
        page.mouse.up()

        resized_box = new_element.bounding_box()
        print(f"Size after resize: {resized_box['width']}x{resized_box['height']}")
        expect(resized_box['width']).to_be_greater_than(initial_box['width'])

        # 4. Verify: Move the mouse again *after* mouseup to check for "stickiness"
        page.mouse.move(handle_box['x'] + 200, handle_box['y'] + 100)

        # 5. Assert: The size should NOT have changed after the second move.
        final_box = new_element.bounding_box()
        print(f"Final element size: {final_box['width']}x{final_box['height']}")
        expect(final_box['width']).to_equal(resized_box['width'])

        print("\nVerification successful: Element did not continue to resize after mouseup.")

        # 6. Screenshot: Capture the final state for visual confirmation.
        screenshot_path = "jules-scratch/verification/verification.png"
        page.screenshot(path=screenshot_path)
        print(f"Screenshot saved to {screenshot_path}")

    except Exception as e:
        print(f"An error occurred: {e}")
    finally:
        browser.close()

if __name__ == "__main__":
    with sync_playwright() as playwright:
        run_verification(playwright)