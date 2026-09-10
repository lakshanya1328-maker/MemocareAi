import os
import numpy as np
import tensorflow as tf
from tensorflow.keras.preprocessing import image


# Find MemoCare-AI project folder
BASE_DIR = os.path.dirname(
    os.path.dirname(
        os.path.dirname(
            os.path.abspath(__file__)
        )
    )
)

# Path to trained model
MODEL_PATH = os.path.join(
    BASE_DIR,
    "ml_model",
    "alzheimer_model.keras"
)

print("Loading Alzheimer model from:")
print(MODEL_PATH)

# Load trained model
model = tf.keras.models.load_model(MODEL_PATH)

print("Alzheimer model loaded successfully!")


# IMPORTANT:
# These must match the class_indices printed during training.
CLASS_NAMES = [
    "MildDemented",
    "ModerateDemented",
    "NonDemented",
    "VeryMildDemented"
]


def predict_mri(file_path):

    # Load image
    img = image.load_img(
        file_path,
        target_size=(224, 224)
    )

    # Convert to array
    img_array = image.img_to_array(img)

    # Add batch dimension
    img_array = np.expand_dims(
        img_array,
        axis=0
    )

    # Normalize
    img_array = img_array / 255.0

    # Predict
    prediction = model.predict(
        img_array,
        verbose=0
    )[0]

    # Find highest probability
    predicted_index = int(
        np.argmax(prediction)
    )

    predicted_class = CLASS_NAMES[
        predicted_index
    ]

    confidence = float(
        prediction[predicted_index] * 100
    )

    # All probabilities
    probabilities = {}

    for i, class_name in enumerate(CLASS_NAMES):

        probabilities[class_name] = round(
            float(prediction[i] * 100),
            2
        )

    return {
        "prediction": predicted_class,
        "confidence": round(confidence, 2),
        "probabilities": probabilities
    }