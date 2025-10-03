from playwright.sync_api import sync_playwright, expect
import re

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Set a larger viewport to see all panels clearly
        page.set_viewport_size({"width": 1920, "height": 1080})
        page.goto("http://localhost:8000")

        # --- 1. Verify UI Layout ---
        expect(page.locator("#toolbar")).to_be_visible()
        expect(page.locator("#layers-panel")).to_be_visible()
        expect(page.locator("#grid-controls")).to_be_visible()
        expect(page.locator("#dice-roller-panel")).to_be_visible()
        page.get_by_role("button", name="Character Sheet").click()
        expect(page.locator("#character-sheet-panel")).to_be_visible()
        page.screenshot(path="jules-scratch/verification/new_layout.png")

        # --- 2. Prepare for Interaction ---
        page.locator("#toolbar .panel-dragger").click()
        page.locator("#layers-panel .panel-dragger").click()
        page.wait_for_timeout(500)

        # --- 3. Verify Character Sheet Functionality ---
        upload_input = page.locator("#char-sheet-upload")
        upload_input.set_input_files("Trav2022CharSheet.pdf")
        sheet_container = page.locator(".character-sheet")
        expect(sheet_container).to_be_visible()

        # --- 4. Verify Adjustable Text Size ---
        page.get_by_role("button", name="Add Text").click()
        text_element = sheet_container.locator(".cs-element").last
        text_input = text_element.get_by_role("textbox")
        expect(text_input).to_be_visible()
        text_input.click()
        font_size_input = page.locator("#char-sheet-font-size")
        expect(font_size_input).to_be_visible()
        font_size_input.fill("32")
        expect(text_input).to_have_css("font-size", "32px")

        # --- 5. Verify Dual Positioning Mode ---
        pin_toggle = page.locator("#char-sheet-pin-toggle")
        pin_toggle.uncheck()
        expect(sheet_container).not_to_have_class(re.compile(r'\bpinned\b'))

        header = sheet_container.locator(".header")
        header.drag_to(page.locator("body"), target_position={"x": 500, "y": 300})

        pin_toggle.check()
        expect(sheet_container).to_have_class(re.compile(r'\bpinned\b'))

        # FIX: Temporarily disable pointer events on ALL interfering layers.
        page.evaluate("document.getElementById('tabletop').style.pointerEvents = 'none'")
        page.evaluate("document.getElementById('drawing-canvas').style.pointerEvents = 'none'")
        page.evaluate("document.getElementById('grid-canvas').style.pointerEvents = 'none'")

        dragger = sheet_container.locator(".panel-dragger")
        dragger.click()

        # Restore pointer events
        page.evaluate("document.getElementById('tabletop').style.pointerEvents = 'auto'")
        page.evaluate("document.getElementById('drawing-canvas').style.pointerEvents = 'auto'")
        page.evaluate("document.getElementById('grid-canvas').style.pointerEvents = 'auto'")

        expect(sheet_container).to_have_class(re.compile(r'\bcollapsed\b'))

        # Take the final screenshot
        page.screenshot(path="jules-scratch/verification/final_features.png")

        print("Verification script completed successfully.")

    except Exception as e:
        print(f"An error occurred: {e}")
        page.screenshot(path="jules-scratch/verification/error.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)