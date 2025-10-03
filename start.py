import http.server
import socketserver
import threading
import webbrowser
import time
import os

PORT = 8000
URL = f"http://localhost:{PORT}"

def start_server():
    """
    Starts a simple HTTP server for the current directory, ensuring it serves
    from the script's own directory.
    """
    # Get the absolute path of the directory where the script is located
    script_dir = os.path.dirname(os.path.abspath(__file__))
    # Change the current working directory to the script's directory
    os.chdir(script_dir)

    Handler = http.server.SimpleHTTPRequestHandler
    with socketserver.TCPServer(("", PORT), Handler) as httpd:
        print(f"Serving at port {PORT} from directory {script_dir}")
        httpd.serve_forever()

# --- Main Execution ---
if __name__ == "__main__":
    print("Starting local server in the background...")

    # Start the server in a new thread
    server_thread = threading.Thread(target=start_server)
    server_thread.daemon = True
    server_thread.start()

    print(f"Waiting for 2 seconds before opening browser...")
    time.sleep(2)

    print(f"Opening {URL} in your default browser.")
    webbrowser.open(URL)

    print("\nServer is running. Press Ctrl+C to stop.")
    try:
        # Keep the main thread alive to listen for Ctrl+C
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nShutting down the server.")