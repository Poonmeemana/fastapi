import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

load_dotenv()

db_url = os.getenv("DATABASE_URL")
if not db_url:
    raise RuntimeError("DATABASE_URL is not set. Check your .env file.")

engine = create_engine(db_url, pool_pre_ping=True)
session = sessionmaker(autoflush=False, autocommit=False, bind=engine)
