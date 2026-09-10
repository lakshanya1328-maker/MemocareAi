from pydantic import BaseModel, EmailStr
from typing import Optional, List


class Patient(BaseModel):

    # =============================
    # BASIC INFORMATION
    # =============================

    full_name: str
    preferred_name: Optional[str] = None
    age: int
    gender: Optional[str] = None
    email: EmailStr

    phone: Optional[str] = None
    city: Optional[str] = None


    # =============================
    # CAREGIVER INFORMATION
    # =============================

    caregiver_name: Optional[str] = None
    caregiver_relationship: Optional[str] = None
    caregiver_phone: Optional[str] = None


    # =============================
    # PERSONALIZED MEMORY PROFILE
    # =============================

    important_family_members: Optional[List[str]] = []
    important_places: Optional[List[str]] = []
    favourite_activities: Optional[List[str]] = []

    preferred_language: Optional[str] = "English"
    daily_routine: Optional[str] = None


    # =============================
    # MRI PREDICTION DETAILS
    # =============================

    prediction: Optional[str] = None
    confidence: Optional[float] = None