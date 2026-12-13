import os
import re
import io
import base64
import shutil
import hashlib
import secrets
import json
import urllib.parse
import urllib.request
import urllib.error
import math
from threading import Lock

from pathlib import Path
from bson import ObjectId
from datetime import datetime, timedelta
from typing import Optional
import numpy as np
from PIL import Image

from fastapi import (
    FastAPI,
    HTTPException,
    UploadFile,
    File,
    Form
)
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

from database import db
from services.openai_assistant import (
    OpenAIServiceError,
    generate_openai_answer,
)


# ==================================================
# FASTAPI APP
# ==================================================

app = FastAPI(
    title="MemoCare AI API"
)


# ==================================================
# CORS
# ==================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin for origin in [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        os.getenv("FRONTEND_URL"),
    ] if origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==================================================
# PROJECT PATHS
# ==================================================

BASE_DIR = Path(__file__).resolve().parent

PROJECT_DIR = BASE_DIR.parent

MODEL_PATH = (
    PROJECT_DIR
    / "ml_model"
    / "alzheimer_model.keras"
)

MRI_MAX_COLOR_SPREAD = 0.10
MRI_MIN_CENTER_BRIGHTNESS = 0.10
MRI_MIN_FOREGROUND_RATIO = 0.20
MRI_MAX_FOREGROUND_RATIO = 0.75
MRI_MIN_ASPECT_RATIO = 0.80
MRI_MAX_ASPECT_RATIO = 1.25
MRI_MAX_BORDER_BRIGHTNESS = 0.20


# ==================================================
# MEMORY UPLOAD DIRECTORY
# ==================================================

UPLOAD_DIR = (
    BASE_DIR
    / "uploads"
    / "memories"
)

UPLOAD_DIR.mkdir(
    parents=True,
    exist_ok=True
)


# ==================================================
# STATIC UPLOADS
# ==================================================

app.mount(
    "/uploads",
    StaticFiles(
        directory=str(
            BASE_DIR / "uploads"
        )
    ),
    name="uploads"
)


PUBLIC_BASE_URL = "http://127.0.0.1:8000"

DEFAULT_SAFE_ZONE_RADIUS_METERS = 500


# ==================================================
# LAZY-LOAD ALZHEIMER MODEL
# ==================================================

model = None
tf = None
_tensorflow_lock = Lock()
_model_lock = Lock()


def get_tensorflow():
    global tf

    if tf is None:
        with _tensorflow_lock:
            if tf is None:
                import tensorflow as tensorflow

                tf = tensorflow

    return tf


def get_mri_model():
    global model

    if model is None:
        with _model_lock:
            if model is None:
                if not MODEL_PATH.exists():
                    raise HTTPException(
                        status_code=503,
                        detail="MRI model file is unavailable on the backend."
                    )

                try:
                    model = get_tensorflow().keras.models.load_model(MODEL_PATH)
                except Exception as error:
                    print(f"MRI model could not be loaded: {error}")
                    raise HTTPException(
                        status_code=503,
                        detail="MRI model could not be loaded. Please try again later."
                    ) from error

    return model


# ==================================================
# HELPER FUNCTIONS
# ==================================================

def find_patient_by_id(
    patient_id: str
):

    try:

        return db.patients.find_one(
            {
                "_id": ObjectId(
                    patient_id
                )
            }
        )

    except Exception:

        return None


def find_caregiver_by_id(
    caregiver_id: str
):

    try:

        return db.caregivers.find_one(
            {
                "_id": ObjectId(
                    caregiver_id
                )
            }
        )

    except Exception:

        return None


# ==================================================
# PHONE NORMALIZATION
# ==================================================

def normalize_phone(
    phone: str
) -> str:

    if not phone:

        return ""

    digits_only = re.sub(
        r"\D",
        "",
        phone
    )

    if len(digits_only) > 10:

        digits_only = digits_only[-10:]

    return digits_only


# ==================================================
# MEDICINE TIME HELPER
# ==================================================

def minutes_past_schedule(
    schedule_time: str
):

    if not schedule_time:

        return None

    match = re.match(
        r"^(\d{1,2}):(\d{2})$",
        schedule_time.strip()
    )

    if not match:

        return None

    hour = int(
        match.group(1)
    )

    minute = int(
        match.group(2)
    )

    if hour > 23 or minute > 59:

        return None

    now = datetime.now()

    scheduled_minutes = (
        hour * 60
        + minute
    )

    now_minutes = (
        now.hour * 60
        + now.minute
    )

    return (
        now_minutes
        - scheduled_minutes
    )


OVERDUE_THRESHOLD_MINUTES = 30


# ==================================================
# CAREGIVER PATIENT ACCESS CHECK
# ==================================================

def verify_caregiver_patient_access(
    caregiver_id: str,
    patient_id: str
):

    caregiver = find_caregiver_by_id(
        caregiver_id
    )

    if not caregiver:

        raise HTTPException(
            status_code=404,
            detail="Caregiver not found"
        )

    patient = find_patient_by_id(
        patient_id
    )

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    connected_ids = patient.get("connected_caregiver_ids", []) or []
    legacy_connected_id = patient.get("connected_caregiver_id")
    if legacy_connected_id and legacy_connected_id not in connected_ids:
        connected_ids.append(legacy_connected_id)

    if caregiver_id not in connected_ids:

        raise HTTPException(
            status_code=403,
            detail=(
                "This caregiver does not have "
                "access to this patient"
            )
        )

    return patient


def _public_document(document):
    """Convert Mongo identifiers before returning dashboard data."""
    if document and "_id" in document:
        document["_id"] = str(document["_id"])
    if document:
        image_filename = document.get("image_filename")
        if not image_filename and document.get("image_path"):
            image_filename = Path(str(document["image_path"])).name
        if image_filename:
            document["image_url"] = (
                f"{PUBLIC_BASE_URL}/uploads/memories/{image_filename}"
            )
    return document


def _distance_in_meters(latitude_a, longitude_a, latitude_b, longitude_b):
    earth_radius = 6371000
    lat_a = math.radians(latitude_a)
    lat_b = math.radians(latitude_b)
    delta_lat = math.radians(latitude_b - latitude_a)
    delta_lon = math.radians(longitude_b - longitude_a)
    haversine = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat_a) * math.cos(lat_b) * math.sin(delta_lon / 2) ** 2
    )
    return earth_radius * 2 * math.atan2(math.sqrt(haversine), math.sqrt(1 - haversine))


def _safe_zone_alert(patient, location=None):
    safe_zone = patient.get("safe_zone") or {}
    if not safe_zone.get("latitude") or not safe_zone.get("longitude"):
        return None

    current_location = location or patient.get("last_location") or {}
    if not current_location.get("latitude") or not current_location.get("longitude"):
        return None

    radius = float(safe_zone.get("radius_meters") or DEFAULT_SAFE_ZONE_RADIUS_METERS)
    distance = _distance_in_meters(
        float(safe_zone["latitude"]),
        float(safe_zone["longitude"]),
        float(current_location["latitude"]),
        float(current_location["longitude"])
    )
    if distance <= radius:
        return None

    return {
        "alert_type": "safe_zone",
        "patient_id": str(patient["_id"]),
        "title": "Patient has left the safe zone",
        "description": (
            f"The patient is approximately {round(distance)} meters away "
            f"from the safe zone. The configured boundary is {round(radius)} meters."
        ),
        "distance_meters": round(distance),
        "safe_zone_radius_meters": round(radius),
        "latitude": current_location["latitude"],
        "longitude": current_location["longitude"],
        "updated_at": current_location.get("updated_at", "")
    }


def _daily_routine_reminders(patient_id, routine_text):
    reminders = []
    for index, raw_line in enumerate(re.split(r"[\r\n]+", routine_text or "")):
        line = raw_line.strip(" -\t")
        if not line:
            continue
        time_match = re.match(r"^(\d{1,2})[:.](\d{2})\s*(?:[-–—]|\|)?\s*(.*)$", line)
        if time_match:
            routine_time = f"{int(time_match.group(1)):02d}:{time_match.group(2)}"
            title = time_match.group(3).strip() or "Daily routine"
        else:
            routine_time = ""
            title = line
            title_words = title.lower()
            default_times = (
                ("bath", "07:00"),
                ("eat", "08:00"),
                ("breakfast", "08:00"),
                ("cook", "12:00"),
                ("lunch", "13:00"),
                ("tablet", "09:00"),
                ("medicine", "09:00"),
                ("sleep", "21:00")
            )
            routine_time = next(
                (default_time for keyword, default_time in default_times if keyword in title_words),
                ""
            )
        reminders.append({
            "patient_id": patient_id,
            "legacy_id": f"routine-{index}-{re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-')}",
            "title": title,
            "description": "Daily routine reminder",
            "time": routine_time,
            "completed": False,
            "alerted": False,
            "type": "daily_routine"
        })
    return reminders


def _sync_daily_routine_reminders(patient_id, routine_text):
    db.reminders.delete_many({"patient_id": patient_id, "type": "daily_routine"})
    routine_reminders = _daily_routine_reminders(patient_id, routine_text)
    if routine_reminders:
        db.reminders.insert_many(routine_reminders)


def _patient_dashboard_data(patient):
    patient_id = str(patient["_id"])
    medicines = list(db.medicines.find({"patient_id": patient_id}))
    meals = list(db.meals.find({"patient_id": patient_id}))
    reminders = list(db.reminders.find({"patient_id": patient_id}))

    # Keep existing patient documents and older local data compatible.
    if not meals:
        meals = patient.get("meals", []) or []
    if not reminders:
        reminders = patient.get("reminders", []) or []

    routine_reminders = _daily_routine_reminders(
        patient_id,
        patient.get("daily_routine", "")
    )
    reminders = [
        item for item in reminders
        if item.get("type") != "daily_routine"
    ] + routine_reminders

    memories = list(db.memories.find({"patient_id": patient_id}))

    for item in medicines + meals + reminders + memories:
        _public_document(item)

    medicine_status_by_id = {
        str(item.get("_id")): str(item.get("status", "")).strip().lower()
        for item in medicines
    }

    alerts = []

    safe_zone_alert = _safe_zone_alert(patient)
    if safe_zone_alert:
        alerts.append(safe_zone_alert)

    for medicine in medicines:
        diff = minutes_past_schedule(medicine.get("schedule_time", ""))
        medicine_status = str(medicine.get("status", "")).strip().lower()
        if medicine_status != "taken" and diff is not None and diff >= OVERDUE_THRESHOLD_MINUTES:
            alerts.append({
                "alert_type": "medicine",
                "patient_id": patient_id,
                "title": f"{medicine.get('medicine_name', 'Medicine')} is overdue",
                "description": medicine.get("instructions") or medicine.get("dosage") or "Medicine has not been marked as taken.",
                "schedule_time": medicine.get("schedule_time", ""),
                "minutes_overdue": diff,
                "medicine_name": medicine.get("medicine_name", "Medicine"),
                "dosage": medicine.get("dosage", "")
            })

    for item in meals + reminders:
        schedule = item.get("schedule_time") or item.get("time") or ""
        linked_medicine_status = medicine_status_by_id.get(str(item.get("medicine_id")))
        item_status = str(item.get("status", "")).strip().lower()
        completed = (
            item.get("completed", False)
            or item_status in ("completed", "taken")
            or linked_medicine_status == "taken"
        )
        diff = minutes_past_schedule(schedule)
        is_alerted = item.get("alerted", False)
        if not completed and (is_alerted or (diff is not None and diff >= OVERDUE_THRESHOLD_MINUTES)):
            item_type = "meal" if item in meals else ("medicine" if item.get("type") == "medicine" else "reminder")
            label = item.get("name") or item.get("title") or ("Meal" if item_type == "meal" else "Reminder")
            alerts.append({
                "alert_type": item_type,
                "patient_id": patient_id,
                "title": f"{label} needs attention",
                "description": item.get("description") or item.get("instructions") or f"{label} has not been completed.",
                "schedule_time": schedule,
                "minutes_overdue": diff if diff is not None and diff > 0 else 0,
                "reminder_id": item.get("_id") or item.get("legacy_id"),
                "type": item.get("type", "personalized"),
                "medicine_name": label if item_type == "medicine" else "",
                "dosage": item.get("dosage", "")
            })

    patient = dict(patient)
    _public_document(patient)
    return {
        "patient": patient,
        "medicines": medicines,
        "meals": meals,
        "reminders": reminders,
        "memories": memories,
        "alerts": alerts
    }


@app.get("/patients/{patient_id}/dashboard")
def get_patient_dashboard(patient_id: str):
    patient = find_patient_by_id(patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return {"status": "success", **_patient_dashboard_data(patient)}


@app.post("/patients/{patient_id}/reminders/sync")
def sync_patient_reminders(patient_id: str, reminders: list[dict]):
    if not find_patient_by_id(patient_id):
        raise HTTPException(status_code=404, detail="Patient not found")

    normalized = []
    for reminder in reminders:
        raw_medicine_id = reminder.get("medicineId") or reminder.get("medicine_id")
        if not raw_medicine_id and str(reminder.get("id", "")).startswith("medicine-"):
            raw_medicine_id = str(reminder.get("id"))[len("medicine-"):]
        is_completed = bool(reminder.get("completed", False))
        if raw_medicine_id:
            try:
                medicine_query = {"_id": ObjectId(str(raw_medicine_id)), "patient_id": patient_id}
                db.medicines.update_one(
                    medicine_query,
                    {"$set": {"status": "taken" if is_completed else "pending"}}
                )
            except Exception:
                pass
        normalized.append({
            "patient_id": patient_id,
            "legacy_id": str(reminder.get("id", "")),
            "title": reminder.get("title") or "Personalized reminder",
            "description": reminder.get("description") or "Please complete this reminder.",
            "time": reminder.get("time") or reminder.get("schedule_time") or "",
            "completed": is_completed,
            "alerted": bool(reminder.get("alerted", False)),
            "medicine_id": raw_medicine_id,
            "type": reminder.get("type", "personalized")
        })

    db.reminders.delete_many({
        "patient_id": patient_id,
        "type": {"$ne": "daily_routine"}
    })
    if normalized:
        db.reminders.insert_many(normalized)

    return {"status": "success", "count": len(normalized)}


# ==================================================
# HOME
# ==================================================

@app.get("/")
def home():

    return {
        "status": "success",
        "message": (
            "MemoCare AI Backend is running"
        )
    }


@app.get("/favicon.ico", include_in_schema=False)
def favicon():

    return FileResponse(
        PROJECT_DIR / "Frontend" / "public" / "favicon.svg",
        media_type="image/svg+xml"
    )


# ==================================================
# TEST DATABASE
# ==================================================

@app.get("/test-db")
def test_database():

    try:

        db.command("ping")

        return {
            "status": "success",
            "message": (
                "MongoDB connected successfully"
            )
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


# ==================================================
# MRI PREDICTION
# ==================================================

def generate_gradcam(input_tensor, predicted_index):
    tf = get_tensorflow()
    base_model = model.layers[0]
    feature_extractor = tf.keras.Model(
        inputs=base_model.input,
        outputs=base_model.get_layer("out_relu").output
    )

    with tf.GradientTape() as tape:
        feature_maps = feature_extractor(
            input_tensor,
            training=False
        )
        tape.watch(feature_maps)

        predictions = feature_maps
        for layer in model.layers[1:]:
            predictions = layer(
                predictions,
                training=False
            )

        class_score = predictions[:, predicted_index]

    gradients = tape.gradient(
        class_score,
        feature_maps
    )

    if gradients is None:
        raise ValueError("Unable to calculate Grad-CAM for this model.")

    channel_weights = tf.reduce_mean(
        gradients,
        axis=(1, 2)
    )
    cam = tf.reduce_sum(
        feature_maps[0] * channel_weights[0],
        axis=-1
    )
    cam = tf.maximum(cam, 0)
    cam_max = tf.reduce_max(cam)
    cam = tf.math.divide_no_nan(cam, cam_max).numpy()

    heatmap = Image.fromarray(
        np.uint8(cam * 255)
    ).resize(
        (224, 224),
        Image.Resampling.BILINEAR
    )
    heatmap_array = np.asarray(
        heatmap,
        dtype=np.float32
    ) / 255.0

    heatmap_rgb = np.stack((
        np.clip(1.5 - np.abs(4 * heatmap_array - 3), 0, 1),
        np.clip(1.5 - np.abs(4 * heatmap_array - 2), 0, 1),
        np.clip(1.5 - np.abs(4 * heatmap_array - 1), 0, 1)
    ), axis=-1) * 255

    original_rgb = np.asarray(
        Image.fromarray(
            np.uint8(input_tensor[0].numpy() * 255)
        ).convert("RGB"),
        dtype=np.float32
    )
    opacity = (heatmap_array * 0.45)[..., np.newaxis]
    overlay = (
        original_rgb * (1 - opacity)
        + heatmap_rgb * opacity
    ).clip(0, 255).astype(np.uint8)

    return Image.fromarray(overlay)


def image_data_uri(image, image_format):
    buffer = io.BytesIO()
    image.save(buffer, format=image_format)
    encoded_image = base64.b64encode(
        buffer.getvalue()
    ).decode("ascii")
    media_type = image_format.lower()

    return f"data:image/{media_type};base64,{encoded_image}"


@app.post("/predict-mri")
async def predict_mri(
    file: UploadFile = File(...)
):

    allowed_types = [
        "image/jpeg",
        "image/jpg",
        "image/png"
    ]

    if file.content_type not in allowed_types:

        raise HTTPException(
            status_code=400,
            detail=(
                "Please upload a JPG or PNG MRI image."
            )
        )

    try:

        image_bytes = await file.read()

        image = Image.open(
            io.BytesIO(
                image_bytes
            )
        ).convert("RGB")

        width, height = image.size
        aspect_ratio = width / height if height else 0

        if not (
            MRI_MIN_ASPECT_RATIO
            <= aspect_ratio
            <= MRI_MAX_ASPECT_RATIO
        ):

            raise HTTPException(
                status_code=400,
                detail=(
                    "Unrelatable image. Please upload a square brain MRI "
                    "scan image for analysis."
                )
            )

        image = image.resize(
            (224, 224)
        )

        image_array = np.array(
            image
        ).astype("float32")

        normalized_image = image_array / 255.0
        grayscale = normalized_image.mean(axis=2)
        foreground_threshold = max(
            0.08,
            float(np.percentile(grayscale, 30))
        )
        foreground_ratio = float(
            np.mean(grayscale > foreground_threshold)
        )
        center_brightness = float(
            np.mean(grayscale[32:192, 32:192])
        )
        border_brightness = float(
            np.mean(
                np.concatenate((
                    grayscale[:16, :].ravel(),
                    grayscale[-16:, :].ravel(),
                    grayscale[:, :16].ravel(),
                    grayscale[:, -16:].ravel()
                ))
            )
        )
        color_spread = float(
            np.mean(
                np.max(normalized_image, axis=2)
                - np.min(normalized_image, axis=2)
            )
        )

        looks_like_brain_mri = (
            color_spread <= MRI_MAX_COLOR_SPREAD
            and center_brightness >= MRI_MIN_CENTER_BRIGHTNESS
            and border_brightness <= MRI_MAX_BORDER_BRIGHTNESS
            and MRI_MIN_FOREGROUND_RATIO <= foreground_ratio
            <= MRI_MAX_FOREGROUND_RATIO
        )

        if not looks_like_brain_mri:

            raise HTTPException(
                status_code=400,
                detail=(
                    "Unrelatable image. Please upload a clear brain MRI "
                    "scan image for analysis."
                )
            )

        prediction_model = get_mri_model()
        tf = get_tensorflow()

        # SAME preprocessing used during training:
        # ImageDataGenerator(rescale=1.0 / 255)

        image_array = normalized_image

        image_array = np.expand_dims(
            image_array,
            axis=0
        )

        prediction_result = prediction_model.predict(
            image_array,
            verbose=0
        )

        probabilities = (
            prediction_result[0]
        )

        class_names = [
            "MildDemented",
            "ModerateDemented",
            "NonDemented",
            "VeryMildDemented"
        ]

        predicted_index = int(
            np.argmax(
                probabilities
            )
        )

        predicted_class = (
            class_names[
                predicted_index
            ]
        )

        confidence = float(
            probabilities[
                predicted_index
            ] * 100
        )

        all_probabilities = {

            class_names[i]: round(
                float(
                    probabilities[i]
                ) * 100,
                2
            )

            for i in range(
                len(class_names)
            )
        }

        gradcam_overlay = generate_gradcam(
            tf.convert_to_tensor(image_array),
            predicted_index
        )
        original_image = Image.fromarray(
            np.uint8(image_array[0] * 255)
        )
        display_class = {
            "MildDemented": "mild dementia",
            "ModerateDemented": "moderate dementia",
            "NonDemented": "non-demented",
            "VeryMildDemented": "very mild dementia"
        }.get(predicted_class, predicted_class)
        explanation = (
            f"The model most strongly matched the {display_class} "
            f"category ({confidence:.2f}% confidence). Colored regions "
            "highlight image areas that contributed most to this "
            "classification; they are not a diagnosis or a lesion finding."
        )

        # ==========================================
        # MODERATE -> REFER TO DOCTOR
        # OTHER THREE -> ALLOW REGISTER / LOGIN
        # ==========================================

        if (
            predicted_class
            == "ModerateDemented"
        ):

            eligible_for_registration = False

            message = (
                "The MRI result indicates Moderate Dementia. "
                "Please consult a qualified doctor or neurologist "
                "for further evaluation. Registration cannot "
                "continue based on this result."
            )

        else:

            eligible_for_registration = True

            message = (
                "You can proceed to registration or login."
            )

        return {

            "status":
                "success",

            "prediction":
                predicted_class,

            "confidence":
                round(
                    confidence,
                    2
                ),

            "all_probabilities":
                all_probabilities,

            "original_image":
                image_data_uri(original_image, "JPEG"),

            "gradcam_image":
                image_data_uri(gradcam_overlay, "PNG"),

            "explanation":
                explanation,

            "eligible_for_registration":
                eligible_for_registration,

            "message":
                message
        }

    except HTTPException:

        raise

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


# ==================================================
# DOCTOR SEARCH
# ==================================================

class DoctorSearchRequest(BaseModel):
    district: str = Field(..., min_length=2, max_length=100)
    state: Optional[str] = Field(None, max_length=100)


@app.post("/doctors/search")
def search_doctors(location: DoctorSearchRequest):
    api_key = os.getenv("GOOGLE_PLACES_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail=(
                "Doctor search is not configured. Set "
                "GOOGLE_PLACES_API_KEY in the backend environment."
            )
        )

    district = " ".join(location.district.split())
    state = " ".join((location.state or "").split())

    if not district:
        raise HTTPException(
            status_code=422,
            detail="Please enter a district or city."
        )

    search_location = ", ".join(
        part
        for part in (district, state)
        if part
    )
    request_payload = json.dumps({
        "textQuery": (
            "neurologist Alzheimer's disease dementia specialist in "
            f"{search_location}"
        ),
        "maxResultCount": 10,
        "languageCode": "en"
    }).encode("utf-8")
    request = urllib.request.Request(
        "https://places.googleapis.com/v1/places:searchText",
        data=request_payload,
        headers={
            "Content-Type": "application/json",
            "X-Goog-Api-Key": api_key,
            "X-Goog-FieldMask": (
                "places.id,"
                "places.displayName,"
                "places.formattedAddress,"
                "places.nationalPhoneNumber,"
                "places.websiteUri,"
                "places.rating,"
                "places.userRatingCount,"
                "places.googleMapsUri"
            )
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            places_response = json.loads(
                response.read().decode("utf-8")
            )
    except urllib.error.HTTPError as error:
        print(f"Google Places returned HTTP {error.code}.")
        raise HTTPException(
            status_code=502,
            detail=(
                "The doctor listings service could not complete the search. "
                "Please try again later."
            )
        ) from error
    except urllib.error.URLError as error:
        print(f"Google Places connection failed: {error.reason}")
        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to connect to the doctor listings service. "
                "Please try again later."
            )
        ) from error
    except json.JSONDecodeError as error:
        raise HTTPException(
            status_code=502,
            detail="The doctor listings service returned an invalid response."
        ) from error

    raw_places = places_response.get("places", [])
    if not isinstance(raw_places, list):
        raise HTTPException(
            status_code=502,
            detail="The doctor listings service returned an invalid response."
        )

    providers = []
    for place in raw_places:
        if not isinstance(place, dict):
            continue

        display_name = place.get("displayName")
        name = (
            display_name.get("text")
            if isinstance(display_name, dict)
            else None
        )
        address = place.get("formattedAddress")

        if not name or not address:
            continue

        providers.append({
            "id": place.get("id"),
            "name": name,
            "address": address,
            "phone": place.get("nationalPhoneNumber"),
            "website": place.get("websiteUri"),
            "rating": place.get("rating"),
            "review_count": place.get("userRatingCount", 0),
            "maps_url": place.get("googleMapsUri")
        })

    return {
        "search_location": search_location,
        "providers": providers
    }


# ==================================================
# PATIENT REGISTER MODEL
# ==================================================

class PatientRegister(BaseModel):

    full_name: str

    phone: str

    password: str

    caregiver_name: str = ""

    caregiver_phone: str = ""


# ==================================================
# PATIENT REGISTER
# ==================================================

@app.post("/auth/patient/register")
def register_patient(
    patient: PatientRegister
):

    patient_phone_norm = normalize_phone(
        patient.phone
    )

    existing_patient = (
        db.patients.find_one(
            {
                "phone":
                    patient_phone_norm
            }
        )
    )

    if existing_patient:

        raise HTTPException(
            status_code=400,
            detail=(
                "Patient already registered "
                "with this phone number"
            )
        )

    caregiver_phone_norm = normalize_phone(
        patient.caregiver_phone
    )

    caregiver = None

    if caregiver_phone_norm:

        caregiver = (
            db.caregivers.find_one(
                {
                    "phone":
                        caregiver_phone_norm
                }
            )
        )

    patient_data = {

        "full_name":
            patient.full_name.strip(),

        "phone":
            patient_phone_norm,

        "password":
            patient.password,

        "caregiver_name":
            patient.caregiver_name.strip(),

        "caregiver_phone":
            caregiver_phone_norm,

        "connected_caregiver_id":
            None,

        "connected_caregiver_ids":
            [],

        "caregiver_request_id":
            (
                str(
                    caregiver["_id"]
                )
                if caregiver
                else None
            ),

        "caregiver_request_ids":
            ([str(caregiver["_id"])] if caregiver else []),

        "connection_status":
            (
                "pending"
                if caregiver
                else "waiting"
            ),

        "preferred_name":
            "",

        "age":
            "",

        "gender":
            "",

        "email":
            "",

        "city":
            "",

        "preferred_language":
            "English",

        "important_family_members":
            [],

        "important_places":
            [],

        "favourite_activities":
            [],

        "daily_routine":
            "",

        "caregiver_relationship":
            "",

        "prediction":
            None,

        "confidence":
            None,

        "created_at":
            datetime.utcnow()
    }

    result = db.patients.insert_one(
        patient_data
    )

    return {

        "status":
            "success",

        "message":
            (
                "Patient registered successfully. "
                "Caregiver request sent."
                if caregiver
                else
                "Patient registered successfully. "
                "Waiting for caregiver registration."
            ),

        "patient_id":
            str(
                result.inserted_id
            ),

        "caregiver_connected":
            False,

        "caregiver_request_pending":
            caregiver is not None
    }


# ==================================================
# PATIENT LOGIN MODEL
# ==================================================

class PatientLogin(BaseModel):

    phone: str

    password: str


class PasswordResetRequest(BaseModel):

    phone: str

    role: str


class PasswordResetConfirm(BaseModel):

    token: str

    role: str

    password: str


# ==================================================
# PATIENT LOGIN
# ==================================================

@app.post("/auth/patient/login")
def login_patient(
    patient: PatientLogin
):

    existing_patient = (
        db.patients.find_one(
            {
                "phone":
                    normalize_phone(
                        patient.phone
                    ),

                "password":
                    patient.password
            }
        )
    )

    if not existing_patient:

        raise HTTPException(
            status_code=401,
            detail=(
                "Invalid phone number or password"
            )
        )

    db.activities.insert_one({
        "patient_id": str(existing_patient["_id"]),
        "activity_type": "login",
        "created_at": datetime.utcnow()
    })

    return {

        "status":
            "success",

        "message":
            "Patient login successful",

        "patient_id":
            str(
                existing_patient["_id"]
            )
    }


# ==================================================
# GET PATIENT
# ==================================================

@app.get("/patients/{patient_id}")
def get_patient(
    patient_id: str
):

    patient = find_patient_by_id(
        patient_id
    )

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    patient["_id"] = str(
        patient["_id"]
    )

    return {
        "status": "success",
        "patient": patient
    }


# ==================================================
# PATIENT UPDATE MODEL
# ==================================================

class PatientUpdate(BaseModel):

    full_name: Optional[str] = None
    preferred_name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    caregiver_name: Optional[str] = None
    caregiver_relationship: Optional[str] = None
    caregiver_phone: Optional[str] = None
    important_family_members: Optional[list[str]] = None
    important_places: Optional[list[str]] = None
    favourite_activities: Optional[list[str]] = None
    preferred_language: Optional[str] = None
    daily_routine: Optional[str] = None
    
# ==================================================
# UPDATE PATIENT
# ==================================================

@app.put("/patients/{patient_id}")
def update_patient(
    patient_id: str,
    patient_data: PatientUpdate
):

    try:

        object_id = ObjectId(
            patient_id
        )

    except Exception:

        raise HTTPException(
            status_code=400,
            detail="Invalid patient ID"
        )

    existing_patient = (
        db.patients.find_one(
            {
                "_id":
                    object_id
            }
        )
    )

    if not existing_patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    # IMPORTANT FIX
    # Do not overwrite fields that frontend
    # did not send.

    update_data = (
        patient_data.model_dump(
            exclude_none=True
        )
    )

    if (
        "phone" in update_data
        and update_data["phone"]
    ):

        update_data["phone"] = (
            normalize_phone(
                update_data["phone"]
            )
        )

    # Only process caregiver connection when
    # caregiver_phone was actually sent.

    if (
        "caregiver_phone"
        in update_data
    ):

        caregiver_phones = [
            normalize_phone(phone)
            for phone in re.split(r"[,\n]", update_data.get("caregiver_phone", ""))
            if normalize_phone(phone)
        ]
        caregivers = list(db.caregivers.find({"phone": {"$in": caregiver_phones}}))
        caregiver_ids = [str(caregiver["_id"]) for caregiver in caregivers]
        update_data["caregiver_phone"] = caregiver_phones[0] if caregiver_phones else ""
        update_data["caregiver_phones"] = caregiver_phones

        if caregiver_ids:
            update_data["caregiver_request_ids"] = caregiver_ids
            update_data["caregiver_request_id"] = caregiver_ids[0]
            update_data["connection_status"] = "pending"
        else:
            update_data["caregiver_request_ids"] = []
            update_data["caregiver_request_id"] = None
            update_data["connection_status"] = "waiting"

    if update_data:

        db.patients.update_one(
            {
                "_id":
                    object_id
            },
            {
                "$set":
                    update_data
            }
        )

    if "daily_routine" in update_data:
        _sync_daily_routine_reminders(
            patient_id,
            update_data["daily_routine"]
        )

    updated_patient = (
        db.patients.find_one(
            {
                "_id":
                    object_id
            }
        )
    )

    updated_patient["_id"] = str(
        updated_patient["_id"]
    )

    return {

        "status":
            "success",

        "message":
            "Patient profile updated successfully",

        "patient":
            updated_patient
    }


# ==================================================
# CAREGIVER REGISTER MODEL
# ==================================================

class CaregiverRegister(BaseModel):

    full_name: str

    phone: str

    password: str


# ==================================================
# CAREGIVER REGISTER
# ==================================================

@app.post("/auth/caregiver/register")
def register_caregiver(
    caregiver: CaregiverRegister
):

    normalized_password = caregiver.password.strip()
    if len(normalized_password) < 6:
        raise HTTPException(
            status_code=400,
            detail="Password must be at least 6 characters"
        )

    caregiver_phone_norm = normalize_phone(
        caregiver.phone
    )

    existing_caregiver = (
        db.caregivers.find_one(
            {
                "phone":
                    caregiver_phone_norm
            }
        )
    )

    if existing_caregiver:

        raise HTTPException(
            status_code=400,
            detail=(
                "Caregiver already registered "
                "with this phone number"
            )
        )

    caregiver_data = {

        "full_name":
            caregiver.full_name.strip(),

        "phone":
            caregiver_phone_norm,

        "password":
            normalized_password,

        "created_at":
            datetime.utcnow()
    }

    result = (
        db.caregivers.insert_one(
            caregiver_data
        )
    )

    caregiver_id = str(
        result.inserted_id
    )

    # Patients who already entered this
    # caregiver's number get a pending request.

    db.patients.update_many(

        {
            "$or": [
                {"caregiver_phone": caregiver_phone_norm},
                {"caregiver_phones": caregiver_phone_norm}
            ]
        },

        {
            "$set": {"caregiver_request_id": caregiver_id, "connection_status": "pending"},
            "$addToSet": {"caregiver_request_ids": caregiver_id}
        }
    )

    return {

        "status":
            "success",

        "message":
            "Caregiver registered successfully",

        "caregiver_id":
            caregiver_id
    }


# ==================================================
# CAREGIVER LOGIN MODEL
# ==================================================

class CaregiverLogin(BaseModel):

    phone: str

    password: str


# ==================================================
# CAREGIVER LOGIN
# ==================================================

@app.post("/auth/caregiver/login")
def login_caregiver(
    caregiver: CaregiverLogin
):

    existing_caregiver = db.caregivers.find_one({
        "phone": normalize_phone(caregiver.phone)
    })

    stored_password = str(
        (existing_caregiver or {}).get("password", "")
    ).strip()
    entered_password = caregiver.password.strip()

    if not existing_caregiver or not secrets.compare_digest(
        stored_password,
        entered_password
    ):

        raise HTTPException(
            status_code=401,
            detail=(
                "Invalid phone number or password"
            )
        )

    return {

        "status":
            "success",

        "message":
            "Caregiver login successful",

        "caregiver_id":
            str(
                existing_caregiver["_id"]
            )
    }


# ==================================================
# GET CAREGIVER
# ==================================================

@app.get("/caregivers/{caregiver_id}")
def get_caregiver(
    caregiver_id: str
):

    caregiver = find_caregiver_by_id(
        caregiver_id
    )

    if not caregiver:

        raise HTTPException(
            status_code=404,
            detail="Caregiver not found"
        )

    caregiver["_id"] = str(
        caregiver["_id"]
    )

    return {

        "status":
            "success",

        "caregiver":
            caregiver
    }


# ==================================================
# CAREGIVER DASHBOARD
# ==================================================

@app.get(
    "/caregivers/{caregiver_id}/dashboard"
)
def get_caregiver_dashboard(
    caregiver_id: str
):

    caregiver = find_caregiver_by_id(
        caregiver_id
    )

    if not caregiver:

        raise HTTPException(
            status_code=404,
            detail="Caregiver not found"
        )

    caregiver["_id"] = str(
        caregiver["_id"]
    )

    patients = list(

        db.patients.find(
            {
                "$or": [
                    {"caregiver_request_id": caregiver_id},
                    {"caregiver_request_ids": caregiver_id},
                    {"connected_caregiver_id": caregiver_id},
                    {"connected_caregiver_ids": caregiver_id}
                ]
            }
        )
    )

    connected_patient = db.patients.find_one({
        "$or": [
            {"connected_caregiver_id": caregiver_id},
            {"connected_caregiver_ids": caregiver_id}
        ]
    })
    if connected_patient:
        connected_patient_id = connected_patient["_id"]
        patients = [
            patient for patient in patients
            if patient["_id"] == connected_patient_id
        ]

    patient_list = []

    for patient in patients:

        patient_id = str(
            patient["_id"]
        )

        connected_ids = patient.get("connected_caregiver_ids", []) or []
        if patient.get("connected_caregiver_id") and patient.get("connected_caregiver_id") not in connected_ids:
            connected_ids.append(patient.get("connected_caregiver_id"))

        if caregiver_id in connected_ids:

            status = "connected"

        else:

            status = "pending"

        medicine_count = (
            db.medicines.count_documents(
                {
                    "patient_id":
                        patient_id
                }
            )
        )

        memory_count = (
            db.memories.count_documents(
                {
                    "patient_id":
                        patient_id
                }
            )
        )

        patient_list.append(
            {

                "patient_id":
                    patient_id,

                "full_name":
                    patient.get(
                        "full_name",
                        ""
                    ),

                "preferred_name":
                    patient.get(
                        "preferred_name",
                        ""
                    ),

                "phone":
                    patient.get(
                        "phone",
                        ""
                    ),

                "age":
                    patient.get(
                        "age",
                        ""
                    ),

                "gender":
                    patient.get(
                        "gender",
                        ""
                    ),

                "city":
                    patient.get(
                        "city",
                        ""
                    ),

                "daily_routine":
                    patient.get(
                        "daily_routine",
                        ""
                    ),

                "safe_zone":
                    patient.get(
                        "safe_zone",
                        {}
                    ),

                "important_places":
                    patient.get(
                        "important_places",
                        []
                    ),

                "favourite_activities":
                    patient.get(
                        "favourite_activities",
                        []
                    ),

                "memory_count":
                    memory_count,

                "medicine_count":
                    medicine_count,

                **{
                    key: value
                    for key, value in _patient_dashboard_data(patient).items()
                    if key in ("medicines", "meals", "reminders", "memories", "alerts")
                },

                "status":
                    status
            }
        )

    return {

        "status":
            "success",

        "caregiver":
            caregiver,

        "patients":
            patient_list,

        "patient_limit":
            1,

        "message":
            "Each caregiver can connect to one patient; each patient can connect multiple caregivers."
    }


# ==================================================
# CAREGIVER COMPLETE PATIENT DETAILS
# ==================================================

@app.get(
    "/caregivers/{caregiver_id}/patients/{patient_id}"
)
def caregiver_get_patient(
    caregiver_id: str,
    patient_id: str
):

    patient = (
        verify_caregiver_patient_access(
            caregiver_id,
            patient_id
        )
    )

    patient["_id"] = str(
        patient["_id"]
    )

    medicines = list(
        db.medicines.find(
            {
                "patient_id":
                    patient_id
            }
        )
    )

    for medicine in medicines:

        medicine["_id"] = str(
            medicine["_id"]
        )

        diff = (
            minutes_past_schedule(
                medicine.get(
                    "schedule_time",
                    ""
                )
            )
        )

        medicine_status = str(medicine.get("status", "")).strip().lower()
        is_overdue = (
            medicine_status != "taken"

            and diff is not None

            and diff >=
            OVERDUE_THRESHOLD_MINUTES
        )

        medicine["overdue"] = (
            is_overdue
        )

        medicine[
            "minutes_overdue"
        ] = (
            diff
            if is_overdue
            else 0
        )

    memories = list(
        db.memories.find(
            {
                "patient_id":
                    patient_id
            }
        ).sort(
            "created_at",
            -1
        )
    )

    for memory in memories:

        memory["_id"] = str(
            memory["_id"]
        )

        if memory.get(
            "created_at"
        ):

            memory[
                "created_at"
            ] = memory[
                "created_at"
            ].isoformat()

        if memory.get(
            "image_filename"
        ):

            memory[
                "image_url"
            ] = (
                f"{PUBLIC_BASE_URL}"
                f"/uploads/memories/"
                f"{memory['image_filename']}"
            )

    reminders = list(db.reminders.find({"patient_id": patient_id}))
    meals = list(db.meals.find({"patient_id": patient_id}))
    for item in reminders + meals:
        item["_id"] = str(item["_id"])

    return {

        "status":
            "success",

        "patient":
            patient,

        "medicines":
            medicines,

        "memories":
            memories,

        "reminders":
            reminders,

        "meals":
            meals
    }


# ==================================================
# CAREGIVER UPDATE PATIENT PROFILE
# ==================================================

@app.put(
    "/caregivers/{caregiver_id}/patients/{patient_id}"
)
def caregiver_update_patient(
    caregiver_id: str,
    patient_id: str,
    patient_data: PatientUpdate
):

    verify_caregiver_patient_access(
        caregiver_id,
        patient_id
    )

    # IMPORTANT FIX:
    # Only fields actually sent are updated.

    update_data = (
        patient_data.model_dump(
            exclude_none=True
        )
    )

    # Caregiver must not alter the caregiver
    # connection itself.

    update_data.pop(
        "caregiver_phone",
        None
    )

    update_data.pop(
        "caregiver_name",
        None
    )

    update_data.pop(
        "caregiver_relationship",
        None
    )

    if (
        "phone" in update_data
        and update_data["phone"]
    ):

        update_data["phone"] = (
            normalize_phone(
                update_data["phone"]
            )
        )

    try:

        object_id = ObjectId(
            patient_id
        )

    except Exception:

        raise HTTPException(
            status_code=400,
            detail="Invalid patient ID"
        )

    if update_data:

        db.patients.update_one(
            {
                "_id":
                    object_id
            },
            {
                "$set":
                    update_data
            }
        )

    updated_patient = (
        find_patient_by_id(
            patient_id
        )
    )

    updated_patient["_id"] = str(
        updated_patient["_id"]
    )

    return {

        "status":
            "success",

        "message":
            "Patient details updated by caregiver",

        "patient":
            updated_patient
    }


# ==================================================
# ACCEPT PATIENT REQUEST
# ==================================================

@app.post(
    "/caregiver/{caregiver_id}/request/{patient_id}/accept"
)
def accept_patient_request(
    caregiver_id: str,
    patient_id: str
):

    caregiver = find_caregiver_by_id(
        caregiver_id
    )

    if not caregiver:

        raise HTTPException(
            status_code=404,
            detail="Caregiver not found"
        )

    try:

        patient_object_id = ObjectId(
            patient_id
        )

    except Exception:

        raise HTTPException(
            status_code=400,
            detail="Invalid patient ID"
        )

    patient = (
        db.patients.find_one(
            {
                "_id":
                    patient_object_id
            }
        )
    )

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    already_assigned = db.patients.find_one({
        "$or": [
            {"connected_caregiver_id": caregiver_id},
            {"connected_caregiver_ids": caregiver_id}
        ],
        "_id": {"$ne": patient_object_id}
    })
    if already_assigned:
        raise HTTPException(
            status_code=409,
            detail="Each caregiver can be connected to only one patient."
        )

    requested_ids = patient.get("caregiver_request_ids", []) or []
    if patient.get("caregiver_request_id") and patient.get("caregiver_request_id") not in requested_ids:
        requested_ids.append(patient.get("caregiver_request_id"))
    if caregiver_id not in requested_ids:

        raise HTTPException(
            status_code=403,
            detail=(
                "This patient request does not "
                "belong to this caregiver"
            )
        )

    db.patients.update_one(

        {
            "_id":
                patient_object_id
        },

        {
            "$set": {"connected_caregiver_id": caregiver_id, "connection_status": "connected"},
            "$addToSet": {"connected_caregiver_ids": caregiver_id},
            "$pull": {"caregiver_request_ids": caregiver_id}
        }
    )

    return {

        "status":
            "success",

        "message":
            "Patient request accepted successfully"
    }


# ==================================================
# CAREGIVER ALERTS
# ==================================================

@app.get(
    "/caregivers/{caregiver_id}/alerts"
)
def get_caregiver_alerts(
    caregiver_id: str
):

    caregiver = find_caregiver_by_id(
        caregiver_id
    )

    if not caregiver:

        raise HTTPException(
            status_code=404,
            detail="Caregiver not found"
        )

    connected_patients = list(db.patients.find({
        "$or": [
            {"connected_caregiver_id": caregiver_id},
            {"connected_caregiver_ids": caregiver_id}
        ]
    }))
    alerts = []

    for patient in connected_patients:
        dashboard = _patient_dashboard_data(patient)
        for alert in dashboard["alerts"]:
            alert["patient_name"] = patient.get("full_name", "Patient")
            alerts.append(alert)

    return {

        "status":
            "success",

        "alerts":
            alerts
    }


# ==================================================
# SETTINGS MODEL
# ==================================================

class SettingsUpdate(BaseModel):

    language: str = "English"

    dark_mode: bool = False

    voice_speed: str = "Normal"

    notifications: bool = True

    safe_zone_latitude: Optional[float] = None

    safe_zone_longitude: Optional[float] = None

    safe_zone_radius_meters: Optional[float] = None


class PatientLocationUpdate(BaseModel):

    latitude: float

    longitude: float

    accuracy_meters: Optional[float] = None


# ==================================================
# GET SETTINGS
# ==================================================

@app.get("/settings/{patient_id}")
def get_settings(
    patient_id: str
):

    patient = find_patient_by_id(
        patient_id
    )

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    settings = (
        db.settings.find_one(
            {
                "patient_id":
                    patient_id
            }
        )
    )

    if not settings:

        settings = {

            "patient_id":
                patient_id,

            "language":
                (
                    patient.get(
                        "preferred_language",
                        "English"
                    )
                    or "English"
                ),

            "dark_mode":
                False,

            "voice_speed":
                "Normal",

            "notifications":
                True,

            "safe_zone_latitude": None,

            "safe_zone_longitude": None,

            "safe_zone_radius_meters": DEFAULT_SAFE_ZONE_RADIUS_METERS
        }

        result = (
            db.settings.insert_one(
                settings
            )
        )

        settings["_id"] = (
            result.inserted_id
        )

    safe_zone = patient.get("safe_zone") or {}
    settings.setdefault("safe_zone_latitude", safe_zone.get("latitude"))
    settings.setdefault("safe_zone_longitude", safe_zone.get("longitude"))
    settings.setdefault(
        "safe_zone_radius_meters",
        safe_zone.get("radius_meters", DEFAULT_SAFE_ZONE_RADIUS_METERS)
    )

    settings["_id"] = str(
        settings["_id"]
    )

    return {

        "status":
            "success",

        "settings":
            settings
    }


@app.post("/patients/{patient_id}/location")
def update_patient_location(
    patient_id: str,
    location: PatientLocationUpdate
):
    patient = find_patient_by_id(patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    updated_location = {
        "latitude": location.latitude,
        "longitude": location.longitude,
        "accuracy_meters": location.accuracy_meters,
        "updated_at": datetime.utcnow().isoformat()
    }
    db.patients.update_one(
        {"_id": ObjectId(patient_id)},
        {"$set": {"last_location": updated_location}}
    )
    refreshed_patient = dict(patient)
    refreshed_patient["last_location"] = updated_location
    alert = _safe_zone_alert(refreshed_patient, updated_location)

    return {
        "status": "success",
        "outside_safe_zone": bool(alert),
        "alert": alert
    }


# ==================================================
# UPDATE SETTINGS
# ==================================================

@app.put("/settings/{patient_id}")
def update_settings(
    patient_id: str,
    settings_data: SettingsUpdate
):

    patient = find_patient_by_id(
        patient_id
    )

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    data = (
        settings_data.model_dump()
    )

    db.settings.update_one(

        {
            "patient_id":
                patient_id
        },

        {
            "$set":
                data,

            "$setOnInsert":
                {
                    "patient_id":
                        patient_id
                }
        },

        upsert=True
    )

    db.patients.update_one(

        {
            "_id":
                ObjectId(
                    patient_id
                )
        },

        {
            "$set":
                {
                    "preferred_language": settings_data.language,
                    "safe_zone": {
                        "latitude": settings_data.safe_zone_latitude,
                        "longitude": settings_data.safe_zone_longitude,
                        "radius_meters": settings_data.safe_zone_radius_meters or DEFAULT_SAFE_ZONE_RADIUS_METERS
                    }
                }
        }
    )

    return {

        "status":
            "success",

        "message":
            "Settings updated successfully"
    }


# ==================================================
# MEMORY UPLOAD
# ==================================================

@app.post("/memories/upload")
async def upload_memory(

    patient_id: str = Form(...),

    title: str = Form(...),

    description: str = Form(""),

    event_date: str = Form(""),

    event_time: str = Form(""),

    location: str = Form(""),

    file: UploadFile = File(...)

):

    patient = find_patient_by_id(
        patient_id
    )

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    allowed_types = [
        "image/jpeg",
        "image/jpg",
        "image/png"
    ]

    if file.content_type not in allowed_types:

        raise HTTPException(
            status_code=400,
            detail=(
                "Please upload a JPG or PNG image."
            )
        )

    try:

        extension = (
            Path(
                file.filename or ""
            ).suffix
            or ".jpg"
        )

        filename = (
            f"{patient_id}_"
            f"{datetime.utcnow().strftime('%Y%m%d%H%M%S%f')}"
            f"{extension}"
        )

        file_path = (
            UPLOAD_DIR
            / filename
        )

        with open(
            file_path,
            "wb"
        ) as buffer:

            shutil.copyfileobj(
                file.file,
                buffer
            )

        memory_data = {

            "patient_id":
                patient_id,

            "title":
                title.strip(),

            "description":
                description.strip(),

            "event_date":
                event_date,

            "event_time":
                event_time,

            "location":
                location.strip(),

            "image_path":
                str(
                    file_path
                ),

            "image_filename":
                filename,

            "created_at":
                datetime.utcnow()
        }

        result = (
            db.memories.insert_one(
                memory_data
            )
        )

        return {

            "status":
                "success",

            "message":
                "Memory saved successfully",

            "memory_id":
                str(
                    result.inserted_id
                )
        }

    except HTTPException:

        raise

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


@app.post("/caregivers/{caregiver_id}/patients/{patient_id}/memories/upload")
async def caregiver_upload_memory(
    caregiver_id: str,
    patient_id: str,
    title: str = Form(...),
    description: str = Form(""),
    event_date: str = Form(""),
    event_time: str = Form(""),
    location: str = Form(""),
    file: UploadFile = File(...)
):
    verify_caregiver_patient_access(caregiver_id, patient_id)
    if file.content_type not in ["image/jpeg", "image/jpg", "image/png"]:
        raise HTTPException(status_code=400, detail="Please upload a JPG or PNG image.")
    extension = Path(file.filename or "").suffix or ".jpg"
    filename = f"{patient_id}_{datetime.utcnow().strftime('%Y%m%d%H%M%S%f')}{extension}"
    file_path = UPLOAD_DIR / filename
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        result = db.memories.insert_one({
            "patient_id": patient_id,
            "title": title.strip(),
            "description": description.strip(),
            "event_date": event_date,
            "event_time": event_time,
            "location": location.strip(),
            "image_path": str(file_path),
            "image_filename": filename,
            "created_at": datetime.utcnow()
        })
        return {"status": "success", "memory_id": str(result.inserted_id)}
    except Exception as error:
        if file_path.exists():
            file_path.unlink()
        raise HTTPException(status_code=500, detail=str(error))


# ==================================================
# GET MEMORIES
# ==================================================

@app.get("/memories/{patient_id}")
def get_memories(
    patient_id: str
):

    memories = list(

        db.memories.find(
            {
                "patient_id":
                    patient_id
            }
        ).sort(
            "created_at",
            -1
        )
    )

    for memory in memories:

        memory["_id"] = str(
            memory["_id"]
        )

        if memory.get(
            "created_at"
        ):

            memory[
                "created_at"
            ] = memory[
                "created_at"
            ].isoformat()

        if memory.get(
            "image_filename"
        ):

            memory[
                "image_url"
            ] = (
                f"{PUBLIC_BASE_URL}"
                f"/uploads/memories/"
                f"{memory['image_filename']}"
            )

    return {

        "status":
            "success",

        "memories":
            memories
    }


# ==================================================
# MEMORY UPDATE MODEL
# ==================================================

class MemoryUpdate(BaseModel):

    title: str

    description: str = ""

    event_date: str = ""

    event_time: str = ""

    location: str = ""


# ==================================================
# UPDATE MEMORY
# ==================================================

@app.put("/memories/{memory_id}")
def update_memory(
    memory_id: str,
    memory_data: MemoryUpdate
):

    try:

        memory_object_id = ObjectId(
            memory_id
        )

    except Exception:

        raise HTTPException(
            status_code=400,
            detail="Invalid memory ID"
        )

    result = (
        db.memories.update_one(
            {
                "_id":
                    memory_object_id
            },
            {
                "$set":
                    memory_data.model_dump()
            }
        )
    )

    if result.matched_count == 0:

        raise HTTPException(
            status_code=404,
            detail="Memory not found"
        )

    return {

        "status":
            "success",

        "message":
            "Memory updated successfully"
    }


@app.put("/caregivers/{caregiver_id}/patients/{patient_id}/memories/{memory_id}")
def caregiver_update_memory(
    caregiver_id: str,
    patient_id: str,
    memory_id: str,
    memory_data: MemoryUpdate
):
    verify_caregiver_patient_access(caregiver_id, patient_id)
    try:
        memory_object_id = ObjectId(memory_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid memory ID")

    result = db.memories.update_one(
        {"_id": memory_object_id, "patient_id": patient_id},
        {"$set": memory_data.model_dump()}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Memory not found")
    return {"status": "success", "message": "Memory updated successfully"}


# ==================================================
# DELETE MEMORY
# ==================================================

@app.delete("/memories/{memory_id}")
def delete_memory(
    memory_id: str
):

    try:

        memory_object_id = ObjectId(
            memory_id
        )

    except Exception:

        raise HTTPException(
            status_code=400,
            detail="Invalid memory ID"
        )

    memory = (
        db.memories.find_one(
            {
                "_id":
                    memory_object_id
            }
        )
    )

    if not memory:

        raise HTTPException(
            status_code=404,
            detail="Memory not found"
        )

    if memory.get(
        "image_path"
    ):

        try:

            file_path = Path(
                memory[
                    "image_path"
                ]
            )

            if file_path.exists():

                file_path.unlink()

        except Exception:

            pass

    db.memories.delete_one(
        {
            "_id":
                memory_object_id
        }
    )

    return {

        "status":
            "success",

        "message":
            "Memory deleted successfully"
    }


@app.delete("/caregivers/{caregiver_id}/patients/{patient_id}/memories/{memory_id}")
def caregiver_delete_memory(caregiver_id: str, patient_id: str, memory_id: str):
    verify_caregiver_patient_access(caregiver_id, patient_id)
    try:
        memory_object_id = ObjectId(memory_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid memory ID")

    memory = db.memories.find_one({"_id": memory_object_id, "patient_id": patient_id})
    if not memory:
        raise HTTPException(status_code=404, detail="Memory not found")
    if memory.get("image_path"):
        file_path = Path(memory["image_path"])
        if file_path.exists():
            file_path.unlink()
    db.memories.delete_one({"_id": memory_object_id})
    return {"status": "success", "message": "Memory deleted successfully"}


# ==================================================
# MEDICINE MODELS
# ==================================================

class MedicineCreate(BaseModel):

    patient_id: str

    medicine_name: str

    dosage: str = ""

    schedule_time: str = ""

    instructions: str = ""


class MedicineUpdate(BaseModel):

    medicine_name: str

    dosage: str = ""

    schedule_time: str = ""

    instructions: str = ""


class MedicineStatusUpdate(BaseModel):

    status: str


# ==================================================
# GET MEDICINES
# ==================================================

@app.get("/medicines/{patient_id}")
def get_medicines(
    patient_id: str
):

    medicines = list(

        db.medicines.find(
            {
                "patient_id":
                    patient_id
            }
        )
    )

    for medicine in medicines:

        medicine["_id"] = str(
            medicine["_id"]
        )

        diff = (
            minutes_past_schedule(
                medicine.get(
                    "schedule_time",
                    ""
                )
            )
        )

        is_overdue = (
            medicine.get(
                "status"
            ) != "taken"

            and diff is not None

            and diff >=
            OVERDUE_THRESHOLD_MINUTES
        )

        medicine[
            "overdue"
        ] = is_overdue

        medicine[
            "minutes_overdue"
        ] = (
            diff
            if is_overdue
            else 0
        )

    return {

        "status":
            "success",

        "medicines":
            medicines
    }


# ==================================================
# ADD MEDICINE
# ==================================================

@app.post("/medicines")
def add_medicine(
    medicine: MedicineCreate
):

    patient = find_patient_by_id(
        medicine.patient_id
    )

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    if not medicine.medicine_name.strip():

        raise HTTPException(
            status_code=400,
            detail="Medicine name is required"
        )

    medicine_data = {

        "patient_id":
            medicine.patient_id,

        "medicine_name":
            medicine.medicine_name.strip(),

        "dosage":
            medicine.dosage.strip(),

        "schedule_time":
            medicine.schedule_time,

        "instructions":
            medicine.instructions.strip(),

        "status":
            "pending",

        "created_at":
            datetime.utcnow()
    }

    result = (
        db.medicines.insert_one(
            medicine_data
        )
    )

    return {

        "status":
            "success",

        "message":
            "Medicine added successfully",

        "medicine_id":
            str(
                result.inserted_id
            )
    }


@app.post("/caregivers/{caregiver_id}/patients/{patient_id}/medicines")
def caregiver_add_medicine(caregiver_id: str, patient_id: str, medicine: MedicineUpdate):
    verify_caregiver_patient_access(caregiver_id, patient_id)
    if not medicine.medicine_name.strip():
        raise HTTPException(status_code=400, detail="Medicine name is required")
    result = db.medicines.insert_one({
        "patient_id": patient_id,
        **medicine.model_dump(),
        "medicine_name": medicine.medicine_name.strip(),
        "dosage": medicine.dosage.strip(),
        "instructions": medicine.instructions.strip(),
        "status": "pending",
        "created_at": datetime.utcnow()
    })
    return {"status": "success", "medicine_id": str(result.inserted_id)}


# ==================================================
# UPDATE MEDICINE DETAILS
# ==================================================

@app.put("/medicines/{medicine_id}")
def update_medicine(
    medicine_id: str,
    medicine_data: MedicineUpdate
):

    try:

        medicine_object_id = ObjectId(
            medicine_id
        )

    except Exception:

        raise HTTPException(
            status_code=400,
            detail="Invalid medicine ID"
        )

    result = (
        db.medicines.update_one(
            {
                "_id":
                    medicine_object_id
            },
            {
                "$set":
                    medicine_data.model_dump()
            }
        )
    )

    if result.matched_count == 0:

        raise HTTPException(
            status_code=404,
            detail="Medicine not found"
        )

    return {

        "status":
            "success",

        "message":
            "Medicine updated successfully"
    }


@app.put("/caregivers/{caregiver_id}/patients/{patient_id}/medicines/{medicine_id}")
def caregiver_update_medicine(caregiver_id: str, patient_id: str, medicine_id: str, medicine_data: MedicineUpdate):
    verify_caregiver_patient_access(caregiver_id, patient_id)
    try:
        medicine_object_id = ObjectId(medicine_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid medicine ID")
    result = db.medicines.update_one(
        {"_id": medicine_object_id, "patient_id": patient_id},
        {"$set": medicine_data.model_dump()}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Medicine not found")
    return {"status": "success", "message": "Medicine updated successfully"}


# ==================================================
# UPDATE MEDICINE STATUS
# ==================================================

@app.put(
    "/medicines/{medicine_id}/status"
)
def update_medicine_status(
    medicine_id: str,
    status: MedicineStatusUpdate
):

    try:

        medicine_object_id = ObjectId(
            medicine_id
        )

    except Exception:

        raise HTTPException(
            status_code=400,
            detail="Invalid medicine ID"
        )

    requested_status = (
        status.status.strip().lower()
    )

    if requested_status not in [
        "taken",
        "pending"
    ]:

        raise HTTPException(
            status_code=400,
            detail=(
                "Status must be 'taken' or 'pending'"
            )
        )

    result = (
        db.medicines.update_one(
            {
                "_id":
                    medicine_object_id
            },
            {
                "$set":
                    {
                        "status":
                            requested_status
                    }
            }
        )
    )

    if result.matched_count == 0:

        raise HTTPException(
            status_code=404,
            detail="Medicine not found"
        )

    return {

        "status":
            "success",

        "message":
            "Medicine status updated"
    }


@app.put("/caregivers/{caregiver_id}/patients/{patient_id}/medicines/{medicine_id}/status")
def caregiver_update_medicine_status(caregiver_id: str, patient_id: str, medicine_id: str, status: MedicineStatusUpdate):
    verify_caregiver_patient_access(caregiver_id, patient_id)
    if status.status.strip().lower() not in ("taken", "pending"):
        raise HTTPException(status_code=400, detail="Status must be 'taken' or 'pending'")
    result = db.medicines.update_one(
        {"_id": ObjectId(medicine_id), "patient_id": patient_id},
        {"$set": {"status": status.status.strip().lower()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Medicine not found")
    return {"status": "success", "message": "Medicine status updated"}


# ==================================================
# DELETE MEDICINE
# ==================================================

@app.delete(
    "/medicines/{medicine_id}"
)
def delete_medicine(
    medicine_id: str
):

    try:

        medicine_object_id = ObjectId(
            medicine_id
        )

    except Exception:

        raise HTTPException(
            status_code=400,
            detail="Invalid medicine ID"
        )

    result = (
        db.medicines.delete_one(
            {
                "_id":
                    medicine_object_id
            }
        )
    )

    if result.deleted_count == 0:

        raise HTTPException(
            status_code=404,
            detail="Medicine not found"
        )

    return {

        "status":
            "success",
            

        "message":
            "Medicine deleted successfully"
    }


@app.delete("/caregivers/{caregiver_id}/patients/{patient_id}/medicines/{medicine_id}")
def caregiver_delete_medicine(caregiver_id: str, patient_id: str, medicine_id: str):
    verify_caregiver_patient_access(caregiver_id, patient_id)
    try:
        medicine_object_id = ObjectId(medicine_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid medicine ID")
    result = db.medicines.delete_one({"_id": medicine_object_id, "patient_id": patient_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Medicine not found")
    return {"status": "success", "message": "Medicine deleted successfully"}


# ==================================================
# REPORT
# ==================================================

class ActivityEvent(BaseModel):
    activity_type: str
    value: Optional[float] = None
    metadata: dict = {}


@app.post("/patients/{patient_id}/activity")
def record_patient_activity(patient_id: str, event: ActivityEvent):
    if not find_patient_by_id(patient_id):
        raise HTTPException(status_code=404, detail="Patient not found")
    allowed_types = {"memory_game", "login", "dashboard_visit", "report_view"}
    if event.activity_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Unsupported activity type")
    db.activities.insert_one({
        "patient_id": patient_id,
        "activity_type": event.activity_type,
        "value": event.value,
        "metadata": event.metadata,
        "created_at": datetime.utcnow()
    })
    return {"status": "success"}


def _weekly_report_data(patient_id: str):
    week_start = datetime.utcnow() - timedelta(days=7)
    memories_this_week = db.memories.count_documents({
        "patient_id": patient_id,
        "created_at": {"$gte": week_start}
    })
    activities = list(db.activities.find({
        "patient_id": patient_id,
        "created_at": {"$gte": week_start}
    }))
    game_sessions = [item for item in activities if item.get("activity_type") == "memory_game"]
    completed_games = [item for item in game_sessions if item.get("metadata", {}).get("completed")]
    medicines = list(db.medicines.find({"patient_id": patient_id}))
    taken_medicines = sum(
        1 for medicine in medicines
        if str(medicine.get("status", "")).strip().lower() == "taken"
    )
    total_memories = db.memories.count_documents({"patient_id": patient_id})
    total_medicines = len(medicines)
    login_days = len({
        item.get("created_at").date().isoformat()
        for item in activities
        if item.get("activity_type") == "login" and item.get("created_at")
    })
    return {
        "period_start": week_start.date().isoformat(),
        "period_end": datetime.utcnow().date().isoformat(),
        "total_memories": total_memories,
        "memories_this_week": memories_this_week,
        "total_medicines": total_medicines,
        "taken_medicines": taken_medicines,
        "pending_medicines": max(0, total_medicines - taken_medicines),
        "game_sessions": len(game_sessions),
        "games_completed": len(completed_games),
        "best_game_moves": min(
            (item.get("value") for item in completed_games if item.get("value") is not None),
            default=None
        ),
        "active_days": login_days,
        "activity_events": len(activities),
        "generated_at": datetime.utcnow().isoformat()
    }

@app.get("/reports/{patient_id}")
def get_report(
    patient_id: str
):

    patient = find_patient_by_id(
        patient_id
    )

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    total_memories = db.memories.count_documents({"patient_id": patient_id})

    total_medicines = (
        db.medicines.count_documents(
            {
                "patient_id":
                    patient_id
            }
        )
    )

    taken_medicines = (
        db.medicines.count_documents(
            {
                "patient_id":
                    patient_id,

                "status":
                    "taken"
            }
        )
    )

    pending_medicines = (
        db.medicines.count_documents(
            {
                "patient_id":
                    patient_id,

                "status":
                    {
                        "$ne":
                            "taken"
                    }
            }
        )
    )

    memory_score = min(
        100,
        total_memories * 10
    )

    report = {

        "total_memories":
            total_memories,

        "total_medicines":
            total_medicines,

        "taken_medicines":
            taken_medicines,

        "pending_medicines":
            pending_medicines,

        "memory_score":
            memory_score,
        **_weekly_report_data(patient_id)
    }

    return {

        "status":
            "success",

        "report":
            report
    }


@app.get("/reports/{patient_id}/pdf")
def get_report_pdf(patient_id: str):
    patient = find_patient_by_id(patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    report = _weekly_report_data(patient_id)
    buffer = io.BytesIO()
    document = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=0.6 * inch, leftMargin=0.6 * inch)
    styles = getSampleStyleSheet()
    story = [
        Paragraph("MemoCare Weekly Health Activity Report", styles["Title"]),
        Paragraph(f"Patient: {patient.get('full_name', 'Patient')}", styles["Heading2"]),
        Paragraph(f"Period: {report['period_start']} to {report['period_end']}", styles["Normal"]),
        Spacer(1, 0.2 * inch),
        Paragraph("For discussion with a qualified doctor. This report summarizes app activity and is not a medical diagnosis.", styles["Italic"]),
        Spacer(1, 0.25 * inch)
    ]
    rows = [
        ["Measure", "Value"],
        ["Active days recorded", str(report["active_days"])],
        ["Memories saved this week", str(report["memories_this_week"])],
        ["Total saved memories", str(report["total_memories"])],
        ["Memory-game sessions", str(report["game_sessions"])],
        ["Memory games completed", str(report["games_completed"])],
        ["Best completed-game moves", str(report["best_game_moves"] or "Not recorded")],
        ["Medicines taken", f"{report['taken_medicines']} of {report['total_medicines']}"],
        ["Medicines pending", str(report["pending_medicines"])],
    ]
    table = Table(rows, colWidths=[4.5 * inch, 2 * inch])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#24756f")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d5ebe6")),
        ("PADDING", (0, 0), (-1, -1), 8),
        ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#f4f8f7")),
    ]))
    story.append(table)
    story.append(Spacer(1, 0.25 * inch))
    story.append(Paragraph("Doctor notes: Compare these trends with the patient's day-to-day functioning, medication plan, and clinical assessment. App activity alone cannot determine cognitive or medical condition.", styles["BodyText"]))
    document.build(story)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=memocare-weekly-report.pdf"}
    )


# ==================================================
# AI ASSISTANT MODELS
# ==================================================

class VoiceAssistantRequest(BaseModel):

    patient_id: str

    transcript: str


class AIAssistantRequest(BaseModel):

    patient_id: str

    question: str

    conversation_history: list[dict] = Field(default_factory=list)



MEMORY_HINTS = {
    "memory", "memories", "remember", "recall", "photo", "picture",
    "visited", "happened", "people", "family", "recently"
}

REMINDER_HINTS = {
    "alarm", "appointment", "due", "medicine", "medication", "remind",
    "reminder", "schedule", "tablet", "dose", "meal", "routine", "taken"
}

APP_HELP_HINTS = {
    "upload", "add", "create", "delete", "edit", "open", "use", "login",
    "register", "account", "dashboard", "profile", "report", "game",
    "gps", "safe", "zone", "location", "settings", "password", "logout",
    "connect", "link", "join", "accept", "invite"
}


# ==================================================
# GREETING RESPONSES
# ==================================================

GREETING_RESPONSES = {

    llm_consent: bool = False

    "hi":
        (
            "Hi! I'm here with you. "
            "You can ask me about your memories, "
            "or just chat."
        ),

    "hello":
        (
    llm_consent: bool = False
            "Hello! How are you feeling today?"
        ),

    "hey":
        "Hey there! I'm listening.",

    "good morning":
        (
            "Good morning! "
            "I hope you slept well."
        ),

    "good afternoon":
        (
            "Good afternoon! "
            "How has your day been so far?"
        ),

    "good evening":
        (
            "Good evening! "
            "How was your day?"
        ),

    "how are you":
        (
            "I'm doing well, thank you for asking. "
            "How are you feeling today?"
        ),

    "thank you":
        (
            "You're welcome! "
            "I'm always here if you need me."
        ),

    "thanks":
        "You're welcome!",

    "bye":
        (
            "Goodbye! Take care, "
            "I'll be here whenever you need me."
        ),

    "goodbye":
        (
            "Goodbye! Take care, "
            "I'll be here whenever you need me."
        ),

    "who are you":
        (
            "I'm your MemoCare assistant. "
            "I can help you recall your saved memories."
        ),

    "what is your name":
        (
            "I'm your MemoCare assistant."
        )
}

CONVERSATION_RESPONSES = {
    "help": (
        "I can help with saved memories, reminders, medicines, MemoCare, "
        "and general questions. What would you like to know?"
    ),
    "what can you do": (
        "I can find details in your saved memories, check reminders and "
        "medicines, guide you through MemoCare, and answer general questions."
    ),
    "how is your day": "I'm here and ready to help. How can I support you today?",
    "good": "That's good to hear. What would you like to do next?",
    "okay": "Okay. I'm here whenever you need help."
}


STOPWORDS = {

    "what",
    "when",
    "where",
    "which",
    "who",
    "whom",

    "did",
    "does",
    "do",

    "was",
    "were",

    "is",
    "are",

    "the",
    "a",
    "an",

    "at",
    "in",
    "on",

    "to",
    "of",

    "and",
    "for",

    "with",
    "about",

    "that",
    "this",

    "have",
    "has",
    "had",

    "will",
    "would",

    "could",
    "can",

    "you",
    "your",

    "i",
    "me",
    "my",

    "we",

    "please",

    "tell",

    "know",

    "remember",

    "recall"
}


# ==================================================
# DETECT GREETING
# ==================================================

def detect_greeting(
    question: str
):

    cleaned = re.sub(
        r"[^a-z0-9\s]",
        "",
        question.strip().lower()
    )
    collapsed = re.sub(
        r"^(hi|hey|hello|heya)[aeiou]+$",
        r"\1",
        cleaned
    )

    if not cleaned:

        return (
            "I didn't quite catch that. "
            "Could you say it again?"
        )

    for phrase, response in (
        GREETING_RESPONSES.items()
    ):

        if (
            cleaned == phrase
            or collapsed == phrase

            or cleaned.startswith(
                phrase + " "
            )

            or collapsed.startswith(
                phrase + " "
            )

            or cleaned.endswith(
                " " + phrase
            )

            or collapsed.endswith(
                " " + phrase
            )
        ):

            return response

    return None


def detect_conversation_reply(question: str):
    cleaned = re.sub(r"[^a-z0-9\s]", "", question.strip().lower())
    collapsed = re.sub(r"([a-z])\1+", r"\1", cleaned)
    return CONVERSATION_RESPONSES.get(cleaned) or CONVERSATION_RESPONSES.get(collapsed)


# ==================================================
# EXTRACT KEYWORDS
# ==================================================

def extract_keywords(
    text: str
):

    cleaned = re.sub(
        r"[^a-z0-9\s]",
        "",
        text.lower()
    )

    return [

        word

        for word in cleaned.split()

        if (
            word not in STOPWORDS
            and len(word) > 1
        )
    ]


def _assistant_memory_summary(memory):
    image_filename = memory.get("image_filename")
    if not image_filename and memory.get("image_path"):
        image_filename = Path(str(memory["image_path"])).name

    summary = {
        "_id": str(memory.get("_id", "")),
        "title": memory.get("title", ""),
        "description": memory.get("description", ""),
        "location": memory.get("location", ""),
        "event_date": memory.get("event_date", "")
    }

    if image_filename:
        summary["image_url"] = (
            f"{PUBLIC_BASE_URL}/uploads/memories/"
            f"{image_filename}"
        )

    return summary


def _assistant_web_answer(question):
    query = question.strip()
    url = "https://api.duckduckgo.com/?" + urllib.parse.urlencode({
        "q": query,
        "format": "json",
        "no_html": "1",
        "skip_disambig": "1"
    })

    try:
        request = urllib.request.Request(
            url,
            headers={"User-Agent": "MemoCare-AI/1.0"}
        )
        with urllib.request.urlopen(request, timeout=3) as response:
            result = json.loads(response.read().decode("utf-8"))
    except Exception:
        return {
            "answer": (
                "I couldn't reach the web right now. Please check your "
                "internet connection and try that question again."
            ),
            "sources": []
        }

    answer = result.get("Answer") or result.get("AbstractText")
    source_url = result.get("AnswerURL") or result.get("AbstractURL")

    if not answer:
        related_topics = result.get("RelatedTopics") or []
        first_topic = next(
            (
                topic for topic in related_topics
                if isinstance(topic, dict) and topic.get("Text")
            ),
            None
        )
        if first_topic:
            answer = first_topic["Text"]
            source_url = first_topic.get("FirstURL")

    if not answer:
        return {
            "answer": (
                "I couldn't find a reliable quick answer on the web. "
                "Try asking the question with a little more detail."
            ),
            "sources": []
        }

    sources = []
    if source_url:
        sources.append({"title": "DuckDuckGo source", "url": source_url})

    return {
        "answer": answer,
        "sources": sources
    }


def _assistant_location_name(latitude, longitude):
    url = "https://nominatim.openstreetmap.org/reverse?" + urllib.parse.urlencode({
        "lat": latitude,
        "lon": longitude,
        "format": "jsonv2",
        "zoom": 18,
        "addressdetails": 1
    })

    try:
        request = urllib.request.Request(
            url,
            headers={"User-Agent": "MemoCare-AI/1.0 contact@memocare.local"}
        )
        with urllib.request.urlopen(request, timeout=3) as response:
            result = json.loads(response.read().decode("utf-8"))
    except Exception:
        return None

    address = result.get("address") or {}
    parts = []
    for key in (
        "house_number", "road", "neighbourhood", "suburb", "village",
        "town", "city", "state", "postcode", "country"
    ):
        value = address.get(key)
        if value and value not in parts:
            parts.append(value)

    return ", ".join(parts) or result.get("display_name")


def _assistant_reminder_answer(patient_id, question):
    reminders = list(db.reminders.find({"patient_id": patient_id}))
    medicines = list(db.medicines.find({"patient_id": patient_id}))
    patient = find_patient_by_id(patient_id) or {}

    if not reminders:
        reminders = patient.get("reminders", []) or []

    if not reminders and not medicines:
        return (
            "You do not have any saved reminders or medicines yet. "
            "You can add them from your dashboard."
        ), []

    keywords = set(extract_keywords(question))
    matches = []
    for item in reminders + medicines:
        searchable = " ".join(str(item.get(field, "")) for field in (
            "title", "name", "medicine_name", "description", "instructions",
            "dosage", "time", "schedule_time", "type"
        )).lower()
        score = len(keywords & set(extract_keywords(searchable)))
        if score or not keywords:
            matches.append((score, item))

    matches.sort(key=lambda pair: pair[0], reverse=True)
    selected = [item for _, item in matches[:5]]
    if not selected:
        return (
            "I couldn't find a reminder matching that question. "
            "Here are your current reminders and medicines instead."
        ), reminders + medicines

    lines = []
    for item in selected:
        label = item.get("title") or item.get("name") or item.get("medicine_name") or "Reminder"
        time = item.get("time") or item.get("schedule_time") or "no time set"
        status = item.get("status") or ("completed" if item.get("completed") else "pending")
        details = item.get("description") or item.get("instructions") or item.get("dosage")
        line = f"{label}: {time} ({status})"
        if details:
            line += f" - {details}"
        lines.append(line)

    return "Here is what I found:\n" + "\n".join(lines), []


def _assistant_app_help_answer(question):
    normalized = question.lower()

    if (
        "connect" in normalized
        or "link" in normalized
        or "join caregiver" in normalized
        or "caregiver request" in normalized
    ):
        return (
            "To connect with a caregiver, open Profile and enter the caregiver's "
            "registered phone number, then save your profile. The caregiver must "
            "log in, open the caregiver dashboard, accept your request, and then "
            "refresh the page. After acceptance, you will be connected."
        )

    if "safe zone" in normalized or "gps" in normalized or "location" in normalized:
        return (
            "To update your GPS safe zone, open Settings from the dashboard, "
            "allow location access, choose your safe-zone location and radius, "
            "then save the settings. Your caregiver can use this to receive "
            "location alerts."
        )

    if (
        any(term in normalized for term in (
            "upload memory", "add memory", "save memory", "memory photo",
            "memory upload", "upload pan", "upload pannanum", "upload pananum"
        ))
        or ("upload" in normalized and any(term in normalized for term in ("memory", "photo", "picture")))
    ):
        return (
            "To upload a memory, open the dashboard and choose Memory Capture "
            "or Add Memory. Enter a title and description, select a photo, "
            "then submit it. You can view saved memories later in Memory Timeline."
        )

    if (
        "reminder" in normalized
        or "medicine" in normalized
        or "marundhu" in normalized
        or "tablet" in normalized
    ):
        return (
            "To create a reminder, open the dashboard and use the Medicines "
            "or Reminders section. Add the name, time, and instructions, then "
            "save it. You can mark it completed when it is done."
        )

    if "report" in normalized:
        return "Open Reports from the dashboard to see your memory and medicine summary."

    if "profile" in normalized or "account" in normalized:
        return "Open Profile or Settings from the dashboard to update your personal information and preferences."

    if "password" in normalized or "logout" in normalized or "sign out" in normalized:
        return "Open Settings to update your password. Use the logout option in the navigation menu to sign out safely."

    if (
        "memory timeline" in normalized
        or "view memories" in normalized
        or "memory enga" in normalized
        or "memories enga" in normalized
    ):
        return "Open Memory Timeline from the dashboard to browse your saved memories."

    if "memory game" in normalized or "memory games" in normalized or "play game" in normalized:
        return (
            "Open Memory Game from the dashboard. Turn over two cards at a time "
            "to find matching pairs. Keep matching until all pairs are found; "
            "your score and moves are shown when you finish."
        )

    return (
        "I can guide you around MemoCare. Ask me how to upload a memory, "
        "create a reminder, view your memories, open reports, or update your profile."
    )


def _assistant_profile_answer(patient, question):
    normalized = question.lower()
    family_terms = (
        "important people", "important person", "people in my life",
        "family", "family members", " loved ones"
    )
    place_terms = (
        "important places", "places have i visited", "places visited",
        "where have i been", "favorite places", "favourite places"
    )
    activity_terms = (
        "favourite activities", "favorite activities", "what do i like",
        "hobbies", "activities"
    )

    if any(term in normalized for term in (
        "home location", "home address", "current location",
        "where am i", "my location", "where is my home"
    )):
        current_location = patient.get("last_location") or {}
        safe_zone = patient.get("safe_zone") or {}
        latitude = current_location.get("latitude")
        longitude = current_location.get("longitude")
        home_latitude = safe_zone.get("latitude")
        home_longitude = safe_zone.get("longitude")

        if latitude is not None and longitude is not None:
            current_name = _assistant_location_name(latitude, longitude)
            home_name = None
            if home_latitude is not None and home_longitude is not None:
                home_name = _assistant_location_name(home_latitude, home_longitude)

            answer = (
                f"Your last recorded current location is "
                f"{current_name or 'not available as a street address yet'}."
            )
            answer += (
                " View it on Google Maps: "
                f"https://www.google.com/maps/search/?api=1&query={latitude},{longitude}"
            )
            if home_name:
                answer += (
                    f" Your saved home safe-zone location is {home_name}."
                )
            return answer

        if home_latitude is not None and home_longitude is not None:
            home_name = _assistant_location_name(home_latitude, home_longitude)
            return (
                f"Your saved home safe-zone location is "
                f"{home_name or 'not available as a street address yet'}. "
                "View it on Google Maps: "
                f"https://www.google.com/maps/search/?api=1&query={home_latitude},{home_longitude}"
            )

        return "No current or home location has been recorded yet. Open Settings and allow location access to save it."

    if any(term in normalized for term in ("my name", "who am i", "what is my name")):
        name = patient.get("preferred_name") or patient.get("full_name")
        return f"Your name is {name}." if name else "Your name has not been added to your profile yet."

    if any(term in normalized for term in ("my age", "how old am i")):
        age = patient.get("age")
        return f"You are {age} years old." if age else "Your age has not been added to your profile yet."

    if any(term in normalized for term in ("where do i live", "my city", "which city")):
        city = patient.get("city")
        return f"Your saved city is {city}." if city else "Your city has not been added to your profile yet."

    if (
        "caregiver" in normalized
        and not any(term in normalized for term in (
            "connect", "link", "join", "accept", "request", "add caregiver"
        ))
    ):
        caregiver = patient.get("caregiver_name") or patient.get("caregiver_relationship")
        return f"Your caregiver information is {caregiver}." if caregiver else "Your caregiver information has not been added to your profile yet."

    if "daily routine" in normalized or "routine" in normalized:
        routine = patient.get("daily_routine")
        return f"Your daily routine is:\n{routine}" if routine else "Your daily routine has not been added to your profile yet."

    def format_values(values):
        if isinstance(values, str):
            values = [item.strip() for item in values.split(",") if item.strip()]
        return [str(item).strip() for item in (values or []) if str(item).strip()]

    if any(term in normalized for term in family_terms):
        values = format_values(patient.get("important_family_members"))
        if values:
            return f"The important people in your life are: {', '.join(values)}."
        return "You have not added any important people to your profile yet."

    if any(term in normalized for term in place_terms):
        values = format_values(patient.get("important_places"))
        if values:
            return f"Your important places are: {', '.join(values)}."
        return "You have not added any important places to your profile yet."

    if any(term in normalized for term in activity_terms):
        values = format_values(patient.get("favourite_activities"))
        if values:
            return f"Your favourite activities are: {', '.join(values)}."
        return "You have not added any favourite activities to your profile yet."

    return None


def _assistant_language(patient):
    language = str(patient.get("preferred_language", "English")).strip().lower()
    if language in ("tunglish", "tanglish", "ta-en"):
        return "Tunglish"
    if language in ("tamil", "தமிழ்", "ta"):
        return "Tamil"
    return "English"


def _assistant_tunglish_answer(patient, question, result):
    normalized = question.lower().strip()
    memories = result.get("matched_memories", [])

    if normalized in ("vanakam", "vanakkam", "வணக்கம்"):
        return "Vanakkam! Naan unga MemoCare assistant. Enna help venum?"

    if "upload" in normalized and any(term in normalized for term in ("memory", "photo", "picture")):
        return (
            "Memory upload panna Dashboard-la Memory Capture or Add Memory open pannunga. "
            "Title, description and photo add panni submit pannunga."
        )

    if "connect" in normalized or "link" in normalized or "caregiver" in normalized:
        return (
            "Caregiver kooda connect aaga Profile-la caregiver-oda registered phone number-ai "
            "enter panni save pannunga. Caregiver Dashboard-la request-ai accept panna vendum."
        )

    if "memory game" in normalized or "memory games" in normalized or "play game" in normalized:
        return (
            "Dashboard-la Memory Game open pannunga. Rendu cards-ai turn panni matching pairs-ai "
            "find pannunga. Finish pannumbodhu score and moves kaamikum."
        )

    if any(term in normalized for term in ("safe zone", "gps", "home location", "current location", "where am i", "my location")):
        current_location = patient.get("last_location") or {}
        safe_zone = patient.get("safe_zone") or {}
        home_latitude = safe_zone.get("latitude")
        home_longitude = safe_zone.get("longitude")
        latitude = current_location.get("latitude")
        longitude = current_location.get("longitude")
        if home_latitude is not None and home_longitude is not None:
            home_name = _assistant_location_name(home_latitude, home_longitude)
            answer = f"Unga home Safe Zone location: {home_name or 'location kidaikkala'}."
            if latitude is not None and longitude is not None:
                current_name = _assistant_location_name(latitude, longitude)
                answer += f" Unga current recorded location: {current_name or 'location kidaikkala'}."
            return answer
        if latitude is not None and longitude is not None:
            current_name = _assistant_location_name(latitude, longitude)
            return f"Unga current recorded location: {current_name or 'location kidaikkala'}."
        return "Unga home location innum save pannala. Settings-la location access allow pannunga."

    if "important people" in normalized or "people in my life" in normalized or "family" in normalized:
        values = patient.get("important_family_members") or []
        values = values if isinstance(values, list) else [values]
        return f"Unga life-la important people: {', '.join(str(value) for value in values)}." if values else "Important people details innum add pannala."

    if "important places" in normalized or "places visited" in normalized:
        values = patient.get("important_places") or []
        values = values if isinstance(values, list) else [values]
        return f"Unga important places: {', '.join(str(value) for value in values)}." if values else "Important places innum add pannala."

    if "favourite activities" in normalized or "favorite activities" in normalized or "hobbies" in normalized:
        values = patient.get("favourite_activities") or []
        values = values if isinstance(values, list) else [values]
        return f"Unga favourite activities: {', '.join(str(value) for value in values)}." if values else "Favourite activities innum add pannala."

    if memories:
        memory = memories[0]
        answer = f"Unga memory title: {memory.get('title', 'memory')}."
        if memory.get("description"):
            answer += f" {memory['description']}"
        return answer

    return result.get("answer", "Indha question-ku answer kidaikkala. Konjam detail-ah kekkunga.")


def _assistant_tamil_answer(patient, question, result):
    normalized = question.lower()
    memories = result.get("matched_memories", [])

    if normalized.strip() in ("vanakam", "vanakkam", "வணக்கம்"):
        return "வணக்கம்! நான் உங்கள் MemoCare உதவியாளர். எப்படி உதவலாம்?"

    if "upload" in normalized and any(term in normalized for term in ("memory", "photo", "picture")):
        return (
            "நினைவுப் புகைப்படத்தைப் பதிவேற்ற, Dashboard-இல் உள்ள "
            "Memory Capture அல்லது Add Memory பகுதியைத் திறக்கவும். "
            "தலைப்பு மற்றும் விளக்கத்தைச் சேர்த்து, புகைப்படத்தைத் தேர்ந்தெடுத்து "
            "Submit பொத்தானை அழுத்தவும்."
        )

    if "connect" in normalized or "link" in normalized or "caregiver request" in normalized:
        return (
            "பராமரிப்பாளருடன் இணைக்க, Profile பக்கத்தில் அவருடைய பதிவு செய்யப்பட்ட "
            "தொலைபேசி எண்ணை உள்ளிட்டு சேமிக்கவும். பிறகு பராமரிப்பாளர் Caregiver Dashboard-ல் "
            "உங்கள் கோரிக்கையை ஏற்க வேண்டும்."
        )

    if "memory game" in normalized or "memory games" in normalized or "play game" in normalized:
        return (
            "Dashboard-ல் Memory Game-ஐ திறக்கவும். ஒரே நேரத்தில் இரண்டு அட்டைகளைத் "
            "திருப்பி, ஒரே மாதிரியான ஜோடிகளை கண்டுபிடிக்கவும். அனைத்து ஜோடிகளையும் "
            "கண்டுபிடித்ததும் உங்கள் score மற்றும் moves காட்டப்படும்."
        )

    if any(term in normalized for term in ("safe zone", "gps", "home location", "current location", "where am i", "my location")):
        current_location = patient.get("last_location") or {}
        safe_zone = patient.get("safe_zone") or {}
        home_latitude = safe_zone.get("latitude")
        home_longitude = safe_zone.get("longitude")
        latitude = current_location.get("latitude")
        longitude = current_location.get("longitude")
        if home_latitude is not None and home_longitude is not None:
            home_name = _assistant_location_name(home_latitude, home_longitude)
            answer = f"உங்கள் வீட்டு Safe Zone இடம்: {home_name or 'இடம் கிடைக்கவில்லை'}."
            if latitude is not None and longitude is not None:
                current_name = _assistant_location_name(latitude, longitude)
                answer += f" உங்கள் தற்போதைய பதிவு செய்யப்பட்ட இடம்: {current_name or 'இடம் கிடைக்கவில்லை'}."
            return answer
        if latitude is not None and longitude is not None:
            current_name = _assistant_location_name(latitude, longitude)
            return f"உங்கள் தற்போதைய பதிவு செய்யப்பட்ட இடம்: {current_name or 'இடம் கிடைக்கவில்லை'}."
        return "உங்கள் வீட்டு இடம் இன்னும் பதிவு செய்யப்படவில்லை. Settings-ல் location access-ஐ அனுமதிக்கவும்."

    if "important people" in normalized or "people in my life" in normalized or "family" in normalized:
        values = patient.get("important_family_members") or []
        values = values if isinstance(values, list) else [values]
        return f"உங்கள் வாழ்க்கையின் முக்கியமானவர்கள்: {', '.join(str(value) for value in values)}." if values else "முக்கியமான நபர்கள் இன்னும் சேர்க்கப்படவில்லை."

    if "important places" in normalized or "places visited" in normalized or "where have i been" in normalized:
        values = patient.get("important_places") or []
        values = values if isinstance(values, list) else [values]
        return f"உங்கள் முக்கியமான இடங்கள்: {', '.join(str(value) for value in values)}." if values else "முக்கியமான இடங்கள் இன்னும் சேர்க்கப்படவில்லை."

    if "favourite activities" in normalized or "favorite activities" in normalized or "hobbies" in normalized:
        values = patient.get("favourite_activities") or []
        values = values if isinstance(values, list) else [values]
        return f"உங்களுக்கு பிடித்த செயல்பாடுகள்: {', '.join(str(value) for value in values)}." if values else "பிடித்த செயல்பாடுகள் இன்னும் சேர்க்கப்படவில்லை."

    if "my name" in normalized or "who am i" in normalized:
        name = patient.get("preferred_name") or patient.get("full_name")
        return f"உங்கள் பெயர் {name}." if name else "உங்கள் பெயர் இன்னும் சேர்க்கப்படவில்லை."

    if "my age" in normalized or "how old am i" in normalized:
        age = patient.get("age")
        return f"உங்கள் வயது {age}." if age else "உங்கள் வயது இன்னும் சேர்க்கப்படவில்லை."

    if "caregiver" in normalized:
        caregiver = patient.get("caregiver_name") or patient.get("caregiver_relationship")
        return f"உங்கள் பராமரிப்பாளர் தகவல்: {caregiver}." if caregiver else "பராமரிப்பாளர் தகவல் இன்னும் சேர்க்கப்படவில்லை."

    if memories:
        memory = memories[0]
        answer = f"உங்கள் நினைவின் தலைப்பு: {memory.get('title', 'நினைவு')}."
        if memory.get("description"):
            answer += f" {memory['description']}"
        if memory.get("location"):
            answer += f" இடம்: {memory['location']}."
        if memory.get("event_date"):
            answer += f" தேதி: {memory['event_date']}."
        return answer

    return result.get("answer", "உங்கள் கேள்விக்கு பதில் அளிக்க முடியவில்லை.")


def _assistant_localize_result(patient, question, result):
    language = _assistant_language(patient)
    if language == "Tamil":
        result["answer"] = _assistant_tamil_answer(patient, question, result)
    elif language == "Tunglish":
        result["answer"] = _assistant_tunglish_answer(patient, question, result)
    result["language"] = language
    return result


# ==================================================
# ANSWER PATIENT QUESTION
# ==================================================

def answer_patient_question(
    patient_id: str,
    question: str,
    conversation_history=None,
    llm_consent=False
):

    question = question.strip()
    conversation_history = conversation_history or []
    recent_context = " ".join(
        str(item.get("content", ""))
        for item in conversation_history[-6:]
        if item.get("role") in ("user", "assistant")
    )
    contextual_question = f"{recent_context} {question}".strip()

    greeting_reply = (
        detect_greeting(
            question
        )
    )

    if greeting_reply:

        return {

            "answer":
                greeting_reply,

            "matched_memories":
                []
        }

    conversation_reply = detect_conversation_reply(question)
    if conversation_reply:
        return {
            "answer": conversation_reply,
            "matched_memories": [],
            "matched_reminders": [],
            "sources": []
        }

    current_question_words = set(extract_keywords(question))
    current_raw_words = set(re.findall(r"[a-z0-9]+", question.lower()))
    question_words = set(extract_keywords(contextual_question))
    raw_question_words = set(re.findall(r"[a-z0-9]+", contextual_question.lower()))
    asks_about_app = (
        "upload memory" in question.lower()
        or "add memory" in question.lower()
        or "save memory" in question.lower()
        or "memory photo" in question.lower()
        or "memory timeline" in question.lower()
        or "view memories" in question.lower()
        or "safe zone" in question.lower()
        or "gps" in question.lower()
        or "location settings" in question.lower()
        or "memory game" in question.lower()
        or "memory games" in question.lower()
        or "play game" in question.lower()
        or "connect" in question.lower()
        or "link" in question.lower()
        or "caregiver request" in question.lower()
        or bool(current_question_words & APP_HELP_HINTS)
        and bool(current_raw_words & {
            "how", "where", "open", "use", "epdi", "eppadi",
            "pananum", "pannanum", "seiyanum", "venum"
        })
    )
    asks_about_reminders = bool(current_question_words & REMINDER_HINTS)
    asks_about_memories = (
        bool(current_question_words & MEMORY_HINTS)
        and bool(current_raw_words & {
            "my", "i", "uploaded", "saved", "recently", "visited",
            "happened", "photo", "picture", "remember", "recall"
        })
    )
    asks_for_web = (
        bool(
            current_question_words
            & {"web", "online", "search", "internet", "news", "weather", "today", "latest"}
        )
        and not asks_about_memories
    )

    if asks_about_app:
        return {
            "answer": _assistant_app_help_answer(question),
            "matched_memories": [],
            "matched_reminders": [],
            "sources": []
        }

    if asks_about_reminders:
        answer, matched_reminders = _assistant_reminder_answer(
            patient_id,
            contextual_question
        )
        return {
            "answer": answer,
            "matched_memories": [],
            "matched_reminders": matched_reminders,
            "sources": []
        }

    patient = find_patient_by_id(patient_id) or {}
    profile_answer = _assistant_profile_answer(patient, question)
    if profile_answer:
        return {
            "answer": profile_answer,
            "matched_memories": [],
            "matched_reminders": [],
            "sources": []
        }

    if asks_for_web:
        web_result = _assistant_web_answer(question)
        return {
            "answer": web_result["answer"],
            "matched_memories": [],
            "matched_reminders": [],
            "sources": web_result["sources"]
        }

    memories = list(

        db.memories.find(
            {
                "patient_id":
                    patient_id
            }
        ).sort(
            "created_at",
            -1
        )
    )

    if not memories:

        return {

            "answer":
                (
                    "You do not have any saved memories yet. "
                    "You can upload a memory photo from the "
                    "Memory Capture page."
                ),
        if not llm_consent:
            raise HTTPException(
                status_code=428,
                detail="Please agree to external AI and web processing before asking general questions."
            )

            "matched_memories": [],
            "matched_reminders": [],
            "sources": []
        }

    question_keywords = current_question_words

    if not asks_about_memories:
        if not llm_consent:
            raise HTTPException(
                status_code=428,
                detail="Please agree to send general questions and recent chat messages to OpenAI."
            )
        try:
            answer = generate_openai_answer(
                question,
                conversation_history
            )
        except OpenAIServiceError as error:
            raise HTTPException(
                status_code=error.status_code,
                detail=error.public_message
            ) from error

        return {
            "answer": answer,
            "matched_memories": [],
            "matched_reminders": [],
            "sources": []
        }

    scored_memories = []

    for memory in memories:

        searchable_text = (

            f"{memory.get('title', '')} "

            f"{memory.get('description', '')} "

            f"{memory.get('location', '')}"
        )

        memory_keywords = set(
            extract_keywords(
                searchable_text
            )
        )

        overlap = len(
            question_keywords
            & memory_keywords
        )

        if overlap > 0:

            scored_memories.append(
                (
                    overlap,
                    memory
                )
            )

    def to_summary(
        memory
    ):

        image_filename = memory.get("image_filename")
        if not image_filename and memory.get("image_path"):
            image_filename = Path(str(memory["image_path"])).name

        summary = {

            "_id":
                str(
                    memory["_id"]
                ),

            "title":
                memory.get(
                    "title",
                    ""
                ),

            "description":
                memory.get(
                    "description",
                    ""
                ),

            "location":
                memory.get(
                    "location",
                    ""
                ),

            "event_date":
                memory.get(
                    "event_date",
                    ""
                )
        }

        if image_filename:

            summary[
                "image_url"
            ] = (
                f"{PUBLIC_BASE_URL}"
                f"/uploads/memories/"
                f"{image_filename}"
            )

        return summary

    if scored_memories:

        scored_memories.sort(
            key=lambda pair:
                pair[0],
            reverse=True
        )

        top_memories = [

            pair[1]

            for pair in
            scored_memories[:3]
        ]

        memory = top_memories[0]

        title = memory.get(
            "title",
            "a memory"
        )

        description = memory.get(
            "description",
            ""
        )

        location = memory.get(
            "location",
            ""
        )

        event_date = memory.get(
            "event_date",
            ""
        )

        answer = (
            f"You have a memory titled {title}."
        )

        if description:

            answer += (
                f" {description}"
            )

        if location:

            answer += (
                f" It happened at {location}."
            )

        if event_date:

            answer += (
                f" The date was {event_date}."
            )

        return {

            "answer":
                answer,

            "matched_memories":
                [
                    to_summary(
                        item
                    )
                    for item in
                    top_memories
                ],
            "matched_reminders": [],
            "sources": []
        }

    elif (
        asks_about_memories
        and question_keywords
        and bool(current_raw_words & {
            "recent", "recently", "latest", "last", "happened"
        })
    ):

        latest_memory = (
            memories[0]
        )

        answer = (

            "I could not find an exact matching memory. "

            f"Your latest saved memory is "

            f"{latest_memory.get('title', 'a memory')}."
        )

        if latest_memory.get(
            "description"
        ):

            answer += (
                f" {latest_memory.get('description')}"
            )

        return {

            "answer":
                answer,

            "matched_memories":
                [
                    to_summary(
                        latest_memory
                    )
                ],
            "matched_reminders": [],
            "sources": []
        }

    if asks_about_memories:
        return {
            "answer": (
                "I couldn't find a saved memory matching that question yet. "
                "You can upload a memory from the Memory Capture page."
            ),
            "matched_memories": [],
            "matched_reminders": [],
            "sources": []
        }

    return {
        "answer": "I couldn't find a saved memory matching that question yet. You can upload a memory from the Memory Capture page.",
        "matched_memories": [],
        "matched_reminders": [],
        "sources": web_result["sources"]
    }


# ==================================================
# VOICE ASSISTANT
# ==================================================

@app.post("/voice-assistant")
def voice_assistant(
    request: VoiceAssistantRequest
):

    patient = find_patient_by_id(
        request.patient_id
    )

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    result = answer_patient_question(
        request.patient_id,
        request.transcript,
        llm_consent=request.llm_consent
    )
    result = _assistant_localize_result(
        patient,
        request.transcript,
        result
    )

    return {

        "status":
            "success",

        "transcript":
            request.transcript,

        "answer":
            result["answer"],

        "language":
            result.get("language", "English"),

        "matched_reminders":
            result.get("matched_reminders", []),

        "sources":
            result.get("sources", [])
    }


# ==================================================
# AI ASSISTANT
# ==================================================

@app.post("/ai-assistant")
def ai_assistant(
    request: AIAssistantRequest
):

    patient = find_patient_by_id(
        request.patient_id
    )

    if not patient:

        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    result = answer_patient_question(
        request.patient_id,
        request.question,
        request.conversation_history,
        llm_consent=request.llm_consent
    )
    result = _assistant_localize_result(
        patient,
        request.question,
        result
    )

    return {

        "status":
            "success",

        "question":
            request.question,

        "answer":
            result["answer"],

        "language":
            result.get("language", "English"),

        "matched_memories":
            result[
                "matched_memories"
            ],

        "matched_reminders":
            result.get("matched_reminders", []),

        "sources":
            result.get("sources", [])
    }


def _reset_collection_name(role: str) -> str:
    if role not in ("patient", "caregiver"):
        raise HTTPException(status_code=400, detail="Invalid account type")
    return "patients" if role == "patient" else "caregivers"


@app.post("/auth/password/forgot")
def request_password_reset(request: PasswordResetRequest):
    selected_role = _reset_collection_name(request.role)
    phone = normalize_phone(request.phone)
    effective_role = request.role
    collection_name = selected_role
    account = db[collection_name].find_one({"phone": phone})

    if not account:
        other_role = "caregiver" if request.role == "patient" else "patient"
        other_collection = _reset_collection_name(other_role)
        other_account = db[other_collection].find_one({"phone": phone})
        if other_account:
            effective_role = other_role
            collection_name = other_collection
            account = other_account

    if not account:
        return {
            "status": "success",
            "message": "If the account exists, a reset token has been created."
        }

    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    db.password_resets.delete_many({"phone": phone, "role": effective_role})
    db.password_resets.insert_one({
        "phone": phone,
        "role": effective_role,
        "token_hash": token_hash,
        "expires_at": datetime.utcnow() + timedelta(minutes=15),
        "created_at": datetime.utcnow()
    })

    return {
        "status": "success",
        "message": f"Reset token created for your {effective_role} account. It expires in 15 minutes.",
        "role": effective_role,
        "reset_token": raw_token
    }


@app.post("/auth/password/reset")
def reset_password(request: PasswordResetConfirm):
    collection_name = _reset_collection_name(request.role)
    if len(request.password.strip()) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    token_hash = hashlib.sha256(request.token.encode("utf-8")).hexdigest()
    reset_record = db.password_resets.find_one({
        "role": request.role,
        "token_hash": token_hash,
        "expires_at": {"$gt": datetime.utcnow()}
    })
    if not reset_record:
        raise HTTPException(status_code=400, detail="Reset token is invalid or expired")

    result = db[collection_name].update_one(
        {"phone": reset_record["phone"]},
        {"$set": {"password": request.password.strip()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Account not found")

    db.password_resets.delete_one({"_id": reset_record["_id"]})
    return {"status": "success", "message": "Password reset successfully"}