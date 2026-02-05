# Jupyter Server config for DataViz Storyteller
# Allows the app (localhost:3000) to embed JupyterLab in an iframe.
# Mount this into the container at /home/jovyan/.jupyter/jupyter_server_config.py

c.ServerApp.tornado_settings = {
    "headers": {
        "Content-Security-Policy": "frame-ancestors 'self' http://localhost:3000 http://127.0.0.1:3000"
    }
}
