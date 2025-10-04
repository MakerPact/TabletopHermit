import json
from playwright.sync_api import sync_playwright, expect

def run_verification(playwright):
    """
    This script verifies that the refactored, data-driven asset rendering
    logic correctly creates and displays an asset from a predefined state object.
    """
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # 1. Arrange: Go to the application and define a mock state.
        page.goto("http://localhost:8000")

        # Wait for the app to initialize by looking for the toolbar.
        expect(page.locator("#toolbar")).to_be_visible()

        # This sample asset data simulates loading a session file.
        mock_assets = [
            {
                "id": 1,
                "type": "image",
                "src": "token.jpg", # An existing image in the repo
                "title": "Test Token",
                "x": 250,
                "y": 250,
                "width": 75,
                "height": 75,
                "layerId": 1, # Assuming a default layer exists
                "isToken": True
            }
        ]

        # 2. Act: Inject the mock state and trigger the rendering function.
        page.evaluate(f"""
            window.state.assets = {json.dumps(mock_assets)};
            window.recreateAllAssetWindows();
        """)

        # 3. Assert: Check if the asset was created in the DOM and is visible.
        token_asset = page.locator('.asset-window[data-asset-id="1"]')
        expect(token_asset).to_be_visible()
        expect(token_asset.locator(".header")).to_have_text("Test Token")

        # 4. Screenshot: Capture the final result for visual verification.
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