import http.server
import socketserver
import threading
import webbrowser
import time

PORT = 8000
URL = f"http://localhost:{PORT}"

class CustomHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/':
            self.path = '/index.html'
        return http.server.SimpleHTTPRequestHandler.do_GET(self)

def start_server():
    """Starts a simple HTTP server for the current directory."""
    with socketserver.TCPServer(("", PORT), CustomHandler) as httpd:
        print(f"Serving at port {PORT}")
        httpd.serve_forever()

# --- Main Execution ---
if __name__ == "__main__":
    print("Starting local server in the background...")

    # Start the server in a new thread
    server_thread = threading.Thread(target=start_server)
    server_thread.daemon = True  # Allows main thread to exit while server is running
    server_thread.start()

    print(f"Waiting for 2 seconds before opening browser...")
    time.sleep(2) # Wait for the server to initialize

    print(f"Opening {URL} in your default browser.")
    webbrowser.open(URL)

    print("\nServer is running. Press Ctrl+C to stop.")
    try:
        # Keep the main thread alive to listen for Ctrl+C
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nShutting down the server.")
        # The script will exit here, and the daemon thread will be terminated.