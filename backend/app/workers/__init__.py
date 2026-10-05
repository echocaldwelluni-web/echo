"""Background workers for long-running tasks.

Add worker modules here when scrape jobs move off the request thread
(e.g. scrape_worker.py with Celery, ARQ, or RQ).
"""
