from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        page.goto("http://localhost:8000")

        # --- REVISED LOGIC ---
        # 1. Collapse right-side panels first to avoid overlap.
        page.locator("#grid-controls .panel-dragger").click()
        page.locator("#dice-roller-panel .panel-dragger").click()
        page.wait_for_timeout(200) # Allow UI to settle

        # 2. Click the Character Sheet button while the toolbar is still visible.
        page.get_by_role("button", name="Character Sheet").click()
        character_sheet_panel = page.locator("#character-sheet-panel")
        expect(character_sheet_panel).to_be_visible()

        # 3. Now collapse the left-side panels to clear the view.
        page.locator("#toolbar .panel-dragger").click()
        page.locator("#layers-panel .panel-dragger").click()
        page.wait_for_timeout(200) # Allow UI to settle

        # 4. Upload the character sheet
        upload_input = page.locator("#char-sheet-upload")
        upload_input.set_input_files("Trav2022CharSheet.pdf")

        # 5. Wait for the sheet to render
        sheet_container = page.locator(".character-sheet")
        expect(sheet_container).to_be_visible()

        # 6. Ensure we are in Edit Mode and add elements
        mode_selector = page.locator("#char-sheet-mode")
        mode_selector.select_option("edit")

        # Add a text element
        page.get_by_role("button", name="Add Text").click()
        text_input = sheet_container.get_by_role("textbox")
        expect(text_input).to_be_visible()
        text_element = text_input.locator("..")

        # Add a checkbox element
        page.get_by_role("button", name="Add Checkbox").click()
        checkbox_input = sheet_container.get_by_role("checkbox")
        expect(checkbox_input).to_be_visible()
        checkbox_element = checkbox_input.locator("..")

        # 7. Move the text element
        text_element.drag_to(checkbox_element, target_position={"x": 50, "y": 50})

        # 8. Switch to Play Mode
        mode_selector.select_option("play")

        # 9. Assert that the edit controls are hidden
        expect(page.get_by_role("button", name="Add Text")).to_be_hidden()

        # 10. Take a screenshot
        page.screenshot(path="jules-scratch/verification/character_sheet.png")

        print("Verification script completed successfully.")

    except Exception as e:
        print(f"An error occurred: {e}")
        page.screenshot(path="jules-scratch/verification/error.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)