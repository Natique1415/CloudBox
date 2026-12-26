"""Select test storage before the application creates its boto3 clients."""

from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name("localstack.env"), override=True)
