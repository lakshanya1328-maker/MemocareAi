import argparse
import json
import os
import shutil
from pathlib import Path

import numpy as np
import tensorflow as tf


CLASS_NAMES = [
    "MildDemented",
    "ModerateDemented",
    "NonDemented",
    "VeryMildDemented",
]
IMAGE_SIZE = (224, 224)
SEED = 42


def build_model(base_model, classifier):
    base_model.trainable = False
    inputs = tf.keras.Input(shape=(*IMAGE_SIZE, 3))
    x = tf.keras.layers.Rescaling(2.0, offset=-1.0)(inputs / 255.0)
    x = base_model(x, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    outputs = classifier(x)
    return tf.keras.Model(inputs, outputs)


def build_base_model():
    base_model = tf.keras.applications.MobileNetV2(
        input_shape=(*IMAGE_SIZE, 3),
        include_top=False,
        weights="imagenet",
    )
    base_model.trainable = False
    return base_model


def extract_features(dataset, feature_extractor):
    feature_batches = []
    label_batches = []
    for images, labels in dataset:
        normalized_images = (images / 255.0) * 2.0 - 1.0
        feature_batches.append(
            feature_extractor(normalized_images, training=False).numpy()
        )
        label_batches.append(labels.numpy())
    return np.concatenate(feature_batches), np.concatenate(label_batches)


def main():
    parser = argparse.ArgumentParser(description="Retrain MemoCare's MRI classifier.")
    parser.add_argument("--data-dir", type=Path, default=Path("Dataset"))
    parser.add_argument("--output", type=Path, default=Path("ml_model/alzheimer_model.keras"))
    parser.add_argument("--epochs", type=int, default=12)
    parser.add_argument("--batch-size", type=int, default=32)
    args = parser.parse_args()

    tf.keras.utils.set_random_seed(SEED)
    data_dir = args.data_dir.resolve()
    output_path = args.output.resolve()
    output_path.parent.mkdir(parents=True, exist_ok=True)
    temp_output = output_path.with_name(output_path.stem + ".retrained.keras")

    train_ds = tf.keras.utils.image_dataset_from_directory(
        data_dir,
        labels="inferred",
        label_mode="categorical",
        class_names=CLASS_NAMES,
        image_size=IMAGE_SIZE,
        batch_size=args.batch_size,
        validation_split=0.2,
        subset="training",
        seed=SEED,
        shuffle=False,
    )
    validation_ds = tf.keras.utils.image_dataset_from_directory(
        data_dir,
        labels="inferred",
        label_mode="categorical",
        class_names=CLASS_NAMES,
        image_size=IMAGE_SIZE,
        batch_size=args.batch_size,
        validation_split=0.2,
        subset="validation",
        seed=SEED,
        shuffle=False,
    )

    autotune = tf.data.AUTOTUNE
    train_ds = train_ds.prefetch(autotune)
    validation_ds = validation_ds.prefetch(autotune)

    class_counts = {}
    for class_name in CLASS_NAMES:
        class_counts[class_name] = len(list((data_dir / class_name).glob("*.jpg")))
    total = sum(class_counts.values())
    class_weight = {
        index: total / (len(CLASS_NAMES) * count)
        for index, count in enumerate(class_counts.values())
    }

    base_model = build_base_model()
    feature_extractor = tf.keras.Model(
        base_model.input,
        tf.keras.layers.GlobalAveragePooling2D()(base_model.output),
    )
    train_features, train_labels = extract_features(train_ds, feature_extractor)
    validation_features, validation_labels = extract_features(
        validation_ds, feature_extractor
    )

    classifier = tf.keras.Sequential(
        [
            tf.keras.layers.Input(shape=train_features.shape[1:]),
            tf.keras.layers.Dropout(0.25),
            tf.keras.layers.Dense(len(CLASS_NAMES), activation="softmax"),
        ],
        name="classifier",
    )
    classifier.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss="categorical_crossentropy",
        metrics=["accuracy"],
    )
    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_accuracy", patience=3, restore_best_weights=True
        ),
        tf.keras.callbacks.ModelCheckpoint(
            temp_output.with_name(temp_output.stem + ".head.keras"),
            monitor="val_accuracy",
            save_best_only=True,
        ),
    ]
    history = classifier.fit(
        train_features,
        train_labels,
        validation_data=(validation_features, validation_labels),
        epochs=args.epochs,
        class_weight=class_weight,
        callbacks=callbacks,
    )

    head_path = temp_output.with_name(temp_output.stem + ".head.keras")
    classifier = tf.keras.models.load_model(head_path)
    model = build_model(base_model, classifier)
    model.save(temp_output)
    shutil.copy2(temp_output, output_path)
    temp_output.unlink(missing_ok=True)
    head_path.unlink(missing_ok=True)

    metrics = {
        "classes": CLASS_NAMES,
        "image_size": IMAGE_SIZE,
        "class_counts": class_counts,
        "class_weight": class_weight,
        "best_validation_accuracy": max(history.history["val_accuracy"]),
        "final_validation_loss": history.history["val_loss"][-1],
        "epochs_completed": len(history.history["loss"]),
    }
    metrics_path = output_path.with_name("training_metrics.json")
    metrics_path.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "1")
    main()