from pydantic import BaseModel, EmailStr
from typing import Optional


# ==========================================
# USER REGISTRATION MODEL
# ==========================================

class User(BaseModel):

    full_name: str

    email: EmailStr

    password: str

    role: str = "patient"

    patient_id: Optional[str] = None


# ==========================================
# USER LOGIN MODEL
# ==========================================

class UserLogin(BaseModel):

    email: EmailStr

    password: str