from pydantic import BaseModel
from typing import Optional


class Memory(BaseModel):
    patient_id: str
    title: str
    description: Optional[str] = ""
    category: Optional[str] = "General"
    date: Optional[str] = ""
    time: Optional[str] = ""
    image_url: Optional[str] = ""